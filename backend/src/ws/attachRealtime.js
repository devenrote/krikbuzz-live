import { Server } from 'socket.io';
import { WebSocketServer } from 'ws';
import { env } from '../config/env.js';

/**
 * Attaches BOTH Socket.IO and a standard RFC6455 WebSocket server on `/ws`.
 *
 * - Socket.IO clients connect with `io(url, { path: '/ws', query: { matchId: 'demo', since: 0 } })`
 * - Raw WebSocket clients connect with `new WebSocket('ws://host/ws?matchId=demo&since=0')`
 *
 * Both share the exact same gapless replay + buffer + flush pipeline in `realtimeService`.
 */
export function attachRealtime(httpServer, { realtimeService }) {
  const io = new Server(httpServer, {
    path: '/ws',
    serveClient: false,
    cors: {
      origin: env.clientOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
    transports: ['websocket', 'polling'],
  });

  const wss = new WebSocketServer({ noServer: true });

  // Wrap upgrade listeners so raw WS connections to `/ws` (without EIO=) are routed to `ws`,
  // while Socket.IO connections (with EIO=) go cleanly to Socket.IO.
  const existingUpgradeListeners = httpServer.listeners('upgrade').slice();
  httpServer.removeAllListeners('upgrade');

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const isWsPath = url.pathname === '/ws' || url.pathname === '/ws/';
      const isSocketIO = url.searchParams.has('EIO');

      if (isWsPath && !isSocketIO) {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
        return;
      }
    } catch {
      socket.destroy();
      return;
    }

    for (const listener of existingUpgradeListeners) {
      listener.call(httpServer, req, socket, head);
    }
  });

  // Socket.IO connection handler
  io.on('connection', async (socket) => {
    const matchId = String(socket.handshake.query?.matchId || env.demoMatchId);
    const sinceRaw = socket.handshake.query?.since;
    const since = sinceRaw !== undefined ? Number(sinceRaw) : 0;

    let activeCleanup = null;
    let disconnected = false;

    socket.join(matchId);

    const unsubscribe = await realtimeService.subscribeWithReplay({
      matchId,
      since,
      transport: 'socketio',
      send: (eventName, payload) => {
        socket.emit(eventName, payload);
      },
    });

    if (disconnected) {
      unsubscribe();
      return;
    }

    activeCleanup = unsubscribe;

    socket.emit('connected', {
      matchId,
      since: Number.isFinite(since) ? since : 0,
      transport: 'socketio',
    });

    // Optional manual re-subscribe (e.g., switching matches or requesting replay)
    socket.on('subscribe', async (params = {}) => {
      if (activeCleanup) activeCleanup();
      const nextMatchId = String(params.matchId || matchId);
      const nextSince = params.since !== undefined ? Number(params.since) : 0;
      socket.join(nextMatchId);
      activeCleanup = await realtimeService.subscribeWithReplay({
        matchId: nextMatchId,
        since: nextSince,
        transport: 'socketio',
        send: (eventName, payload) => socket.emit(eventName, payload),
      });
    });

    socket.on('disconnect', () => {
      disconnected = true;
      if (activeCleanup) activeCleanup();
    });
  });

  // Raw RFC6455 WebSocket connection handler
  wss.on('connection', async (ws, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = String(url.searchParams.get('matchId') || env.demoMatchId);
    const sinceRaw = url.searchParams.get('since');
    const since = sinceRaw !== null ? Number(sinceRaw) : 0;

    let closed = false;
    let cleanup = null;

    ws.on('close', () => {
      closed = true;
      if (cleanup) cleanup();
    });

    ws.on('error', () => {
      closed = true;
      if (cleanup) cleanup();
    });

    const unsubscribe = await realtimeService.subscribeWithReplay({
      matchId,
      since,
      transport: 'ws',
      send: (_eventName, payload) => {
        if (ws.readyState === 1) {
          ws.send(JSON.stringify(payload));
        }
      },
    });

    if (closed) {
      unsubscribe();
      return;
    }

    cleanup = unsubscribe;
  });

  return {
    io,
    wss,
    async close() {
      await new Promise((resolve) => wss.close(() => resolve()));
      await new Promise((resolve) => io.close(() => resolve()));
    },
  };
}
