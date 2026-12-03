import { BOT_SKILLS, type BotSkill } from './bots';
import { LIMITS } from './quiz';
import type { HostView, PlayerView } from './view';

/** Wire format: every message is JSON text `{ type, requestId?, payload }`. */
export type ClientMessage = { requestId?: string } & (
  | { type: 'host:claim'; payload: { hostToken: string } }
  | { type: 'host:start'; payload: Record<string, never> }
  | { type: 'host:advance'; payload: Record<string, never> }
  | { type: 'host:kick'; payload: { playerId: string } }
  | { type: 'host:addBots'; payload: { count: number; skill: BotSkill } }
  | { type: 'host:removeBots'; payload: Record<string, never> }
  | { type: 'host:restart'; payload: Record<string, never> }
  | { type: 'player:join'; payload: { name: string } }
  | { type: 'player:rejoin'; payload: { token: string } }
  | { type: 'player:answer'; payload: { questionIndex: number; choice: number } }
  | { type: 'ping'; payload: Record<string, never> }
);

export type ClientMessageType = ClientMessage['type'];

export interface ErrorInfo {
  code: string;
  message: string;
}

export type ServerMessage =
  | { type: 'ack'; requestId: string; ok: true }
  | { type: 'ack'; requestId: string; ok: false; error: ErrorInfo }
  /** Sent to a player after joining or rejoining. Store the token to rejoin later. */
  | { type: 'seat'; playerId: string; token: string }
  | { type: 'view'; view: HostView | PlayerView }
  /** The host removed this player, or the room closed. The client should stop reconnecting. */
  | { type: 'closed'; reason: 'kicked' | 'expired' }
  | { type: 'pong'; now: number };

const TYPES: Record<ClientMessageType, (p: Record<string, unknown>) => boolean> = {
  'host:claim': (p) => typeof p.hostToken === 'string' && p.hostToken.length <= 128,
  'host:start': () => true,
  'host:advance': () => true,
  'host:kick': (p) => typeof p.playerId === 'string' && p.playerId.length <= 64,
  'host:addBots': (p) =>
    Number.isInteger(p.count) && (p.count as number) >= 1 && (p.count as number) <= LIMITS.maxBots && BOT_SKILLS.includes(p.skill as BotSkill),
  'host:removeBots': () => true,
  'host:restart': () => true,
  'player:join': (p) => typeof p.name === 'string' && p.name.length <= 200,
  'player:rejoin': (p) => typeof p.token === 'string' && p.token.length <= 128,
  'player:answer': (p) => Number.isInteger(p.questionIndex) && Number.isInteger(p.choice),
  ping: () => true,
};

/** Parse and shape-check an incoming message. Returns null for anything malformed. */
export function parseClientMessage(raw: string): ClientMessage | null {
  if (raw.length > 4096) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const { type, requestId, payload = {} } = data as Record<string, unknown>;
  if (typeof type !== 'string' || !(type in TYPES)) return null;
  if (requestId !== undefined && (typeof requestId !== 'string' || requestId.length > 64)) return null;
  if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) return null;
  if (!TYPES[type as ClientMessageType](payload as Record<string, unknown>)) return null;
  return { type, requestId, payload } as ClientMessage;
}
