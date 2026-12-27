import { DEMO_SERIES_COOLDOWN_MS, DISMISSAL_TYPES } from '../config/constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { buildFallbackCommentary } from '../utils/commentary.js';
import {
  computeInningsStats,
  deriveActivePlayers,
  getCurrentOverNumber,
} from '../utils/cricket.js';
import { formatBallEvent } from './realtimeService.js';

function pickRealisticOutcome(random = Math.random) {
  const r = random();
  if (r < 0.28) return { batterRuns: 0, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.56) return { batterRuns: 1, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.68) return { batterRuns: 2, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.70) return { batterRuns: 3, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.82) return { batterRuns: 4, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.89) return { batterRuns: 6, extras: 0, extraType: 'NONE', isLegal: true, wicket: false };
  if (r < 0.945) {
    const dismissalType = DISMISSAL_TYPES[Math.floor(random() * DISMISSAL_TYPES.length)];
    return {
      batterRuns: 0,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      wicket: true,
      dismissalType,
    };
  }
  if (r < 0.975) {
    return { batterRuns: 0, extras: 1, extraType: 'WIDE', isLegal: false, wicket: false };
  }
  const nbBatterRuns = random() < 0.35 ? 4 : random() < 0.55 ? 1 : 0;
  return {
    batterRuns: nbBatterRuns,
    extras: 1,
    extraType: 'NO_BALL',
    isLegal: false,
    wicket: false,
  };
}

