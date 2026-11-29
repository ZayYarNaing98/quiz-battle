import type { ErrorInfo, HostView, PlayerView, ServerMessage } from '@quiz/engine';
import { useCallback, useEffect, useRef, useState } from 'react';

export type ConnectionState = 'connecting' | 'open' | 'reconnecting' | 'closed';

export type Ack = { ok: true } | { ok: false; error: ErrorInfo };

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_BACKOFF_MS = 10_000;

interface Options {
  /** Runs on every (re)connect before anything else, e.g. to claim the host seat or rejoin. */
  onOpen: (request: (type: string, payload?: object) => Promise<Ack>) => void;
  onMessage?: (msg: ServerMessage) => void;
}

/**
 * One WebSocket to a room, reconnecting with backoff until the room closes.
 * Exposes the latest view and a request() that resolves with the server's ack.
 */
export function useRoom<V extends HostView | PlayerView>(pin: string, options: Options) {
  const [view, setView] = useState<V | null>(null);
  const [state, setState] = useState<ConnectionState>('connecting');
  const [closedReason, setClosedReason] = useState<'kicked' | 'expired' | null>(null);
  /** serverTime − localTime, to show countdowns against the server's clock. */
  const [clockOffset, setClockOffset] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const pending = useRef(new Map<string, (ack: Ack) => void>());
  const optionsRef = useRef(options);
  optionsRef.current = options;
  const nextId = useRef(0);
  const retry = useRef<() => void>(() => {});

  const request = useCallback((type: string, payload: object = {}): Promise<Ack> => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      return Promise.resolve({ ok: false, error: { code: 'OFFLINE', message: 'Not connected. Reconnecting…' } });
    }
    const requestId = `r${nextId.current++}`;
    return new Promise<Ack>((resolve) => {
      const timer = setTimeout(() => {
        pending.current.delete(requestId);
        resolve({ ok: false, error: { code: 'TIMEOUT', message: 'The server did not answer. Check the screen before trying again.' } });
      }, REQUEST_TIMEOUT_MS);
      pending.current.set(requestId, (ack) => {
        clearTimeout(timer);
        resolve(ack);
      });
      ws.send(JSON.stringify({ type, requestId, payload }));
    });
  }, []);

  useEffect(() => {
    let stopped = false;
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = () => {
      clearTimeout(timer);
      if (stopped) return;
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${location.host}/api/rooms/${pin}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        attempt = 0;
        setState('open');
        optionsRef.current.onOpen(request);
      };
      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        if (msg.type === 'ack') {
          pending.current.get(msg.requestId)?.(msg.ok ? { ok: true } : { ok: false, error: msg.error });
          pending.current.delete(msg.requestId);
        } else if (msg.type === 'view') {
          setClockOffset(msg.view.now - Date.now());
          setView(msg.view as V);
        } else if (msg.type === 'closed') {
          stopped = true;
          setClosedReason(msg.reason);
          setState('closed');
        }
        optionsRef.current.onMessage?.(msg);
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
        for (const resolve of pending.current.values()) resolve({ ok: false, error: { code: 'OFFLINE', message: 'Connection lost.' } });
        pending.current.clear();
        if (stopped) return;
        setState('reconnecting');
        const delay = Math.min(1000 * 2 ** attempt++, MAX_BACKOFF_MS);
        timer = setTimeout(connect, delay);
      };
    };

    retry.current = () => {
      attempt = 0;
      if (!wsRef.current) connect();
    };
    connect();

    // Reconnect straight away when the phone wakes up or comes back online.
    const wake = () => {
      if (document.visibilityState === 'visible') retry.current();
    };
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);

    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [pin, request]);

  return { view, state, closedReason, clockOffset, request, reconnectNow: () => retry.current() };
}

export function useNow(intervalMs = 100): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}
