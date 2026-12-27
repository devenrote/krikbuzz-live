import http from 'http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { io as ioClient } from 'socket.io-client';
import WebSocket from 'ws';
import { createApp } from '../../src/app.js';
import { attachRealtime } from '../../src/ws/attachRealtime.js';
import { seedDatabase } from '../../prisma/seed.js';
import { createTestPrisma } from '../helpers/createTestPrisma.js';

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

describe('Realtime WebSocket & Socket.IO Integration Tests (/ws)', () => {
  let httpServer;
  let realtime;
  let services;
  let prisma;
  let port;
  let baseUrl;
  let wsUrl;

  beforeEach(async () => {
    prisma = createTestPrisma();
    await seedDatabase(prisma);
    const created = createApp({ prisma, simulatorIntervalMs: 60_000 });
    services = created.services;
    httpServer = http.createServer(created.app);
    realtime = attachRealtime(httpServer, {
      realtimeService: services.realtimeService,
    });

    await new Promise((resolve) => {
      httpServer.listen(0, '127.0.0.1', () => {
        port = httpServer.address().port;
        baseUrl = `http://127.0.0.1:${port}`;
        wsUrl = `ws://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(async () => {
    services.simulatorService.stopAll();
    await realtime.close();
    await new Promise((resolve) => httpServer.close(() => resolve()));
  });

  it('replays missed balls in order without duplicates on Socket.IO reconnect', async () => {
    // Emit initial 3 balls
    for (let i = 0; i < 3; i++) {
      await services.simulatorService.step('demo');
    }

    // Client connects with since=0 -> must receive 1, 2, 3
    const client1 = ioClient(baseUrl, {
      path: '/ws',
      transports: ['websocket'],
      query: { matchId: 'demo', since: '0' },
    });

    const received1 = [];
    client1.on('ball', (b) => received1.push(b));

    await wait(250);
    expect(received1.map((b) => b.seq)).toEqual([1, 2, 3]);
    expect(received1[0]).toMatchObject({
      type: 'ball',
      seq: 1,
      matchId: 'demo',
    });
    expect(typeof received1[0].runs).toBe('number');
    expect(typeof received1[0].wicket).toBe('boolean');
    expect(typeof received1[0].commentary).toBe('string');

    // Disconnect client at seq=3
    client1.disconnect();
    await wait(100);

    // Balls 4, 5, 6 occur while client is offline
    for (let i = 0; i < 3; i++) {
      await services.simulatorService.step('demo');
    }

    // Reconnect with since=3 -> must recover 4, 5, 6 and receive live 7, 8 in order
    const client2 = ioClient(baseUrl, {
      path: '/ws',
      transports: ['websocket'],
      query: { matchId: 'demo', since: '3' },
    });
    const received2 = [];
    client2.on('ball', (b) => received2.push(b.seq));

    await wait(200);
    await services.simulatorService.step('demo');
    await services.simulatorService.step('demo');
    await wait(200);

    expect(received2).toEqual([4, 5, 6, 7, 8]);
    client2.disconnect();
  });

  it('supports raw RFC6455 WebSocket clients connecting to /ws?matchId=demo&since=X', async () => {
    for (let i = 0; i < 4; i++) {
      await services.simulatorService.step('demo');
    }

    const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=1`);
    const seqs = [];

    await new Promise((resolve) => {
      ws.on('message', (data) => {
        const msg = JSON.parse(data.toString());
        if (msg.type === 'ball') {
          seqs.push(msg.seq);
          if (seqs.length === 4) resolve();
        }
      });

      ws.on('open', async () => {
        await wait(100);
        await services.simulatorService.step('demo');
      });
    });

    expect(seqs).toEqual([2, 3, 4, 5]);
    ws.close();
  });

  it('buffers live events occurring during replay and flushes without gaps or duplicates', async () => {
    for (let i = 0; i < 5; i++) {
      await services.simulatorService.step('demo');
    }

    // Delay DB query slightly to simulate slow replay while live balls arrive
    const origFindMany = prisma.ball.findMany.bind(prisma.ball);
    prisma.ball.findMany = async (args) => {
      await wait(120);
      return origFindMany(args);
    };

    const received = [];
    const subPromise = services.realtimeService.subscribeWithReplay({
      matchId: 'demo',
      since: 0,
      transport: 'ws',
      send: (eventName, payload) => {
        if (eventName === 'ball') received.push(payload.seq);
      },
    });

    // Emit live balls 6 and 7 while replay query is in-flight
    await wait(30);
    await services.simulatorService.step('demo');
    await services.simulatorService.step('demo');

    const cleanup = await subPromise;
    // Emit ball 8 after transitioning to live mode
    await services.simulatorService.step('demo');

    expect(received).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    cleanup();
    prisma.ball.findMany = origFindMany;
  });

  it('delivers live balls cleanly to 50 simultaneous WebSocket clients', async () => {
    const CLIENT_COUNT = 50;
    const sockets = [];
    const results = new Array(CLIENT_COUNT).fill(0).map(() => []);

    await Promise.all(
      results.map(
        (bucket) =>
          new Promise((resolve, reject) => {
            const ws = new WebSocket(`${wsUrl}/ws?matchId=demo&since=0`);
            sockets.push(ws);
            ws.on('message', (raw) => {
              const msg = JSON.parse(raw.toString());
              if (msg.type === 'ball') bucket.push(msg.seq);
            });
            ws.on('open', resolve);
            ws.on('error', reject);
          })
      )
    );

    await wait(150);
    expect(services.realtimeService.getConnectedCount('demo')).toBe(CLIENT_COUNT);

    const start = Date.now();
    await services.simulatorService.step('demo');
    await services.simulatorService.step('demo');
    await wait(300);
    const elapsed = Date.now() - start;

    expect(elapsed).toBeLessThan(1000);
    for (let i = 0; i < CLIENT_COUNT; i++) {
      expect(results[i]).toEqual([1, 2]);
    }

    for (const ws of sockets) ws.close();
  });
});
