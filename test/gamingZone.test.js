import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  DEFAULT_GAMES,
  GamingError,
  calculateMehandaGamingScore,
  claimChallengeReward,
  claimDailyLoginReward,
  getAdminGamingOverview,
  getGamingHubData,
  getLevelForGamingScore,
  performAdminGamingAction,
  startGameSession,
  submitGameScore,
  updatePermittedProfileFields,
  validateGameplaySubmission,
} from '../server/gamingService.js';
import { getHrefForView, getViewFromLocation } from '../src/lib/navigation.js';

const USER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'e04c1cbf-a746-42c9-bb02-819c992db9fd';

function makeCustomerClient(userId = USER_ID) {
  return () => ({
    auth: {
      getUser: async (token) => {
        if (token === 'valid-player-jwt') {
          return {
            data: {
              user: {
                id: userId,
                email: 'player@example.com',
                email_confirmed_at: '2026-01-01T00:00:00Z',
                user_metadata: { full_name: 'Arjun Player' },
              },
            },
            error: null,
          };
        }
        return { data: { user: null }, error: new Error('Invalid token') };
      },
    },
  });
}

function makeTempStorePath() {
  return path.join(os.tmpdir(), `mai-gaming-test-${Date.now()}-${Math.random().toString(16).slice(2)}.json`);
}

const TEST_ENV = {
  SUPABASE_URL: 'https://project.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'public-key',
  SUPABASE_SERVICE_ROLE_KEY: 'service-key',
  ADMIN_LOGIN_EMAIL: 'oyemehandaala@gmail.com',
  ADMIN_USER_ID: ADMIN_ID,
};

test('navigation routes /games cleanly to gaming-zone view without disturbing existing routes', () => {
  assert.equal(getViewFromLocation({ pathname: '/games', search: '', hash: '' }), 'gaming-zone');
  assert.equal(getHrefForView('gaming-zone', 'http://localhost:3000/'), '/games');
  assert.equal(getViewFromLocation({ pathname: '/student-loan', search: '', hash: '' }), 'student-loan');
});

test('Mehanda Gaming Score stays strictly bounded 300-900 with accurate level tiers', () => {
  assert.equal(calculateMehandaGamingScore({}), 350);
  assert.equal(getLevelForGamingScore(350), 'Bronze Player');
  assert.equal(getLevelForGamingScore(500), 'Silver Player');
  assert.equal(getLevelForGamingScore(650), 'Gold Player');
  assert.equal(getLevelForGamingScore(760), 'Platinum Player');
  assert.equal(getLevelForGamingScore(850), 'Diamond Player');
  const max = calculateMehandaGamingScore({
    gamesPlayed: 500,
    gamesWon: 500,
    currentStreak: 90,
    longestStreak: 90,
    bestScores: { snake: 9999, 'tic-tac-toe': 999, 2048: 16384, 'memory-match': 9999, 'brick-breaker': 9999, 'car-racing': 9999 },
    badgesCount: 20,
  });
  assert.equal(max, 900);
});

test('anti-cheat flags impossible speed, score ceilings, and invalid 2048 ratios', () => {
  const snake = DEFAULT_GAMES.find((g) => g.id === 'snake');
  const fastCheck = validateGameplaySubmission(snake, {
    rawScore: 200,
    won: true,
    durationMs: 500,
    movesCount: 10,
    serverElapsedMs: 600,
  });
  assert.equal(fastCheck.isSuspicious, true);
  assert.equal(fastCheck.verifiedScore, 0);

  const g2048 = DEFAULT_GAMES.find((g) => g.id === '2048');
  const impossible2048 = validateGameplaySubmission(g2048, {
    rawScore: 50000,
    won: true,
    durationMs: 25000,
    movesCount: 5,
    serverElapsedMs: 25000,
  });
  assert.equal(impossible2048.isSuspicious, true);

  const legitSnake = validateGameplaySubmission(snake, {
    rawScore: 140,
    won: true,
    durationMs: 32000,
    movesCount: 45,
    serverElapsedMs: 32500,
  });
  assert.equal(legitSnake.isSuspicious, false);
  assert.equal(legitSnake.verifiedScore, 140);
});

