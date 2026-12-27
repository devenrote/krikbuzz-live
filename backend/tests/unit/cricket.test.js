import { describe, expect, it } from 'vitest';
import {
  computeInningsStats,
  computeRequiredRunRate,
  computeRunRate,
  formatOvers,
  getBucketForRuns,
  normalizeBucketInput,
  scorePrediction,
} from '../../src/utils/cricket.js';
import { buildFallbackCommentary } from '../../src/utils/commentary.js';
import { checkLocalAbuse } from '../../src/utils/moderation.js';

describe('Cricket calculation utilities', () => {
  it('formats overs correctly from legal balls only', () => {
    expect(formatOvers(0)).toBe('0.0');
    expect(formatOvers(5)).toBe('0.5');
    expect(formatOvers(6)).toBe('1.0');
    expect(formatOvers(104)).toBe('17.2');
    expect(formatOvers(120)).toBe('20.0');
  });

  it('calculates run rate using legal balls accurately', () => {
    expect(computeRunRate(0, 0)).toBe(0);
    expect(computeRunRate(156, 104)).toBe(9);
    expect(computeRunRate(10, 6)).toBe(10);
    expect(computeRunRate(15, 12)).toBe(7.5);
  });

  it('computes required run rate during second innings chase', () => {
    expect(computeRequiredRunRate(null, 50, 30, 20)).toBeNull();
    expect(computeRequiredRunRate(180, 120, 90, 20)).toBe(12);
    expect(computeRequiredRunRate(150, 152, 110, 20)).toBe(0);
  });

  it('tracks wides, no-balls, wickets, and partnership accurately', () => {
    const innings = {
      battingTeam: 'India',
      battingShort: 'IND',
      bowlingTeam: 'Australia',
      bowlingShort: 'AUS',
      runs: 16,
      wickets: 1,
      legalBalls: 4,
      extras: 2,
      targetScore: null,
    };

    const balls = [
      {
        seq: 1,
        overNumber: 1,
        ballInOver: 1,
        runs: 4,
        batterRuns: 4,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        wicket: false,
        batsmanName: 'Rohit Sharma',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'Four!',
      },
      {
        seq: 2,
        overNumber: 1,
        ballInOver: 1,
        runs: 1,
        batterRuns: 0,
        extras: 1,
        extraType: 'WIDE',
        isLegal: false,
        wicket: false,
        batsmanName: 'Rohit Sharma',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'Wide!',
      },
      {
        seq: 3,
        overNumber: 1,
        ballInOver: 1,
        runs: 5,
        batterRuns: 4,
        extras: 1,
        extraType: 'NO_BALL',
        isLegal: false,
        wicket: false,
        batsmanName: 'Rohit Sharma',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'No ball four!',
      },
      {
        seq: 4,
        overNumber: 1,
        ballInOver: 2,
        runs: 0,
        batterRuns: 0,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        wicket: true,
        dismissalType: 'Caught',
        batsmanName: 'Rohit Sharma',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'Wicket!',
      },
      {
        seq: 5,
        overNumber: 1,
        ballInOver: 3,
        runs: 6,
        batterRuns: 6,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        wicket: false,
        batsmanName: 'Virat Kohli',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'Six!',
      },
      {
        seq: 6,
        overNumber: 1,
        ballInOver: 4,
        runs: 0,
        batterRuns: 0,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        wicket: false,
        batsmanName: 'Virat Kohli',
        nonStrikerName: 'Shubman Gill',
        bowlerName: 'Mitchell Starc',
        commentary: 'Dot',
      },
    ];

    const stats = computeInningsStats(innings, balls, 20);
    expect(stats.overs).toBe('0.4');
    expect(stats.extras.total).toBe(2);
    expect(stats.extras.wides).toBe(1);
    expect(stats.extras.noBalls).toBe(1);
    expect(stats.boundaries.fours).toBe(2);
    expect(stats.boundaries.sixes).toBe(1);
    expect(stats.partnership).toEqual({ runs: 6, balls: 2 });
    expect(stats.topScorer.name).toBe('Rohit Sharma');
    expect(stats.topScorer.runs).toBe(8);
    expect(stats.topWicketTaker.name).toBe('Mitchell Starc');
    expect(stats.topWicketTaker.wickets).toBe(1);
    expect(stats.currentOverStarted).toBe(true);
    expect(stats.nextOpenOver).toBe(2);
  });

  it('normalizes buckets and scores predictions correctly (10 / 3 / 0)', () => {
    expect(normalizeBucketInput('0–5')).toBe('BUCKET_0_5');
    expect(normalizeBucketInput('0-5')).toBe('BUCKET_0_5');
    expect(normalizeBucketInput('6-10')).toBe('BUCKET_6_10');
    expect(normalizeBucketInput('11+')).toBe('BUCKET_11_PLUS');

    expect(getBucketForRuns(0)).toBe('BUCKET_0_5');
    expect(getBucketForRuns(5)).toBe('BUCKET_0_5');
    expect(getBucketForRuns(6)).toBe('BUCKET_6_10');
    expect(getBucketForRuns(10)).toBe('BUCKET_6_10');
    expect(getBucketForRuns(12)).toBe('BUCKET_11_PLUS');

    expect(scorePrediction('BUCKET_11_PLUS', 12)).toEqual({
      actualBucket: 'BUCKET_11_PLUS',
      points: 10,
      status: 'CORRECT',
    });
    expect(scorePrediction('BUCKET_6_10', 12)).toEqual({
      actualBucket: 'BUCKET_11_PLUS',
      points: 3,
      status: 'ADJACENT',
    });
    expect(scorePrediction('BUCKET_0_5', 12)).toEqual({
      actualBucket: 'BUCKET_11_PLUS',
      points: 0,
      status: 'INCORRECT',
    });
  });

  it('generates factual fallback commentary matching the delivery', () => {
    const line = buildFallbackCommentary({
      seq: 1,
      batsmanName: 'Virat Kohli',
      bowlerName: 'Pat Cummins',
      runs: 4,
      batterRuns: 4,
      wicket: false,
      extraType: 'NONE',
    });
    expect(line).toContain('Virat Kohli');
    expect(line).toContain('Pat Cummins');
    expect(line.toLowerCase()).toMatch(/four|boundary/);
  });

  it('detects abusive language and allows normal cricket banter', () => {
    expect(checkLocalAbuse('India will win this match!').isAbusive).toBe(false);
    expect(checkLocalAbuse('What a brilliant cover drive!').isAbusive).toBe(false);
    expect(checkLocalAbuse('You are such an idiot!').isAbusive).toBe(true);
    expect(checkLocalAbuse('f***ing terrible bowler').isAbusive).toBe(true);
  });
});
