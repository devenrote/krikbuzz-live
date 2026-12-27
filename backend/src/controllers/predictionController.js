import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler.js';

export const predictionSchema = z
  .object({
    bucket: z.string().optional(),
    predictedBucket: z.string().optional(),
    prediction: z.string().optional(),
    over: z.union([z.number(), z.string()]).optional(),
    overNumber: z.union([z.number(), z.string()]).optional(),
  })
  .refine((data) => Boolean(data.bucket || data.predictedBucket || data.prediction), {
    message: 'Prediction bucket is required ("0-5", "6-10", or "11+").',
  });

export function createPredictionController({ predictionService, leaderboardService }) {
  return {
    submitPrediction: asyncHandler(async (req, res) => {
      const body = req.validatedBody;
      const bucket = body.bucket || body.predictedBucket || body.prediction;
      const rawOver = body.over ?? body.overNumber;
      const over = rawOver !== undefined && rawOver !== '' ? Number(rawOver) : undefined;

      const prediction = await predictionService.submitPrediction({
        userId: req.user.id,
        matchId: req.params.id,
        bucket,
        over,
      });

      res.status(201).json({ prediction });
    }),

    getUserPredictions: asyncHandler(async (req, res) => {
      const result = await predictionService.getUserPredictions({
        userId: req.user.id,
        matchId: req.params.id,
      });
      res.status(200).json(result);
    }),

    getLeaderboard: asyncHandler(async (req, res) => {
      const leaderboard = await leaderboardService.getLeaderboard(req.params.id);
      res.status(200).json({
        matchId: req.params.id,
        leaderboard,
      });
    }),
  };
}