test('full verified session, duplicate submission protection, daily login, challenge claim, and profile edit', async () => {
  const storePath = makeTempStorePath();
  const createClient = makeCustomerClient();
  const headers = { authorization: 'Bearer valid-player-jwt' };
  const baseTime = 1_800_000_000_000;
  const deps = { env: TEST_ENV, createClient, forceLocal: true, localStorePath: storePath, now: () => baseTime };

  try {
    // 1. Claim daily login reward once; second attempt rejected (409)
    const loginReward = await claimDailyLoginReward(headers, deps);
    assert.equal(loginReward.pointsAwarded, 10);
    await assert.rejects(
      claimDailyLoginReward(headers, deps),
      (err) => err instanceof GamingError && err.status === 409
    );

    // 2. Start Snake session & submit verified score
    const started = await startGameSession(headers, { gameId: 'snake' }, deps);
    assert.ok(started.session.sessionId);
    assert.ok(started.session.sessionNonce);

    const submitDeps = { ...deps, now: () => baseTime + 25000 };
    const submitted = await submitGameScore(
      headers,
      {
        sessionId: started.session.sessionId,
        sessionNonce: started.session.sessionNonce,
        gameId: 'snake',
        rawScore: 120,
        won: true,
        durationMs: 24000,
        movesCount: 30,
        idempotencyKey: 'idem-snake-1',
      },
      submitDeps
    );
    assert.equal(submitted.submission.is_suspicious, false);
    assert.ok(submitted.pointsAwarded > 0);
    assert.ok(submitted.unlockedAchievements.some((a) => a.id === 'first-game'));
    assert.ok(submitted.unlockedAchievements.some((a) => a.id === 'first-victory'));

    // 3. Replay same session must fail (409)
    await assert.rejects(
      submitGameScore(
        headers,
        {
          sessionId: started.session.sessionId,
          sessionNonce: started.session.sessionNonce,
          gameId: 'snake',
          rawScore: 120,
          won: true,
          durationMs: 24000,
          movesCount: 30,
          idempotencyKey: 'idem-snake-2',
        },
        submitDeps
      ),
      (err) => err instanceof GamingError && err.status === 409
    );

    // 4. Hub & challenge claim (with live progress tracking)
    const hub = await getGamingHubData(headers, { scope: 'global' }, submitDeps);
    assert.equal(hub.profile.games_played, 1);
    assert.equal(hub.leaderboard.entries.length, 1);
    const snakeChal = hub.challenges.find((c) => c.game_id === 'snake');
    assert.ok(snakeChal);
    assert.equal(snakeChal.progress.isEligible, true);
    assert.ok(snakeChal.progress.currentScore >= 120);
    const claimed = await claimChallengeReward(headers, { challengeId: snakeChal.id }, submitDeps);
    assert.equal(claimed.pointsAwarded, snakeChal.reward_points);
    await assert.rejects(
      claimChallengeReward(headers, { challengeId: snakeChal.id }, submitDeps),
      (err) => err instanceof GamingError && err.status === 409
    );

    // 5. Update permitted display name & theme only (score tampering ignored)
    const profUpd = await updatePermittedProfileFields(
      headers,
      { displayName: 'Champion Arjun', selectedTheme: 'emerald-vault', gamingScore: 900, totalPoints: 99999 },
      submitDeps
    );
    assert.equal(profUpd.profile.display_name, 'Champion Arjun');
    assert.equal(profUpd.profile.selected_theme, 'emerald-vault');
    assert.ok(profUpd.profile.total_points < 99999);
  } finally {
    fs.rmSync(storePath, { force: true });
  }
});

test('admin gaming endpoints reject unauthenticated users', async () => {
  const storePath = makeTempStorePath();
  try {
    await assert.rejects(
      getAdminGamingOverview({}, { env: TEST_ENV, forceLocal: true, localStorePath: storePath }),
      (err) => err.status === 401
    );
    await assert.rejects(
      performAdminGamingAction({}, { action: 'update-settings', gamingZoneEnabled: false }, { env: TEST_ENV, forceLocal: true, localStorePath: storePath }),
      (err) => err.status === 401
    );
  } finally {
    fs.rmSync(storePath, { force: true });
  }
});
