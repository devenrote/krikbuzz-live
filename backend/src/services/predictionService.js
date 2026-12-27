import { AppError } from '../middleware/errorHandler.js';
import {
  bucketLabel,
  getCurrentOverNumber,
  normalizeBucketInput,
  scorePrediction,
} from '../utils/cricket.js';

export function createPredictionService({ prisma, realtimeService, leaderboardService }) {
  async function getActiveInnings(matchId) {
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
    }

    const innings = await prisma.innings.findFirst({
      where: {
        matchId,
        seriesNumber: match.currentSeries,
        inningsNumber: match.currentInningsNumber,
      },
    });

    if (!innings) {
      throw new AppError('No active innings found for this match.', 404, 'INNINGS_NOT_FOUND');
    }

    return { match, innings };
  }

  return {
    async submitPrediction({ userId, matchId, bucket, over }) {
      const normalizedBucket = normalizeBucketInput(bucket);
      if (!normalizedBucket) {
        throw new AppError(
          'Invalid prediction bucket. Allowed values: "0-5", "6-10", "11+".',
          400,
          'INVALID_BUCKET'
        );
      }

      const { match, innings } = await getActiveInnings(matchId);

      if (match.status === 'COMPLETED' || innings.isCompleted) {
        throw new AppError('Cannot submit predictions for a completed innings.', 409, 'INNINGS_COMPLETED');
      }

      const currentOver = getCurrentOverNumber(innings.legalBalls);
      const ballsInCurrentOver = await prisma.ball.count({
        where: {
          inningsId: innings.id,
          overNumber: currentOver,
        },
      });
      const currentOverStarted = ballsInCurrentOver > 0;
      const nextOpenOver = currentOverStarted ? currentOver + 1 : currentOver;

      const targetOver = over !== undefined && over !== null ? Number(over) : nextOpenOver;
      if (!Number.isInteger(targetOver) || targetOver < 1 || targetOver > match.totalOvers) {
        throw new AppError(
          `Over number must be an integer between 1 and ${match.totalOvers}.`,
          400,
          'INVALID_OVER'
        );
      }

      // Lock enforcement: once an over has started (even 1 ball/extra bowled), no predictions accepted.
      if (targetOver < currentOver || (targetOver === currentOver && currentOverStarted)) {
        throw new AppError(
          `Predictions for over ${targetOver} are locked because the over has already started.`,
          409,
          'OVER_LOCKED'
        );
      }

      // Enforce one prediction per fan per over in this innings.
      const existing = await prisma.prediction.findUnique({
        where: {
          userId_matchId_inningsId_overNumber: {
            userId,
            matchId,
            inningsId: innings.id,
            overNumber: targetOver,
          },
        },
      });

      if (existing) {
        throw new AppError(
          `You have already submitted a prediction for over ${targetOver}.`,
          409,
          'DUPLICATE_PREDICTION'
        );
      }

      const created = await prisma.prediction.create({
        data: {
          userId,
          matchId,
          inningsId: innings.id,
          overNumber: targetOver,
          predictedBucket: normalizedBucket,
          status: 'PENDING',
        },
      });

      return {
        id: created.id,
        matchId: created.matchId,
        inningsId: created.inningsId,
        over: created.overNumber,
        bucket: bucketLabel(created.predictedBucket),
        predictedBucket: created.predictedBucket,
        status: created.status,
        points: created.points,
        createdAt: created.createdAt,
      };
    },

    async getUserPredictions({ userId, matchId }) {
      const { match, innings } = await getActiveInnings(matchId);
      const currentOver = getCurrentOverNumber(innings.legalBalls);
      const currentOverBalls = await prisma.ball.count({
        where: { inningsId: innings.id, overNumber: currentOver },
      });
      const currentOverStarted = currentOverBalls > 0;
      const nextOpenOver = currentOverStarted ? currentOver + 1 : currentOver;

      const predictions = await prisma.prediction.findMany({
        where: { userId, matchId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });

      const totalPoints = predictions.reduce((sum, p) => sum + (p.points || 0), 0);
      const correctCount = predictions.filter((p) => p.status === 'CORRECT').length;

      return {
        matchId,
        inningsId: innings.id,
        inningsNumber: innings.inningsNumber,
        seriesNumber: innings.seriesNumber,
        totalOvers: match.totalOvers,
        currentOver,
        currentOverStarted,
        nextOpenOver: nextOpenOver <= match.totalOvers ? nextOpenOver : null,
        ballsInCurrentOver: innings.legalBalls % 6,
        summary: {
          totalPredictions: predictions.length,
          correctPredictions: correctCount,
          totalPoints,
        },
        predictions: predictions.map((p) => ({
          id: p.id,
          inningsId: p.inningsId,
          over: p.overNumber,
          bucket: bucketLabel(p.predictedBucket),
          predictedBucket: p.predictedBucket,
          actualRuns: p.actualRuns,
          actualBucket: p.actualBucket ? bucketLabel(p.actualBucket) : null,
          points: p.points,
          status: p.status,
          createdAt: p.createdAt,
          scoredAt: p.scoredAt,
        })),
      };
    },

    /**
     * Score all pending predictions for a completed over and push updated leaderboard.
     */
    async scoreOver({ matchId, inningsId, overNumber }) {
      const pending = await prisma.prediction.findMany({
        where: {
          matchId,
          inningsId,
          overNumber,
          status: 'PENDING',
        },
      });

      if (pending.length === 0) {
        return { scoredCount: 0, actualRuns: 0 };
      }

      const overBalls = await prisma.ball.findMany({
        where: { inningsId, overNumber },
        orderBy: { seq: 'asc' },
      });

      const actualRuns = overBalls.reduce((sum, b) => sum + b.runs, 0);
      const now = new Date();

      await Promise.all(
        pending.map((pred) => {
          const result = scorePrediction(pred.predictedBucket, actualRuns);
          return prisma.prediction.update({
            where: { id: pred.id },
            data: {
              actualRuns,
              actualBucket: result.actualBucket,
              points: result.points,
              status: result.status,
              scoredAt: now,
            },
          });
        })
      );

      if (realtimeService && leaderboardService) {
        const leaderboard = await leaderboardService.getLeaderboard(matchId);
        realtimeService.broadcastEvent(matchId, 'leaderboard', {
          type: 'leaderboard',
          matchId,
          overNumber,
          actualRuns,
          leaderboard,
        });
      }

      return { scoredCount: pending.length, actualRuns };
    },
  };
}
