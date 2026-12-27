import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';

export const simulateSchema = z.object({
  action: z.enum(['start', 'stop', 'step', 'reset']).optional(),
  intervalMs: z.number().int().min(500).max(30000).optional(),
});

export function createAdminController({ simulatorService, matchService }) {
  return {
    simulate: asyncHandler(async (req, res) => {
      const matchId = req.params.id;
      const { action, intervalMs } = req.validatedBody || {};

      if (action === 'stop') {
        const result = await simulatorService.stop(matchId);
        return res.status(200).json({ status: 'stopped', ...result });
      }

      if (action === 'reset') {
        const result = await simulatorService.reset(matchId);
        return res.status(200).json({ status: 'reset', ...result });
      }

      if (action === 'start') {
        const result = await simulatorService.start(matchId, intervalMs);
        return res.status(200).json({ status: 'running', ...result });
      }

      if (action === 'step') {
        const result = await simulatorService.step(matchId);
        return res.status(200).json({
          status: 'stepped',
          matchId,
          running: simulatorService.isRunning(matchId),
          ...result,
        });
      }

      // Default when no action provided: ensure simulator running and emit 1 ball immediately
      const startState = await simulatorService.start(matchId, intervalMs);
      const stepResult = await simulatorService.step(matchId);
      return res.status(200).json({
        status: 'running',
        matchId,
        running: startState.running,
        intervalMs: startState.intervalMs,
        ...stepResult,
      });
    }),

    getStats: asyncHandler(async (req, res) => {
      const stats = await matchService.getAdminStats(req.params.id);
      res.status(200).json({
        stats: {
          ...stats,
          simulatorLoopActive: simulatorService.isRunning(req.params.id),
        },
      });
    }),
  };
}
