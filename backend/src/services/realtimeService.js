/**
 * Realtime broadcast & gapless reconnection manager.
 *
 * Works identically for BOTH Socket.IO sockets and raw RFC6455 `ws` sockets
 * connected to `/ws?matchId=<id>&since=<seq>`.
 *
 * Also exposes a pluggable `setExternalPublisher` hook so multi-instance
 * deployments can attach a Redis Pub/Sub adapter without changing services.
 */
export function createRealtimeService({ prisma }) {
  // Map<matchId, Set<ClientHandle>>
  const rooms = new Map();
  let clientIdCounter = 0;
  let externalPublisher = null;

  function getRoom(matchId) {
    if (!rooms.has(matchId)) {
      rooms.set(matchId, new Set());
    }
    return rooms.get(matchId);
  }

  function safeSend(client, eventName, payload) {
    try {
      client.send(eventName, payload);
    } catch {
      // Transport closed mid-send; detach cleanly.
      detachClient(client);
    }
  }

  function detachClient(client) {
    if (!client) return;
    const room = rooms.get(client.matchId);
    if (room) {
      room.delete(client);
      if (room.size === 0) {
        rooms.delete(client.matchId);
      }
    }
    client.status = 'closed';
  }

  /**
   * Exact 6-step reconnection protocol:
   * 1. Register client in match room in `replaying` state with an empty buffer.
   * 2. Fetch persisted balls where matchId = id AND seq > since ordered ASC.
   * 3. Send missed balls in strictly ascending seq order.
   * 4. Buffer any live events that arrive while step 2 runs.
   * 5. Drain buffered events sorted ASC, deduplicating seq <= lastSentSeq.
   * 6. Switch client to `live` mode for ongoing gapless broadcasting.
   */
  async function subscribeWithReplay({ matchId, since = 0, send, transport = 'socketio' }) {
    const parsedSince = Number.isFinite(Number(since)) && Number(since) >= 0 ? Math.floor(Number(since)) : 0;

    const client = {
      id: `c_${++clientIdCounter}`,
      matchId,
      transport,
      status: 'replaying',
      lastSentSeq: parsedSince,
      buffer: [],
      send,
    };

    getRoom(matchId).add(client);

    try {
      const missedBalls = await prisma.ball.findMany({
        where: {
          matchId,
          seq: { gt: parsedSince },
        },
        orderBy: { seq: 'asc' },
      });

      if (client.status === 'closed') {
        return () => detachClient(client);
      }

      for (const ball of missedBalls) {
        const event = formatBallEvent(ball);
        if (event.seq > client.lastSentSeq) {
          client.lastSentSeq = event.seq;
          safeSend(client, 'ball', event);
        }
      }

      // Synchronously drain buffer and transition to live mode (atomic on JS event loop).
      while (client.buffer.length > 0 && client.status !== 'closed') {
        const pending = client.buffer.splice(0, client.buffer.length);
        pending.sort((a, b) => a.seq - b.seq);
        for (const event of pending) {
          if (event.seq > client.lastSentSeq) {
            client.lastSentSeq = event.seq;
            safeSend(client, 'ball', event);
          }
        }
      }

      if (client.status !== 'closed') {
        client.status = 'live';
      }
    } catch (err) {
      // Transition out of replaying so client still receives future live broadcasts
      if (client.status !== 'closed') {
        client.status = 'live';
      }
      if (process.env.NODE_ENV !== 'test') {
        console.error('[Realtime] Replay error:', err);
      }
    }

    return () => detachClient(client);
  }

  function broadcastBall(matchId, ballEvent, { fromExternal = false } = {}) {
    const room = rooms.get(matchId);
    if (room) {
      for (const client of Array.from(room)) {
        if (client.status === 'closed') continue;
        if (client.status === 'replaying') {
          client.buffer.push(ballEvent);
        } else if (ballEvent.seq > client.lastSentSeq) {
          client.lastSentSeq = ballEvent.seq;
          safeSend(client, 'ball', ballEvent);
        }
      }
    }

    if (!fromExternal && externalPublisher) {
      Promise.resolve(externalPublisher('ball', matchId, ballEvent)).catch(() => {});
    }
  }

  function broadcastEvent(matchId, eventName, payload, { fromExternal = false } = {}) {
    const room = rooms.get(matchId);
    if (room) {
      for (const client of Array.from(room)) {
        if (client.status === 'closed') continue;
        safeSend(client, eventName, payload);
      }
    }

    if (!fromExternal && externalPublisher) {
      Promise.resolve(externalPublisher(eventName, matchId, payload)).catch(() => {});
    }
  }

  function getConnectedCount(matchId) {
    if (matchId) {
      return rooms.get(matchId)?.size || 0;
    }
    let total = 0;
    for (const room of rooms.values()) {
      total += room.size;
    }
    return total;
  }

  function getRoomBreakdown() {
    const breakdown = {};
    for (const [matchId, room] of rooms.entries()) {
      let socketio = 0;
      let ws = 0;
      for (const client of room) {
        if (client.transport === 'ws') ws += 1;
        else socketio += 1;
      }
      breakdown[matchId] = { total: room.size, socketio, ws };
    }
    return breakdown;
  }

  return {
    subscribeWithReplay,
    broadcastBall,
    broadcastEvent,
    getConnectedCount,
    getRoomBreakdown,
    setExternalPublisher(fn) {
      externalPublisher = fn;
    },
    formatBallEvent,
  };
}

export function formatBallEvent(ball, extra = {}) {
  return {
    type: 'ball',
    seq: ball.seq,
    matchId: ball.matchId,
    inningsId: ball.inningsId,
    overNumber: ball.overNumber,
    ballInOver: ball.ballInOver,
    runs: ball.runs,
    batterRuns: ball.batterRuns ?? ball.runs,
    extras: ball.extras ?? 0,
    extraType: ball.extraType ?? 'NONE',
    isLegal: ball.isLegal ?? true,
    wicket: Boolean(ball.wicket),
    dismissalType: ball.dismissalType ?? null,
    batsmanName: ball.batsmanName,
    nonStrikerName: ball.nonStrikerName,
    bowlerName: ball.bowlerName,
    commentary: ball.commentary || '',
    timestamp: ball.createdAt instanceof Date ? ball.createdAt.toISOString() : ball.createdAt,
    ...extra,
  };
}
