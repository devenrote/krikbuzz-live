import { PREDICTION_BUCKETS, TEAM_SQUADS } from '../config/constants.js';

export function formatOvers(legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

export function computeRunRate(runs, legalBalls) {
  const safeBalls = Math.max(0, Number(legalBalls) || 0);
  if (safeBalls === 0) return 0;
  return Number(((Number(runs) * 6) / safeBalls).toFixed(2));
}

export function computeRequiredRunRate(targetScore, runs, legalBalls, totalOvers) {
  if (!targetScore) return null;
  const remainingRuns = Math.max(0, targetScore - runs);
  const remainingBalls = Math.max(0, totalOvers * 6 - legalBalls);
  if (remainingRuns === 0) return 0;
  if (remainingBalls === 0) return null;
  return Number(((remainingRuns * 6) / remainingBalls).toFixed(2));
}

export function getCurrentOverNumber(legalBalls) {
  return Math.floor(Math.max(0, legalBalls) / 6) + 1;
}

export function getBucketForRuns(runs) {
  const r = Number(runs) || 0;
  if (r <= 5) return 'BUCKET_0_5';
  if (r <= 10) return 'BUCKET_6_10';
  return 'BUCKET_11_PLUS';
}

export function bucketLabel(bucketKey) {
  return PREDICTION_BUCKETS[bucketKey]?.label || bucketKey;
}

export function normalizeBucketInput(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/[–—]/g, '-');
  if (cleaned === '0-5' || cleaned === 'BUCKET_0_5') return 'BUCKET_0_5';
  if (cleaned === '6-10' || cleaned === 'BUCKET_6_10') return 'BUCKET_6_10';
  if (cleaned === '11+' || cleaned === 'BUCKET_11_PLUS' || cleaned === '11 PLUS') {
    return 'BUCKET_11_PLUS';
  }
  return null;
}

export function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predIndex = PREDICTION_BUCKETS[predictedBucket]?.index;
  const actualIndex = PREDICTION_BUCKETS[actualBucket]?.index;

  if (predIndex === undefined || actualIndex === undefined) {
    return { actualBucket, points: 0, status: 'INCORRECT' };
  }

  const distance = Math.abs(predIndex - actualIndex);
  if (distance === 0) return { actualBucket, points: 10, status: 'CORRECT' };
  if (distance === 1) return { actualBucket, points: 3, status: 'ADJACENT' };
  return { actualBucket, points: 0, status: 'INCORRECT' };
}

export function formatBallBadge(ball) {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'WIDE') return ball.runs > 1 ? `Wd+${ball.runs - 1}` : 'Wd';
  if (ball.extraType === 'NO_BALL') return ball.batterRuns > 0 ? `Nb+${ball.batterRuns}` : 'Nb';
  return String(ball.runs);
}

export function getTeamSquad(teamShort) {
  return TEAM_SQUADS[teamShort] || TEAM_SQUADS.IND;
}

/**
 * Determine active striker, non-striker, and bowler strictly from persisted balls.
 */
export function deriveActivePlayers(innings, inningsBalls) {
  const battingSquad = getTeamSquad(innings.battingShort).batsmen;
  const bowlingSquad = getTeamSquad(innings.bowlingShort).bowlers;

  let striker = battingSquad[0];
  let nonStriker = battingSquad[1];
  let nextBatsmanIdx = 2;

  const sorted = [...inningsBalls].sort((a, b) => a.seq - b.seq);
  for (const ball of sorted) {
    striker = ball.batsmanName;
    nonStriker = ball.nonStrikerName;

    if (ball.wicket) {
      if (nextBatsmanIdx < battingSquad.length) {
        striker = battingSquad[nextBatsmanIdx];
        nextBatsmanIdx += 1;
      }
    } else if (ball.batterRuns % 2 === 1) {
      [striker, nonStriker] = [nonStriker, striker];
    }

    // Strike rotates at end of a completed legal over
    if (ball.isLegal && ball.ballInOver === 6) {
      [striker, nonStriker] = [nonStriker, striker];
    }
  }

  const completedOvers = Math.floor(innings.legalBalls / 6);
  const bowler = bowlingSquad[completedOvers % bowlingSquad.length];

  return { striker, nonStriker, bowler };
}

/**
 * Compute full live batting, bowling, partnership, over-by-over, and highlight analytics
 * strictly from persisted PostgreSQL ball records.
 */
