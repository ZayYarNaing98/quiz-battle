import {
  type ClientMessage,
  type GameState,
  type Quiz,
  type ServerMessage,
  addBots,
  addPlayer,
  advance,
  createGame,
  endIfAnswered,
  endQuestion,
  findPlayer,
  hostView,
  nextBotAt,
  parseClientMessage,
  playBots,
  playerView,
  removeBots,
  removePlayer,
  restart,
  setConnected,
  startGame,
  submitAnswer,
} from '@quiz/engine';
import { DurableObject } from 'cloudflare:workers';
import { randomToken, sameSecret, sha256 } from './crypto';

/** A room closes this long after its last activity, freeing its PIN. */
export const ROOM_TTL_MS = 2 * 60 * 60 * 1000;

/** Bots answering within this long of each other share one alarm, to limit storage writes. */
const BOT_BATCH_MS = 400;

interface RoomData {
  pin: string;
  hostTokenHash: string;
  lastActivity: number;
  game: GameState;
  /** Seat token → player ID, so a player can rejoin from the same device. */
  seats: Record<string, string>;
}

type SocketAttachment = { role: null } | { role: 'host' } | { role: 'player'; playerId: string };

class RoomError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export class Room extends DurableObject<Env> {
  private data: RoomData | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.blockConcurrencyWhile(async () => {
      ctx.storage.sql.exec('CREATE TABLE IF NOT EXISTS room (id INTEGER PRIMARY KEY CHECK (id = 1), data TEXT NOT NULL)');
      const row = ctx.storage.sql.exec<{ data: string }>('SELECT data FROM room WHERE id = 1').toArray()[0];
      this.data = row ? (JSON.parse(row.data) as RoomData) : null;
    });
  }

  /** Reserve this PIN for a new game. Returns false if the PIN is already in use. */
  async create(pin: string, quiz: Quiz, hostToken: string): Promise<boolean> {
    if (this.data && !this.expired(Date.now())) return false;
    this.data = {
      pin,
      hostTokenHash: await sha256(hostToken),
      lastActivity: Date.now(),
      game: createGame(quiz),
      seats: {},
    };
    this.save();
    await this.scheduleAlarm();
    return true;
  }

  async info(): Promise<{ exists: false } | { exists: true; phase: string; title: string; players: number }> {
    if (!this.data || this.expired(Date.now())) return { exists: false };
    const { game } = this.data;
    return { exists: true, phase: game.phase, title: game.quiz.title, players: game.players.length };
  }

  async fetch(request: Request): Promise<Response> {
    if (!this.data || this.expired(Date.now())) return new Response('Room not found', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected WebSocket', { status: 426 });
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ role: null } satisfies SocketAttachment);
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    if (typeof raw !== 'string') return;
    const msg = parseClientMessage(raw);
    if (!msg) {
      this.send(ws, { type: 'ack', requestId: '', ok: false, error: { code: 'BAD_MESSAGE', message: 'Malformed message.' } });
      return;
    }
    if (msg.type === 'ping') {
      this.send(ws, { type: 'pong', now: Date.now() });
      return;
    }
    const requestId = msg.requestId ?? '';
    try {
      if (!this.data) throw new RoomError('ROOM_CLOSED', 'This room has closed.');
      this.data.lastActivity = Date.now();
      await this.handle(ws, msg, this.data);
      this.send(ws, { type: 'ack', requestId, ok: true });
    } catch (err) {
      if (!(err instanceof RoomError)) throw err;
      this.send(ws, { type: 'ack', requestId, ok: false, error: { code: err.code, message: err.message } });
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    await this.disconnected(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.disconnected(ws);
  }

  async alarm(): Promise<void> {
    if (!this.data) return;
    const now = Date.now();
    if (this.expired(now)) {
      for (const ws of this.ctx.getWebSockets()) {
        this.send(ws, { type: 'closed', reason: 'expired' });
        ws.close(1000, 'Room expired');
      }
      this.data = null;
      await this.ctx.storage.deleteAll();
      return;
    }
    const { game } = this.data;
    if (game.phase === 'question') {
      const played = playBots(game, now);
      if (now >= game.questionEndsAt) {
        endQuestion(game);
        this.commit();
      } else if (endIfAnswered(game)) {
        this.commit();
      } else if (played) {
        // Mid-question, only the host's counter changes.
        this.save();
        this.sendViews((a) => a.role === 'host');
      }
    }
    await this.scheduleAlarm();
  }

  private async handle(ws: WebSocket, msg: ClientMessage, data: RoomData): Promise<void> {
    const { game } = data;
    const now = Date.now();
    const who = this.attachment(ws);

    const check = (result: { ok: true } | { ok: false; error: string; message?: string }) => {
      if (!result.ok) throw new RoomError(result.error, result.message ?? result.error);
    };
    const requireHost = () => {
      if (who.role !== 'host') throw new RoomError('NOT_HOST', 'Only the host can do that.');
    };

    switch (msg.type) {
      case 'host:claim': {
        if (!sameSecret(await sha256(msg.payload.hostToken), data.hostTokenHash)) {
          throw new RoomError('BAD_TOKEN', 'This link cannot host the room.');
        }
        ws.serializeAttachment({ role: 'host' } satisfies SocketAttachment);
        this.send(ws, { type: 'view', view: hostView(game, data.pin, now) });
        return;
      }
      case 'host:start':
        requireHost();
        check(startGame(game, now));
        break;
      case 'host:advance':
        requireHost();
        check(advance(game, now));
        break;
      case 'host:restart':
        requireHost();
        check(restart(game));
        break;
      case 'host:kick': {
        requireHost();
        const { playerId } = msg.payload;
        check(removePlayer(game, playerId));
        for (const [token, id] of Object.entries(data.seats)) if (id === playerId) delete data.seats[token];
        for (const socket of this.socketsFor(playerId)) {
          this.send(socket, { type: 'closed', reason: 'kicked' });
          socket.serializeAttachment({ role: null } satisfies SocketAttachment);
          socket.close(1000, 'Removed by host');
        }
        // The question may have been waiting only on the removed player.
        endIfAnswered(game);
        break;
      }
      case 'host:addBots': {
        requireHost();
        if (game.phase !== 'lobby') throw new RoomError('WRONG_PHASE', 'Add bots before the game starts.');
        const added = addBots(game, msg.payload.count, msg.payload.skill, () => crypto.randomUUID());
        if (added === 0) throw new RoomError('ROOM_FULL', 'There is no space for more bots.');
        break;
      }
      case 'host:removeBots':
        requireHost();
        if (game.phase !== 'lobby') throw new RoomError('WRONG_PHASE', 'Remove bots before the game starts.');
        removeBots(game);
        break;
      case 'player:join': {
        if (who.role !== null) throw new RoomError('ALREADY_JOINED', 'You are already in this room.');
        const id = crypto.randomUUID();
        check(addPlayer(game, id, msg.payload.name));
        const token = randomToken();
        data.seats[token] = id;
        ws.serializeAttachment({ role: 'player', playerId: id } satisfies SocketAttachment);
        this.send(ws, { type: 'seat', playerId: id, token });
        break;
      }
      case 'player:rejoin': {
        const id = data.seats[msg.payload.token];
        if (!id || !findPlayer(game, id)) throw new RoomError('NO_SEAT', 'Your seat in this room is gone. Join again.');
        ws.serializeAttachment({ role: 'player', playerId: id } satisfies SocketAttachment);
        setConnected(game, id, true);
        this.send(ws, { type: 'seat', playerId: id, token: msg.payload.token });
        break;
      }
      case 'player:answer': {
        if (who.role !== 'player') throw new RoomError('NOT_PLAYER', 'Join the room first.');
        if (msg.payload.questionIndex !== game.questionIndex) throw new RoomError('TOO_LATE', 'This question has closed.');
        check(submitAnswer(game, who.playerId, msg.payload.choice, now));
        if (endIfAnswered(game)) break;
        // Mid-question, only the host's counter and this player's screen change.
        this.save();
        this.sendViews((a) => a.role === 'host' || (a.role === 'player' && a.playerId === who.playerId));
        return;
      }
    }
    this.commit();
    await this.scheduleAlarm();
  }

  private async disconnected(ws: WebSocket): Promise<void> {
    const who = this.attachment(ws);
    if (!this.data || who.role !== 'player') return;
    const stillHere = this.socketsFor(who.playerId).some((s) => s !== ws);
    if (stillHere) return;
    const { game } = this.data;
    setConnected(game, who.playerId, false);
    // The question may have been waiting only on this player.
    endIfAnswered(game);
    this.commit(ws);
    await this.scheduleAlarm();
  }

  /** Save and send every connected client its fresh view. */
  private commit(exclude?: WebSocket): void {
    this.save();
    this.sendViews(() => true, exclude);
  }

  private sendViews(filter: (a: SocketAttachment) => boolean, exclude?: WebSocket): void {
    if (!this.data) return;
    const { game, pin } = this.data;
    const now = Date.now();
    let host: ServerMessage | null = null;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === exclude) continue;
      const who = this.attachment(ws);
      if (who.role === null || !filter(who)) continue;
      if (who.role === 'host') {
        host ??= { type: 'view', view: hostView(game, pin, now) };
        this.send(ws, host);
      } else {
        const view = playerView(game, who.playerId, pin, now);
        if (view) this.send(ws, { type: 'view', view });
      }
    }
  }

  private async scheduleAlarm(): Promise<void> {
    if (!this.data) return;
    const { game, lastActivity } = this.data;
    const expiry = lastActivity + ROOM_TTL_MS;
    let next = expiry;
    if (game.phase === 'question') {
      const bot = nextBotAt(game);
      next = Math.min(game.questionEndsAt, expiry, bot === null ? Infinity : Math.max(bot, Date.now() + BOT_BATCH_MS));
    }
    await this.ctx.storage.setAlarm(next);
  }

  private expired(now: number): boolean {
    return !!this.data && now >= this.data.lastActivity + ROOM_TTL_MS;
  }

  private save(): void {
    if (!this.data) return;
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO room (id, data) VALUES (1, ?)', JSON.stringify(this.data));
  }

  private attachment(ws: WebSocket): SocketAttachment {
    return (ws.deserializeAttachment() as SocketAttachment | null) ?? { role: null };
  }

  private socketsFor(playerId: string): WebSocket[] {
    return this.ctx.getWebSockets().filter((ws) => {
      const a = this.attachment(ws);
      return a.role === 'player' && a.playerId === playerId;
    });
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // The socket closed between listing and sending; its close handler cleans up.
    }
  }
}
