import { io } from 'socket.io-client';

const WS_BASE_URL = (import.meta.env.VITE_WS_URL || import.meta.env.VITE_API_URL || '').replace(
  /\/$/,
  ''
);

/**
 * Connects to the backend Socket.IO server on `/ws` with `matchId` and `since`.
 * Automatically keeps `socket.io.opts.query.since` synchronized with the latest
 * received sequence number so any reconnect triggers gapless server replay.
 */
export function createMatchSocket({ matchId = 'demo', since = 0 }) {
  const target = WS_BASE_URL || window.location.origin;
  const socket = io(target, {
    path: '/ws',
    transports: ['websocket', 'polling'],
    query: {
      matchId,
      since: String(since),
    },
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 800,
    reconnectionDelayMax: 5000,
  });

  return {
    socket,
    updateSince(seq) {
      if (socket.io?.opts?.query) {
        socket.io.opts.query.since = String(seq);
      }
    },
    disconnect() {
      socket.disconnect();
    },
  };
}
