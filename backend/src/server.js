import http from 'http';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';
import { attachRealtime } from './ws/attachRealtime.js';
import { seedDatabase } from '../prisma/seed.js';

async function bootstrap() {
  // Ensure required seed data (admin user & always-live "demo" match) exists
  await seedDatabase(prisma);

  const { app, services } = createApp({ prisma });
  const httpServer = http.createServer(app);
  const realtime = attachRealtime(httpServer, {
    realtimeService: services.realtimeService,
  });

  httpServer.listen(env.port, () => {
    console.log(`Krikbuzz Live backend listening on http://localhost:${env.port}`);
    console.log(`Realtime WebSocket/Socket.IO endpoint: /ws?matchId=${env.demoMatchId}&since=0`);
    console.log(`Gemini AI configured: ${env.geminiApiKey ? 'YES' : 'NO (deterministic fallback active)'}`);
  });

  if (env.autoStartSimulator) {
    try {
      const state = await services.simulatorService.start(env.demoMatchId, env.simulatorIntervalMs);
      console.log(
        `Demo simulator started for match "${env.demoMatchId}" (every ${state.intervalMs}ms).`
      );
    } catch (err) {
      console.error('Failed to auto-start simulator:', err.message);
    }
  }

  const shutdown = async (signal) => {
    console.log(`\nReceived ${signal}. Shutting down gracefully...`);
    services.simulatorService.stopAll();
    await realtime.close();
    httpServer.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
