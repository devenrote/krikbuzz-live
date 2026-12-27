import { Router } from 'express';
import { authenticate, requireRole } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createUserRateLimiter } from '../middleware/rateLimiter.js';
import { predictionSchema } from '../controllers/predictionController.js';
import { chatSchema } from '../controllers/chatController.js';
import { askSchema } from '../controllers/aiController.js';
import { simulateSchema } from '../controllers/adminController.js';

export function createMatchRouter({
  matchController,
  predictionController,
  chatController,
  aiController,
  adminController,
  chatRateLimiter = createUserRateLimiter(),
}) {
  const router = Router();

  // Public match reads
  router.get('/', matchController.listMatches);
  router.get('/:id', matchController.getMatchDetail);
  router.get('/:id/balls', matchController.getBalls);
  router.get('/:id/leaderboard', predictionController.getLeaderboard);

  // Authenticated fan/admin actions
  router.get('/:id/predictions', authenticate, predictionController.getUserPredictions);
  router.post(
    '/:id/predictions',
    authenticate,
    validateBody(predictionSchema),
    predictionController.submitPrediction
  );

  router.get('/:id/chat', authenticate, chatController.getMessages);
  router.post(
    '/:id/chat',
    authenticate,
    chatRateLimiter,
    validateBody(chatSchema),
    chatController.postMessage
  );

  router.post('/:id/ask', authenticate, validateBody(askSchema), aiController.askMatch);

  // Admin-only endpoints (strictly enforced on backend)
  router.post(
    '/:id/simulate',
    authenticate,
    requireRole('ADMIN'),
    validateBody(simulateSchema),
    adminController.simulate
  );

  router.get(
    '/:id/admin/stats',
    authenticate,
    requireRole('ADMIN'),
    adminController.getStats
  );

  return router;
}
