import { AppError } from '../middleware/errorHandler.js';
import { computeInningsStats, formatOvers } from '../utils/cricket.js';

export function createMatchService({ prisma, realtimeService }) {
  async function getActiveInningsAndBalls(match) {
    const innings = await prisma.innings.findFirst({
      where: {
        matchId: match.id,
        seriesNumber: match.currentSeries,
        inningsNumber: match.currentInningsNumber,
      },
    });

    if (!innings) {
      return { innings: null, balls: [] };
    }

    const balls = await prisma.ball.findMany({
      where: { inningsId: innings.id },
      orderBy: { seq: 'asc' },
    });

    return { innings, balls };
  }

  return {
    async listMatches() {
      const matches = await prisma.match.findMany({
        orderBy: { createdAt: 'asc' },
      });

      const results = await Promise.all(
        matches.map(async (match) => {
          const { innings, balls } = await getActiveInningsAndBalls(match);
          const stats = innings ? computeInningsStats(innings, balls, match.totalOvers) : null;

          const firstInnings = await prisma.innings.findFirst({
            where: {
              matchId: match.id,
              seriesNumber: match.currentSeries,
              inningsNumber: 1,
            },
          });

          return {
            id: match.id,
            title: match.title,
            venue: match.venue,
            format: match.format,
            status: match.status,
            totalOvers: match.totalOvers,
            currentSeries: match.currentSeries,
            currentInningsNumber: match.currentInningsNumber,
            lastSeq: match.lastSeq,
            targetScore: match.targetScore,
            resultSummary: match.resultSummary,
            simulatorRunning: match.simulatorRunning,
            teamA: {
              name: match.teamAName,
              short: match.teamAShort,
              color: match.teamAColor,
            },
            teamB: {
              name: match.teamBName,
              short: match.teamBShort,
              color: match.teamBColor,
            },
            firstInningsSummary: firstInnings
              ? {
                  battingShort: firstInnings.battingShort,
                  score: `${firstInnings.runs}/${firstInnings.wickets}`,
                  overs: formatOvers(firstInnings.legalBalls),
                }
              : null,
            liveScore: stats
              ? {
                  battingTeam: innings.battingTeam,
                  battingShort: innings.battingShort,
                  bowlingShort: innings.bowlingShort,
                  score: stats.score,
                  runs: stats.runs,
                  wickets: stats.wickets,
                  overs: stats.overs,
                  runRate: stats.runRate,
                  recentBalls: stats.recentBalls.slice(-6),
                }
              : null,
          };
        })
      );

      return results;
    },

    async getMatchDetail(matchId) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const { innings, balls } = await getActiveInningsAndBalls(match);
      const seriesInnings = await prisma.innings.findMany({
        where: { matchId, seriesNumber: match.currentSeries },
        orderBy: { inningsNumber: 'asc' },
      });

      const stats = innings ? computeInningsStats(innings, balls, match.totalOvers) : null;

      return {
        id: match.id,
        title: match.title,
        venue: match.venue,
        format: match.format,
        status: match.status,
        totalOvers: match.totalOvers,
        currentSeries: match.currentSeries,
        currentInningsNumber: match.currentInningsNumber,
        lastSeq: match.lastSeq,
        targetScore: match.targetScore,
        resultSummary: match.resultSummary,
        simulatorRunning: match.simulatorRunning,
        teamA: {
          name: match.teamAName,
          short: match.teamAShort,
          color: match.teamAColor,
        },
        teamB: {
          name: match.teamBName,
          short: match.teamBShort,
          color: match.teamBColor,
        },
        inningsList: seriesInnings.map((inn) => ({
          id: inn.id,
          inningsNumber: inn.inningsNumber,
          battingTeam: inn.battingTeam,
          battingShort: inn.battingShort,
          bowlingTeam: inn.bowlingTeam,
          bowlingShort: inn.bowlingShort,
          runs: inn.runs,
          wickets: inn.wickets,
          overs: formatOvers(inn.legalBalls),
          extras: inn.extras,
          targetScore: inn.targetScore,
          isCompleted: inn.isCompleted,
        })),
        activeInnings: innings
          ? {
              id: innings.id,
              inningsNumber: innings.inningsNumber,
              battingTeam: innings.battingTeam,
              battingShort: innings.battingShort,
              bowlingTeam: innings.bowlingTeam,
              bowlingShort: innings.bowlingShort,
              isCompleted: innings.isCompleted,
              ...stats,
            }
          : null,
        connectedClients: realtimeService ? realtimeService.getConnectedCount(matchId) : 0,
      };
    },

    async getBallsSince(matchId, since = 0) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const sinceSeq = Number.isFinite(Number(since)) && Number(since) >= 0 ? Math.floor(Number(since)) : 0;

      const balls = await prisma.ball.findMany({
        where: {
          matchId,
          seq: { gt: sinceSeq },
        },
        orderBy: { seq: 'asc' },
      });

      return balls.map((ball) => ({
        type: 'ball',
        seq: ball.seq,
        matchId: ball.matchId,
        inningsId: ball.inningsId,
        overNumber: ball.overNumber,
        ballInOver: ball.ballInOver,
        runs: ball.runs,
        batterRuns: ball.batterRuns,
        extras: ball.extras,
        extraType: ball.extraType,
        isLegal: ball.isLegal,
        wicket: ball.wicket,
        dismissalType: ball.dismissalType,
        batsmanName: ball.batsmanName,
        nonStrikerName: ball.nonStrikerName,
        bowlerName: ball.bowlerName,
        commentary: ball.commentary || '',
        createdAt: ball.createdAt,
      }));
    },

    async buildMatchFacts(matchId) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const { innings, balls } = await getActiveInningsAndBalls(match);
      if (!innings) {
        return {
          matchId,
          title: match.title,
          status: match.status,
          totalBalls: 0,
        };
      }

      const stats = computeInningsStats(innings, balls, match.totalOvers);
      const firstInnings = await prisma.innings.findFirst({
        where: { matchId, seriesNumber: match.currentSeries, inningsNumber: 1 },
      });

      return {
        matchId,
        title: match.title,
        venue: match.venue,
        format: match.format,
        status: match.status,
        inningsNumber: innings.inningsNumber,
        battingTeam: innings.battingTeam,
        battingShort: innings.battingShort,
        bowlingTeam: innings.bowlingTeam,
        bowlingShort: innings.bowlingShort,
        totalBalls: balls.length,
        score: stats.score,
        runs: stats.runs,
        wickets: stats.wickets,
        overs: stats.overs,
        runRate: stats.runRate,
        targetScore: stats.targetScore,
        runsRequired: stats.runsRequired,
        ballsRemaining: stats.ballsRemaining,
        requiredRunRate: stats.requiredRunRate,
        extras: stats.extras,
        boundaries: stats.boundaries,
        partnership: stats.partnership,
        currentBatsmen: stats.currentBatsmen,
        currentBowler: stats.currentBowler,
        topScorer: stats.topScorer,
        topWicketTaker: stats.topWicketTaker,
        boundaryLeader: stats.boundaryLeader,
        lastCompletedOver: stats.lastCompletedOver,
        battingCard: stats.battingCard,
        bowlingCard: stats.bowlingCard,
        firstInningsScore: firstInnings
          ? `${firstInnings.battingShort} ${firstInnings.runs}/${firstInnings.wickets} (${formatOvers(firstInnings.legalBalls)} ov)`
          : null,
        resultSummary: match.resultSummary,
      };
    },

    async getAdminStats(matchId) {
      const match = await prisma.match.findUnique({ where: { id: matchId } });
      if (!match) {
        throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
      }

      const [totalBalls, totalWickets, totalBoundaries, totalPredictions, totalChatMessages, totalUsers] =
        await Promise.all([
          prisma.ball.count({ where: { matchId } }),
          prisma.ball.count({ where: { matchId, wicket: true } }),
          prisma.ball.count({ where: { matchId, batterRuns: { in: [4, 6] } } }),
          prisma.prediction.count({ where: { matchId } }),
          prisma.chatMessage.count({ where: { matchId } }),
          prisma.user.count(),
        ]);

      return {
        matchId,
        status: match.status,
        currentSeries: match.currentSeries,
        currentInningsNumber: match.currentInningsNumber,
        lastSeq: match.lastSeq,
        simulatorRunning: match.simulatorRunning,
        totalBalls,
        totalWickets,
        totalBoundaries,
        totalPredictions,
        totalChatMessages,
        totalUsers,
        connectedClients: realtimeService ? realtimeService.getConnectedCount(matchId) : 0,
        roomBreakdown: realtimeService ? realtimeService.getRoomBreakdown() : {},
      };
    },
  };
}