export function createSimulatorService({
  prisma,
  realtimeService,
  aiService,
  predictionService,
  intervalMs = 3000,
}) {
  // Singleton loop registry: prevents duplicate intervals per match
  const loops = new Map();
  // Serializes ball generation per match so concurrent triggers never race
  const queues = new Map();
  const cooldownUntil = new Map();

  function enqueue(matchId, task) {
    const prev = queues.get(matchId) || Promise.resolve();
    const next = prev.then(task, task);
    queues.set(
      matchId,
      next.finally(() => {
        if (queues.get(matchId) === next) {
          queues.delete(matchId);
        }
      })
    );
    return next;
  }

  async function ensureMatchAndInnings(matchId) {
    const match = await prisma.match.findUnique({ where: { id: matchId } });
    if (!match) {
      throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
    }

    let innings = await prisma.innings.findFirst({
      where: {
        matchId,
        seriesNumber: match.currentSeries,
        inningsNumber: match.currentInningsNumber,
      },
    });

    if (!innings) {
      innings = await prisma.innings.create({
        data: {
          matchId,
          seriesNumber: match.currentSeries,
          inningsNumber: match.currentInningsNumber,
          battingTeam: match.currentInningsNumber === 1 ? match.teamAName : match.teamBName,
          battingShort: match.currentInningsNumber === 1 ? match.teamAShort : match.teamBShort,
          bowlingTeam: match.currentInningsNumber === 1 ? match.teamBName : match.teamAName,
          bowlingShort: match.currentInningsNumber === 1 ? match.teamBShort : match.teamAShort,
          targetScore: match.targetScore,
        },
      });
    }

    return { match, innings };
  }

  async function startFreshSeries(match) {
    const nextSeries = match.currentSeries + 1;
    // Flip batting order each new series for variety
    const teamABatsFirst = nextSeries % 2 === 1;
    const battingTeam = teamABatsFirst ? match.teamAName : match.teamBName;
    const battingShort = teamABatsFirst ? match.teamAShort : match.teamBShort;
    const bowlingTeam = teamABatsFirst ? match.teamBName : match.teamAName;
    const bowlingShort = teamABatsFirst ? match.teamBShort : match.teamAShort;

    await prisma.$transaction(async (tx) => {
      await tx.match.update({
        where: { id: match.id },
        data: {
          currentSeries: nextSeries,
          currentInningsNumber: 1,
          status: 'LIVE',
          targetScore: null,
          resultSummary: null,
        },
      });

      await tx.innings.create({
        data: {
          matchId: match.id,
          seriesNumber: nextSeries,
          inningsNumber: 1,
          battingTeam,
          battingShort,
          bowlingTeam,
          bowlingShort,
          runs: 0,
          wickets: 0,
          legalBalls: 0,
          extras: 0,
          isCompleted: false,
        },
      });
    });

    if (realtimeService) {
      realtimeService.broadcastEvent(match.id, 'match_state', {
        type: 'match_state',
        matchId: match.id,
        status: 'LIVE',
        currentSeries: nextSeries,
        currentInningsNumber: 1,
        message: `New match started: ${battingTeam} batting first!`,
      });
    }
  }

  async function generateBallInternal(matchId, forcedOutcome = null) {
    const { match, innings } = await ensureMatchAndInnings(matchId);

    // If match finished, pause briefly then roll into next continuous demo series
    if (match.status === 'COMPLETED') {
      const resumeAt = cooldownUntil.get(matchId) || 0;
      if (Date.now() < resumeAt && !forcedOutcome) {
        return { skipped: true, reason: 'cooldown', matchStatus: match.status };
      }
      await startFreshSeries(match);
      cooldownUntil.delete(matchId);
      return generateBallInternal(matchId, forcedOutcome);
    }

    const existingBalls = await prisma.ball.findMany({
      where: { inningsId: innings.id },
      orderBy: { seq: 'asc' },
    });

    const { striker, nonStriker, bowler } = deriveActivePlayers(innings, existingBalls);
    const outcome = forcedOutcome || pickRealisticOutcome();
    const totalRuns = outcome.batterRuns + outcome.extras;
    const overNumber = getCurrentOverNumber(innings.legalBalls);
    const nextLegalBalls = innings.legalBalls + (outcome.isLegal ? 1 : 0);
    const ballInOver = outcome.isLegal ? ((innings.legalBalls % 6) + 1) : (innings.legalBalls % 6);
    const nextRuns = innings.runs + totalRuns;
    const nextWickets = innings.wickets + (outcome.wicket ? 1 : 0);
    const nextExtras = innings.extras + outcome.extras;

    const maxLegalBalls = match.totalOvers * 6;
    const chasedTarget = Boolean(innings.targetScore && nextRuns >= innings.targetScore);
    const allOut = nextWickets >= 10;
    const oversFinished = nextLegalBalls >= maxLegalBalls;
    const inningsCompleted = chasedTarget || allOut || oversFinished;
    const overCompleted = outcome.isLegal && nextLegalBalls % 6 === 0;

    // Atomic transaction guarantees strictly increasing seq and consistent innings counters
    const { savedBall, updatedInnings, updatedMatch, transitionEvent } =
      await prisma.$transaction(async (tx) => {
        const matchWithSeq = await tx.match.update({
          where: { id: matchId },
          data: { lastSeq: { increment: 1 } },
        });

        const seq = matchWithSeq.lastSeq;
        const initialCommentary = buildFallbackCommentary({
          seq,
          batsmanName: striker,
          bowlerName: bowler,
          runs: totalRuns,
          batterRuns: outcome.batterRuns,
          extras: outcome.extras,
          extraType: outcome.extraType,
          wicket: outcome.wicket,
          dismissalType: outcome.dismissalType || null,
        });

        const ball = await tx.ball.create({
          data: {
            matchId,
            inningsId: innings.id,
            seq,
            overNumber,
            ballInOver,
            runs: totalRuns,
            batterRuns: outcome.batterRuns,
            extras: outcome.extras,
            extraType: outcome.extraType,
            isLegal: outcome.isLegal,
            wicket: outcome.wicket,
            dismissalType: outcome.dismissalType || null,
            batsmanName: striker,
            nonStrikerName: nonStriker,
            bowlerName: bowler,
            commentary: initialCommentary,
          },
        });

        const inn = await tx.innings.update({
          where: { id: innings.id },
          data: {
            runs: nextRuns,
            wickets: nextWickets,
            legalBalls: nextLegalBalls,
            extras: nextExtras,
            isCompleted: inningsCompleted,
          },
        });

        let m = matchWithSeq;
        let transition = null;

        if (inningsCompleted && innings.inningsNumber === 1) {
          const targetScore = nextRuns + 1;
          m = await tx.match.update({
            where: { id: matchId },
            data: {
              currentInningsNumber: 2,
              targetScore,
              status: 'LIVE',
            },
          });

          await tx.innings.create({
            data: {
              matchId,
              seriesNumber: match.currentSeries,
              inningsNumber: 2,
              battingTeam: innings.bowlingTeam,
              battingShort: innings.bowlingShort,
              bowlingTeam: innings.battingTeam,
              bowlingShort: innings.battingShort,
              targetScore,
              runs: 0,
              wickets: 0,
              legalBalls: 0,
              extras: 0,
              isCompleted: false,
            },
          });

          transition = {
            type: 'innings_change',
            matchId,
            completedInnings: 1,
            newInnings: 2,
            targetScore,
            message: `${innings.battingTeam} finished on ${nextRuns}/${nextWickets}. Target for ${innings.bowlingTeam}: ${targetScore}!`,
          };
        } else if (inningsCompleted && innings.inningsNumber === 2) {
          let resultSummary;
          if (chasedTarget) {
            const wicketsLeft = Math.max(1, 10 - nextWickets);
            resultSummary = `${innings.battingTeam} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}!`;
          } else if (nextRuns === innings.targetScore - 1) {
            resultSummary = 'Match Tied!';
          } else {
            const runMargin = innings.targetScore - 1 - nextRuns;
            resultSummary = `${innings.bowlingTeam} won by ${runMargin} run${runMargin === 1 ? '' : 's'}!`;
          }

          m = await tx.match.update({
            where: { id: matchId },
            data: {
              status: 'COMPLETED',
              resultSummary,
            },
          });

          cooldownUntil.set(matchId, Date.now() + DEMO_SERIES_COOLDOWN_MS);
          transition = {
            type: 'match_completed',
            matchId,
            resultSummary,
            message: resultSummary,
          };
        }

        return {
          savedBall: ball,
          updatedInnings: inn,
          updatedMatch: m,
          transitionEvent: transition,
        };
      });

    // Compute updated live scoreboard snapshot for instant UI updates
    const allInningsBalls = [...existingBalls, savedBall];
    const stats = computeInningsStats(updatedInnings, allInningsBalls, match.totalOvers);

    const ballEvent = formatBallEvent(savedBall, {
      scoreboard: {
        battingTeam: updatedInnings.battingTeam,
        battingShort: updatedInnings.battingShort,
        bowlingShort: updatedInnings.bowlingShort,
        inningsNumber: updatedInnings.inningsNumber,
        score: stats.score,
        runs: stats.runs,
        wickets: stats.wickets,
        overs: stats.overs,
        runRate: stats.runRate,
        targetScore: stats.targetScore,
        runsRequired: stats.runsRequired,
        ballsRemaining: stats.ballsRemaining,
        requiredRunRate: stats.requiredRunRate,
        currentBatsmen: stats.currentBatsmen,
        currentBowler: stats.currentBowler,
        partnership: stats.partnership,
        recentBalls: stats.recentBalls,
        currentOverNumber: stats.currentOverNumber,
        currentOverStarted: stats.currentOverStarted,
        nextOpenOver: stats.nextOpenOver,
        ballsInCurrentOver: stats.ballsInCurrentOver,
        matchStatus: updatedMatch.status,
        resultSummary: updatedMatch.resultSummary,
      },
    });

    // Broadcast IMMEDIATELY after DB commit — NEVER wait for AI commentary!
    if (realtimeService) {
      realtimeService.broadcastBall(matchId, ballEvent);
      if (transitionEvent) {
        realtimeService.broadcastEvent(matchId, 'match_state', transitionEvent);
      }
    }

    // Score predictions automatically when over or innings completes (non-fatal)
    if ((overCompleted || inningsCompleted) && predictionService) {
      try {
        await predictionService.scoreOver({
          matchId,
          inningsId: innings.id,
          overNumber,
        });
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') {
          console.error('[Simulator] Prediction scoring error:', err.message);
        }
      }
    }

    // Fire-and-forget async AI commentary generation (NEVER blocks live delivery)
    if (aiService) {
      Promise.resolve()
        .then(() => aiService.generateAndPersistCommentary(savedBall))
        .catch(() => {});

      // Fire-and-forget AI 3-highlight innings summary when an innings finishes
      if (inningsCompleted && typeof aiService.generateInningsSummary === 'function') {
        Promise.resolve()
          .then(() =>
            aiService.generateInningsSummary({
              matchId,
              innings: updatedInnings,
              stats,
            })
          )
          .catch(() => {});
      }
    }

    return { ball: ballEvent, transition: transitionEvent };
  }

  return {
    async step(matchId, forcedOutcome = null) {
      return enqueue(matchId, () => generateBallInternal(matchId, forcedOutcome));
    },

    async start(matchId, customIntervalMs = intervalMs) {
      await ensureMatchAndInnings(matchId);

      // Guard against duplicate simulator loops
      if (loops.has(matchId)) {
        return { matchId, running: true, alreadyRunning: true, intervalMs: loops.get(matchId).intervalMs };
      }

      const period = Math.max(500, Number(customIntervalMs) || intervalMs);
      const timer = setInterval(() => {
        enqueue(matchId, () => generateBallInternal(matchId)).catch((err) => {
          if (process.env.NODE_ENV !== 'test') {
            console.error(`[Simulator:${matchId}] Tick failed:`, err.message);
          }
        });
      }, period);

      if (timer.unref) timer.unref();
      loops.set(matchId, { timer, intervalMs: period, startedAt: new Date().toISOString() });

      await prisma.match.update({
        where: { id: matchId },
        data: { simulatorRunning: true },
      });

      return { matchId, running: true, alreadyRunning: false, intervalMs: period };
    },

    async stop(matchId) {
      const entry = loops.get(matchId);
      if (entry) {
        clearInterval(entry.timer);
        loops.delete(matchId);
      }

      await prisma.match
        .update({
          where: { id: matchId },
          data: { simulatorRunning: false },
        })
        .catch(() => {});

      return { matchId, running: false };
    },

    async reset(matchId) {
      return enqueue(matchId, async () => {
        const match = await prisma.match.findUnique({ where: { id: matchId } });
        if (!match) {
          throw new AppError(`Match '${matchId}' not found.`, 404, 'MATCH_NOT_FOUND');
        }
        await startFreshSeries(match);
        return { matchId, reset: true, status: 'LIVE' };
      });
    },

    isRunning(matchId) {
      return loops.has(matchId);
    },

    stopAll() {
      for (const entry of loops.values()) {
        clearInterval(entry.timer);
      }
      loops.clear();
    },
  };
}
