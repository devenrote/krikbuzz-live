import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { createAuthService } from './services/authService.js';
import { createRealtimeService } from './services/realtimeService.js';
import { createLeaderboardService } from './services/leaderboardService.js';
import { createPredictionService } from './services/predictionService.js';
import { createAIService } from './services/aiService.js';
import { createChatService } from './services/chatService.js';
import { createMatchService } from './services/matchService.js';
import { createSimulatorService } from './services/simulatorService.js';
import { createAuthController } from './controllers/authController.js';
import { createMatchController } from './controllers/matchController.js';
import { createPredictionController } from './controllers/predictionController.js';
import { createChatController } from './controllers/chatController.js';
import { createAIController } from './controllers/aiController.js';
import { createAdminController } from './controllers/adminController.js';
import { createHealthRouter } from './routes/healthRoutes.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createMatchRouter } from './routes/matchRoutes.js';
import { createUserRateLimiter } from './middleware/rateLimiter.js';

export function createApp({ prisma, simulatorIntervalMs = env.simulatorIntervalMs } = {}) {
  const app = express();

  // Security, CORS, parsing, logging
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (env.clientOrigins.includes(origin) || env.nodeEnv !== 'production') {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  // Instantiate services
  const realtimeService = createRealtimeService({ prisma });
  const authService = createAuthService({ prisma });
  const leaderboardService = createLeaderboardService({ prisma });
  const predictionService = createPredictionService({
    prisma,
    realtimeService,
    leaderboardService,
  });
  const aiService = createAIService({ prisma, realtimeService });
  const chatService = createChatService({ prisma, aiService, realtimeService });
  const matchService = createMatchService({ prisma, realtimeService });
  const simulatorService = createSimulatorService({
    prisma,
    realtimeService,
    aiService,
    predictionService,
    intervalMs: simulatorIntervalMs,
  });

  // Instantiate controllers
  const authController = createAuthController({ authService });
  const matchController = createMatchController({ matchService });
  const predictionController = createPredictionController({
    predictionService,
    leaderboardService,
  });
  const chatController = createChatController({ chatService });
  const aiController = createAIController({ matchService, aiService });
  const adminController = createAdminController({ simulatorService, matchService });

  const chatRateLimiter = createUserRateLimiter();

  // Mount required API routes
  app.use('/api/health', createHealthRouter());
  app.use('/api/auth', createAuthRouter({ authController }));
  app.use(
    '/api/matches',
    createMatchRouter({
      matchController,
      predictionController,
      chatController,
      aiController,
      adminController,
      chatRateLimiter,
    })
  );

  // Root welcome endpoint
  app.get('/', (_req, res) => {
    res.json({
      name: 'Krikbuzz Live API',
      status: 'ok',
      websocket: '/ws?matchId=demo&since=0',
      health: '/api/health',
    });
  });

  app.use(notFoundHandler);
  app.use(errorHandler);

  return {
    app,
    services: {
      realtimeService,
      authService,
      leaderboardService,
      predictionService,
      aiService,
      chatService,
      matchService,
      simulatorService,
    },
    chatRateLimiter,
  };
}
