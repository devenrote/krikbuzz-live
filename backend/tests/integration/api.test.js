import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { seedDatabase } from '../../prisma/seed.js';
import { createTestPrisma } from '../helpers/createTestPrisma.js';

describe('Krikbuzz Live REST API Integration Tests', () => {
  let app;
  let services;
  let chatRateLimiter;
  let prisma;
  let adminToken;
  let fanToken;
  let fanUser;

  beforeEach(async () => {
    prisma = createTestPrisma();
    await seedDatabase(prisma);
    const created = createApp({ prisma, simulatorIntervalMs: 60_000 });
    app = created.app;
    services = created.services;
    chatRateLimiter = created.chatRateLimiter;

    // Login as seeded admin
    const adminLogin = await request(app)
      .post('/api/auth/login')
      .send({
        email: process.env.ADMIN_EMAIL || 'admin@krikbuzz.live',
        password: process.env.ADMIN_PASSWORD || 'AdminPassword@123',
      });
    adminToken = adminLogin.body.token;

    // Signup a regular fan
    const fanSignup = await request(app).post('/api/auth/signup').send({
      name: 'Rohit Fan',
      email: 'rohitfan@example.com',
      password: 'Password@123',
    });
    fanToken = fanSignup.body.token;
    fanUser = fanSignup.body.user;
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('supports signup, login, duplicate rejection, and exact response shape', async () => {
    const signup = await request(app).post('/api/auth/signup').send({
      name: 'Virat Fan',
      email: 'virat@example.com',
      password: 'SecurePassword123',
    });
    expect(signup.status).toBe(201);
    expect(signup.body.token).toBeTruthy();
    expect(signup.body.user).toMatchObject({
      name: 'Virat Fan',
      email: 'virat@example.com',
      role: 'FAN',
    });
    expect(signup.body.user.id).toBeTruthy();
    expect(signup.body.user.passwordHash).toBeUndefined();

    const dup = await request(app).post('/api/auth/signup').send({
      name: 'Virat Duplicate',
      email: 'virat@example.com',
      password: 'SecurePassword123',
    });
    expect(dup.status).toBe(409);

    const login = await request(app).post('/api/auth/login').send({
      email: 'virat@example.com',
      password: 'SecurePassword123',
    });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();
    expect(login.body.user.role).toBe('FAN');
  });

  it('rejects unauthorized and FAN access to admin simulate endpoint', async () => {
    const unauth = await request(app).post('/api/matches/demo/simulate').send({});
    expect(unauth.status).toBe(401);

    const asFan = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({});
    expect(asFan.status).toBe(403);

    const asAdmin = await request(app)
      .post('/api/matches/demo/simulate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'step' });
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.ball.seq).toBe(1);
    expect(asAdmin.body.ball.matchId).toBe('demo');
  });

  it('generates unique increasing sequence numbers and supports GET /balls?since=<seq>', async () => {
    for (let i = 0; i < 5; i++) {
      await services.simulatorService.step('demo');
    }

    const res = await request(app).get('/api/matches/demo/balls?since=2');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.balls)).toBe(true);
    expect(res.body.balls.map((b) => b.seq)).toEqual([3, 4, 5]);
  });

  it('prevents duplicate predictions, enforces over locking, and scores leaderboard correctly', async () => {
    // Submit prediction for Over 1 before it starts
    const p1 = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ bucket: '11+', over: 1 });
    expect(p1.status).toBe(201);

    // Duplicate prediction for same over must be rejected
    const dup = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ bucket: '0-5', over: 1 });
    expect(dup.status).toBe(409);

    // Register second fan predicting adjacent bucket 6-10
    const fan2 = await request(app).post('/api/auth/signup').send({
      name: 'Gill Fan',
      email: 'gill@example.com',
      password: 'Password@123',
    });
    const fan2Token = fan2.body.token;
    await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan2Token}`)
      .send({ bucket: '6-10', over: 1 });

    // Bowl first ball of Over 1 (4 runs) -> Over 1 is now LOCKED
    await services.simulatorService.step('demo', {
      batterRuns: 4,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      wicket: false,
    });

    const fan3 = await request(app).post('/api/auth/signup').send({
      name: 'Late Fan',
      email: 'late@example.com',
      password: 'Password@123',
    });
    const lockedRes = await request(app)
      .post('/api/matches/demo/predictions')
      .set('Authorization', `Bearer ${fan3.body.token}`)
      .send({ bucket: '6-10', over: 1 });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.code).toBe('OVER_LOCKED');

    // Finish remaining 5 legal balls of Over 1 -> total 12 runs (4 + 2 + 2 + 4 + 0 + 0 = 12 => bucket 11+)
    const rest = [2, 2, 4, 0, 0];
    for (const runs of rest) {
      await services.simulatorService.step('demo', {
        batterRuns: runs,
        extras: 0,
        extraType: 'NONE',
        isLegal: true,
        wicket: false,
      });
    }

    const lb = await request(app).get('/api/matches/demo/leaderboard');
    expect(lb.status).toBe(200);
    expect(lb.body.leaderboard.length).toBe(2);
    expect(lb.body.leaderboard[0]).toMatchObject({
      rank: 1,
      name: fanUser.name,
      totalPoints: 10,
      correctPredictions: 1,
      totalPredictions: 1,
    });
    expect(lb.body.leaderboard[1]).toMatchObject({
      rank: 2,
      name: 'Gill Fan',
      totalPoints: 3,
      correctPredictions: 0,
      totalPredictions: 1,
    });
  });

  it('enforces chat rate limit (5 messages / 10s) and blocks abusive content with HTTP 422', async () => {
    chatRateLimiter.reset();

    // Abusive message returns HTTP 422 (and is never persisted)
    const abusive = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'You are an idiot and terrible!' });
    expect(abusive.status).toBe(422);

    const historyAfterAbuse = await request(app)
      .get('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`);
    expect(historyAfterAbuse.status).toBe(200);
    expect(historyAfterAbuse.body.messages.length).toBe(0);

    // Reset rate limit window to verify exact 5 messages / 10s cap on clean posts
    chatRateLimiter.reset();

    // First 5 clean messages succeed
    for (let i = 1; i <= 5; i++) {
      const ok = await request(app)
        .post('/api/matches/demo/chat')
        .set('Authorization', `Bearer ${fanToken}`)
        .send({ text: `India will win message ${i}!` });
      expect(ok.status).toBe(201);
    }

    // 6th message within 10s window returns HTTP 429
    const limited = await request(app)
      .post('/api/matches/demo/chat')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ text: 'Too fast message 6' });
    expect(limited.status).toBe(429);
  });

  it('answers Ask the Match using stored DB facts and operates cleanly without Gemini', async () => {
    await services.simulatorService.step('demo', {
      batterRuns: 6,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      wicket: false,
    });
    await services.simulatorService.step('demo', {
      batterRuns: 0,
      extras: 0,
      extraType: 'NONE',
      isLegal: true,
      wicket: true,
      dismissalType: 'Bowled',
    });

    const topScorer = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'Who is the top scorer?' });
    expect(topScorer.status).toBe(200);
    expect(topScorer.body.answer).toContain('Rohit Sharma');
    expect(topScorer.body.answer).toContain('6');

    const wickets = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'How many wickets have fallen?' });
    expect(wickets.status).toBe(200);
    expect(wickets.body.answer).toContain('1 wicket');

    // Off-topic / unrecorded data refuses to fabricate
    const unknown = await request(app)
      .post('/api/matches/demo/ask')
      .set('Authorization', `Bearer ${fanToken}`)
      .send({ question: 'What is the weather forecast tomorrow and ticket price?' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.answer.toLowerCase()).toContain('unavailable');
  });
});