export function computeInningsStats(innings, inningsBalls, totalOvers = 20) {
  const sorted = [...inningsBalls].sort((a, b) => a.seq - b.seq);
  const battingMap = new Map();
  const bowlingMap = new Map();
  const oversMap = new Map();

  let partnershipRuns = 0;
  let partnershipBalls = 0;
  let lastWicketSeq = -1;
  let totalFours = 0;
  let totalSixes = 0;
  let wides = 0;
  let noBalls = 0;

  const getBatter = (name) => {
    if (!battingMap.has(name)) {
      battingMap.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: null,
        strikeRate: 0,
      });
    }
    return battingMap.get(name);
  };

  const getBowler = (name) => {
    if (!bowlingMap.has(name)) {
      bowlingMap.set(name, {
        name,
        legalBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
      });
    }
    return bowlingMap.get(name);
  };

  for (const ball of sorted) {
    // Batting stats
    const batter = getBatter(ball.batsmanName);
    getBatter(ball.nonStrikerName);
    if (ball.extraType !== 'WIDE') {
      batter.balls += 1;
    }
    batter.runs += ball.batterRuns || 0;
    if (ball.batterRuns === 4) {
      batter.fours += 1;
      totalFours += 1;
    }
    if (ball.batterRuns === 6) {
      batter.sixes += 1;
      totalSixes += 1;
    }
    if (ball.wicket) {
      batter.isOut = true;
      batter.dismissal = ball.dismissalType
        ? `${ball.dismissalType} b ${ball.bowlerName}`
        : `b ${ball.bowlerName}`;
      lastWicketSeq = ball.seq;
    }

    // Bowling stats
    const bowler = getBowler(ball.bowlerName);
    bowler.runsConceded += ball.runs;
    if (ball.isLegal) bowler.legalBalls += 1;
    if (ball.extraType === 'WIDE') {
      bowler.wides += 1;
      wides += 1;
    }
    if (ball.extraType === 'NO_BALL') {
      bowler.noBalls += 1;
      noBalls += 1;
    }
    if (ball.wicket && ball.dismissalType !== 'Run Out') {
      bowler.wickets += 1;
    }

    // Over breakdown
    if (!oversMap.has(ball.overNumber)) {
      oversMap.set(ball.overNumber, {
        overNumber: ball.overNumber,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        extras: 0,
        bowler: ball.bowlerName,
        balls: [],
      });
    }
    const overEntry = oversMap.get(ball.overNumber);
    overEntry.runs += ball.runs;
    overEntry.extras += ball.extras || 0;
    if (ball.wicket) overEntry.wickets += 1;
    if (ball.isLegal) overEntry.legalBalls += 1;
    overEntry.balls.push({
      seq: ball.seq,
      label: formatBallBadge(ball),
      runs: ball.runs,
      wicket: ball.wicket,
      extraType: ball.extraType,
      isLegal: ball.isLegal,
      commentary: ball.commentary,
    });
  }

  // Partnership since last wicket
  for (const ball of sorted) {
    if (ball.seq > lastWicketSeq) {
      partnershipRuns += ball.runs;
      if (ball.isLegal) partnershipBalls += 1;
    }
  }

  const batsmen = Array.from(battingMap.values()).map((b) => ({
    ...b,
    strikeRate: b.balls > 0 ? Number(((b.runs * 100) / b.balls).toFixed(1)) : 0,
  }));

  const bowlers = Array.from(bowlingMap.values()).map((bw) => ({
    ...bw,
    overs: formatOvers(bw.legalBalls),
    economy: computeRunRate(bw.runsConceded, bw.legalBalls),
  }));

  const { striker, nonStriker, bowler: currentBowlerName } = deriveActivePlayers(innings, sorted);
  const strikerStats = batsmen.find((b) => b.name === striker) || {
    name: striker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
  };
  const nonStrikerStats = batsmen.find((b) => b.name === nonStriker) || {
    name: nonStriker,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    strikeRate: 0,
  };
  const currentBowlerStats = bowlers.find((b) => b.name === currentBowlerName) || {
    name: currentBowlerName,
    overs: '0.0',
    runsConceded: 0,
    wickets: 0,
    economy: 0,
  };

  const overs = Array.from(oversMap.values()).sort((a, b) => a.overNumber - b.overNumber);
  const currentOverNumber = getCurrentOverNumber(innings.legalBalls);
  const activeOverEntry = oversMap.get(currentOverNumber);
  const currentOverStarted = Boolean(activeOverEntry && activeOverEntry.balls.length > 0);
  const nextOpenOver = currentOverStarted ? currentOverNumber + 1 : currentOverNumber;

  const topScorer = [...batsmen].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0] || null;
  const topWicketTaker =
    [...bowlers].sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)[0] ||
    null;
  const boundaryLeader =
    [...batsmen].sort(
      (a, b) => b.fours + b.sixes - (a.fours + a.sixes) || b.runs - a.runs
    )[0] || null;

  const completedOversList = overs.filter((o) => o.legalBalls === 6);
  const lastCompletedOver = completedOversList[completedOversList.length - 1] || null;

  const runRate = computeRunRate(innings.runs, innings.legalBalls);
  const requiredRunRate = computeRequiredRunRate(
    innings.targetScore,
    innings.runs,
    innings.legalBalls,
    totalOvers
  );
  const runsRequired = innings.targetScore ? Math.max(0, innings.targetScore - innings.runs) : null;
  const ballsRemaining = Math.max(0, totalOvers * 6 - innings.legalBalls);

  return {
    score: `${innings.runs}/${innings.wickets}`,
    runs: innings.runs,
    wickets: innings.wickets,
    legalBalls: innings.legalBalls,
    overs: formatOvers(innings.legalBalls),
    runRate,
    targetScore: innings.targetScore,
    runsRequired,
    ballsRemaining,
    requiredRunRate,
    extras: {
      total: innings.extras,
      wides,
      noBalls,
    },
    boundaries: {
      fours: totalFours,
      sixes: totalSixes,
    },
    currentBatsmen: [
      { ...strikerStats, onStrike: true },
      { ...nonStrikerStats, onStrike: false },
    ],
    currentBowler: currentBowlerStats,
    partnership: {
      runs: partnershipRuns,
      balls: partnershipBalls,
    },
    recentBalls: sorted.slice(-12).map((b) => ({
      seq: b.seq,
      overNumber: b.overNumber,
      ballInOver: b.ballInOver,
      label: formatBallBadge(b),
      runs: b.runs,
      wicket: b.wicket,
      extraType: b.extraType,
      isLegal: b.isLegal,
      commentary: b.commentary,
    })),
    oversBreakdown: overs,
    battingCard: batsmen,
    bowlingCard: bowlers,
    topScorer,
    topWicketTaker,
    boundaryLeader,
    lastCompletedOver,
    currentOverNumber,
    currentOverStarted,
    nextOpenOver,
    ballsInCurrentOver: activeOverEntry ? activeOverEntry.legalBalls : 0,
  };
}
