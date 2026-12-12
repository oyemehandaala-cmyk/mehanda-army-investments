import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { getSupabaseServerKey } from './supabaseServerKey.js';
import { requireAdminUser } from './adminAuth.js';
import { requireCustomer as verifySupabaseCustomer } from './studentLoanEnquiries.js';

async function requireCustomer(headers, deps) {
  try {
    return await verifySupabaseCustomer(headers, deps);
  } catch (err) {
    throw new GamingError(err?.status || 401, 'Please sign in with a verified account to access Gaming Zone.', 'AUTH_REQUIRED');
  }
}

export class GamingError extends Error {
  constructor(status, message, code = 'GAMING_ERROR') {
    super(message);
    this.name = 'GamingError';
    this.status = status;
    this.code = code;
  }
}

export const GAMING_SCORE_MIN = 300;
export const GAMING_SCORE_MAX = 900;
export const SCORE_DISCLAIMER =
  'Mehanda Gaming Score (300-900) reflects in-platform gameplay performance, streak consistency, and verified achievements only. It is NOT a CIBIL score, credit score, or banking rating and is never used for loan eligibility or financial decisions.';

export const DEFAULT_GAMES = [
  {
    id: 'snake',
    title: 'Neon Snake Arena',
    slug: 'snake',
    category: 'Arcade',
    description: 'Steer the cyber serpent across the dark navy grid, collect golden orbs, and avoid walls or your tail.',
    instructions: 'Use Arrow Keys / WASD on desktop or directional touch controls / swipe on mobile.',
    thumbnail_theme: 'emerald-navy',
    icon_key: 'zap',
    is_enabled: true,
    max_points_per_session: 20,
    daily_points_cap: 80,
    max_score_limit: 5000,
    min_duration_ms: 3000,
    sort_order: 1,
  },
  {
    id: 'tic-tac-toe',
    title: 'Strategic Tic Tac Toe',
    slug: 'tic-tac-toe',
    category: 'Strategy',
    description: 'Challenge our minimax tactical AI across adaptive difficulty rounds to earn strategic victory points.',
    instructions: 'Tap any empty square to place X and outsmart the tactical AI.',
    thumbnail_theme: 'blue-amber',
    icon_key: 'grid',
    is_enabled: true,
    max_points_per_session: 15,
    daily_points_cap: 60,
    max_score_limit: 1000,
    min_duration_ms: 2000,
    sort_order: 2,
  },
  {
    id: '2048',
    title: '2048 Vault Fusion',
    slug: '2048',
    category: 'Puzzle',
    description: 'Merge matching numbered tiles on a 4x4 grid to forge the 2048 tile and stack combo bonuses.',
    instructions: 'Use Arrow Keys / WASD or swipe in any direction to slide and combine tiles.',
    thumbnail_theme: 'amber-navy',
    icon_key: 'layers',
    is_enabled: true,
    max_points_per_session: 25,
    daily_points_cap: 100,
    max_score_limit: 100000,
    min_duration_ms: 4000,
    sort_order: 3,
  },
  {
    id: 'memory-match',
    title: 'Memory Card Match',
    slug: 'memory-match',
    category: 'Brain',
    description: 'Flip and pair all 8 encrypted strategy icons in minimal moves for speed and accuracy bonuses.',
    instructions: 'Tap two cards at a time to match all 8 pairs with as few flips as possible.',
    thumbnail_theme: 'indigo-emerald',
    icon_key: 'sparkles',
    is_enabled: true,
    max_points_per_session: 20,
    daily_points_cap: 80,
    max_score_limit: 5000,
    min_duration_ms: 3000,
    sort_order: 4,
  },
  {
    id: 'brick-breaker',
    title: 'Brick Breaker Blitz',
    slug: 'brick-breaker',
    category: 'Action',
    description: 'Shatter multi-layered barrier blocks with sharp paddle angles and rising ball momentum.',
    instructions: 'Move paddle with Left/Right Arrows, mouse drag, or mobile touch buttons.',
    thumbnail_theme: 'orange-blue',
    icon_key: 'shield',
    is_enabled: true,
    max_points_per_session: 20,
    daily_points_cap: 80,
    max_score_limit: 20000,
    min_duration_ms: 3500,
    sort_order: 5,
  },
  {
    id: 'car-racing',
    title: '2D Turbo Highway',
    slug: 'car-racing',
    category: 'Racing',
    description: 'Weave through multi-lane highway traffic at escalating speeds and collect boost shields.',
    instructions: 'Switch lanes with Left/Right Arrows, A/D, or left/right touch steer controls.',
    thumbnail_theme: 'crimson-amber',
    icon_key: 'car',
    is_enabled: true,
    max_points_per_session: 25,
    daily_points_cap: 100,
    max_score_limit: 30000,
    min_duration_ms: 3500,
    sort_order: 6,
  },
];

export const DEFAULT_ACHIEVEMENTS = [
  { id: 'first-game', title: 'First Game', description: 'Complete your first verified game session in Mehanda Gaming Zone.', badge_icon: 'gamepad', tier: 'bronze', reward_points: 10, reward_frame: 'navy-classic', reward_title: 'Rookie Challenger', rule_key: 'games_played', rule_threshold: 1, is_active: true },
  { id: 'first-victory', title: 'First Victory', description: 'Achieve your very first verified game victory.', badge_icon: 'trophy', tier: 'bronze', reward_points: 15, reward_frame: 'emerald-pulse', reward_title: 'Victor I', rule_key: 'games_won', rule_threshold: 1, is_active: true },
  { id: 'hundred-games', title: '100 Games Played', description: 'Reach 100 verified games across the Mehanda Gaming Zone.', badge_icon: 'medal', tier: 'platinum', reward_points: 50, reward_frame: 'platinum-aura', reward_title: 'Centurion Gamer', rule_key: 'games_played', rule_threshold: 100, is_active: true },
  { id: 'high-score-champion', title: 'High Score Champion', description: 'Achieve a Mehanda Gaming Score of 750 or higher.', badge_icon: 'crown', tier: 'diamond', reward_points: 40, reward_frame: 'diamond-crest', reward_title: 'Apex Champion', rule_key: 'gaming_score', rule_threshold: 750, is_active: true },
  { id: 'streak-7', title: '7-Day Streak', description: 'Play verified sessions for 7 consecutive days.', badge_icon: 'flame', tier: 'silver', reward_points: 25, reward_frame: 'amber-flame', reward_title: 'Consistent Player', rule_key: 'current_streak', rule_threshold: 7, is_active: true },
  { id: 'streak-30', title: '30-Day Streak', description: 'Maintain a verified 30-day consecutive gaming streak.', badge_icon: 'star', tier: 'diamond', reward_points: 75, reward_frame: 'diamond-crest', reward_title: 'Legendary Streaker', rule_key: 'current_streak', rule_threshold: 30, is_active: true },
  { id: 'puzzle-master', title: 'Puzzle Master', description: 'Reach 1024+ verified score in 2048 Vault Fusion.', badge_icon: 'brain', tier: 'gold', reward_points: 25, reward_frame: 'gold-forge', reward_title: 'Puzzle Master', rule_key: 'best_2048', rule_threshold: 1024, is_active: true },
  { id: 'racing-champion', title: 'Racing Champion', description: 'Score 1200+ verified points in 2D Turbo Highway.', badge_icon: 'gauge', tier: 'gold', reward_points: 25, reward_frame: 'orange-turbo', reward_title: 'Racing Champion', rule_key: 'best_car_racing', rule_threshold: 1200, is_active: true },
];

export const DEFAULT_SETTINGS = {
  id: 'default',
  gaming_zone_enabled: true,
  daily_login_points: 10,
  daily_challenge_bonus_points: 30,
  weekly_challenge_bonus_points: 60,
  daily_global_points_cap: 150,
  redemption_enabled: false,
  redemption_notice:
    'Gaming Points are strictly for entertainment, badges, profile frames, titles, and visual themes. Future redeemable perks require explicit Admin approval and are never cash, loan credit, or bank balance.',
  active_announcement:
    'Welcome to Mehanda Army Investments Gaming Zone! Play skill games daily to grow your Mehanda Gaming Score (300-900).',
};

export function getPeriodKeys(nowMs = Date.now()) {
  const istMs = nowMs + 5.5 * 3600 * 1000;
  const d = new Date(istMs);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const dayKey = `${year}-${month}-${day}`;
  const monthKey = `${year}-${month}`;

  const tmp = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dayNum = tmp.getUTCDay() || 7;
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((tmp - yearStart) / 86400000 + 1) / 7);
  const weekKey = `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;

  return { dayKey, weekKey, monthKey };
}

export function getPreviousDayKey(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 1));
  return dt.toISOString().slice(0, 10);
}

export function getLevelForGamingScore(score) {
  const s = Math.max(GAMING_SCORE_MIN, Math.min(GAMING_SCORE_MAX, Number(score) || GAMING_SCORE_MIN));
  if (s >= 820) return 'Diamond Player';
  if (s >= 720) return 'Platinum Player';
  if (s >= 600) return 'Gold Player';
  if (s >= 450) return 'Silver Player';
  return 'Bronze Player';
}

export function calculateMehandaGamingScore({
  gamesPlayed = 0,
  gamesWon = 0,
  currentStreak = 0,
  longestStreak = 0,
  bestScores = {},
  badgesCount = 0,
}) {
  const played = Math.max(0, Number(gamesPlayed) || 0);
  const won = Math.max(0, Math.min(played, Number(gamesWon) || 0));
  const winRate = played > 0 ? won / played : 0;

  // Performance (0..220): win rate + normalized game milestone performance
  const milestones = {
    snake: Math.min(1, (Number(bestScores?.snake) || 0) / 300),
    'tic-tac-toe': Math.min(1, (Number(bestScores?.['tic-tac-toe']) || 0) / 200),
    2048: Math.min(1, (Number(bestScores?.['2048']) || 0) / 4096),
    'memory-match': Math.min(1, (Number(bestScores?.['memory-match']) || 0) / 500),
    'brick-breaker': Math.min(1, (Number(bestScores?.['brick-breaker']) || 0) / 1000),
    'car-racing': Math.min(1, (Number(bestScores?.['car-racing']) || 0) / 2000),
  };
  const avgMilestone = Object.values(milestones).reduce((acc, v) => acc + v, 0) / 6;
  const performancePts = Math.round(winRate * 95 + avgMilestone * 125);

  // Consistency (0..140)
  const consistencyPts = Math.min(
    140,
    Math.round(Math.min(currentStreak, 30) * 3.1 + Math.min(longestStreak, 30) * 1.55)
  );

  // Experience & skill improvement (0..110)
  const experiencePts = Math.min(110, Math.round(Math.min(played, 100) * 0.65 + Math.min(won, 50) * 0.9));

  // Achievements & challenges (0..80)
  const achievementPts = Math.min(80, Math.max(0, Number(badgesCount) || 0) * 10);

  const raw = 350 + performancePts + consistencyPts + experiencePts + achievementPts;
  return Math.max(GAMING_SCORE_MIN, Math.min(GAMING_SCORE_MAX, raw));
}

export function validateGameplaySubmission(game, { rawScore, won, durationMs, movesCount, serverElapsedMs }) {
  const score = Math.floor(Number(rawScore));
  const duration = Math.floor(Number(durationMs));
  const moves = Math.max(0, Math.floor(Number(movesCount) || 0));

  if (!Number.isFinite(score) || score < 0) {
    throw new GamingError(400, 'Submitted score must be a non-negative integer.', 'INVALID_SCORE');
  }
  if (!Number.isFinite(duration) || duration < 0 || duration > 3600_000 * 4) {
    throw new GamingError(400, 'Submitted game duration is invalid.', 'INVALID_DURATION');
  }

  let suspiciousReason = '';
  if (score > game.max_score_limit) {
    suspiciousReason = `Score ${score} exceeds game ceiling ${game.max_score_limit}.`;
  } else if (duration < game.min_duration_ms) {
    suspiciousReason = `Game completed too fast (${duration}ms < ${game.min_duration_ms}ms).`;
  } else if (Number.isFinite(serverElapsedMs) && serverElapsedMs >= 0 && serverElapsedMs < game.min_duration_ms * 0.7) {
    suspiciousReason = `Server elapsed time too fast (${Math.round(serverElapsedMs)}ms).`;
  } else if (game.id === 'snake' && score > (duration / 1000) * 28 + 30) {
    suspiciousReason = 'Snake score velocity exceeds human play bounds.';
  } else if (game.id === '2048' && score > moves * 128 + 64) {
    suspiciousReason = '2048 score exceeds mathematically plausible tile merges per move.';
  } else if (game.id === 'tic-tac-toe' && won && moves < 3) {
    suspiciousReason = 'Tic Tac Toe win reported with fewer than 3 moves.';
  } else if (game.id === 'memory-match' && won && moves < 8) {
    suspiciousReason = 'Memory match win reported with fewer than 8 attempts.';
  } else if (game.id === 'car-racing' && score > (duration / 1000) * 90 + 50) {
    suspiciousReason = 'Car racing score velocity exceeds highway progression rate.';
  } else if (game.id === 'brick-breaker' && score > (duration / 1000) * 140 + 60) {
    suspiciousReason = 'Brick breaker score velocity exceeds ball collision limit.';
  }

  return {
    verifiedScore: suspiciousReason ? 0 : score,
    rawScore: score,
    won: Boolean(won) && !suspiciousReason,
    durationMs: duration,
    movesCount: moves,
    isSuspicious: Boolean(suspiciousReason),
    suspiciousReason: suspiciousReason || null,
  };
}

export function computeSessionPointsAward(game, { verifiedScore, won, isSuspicious }) {
  if (isSuspicious) return 0;
  const maxPts = Math.max(0, Number(game.max_points_per_session) || 0);
  if (maxPts === 0) return 0;

  let ratio = 0;
  switch (game.id) {
    case 'snake':
      ratio = Math.min(1, verifiedScore / 220);
      break;
    case 'tic-tac-toe':
      ratio = won ? 1 : verifiedScore >= 40 ? 0.35 : 0.15;
      break;
    case '2048':
      ratio = Math.min(1, verifiedScore / 2500);
      break;
    case 'memory-match':
      ratio = won ? Math.max(0.5, Math.min(1, verifiedScore / 320)) : Math.min(0.4, verifiedScore / 320);
      break;
    case 'brick-breaker':
      ratio = Math.min(1, (verifiedScore / 700) + (won ? 0.25 : 0));
      break;
    case 'car-racing':
      ratio = Math.min(1, verifiedScore / 1400);
      break;
    default:
      ratio = Math.min(1, verifiedScore / 500);
  }

  const pts = Math.round(maxPts * ratio);
  if (verifiedScore > 0 && pts === 0 && ratio >= 0.05) return 1;
  return Math.max(0, Math.min(maxPts, pts));
}

function defaultChallengesForDay(dayKey) {
  return [
    {
      id: `daily-snake-${dayKey}`,
      challenge_date: dayKey,
      challenge_type: 'daily',
      game_id: 'snake',
      title: 'Daily Arcade Sprint',
      description: 'Score 80+ verified points in Neon Snake Arena today.',
      target_score: 80,
      target_wins: 0,
      reward_points: 30,
      is_active: true,
    },
    {
      id: `daily-2048-${dayKey}`,
      challenge_date: dayKey,
      challenge_type: 'daily',
      game_id: '2048',
      title: 'Daily Vault Strategist',
      description: 'Reach a verified score of 600+ in 2048 Vault Fusion today.',
      target_score: 600,
      target_wins: 0,
      reward_points: 30,
      is_active: true,
    },
    {
      id: `weekly-racing-${dayKey}`,
      challenge_date: dayKey,
      challenge_type: 'weekly',
      game_id: 'car-racing',
      title: 'Weekly Highway Endurance',
      description: 'Score 900+ verified points in 2D Turbo Highway.',
      target_score: 900,
      target_wins: 0,
      reward_points: 60,
      is_active: true,
    },
  ];
}

// =============================================================================
// STORAGE ADAPTER (Supabase Postgres Primary + Localhost Pre-Migration Store)
// =============================================================================
const LOCAL_DEV_STORE_PATH = path.join(os.tmpdir(), 'mehanda-gaming-zone-local-store.json');

function createSeedLocalStore(dayKey) {
  return {
    settings: { ...DEFAULT_SETTINGS, updated_at: new Date().toISOString() },
    games: DEFAULT_GAMES.map((g) => ({ ...g })),
    achievements: DEFAULT_ACHIEVEMENTS.map((a) => ({ ...a })),
    profiles: {},
    sessions: {},
    submissions: [],
    transactions: [],
    userAchievements: [],
    challenges: defaultChallengesForDay(dayKey),
    challengeClaims: [],
    notifications: [],
  };
}

function readLocalStore(storePath = LOCAL_DEV_STORE_PATH, dayKeyOverride = null) {
  const dayKey = dayKeyOverride || getPeriodKeys().dayKey;
  try {
    if (fs.existsSync(storePath)) {
      const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
      if (parsed && typeof parsed === 'object') {
        if (!Array.isArray(parsed.challenges) || !parsed.challenges.some((c) => c.challenge_date === dayKey)) {
          parsed.challenges = [
            ...(Array.isArray(parsed.challenges) ? parsed.challenges : []),
            ...defaultChallengesForDay(dayKey),
          ];
        }
        return parsed;
      }
    }
  } catch (_) {}
  const seeded = createSeedLocalStore(dayKey);
  writeLocalStore(seeded, storePath);
  return seeded;
}

function writeLocalStore(data, storePath = LOCAL_DEV_STORE_PATH) {
  fs.writeFileSync(storePath, JSON.stringify(data, null, 2), 'utf8');
}

function isMissingGamingTableError(error) {
  const msg = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '');
  return code === '42P01' || code === 'PGRST205' || msg.includes('could not find the table') || msg.includes('does not exist');
}

function createServiceClient(env = process.env, createClient = createSupabaseClient) {
  const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL || '';
  const key = getSupabaseServerKey(env);
  if (!url.startsWith('https://') || !key) {
    return null;
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

async function shouldUseLocalDevStore(serviceClient, env = process.env, forceLocal = false) {
  if (forceLocal) return true;
  if (!serviceClient) {
    if (env.VERCEL === '1') {
      throw new GamingError(503, 'Gaming service configuration is unavailable.', 'CONFIG_UNAVAILABLE');
    }
    return true;
  }
  const { error } = await serviceClient.from('gaming_reward_settings').select('id').limit(1);
  if (!error) return false;
  if (isMissingGamingTableError(error)) {
    if (env.VERCEL === '1') {
      throw new GamingError(503, 'Gaming database schema has not been migrated yet.', 'SCHEMA_NOT_MIGRATED');
    }
    return true;
  }
  return false;
}

function sanitizeDisplayName(user) {
  const raw =
    user?.user_metadata?.full_name ||
    user?.user_metadata?.name ||
    (user?.email ? user.email.split('@')[0] : 'Player');
  return String(raw || 'Player').replace(/[<>]/g, '').trim().slice(0, 48) || 'Player';
}

function buildAvatarUrl(user) {
  const url = user?.user_metadata?.avatar_url || user?.user_metadata?.picture || '';
  return typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null;
}

function rollProfilePeriods(profile, nowMs = Date.now()) {
  const { dayKey, weekKey, monthKey } = getPeriodKeys(nowMs);
  const next = { ...profile };
  if (next.points_period_day !== dayKey) {
    next.daily_points = 0;
    next.points_period_day = dayKey;
  }
  if (next.points_period_week !== weekKey) {
    next.weekly_points = 0;
    next.points_period_week = weekKey;
  }
  if (next.points_period_month !== monthKey) {
    next.monthly_points = 0;
    next.points_period_month = monthKey;
  }
  return next;
}

function evaluateUnlockedAchievements(profile, allAchievements, ownedSet) {
  const newlyUnlocked = [];
  for (const ach of allAchievements) {
    if (!ach.is_active || ownedSet.has(ach.id)) continue;
    let metric = 0;
    if (ach.rule_key === 'games_played') metric = profile.games_played || 0;
    else if (ach.rule_key === 'games_won') metric = profile.games_won || 0;
    else if (ach.rule_key === 'gaming_score') metric = profile.gaming_score || 350;
    else if (ach.rule_key === 'current_streak') metric = profile.current_streak || 0;
    else if (ach.rule_key === 'best_2048') metric = Number(profile.best_scores?.['2048'] || 0);
    else if (ach.rule_key === 'best_car_racing') metric = Number(profile.best_scores?.['car-racing'] || 0);

    if (metric >= (Number(ach.rule_threshold) || 1)) {
      newlyUnlocked.push(ach);
      ownedSet.add(ach.id);
    }
  }
  return newlyUnlocked;
}

// =============================================================================
// UNIFIED OPERATIONS (Work identically on Local Store & Supabase Postgres)
// =============================================================================
function getWeekWindowStartDayKey(dayKey) {
  const [y, m, d] = dayKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d - 6));
  return dt.toISOString().slice(0, 10);
}

function getIstDayKeyFromIso(iso) {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return String(iso || '').slice(0, 10);
  return getPeriodKeys(ms).dayKey;
}

function getIstDayStartUtcIso(dayKey) {
  const ms = Date.parse(`${dayKey}T00:00:00.000Z`) - 5.5 * 3600 * 1000;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : `${dayKey}T00:00:00.000Z`;
}

function attachChallengeProgress(challenges, submissions = [], claimedIds = [], dayKey) {
  const claimedSet = new Set(claimedIds);
  const weekStart = getWeekWindowStartDayKey(dayKey);
  return (challenges || []).map((c) => {
    const eligible = (submissions || []).filter((s) => {
      if (s.is_suspicious || s.game_id !== c.game_id) return false;
      const subDay = getIstDayKeyFromIso(s.created_at);
      if (c.challenge_type === 'weekly') return subDay >= weekStart;
      return subDay === dayKey;
    });
    const currentScore = eligible.reduce((m, s) => Math.max(m, Number(s.verified_score) || 0), 0);
    const currentWins = eligible.filter((s) => s.won).length;
    const targetScore = Number(c.target_score) || 0;
    const targetWins = Number(c.target_wins) || 0;
    const isClaimed = claimedSet.has(c.id);
    const isEligible = !isClaimed && currentScore >= targetScore && currentWins >= targetWins;
    return {
      ...c,
      progress: { currentScore, targetScore, currentWins, targetWins, isEligible, isClaimed },
    };
  });
}

export async function getGamingHubData(requestHeaders = {}, query = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const now = dependencies.now || Date.now;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);
  const { dayKey } = getPeriodKeys(now());

  let optionalUser = null;
  if (requestHeaders.authorization || requestHeaders.Authorization) {
    try {
      optionalUser = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
    } catch (_) {}
  }

  if (useLocal) {
    const store = readLocalStore(storePath, dayKey);
    const games = [...store.games].sort((a, b) => a.sort_order - b.sort_order);
    const settings = store.settings;
    const weekStartDayKey = getWeekWindowStartDayKey(dayKey);
    const rawChallenges = store.challenges.filter((c) =>
      c.is_active && (c.challenge_date === dayKey || (c.challenge_type === 'weekly' && c.challenge_date >= weekStartDayKey))
    );
    const achievements = store.achievements.filter((a) => a.is_active);
    const leaderboard = computeLocalLeaderboard(store, query.scope || 'global', query.gameId || '', Number(query.page) || 1, Number(query.limit) || 10);

    let profile = null;
    let userAchievements = [];
    let transactions = [];
    let recentSubmissions = [];
    let claimedChallengeIds = [];
    let notifications = [];

    if (optionalUser?.id) {
      profile = await ensureLocalProfile(store, optionalUser, storePath);
      userAchievements = store.userAchievements.filter((ua) => ua.user_id === optionalUser.id);
      transactions = store.transactions.filter((tx) => tx.user_id === optionalUser.id).slice(0, 30);
      recentSubmissions = store.submissions.filter((sub) => sub.user_id === optionalUser.id).slice(0, 40);
      claimedChallengeIds = store.challengeClaims.filter((c) => c.user_id === optionalUser.id).map((c) => c.challenge_id);
      notifications = store.notifications.filter((n) => n.user_id === optionalUser.id).slice(0, 20);
    }

    const challenges = attachChallengeProgress(rawChallenges, recentSubmissions, claimedChallengeIds, dayKey);

    return {
      success: true,
      storageMode: 'local-dev',
      settings,
      games,
      challenges,
      achievements,
      leaderboard,
      scoreDisclaimer: SCORE_DISCLAIMER,
      profile,
      userAchievements,
      transactions,
      recentSubmissions: recentSubmissions.slice(0, 20),
      claimedChallengeIds,
      notifications,
    };
  }

  // Supabase Path
  const weekStartDayKey = getWeekWindowStartDayKey(dayKey);
  const [settingsRes, gamesRes, achRes, chalRes] = await Promise.all([
    serviceClient.from('gaming_reward_settings').select('*').eq('id', 'default').maybeSingle(),
    serviceClient.from('gaming_games').select('*').order('sort_order', { ascending: true }),
    serviceClient.from('gaming_achievements').select('*').eq('is_active', true),
    serviceClient.from('gaming_daily_challenges').select('*').gte('challenge_date', weekStartDayKey).eq('is_active', true),
  ]);

  let rawChallenges = (chalRes.data || []).filter(
    (c) => c.challenge_date === dayKey || c.challenge_type === 'weekly'
  );
  if (!rawChallenges.some((c) => c.challenge_date === dayKey)) {
    const defaults = defaultChallengesForDay(dayKey).map(({ id: _omit, ...rest }) => rest);
    const { data: insertedChal } = await serviceClient.from('gaming_daily_challenges').upsert(defaults, { onConflict: 'challenge_date,challenge_type,game_id' }).select('*');
    if (Array.isArray(insertedChal) && insertedChal.length > 0) {
      const seen = new Set(rawChallenges.map((c) => c.id));
      rawChallenges = [...rawChallenges, ...insertedChal.filter((c) => !seen.has(c.id))];
    }
  }

  const leaderboard = await querySupabaseLeaderboard(serviceClient, query.scope || 'global', query.gameId || '', Number(query.page) || 1, Number(query.limit) || 10);

  let profile = null;
  let userAchievements = [];
  let transactions = [];
  let recentSubmissions = [];
  let claimedChallengeIds = [];
  let notifications = [];

  if (optionalUser?.id) {
    profile = await ensureSupabaseProfile(serviceClient, optionalUser);
    const [uaRes, txRes, subRes, clmRes, notifRes] = await Promise.all([
      serviceClient.from('gaming_user_achievements').select('*').eq('user_id', optionalUser.id).order('unlocked_at', { ascending: false }),
      serviceClient.from('gaming_point_transactions').select('*').eq('user_id', optionalUser.id).order('created_at', { ascending: false }).limit(30),
      serviceClient.from('gaming_score_submissions').select('*').eq('user_id', optionalUser.id).order('created_at', { ascending: false }).limit(40),
      serviceClient.from('gaming_challenge_claims').select('challenge_id').eq('user_id', optionalUser.id),
      serviceClient.from('gaming_notifications').select('*').eq('user_id', optionalUser.id).order('created_at', { ascending: false }).limit(20),
    ]);
    userAchievements = uaRes.data || [];
    transactions = txRes.data || [];
    recentSubmissions = subRes.data || [];
    claimedChallengeIds = (clmRes.data || []).map((c) => c.challenge_id);
    notifications = notifRes.data || [];
  }

  const challenges = attachChallengeProgress(rawChallenges, recentSubmissions, claimedChallengeIds, dayKey);

  return {
    success: true,
    storageMode: 'supabase',
    settings: settingsRes.data || DEFAULT_SETTINGS,
    games: (gamesRes.data && gamesRes.data.length > 0) ? gamesRes.data : DEFAULT_GAMES,
    challenges,
    achievements: (achRes.data && achRes.data.length > 0) ? achRes.data : DEFAULT_ACHIEVEMENTS,
    leaderboard,
    scoreDisclaimer: SCORE_DISCLAIMER,
    profile,
    userAchievements,
    transactions,
    recentSubmissions: recentSubmissions.slice(0, 20),
    claimedChallengeIds,
    notifications,
  };
}

async function ensureLocalProfile(store, user, storePath) {
  let profile = store.profiles[user.id];
  if (!profile) {
    const { dayKey, weekKey, monthKey } = getPeriodKeys();
    profile = {
      user_id: user.id,
      display_name: sanitizeDisplayName(user),
      avatar_url: buildAvatarUrl(user),
      selected_frame: 'navy-classic',
      selected_title: 'Bronze Contender',
      selected_theme: 'midnight-navy',
      gaming_score: 350,
      level_name: 'Bronze Player',
      total_points: 0,
      available_points: 0,
      daily_points: 0,
      weekly_points: 0,
      monthly_points: 0,
      points_period_day: dayKey,
      points_period_week: weekKey,
      points_period_month: monthKey,
      games_played: 0,
      games_won: 0,
      current_streak: 0,
      longest_streak: 0,
      last_active_date: null,
      last_login_reward_date: null,
      best_scores: {},
      unlocked_cosmetics: {
        frames: ['navy-classic'],
        titles: ['Bronze Contender'],
        themes: ['midnight-navy'],
      },
      is_suspended: false,
      suspension_reason: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.profiles[user.id] = profile;
    writeLocalStore(store, storePath);
  } else {
    const rolled = rollProfilePeriods(profile);
    if (rolled.daily_points !== profile.daily_points || rolled.weekly_points !== profile.weekly_points || rolled.monthly_points !== profile.monthly_points) {
      store.profiles[user.id] = rolled;
      writeLocalStore(store, storePath);
      profile = rolled;
    }
  }
  const rank = computeUserRankLocal(store, user.id);
  return { ...profile, global_rank: rank };
}

async function ensureSupabaseProfile(serviceClient, user) {
  const { data: existing } = await serviceClient.from('gaming_profiles').select('*').eq('user_id', user.id).maybeSingle();
  let profile = existing;
  if (!profile) {
    const { dayKey, weekKey, monthKey } = getPeriodKeys();
    const row = {
      user_id: user.id,
      display_name: sanitizeDisplayName(user),
      avatar_url: buildAvatarUrl(user),
      points_period_day: dayKey,
      points_period_week: weekKey,
      points_period_month: monthKey,
    };
    const { data: inserted, error } = await serviceClient.from('gaming_profiles').insert(row).select('*').single();
    if (error) throw new GamingError(503, 'Could not initialize gaming profile.', 'PROFILE_INIT_FAILED');
    profile = inserted;
  } else {
    const rolled = rollProfilePeriods(profile);
    if (rolled.daily_points !== profile.daily_points || rolled.weekly_points !== profile.weekly_points || rolled.monthly_points !== profile.monthly_points) {
      const { data: updated } = await serviceClient
        .from('gaming_profiles')
        .update({
          daily_points: rolled.daily_points,
          weekly_points: rolled.weekly_points,
          monthly_points: rolled.monthly_points,
          points_period_day: rolled.points_period_day,
          points_period_week: rolled.points_period_week,
          points_period_month: rolled.points_period_month,
        })
        .eq('user_id', user.id)
        .select('*')
        .single();
      profile = updated || rolled;
    }
  }
  const { count } = await serviceClient
    .from('gaming_profiles')
    .select('*', { count: 'exact', head: true })
    .or(`total_points.gt.${profile.total_points},and(total_points.eq.${profile.total_points},gaming_score.gt.${profile.gaming_score})`);
  return { ...profile, global_rank: (count || 0) + 1 };
}

function computeUserRankLocal(store, userId) {
  const list = Object.values(store.profiles).sort((a, b) => (b.total_points - a.total_points) || (b.gaming_score - a.gaming_score));
  const idx = list.findIndex((p) => p.user_id === userId);
  return idx >= 0 ? idx + 1 : 1;
}

function computeLocalLeaderboard(store, scope = 'global', gameId = '', page = 1, limit = 10) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, Math.min(50, limit));
  const { dayKey, weekKey, monthKey } = getPeriodKeys();
  const profiles = Object.values(store.profiles).filter((p) => !p.is_suspended);

  let rows = profiles.map((p) => {
    let pointsTotal = p.total_points || 0;
    let bestGameScore = 0;
    if (scope === 'daily') {
      pointsTotal = p.points_period_day === dayKey ? (p.daily_points || 0) : 0;
    } else if (scope === 'weekly') {
      pointsTotal = p.points_period_week === weekKey ? (p.weekly_points || 0) : 0;
    } else if (scope === 'monthly') {
      pointsTotal = p.points_period_month === monthKey ? (p.monthly_points || 0) : 0;
    } else if (scope === 'game' && gameId) {
      bestGameScore = Number(p.best_scores?.[gameId] || 0);
      pointsTotal = bestGameScore;
    }
    return {
      user_id: p.user_id,
      display_name: p.display_name,
      avatar_url: p.avatar_url,
      selected_frame: p.selected_frame,
      level_name: p.level_name,
      gaming_score: p.gaming_score,
      points_total: pointsTotal,
      best_game_score: bestGameScore,
    };
  });

  if (scope === 'game' && gameId) {
    rows = rows.filter((r) => r.best_game_score > 0).sort((a, b) => b.best_game_score - a.best_game_score || b.gaming_score - a.gaming_score);
  } else {
    rows = rows.sort((a, b) => b.points_total - a.points_total || b.gaming_score - a.gaming_score);
  }

  const total = rows.length;
  const start = (safePage - 1) * safeLimit;
  const entries = rows.slice(start, start + safeLimit).map((r, i) => ({
    ...r,
    rank: start + i + 1,
  }));

  return { scope, gameId, page: safePage, limit: safeLimit, total, entries };
}

async function querySupabaseLeaderboard(serviceClient, scope = 'global', gameId = '', page = 1, limit = 10) {
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, Math.min(50, limit));
  const from = (safePage - 1) * safeLimit;
  const to = from + safeLimit - 1;
  const { dayKey, weekKey, monthKey } = getPeriodKeys();

  const resolvedScope = scope === 'game' && gameId ? `game:${gameId}` : scope;
  const periodKey =
    resolvedScope === 'daily'
      ? dayKey
      : resolvedScope === 'weekly'
        ? weekKey
        : resolvedScope === 'monthly'
          ? monthKey
          : 'all';

  const orderCol = resolvedScope.startsWith('game:') ? 'best_game_score' : 'points_total';
  const { data, count } = await serviceClient
    .from('gaming_leaderboards')
    .select('user_id, display_name, avatar_url, selected_frame, level_name, gaming_score, points_total, best_game_score', { count: 'exact' })
    .eq('scope', resolvedScope)
    .eq('period_key', periodKey)
    .order(orderCol, { ascending: false })
    .order('gaming_score', { ascending: false })
    .range(from, to);

  return {
    scope,
    gameId,
    page: safePage,
    limit: safeLimit,
    total: count || 0,
    entries: (data || []).map((row, idx) => ({ ...row, rank: from + idx + 1 })),
  };
}

export async function startGameSession(requestHeaders = {}, body = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const now = dependencies.now || Date.now;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);

  const gameId = String(body?.gameId || '').trim();
  if (!gameId) throw new GamingError(400, 'Select a valid game to start.', 'INVALID_GAME');

  const nowMs = now();
  const sessionNonce = randomBytes(24).toString('base64url');
  const startedAt = new Date(nowMs).toISOString();
  const expiresAt = new Date(nowMs + 4 * 3600 * 1000).toISOString();
  const ipHash = createHash('sha256').update(String(requestHeaders['x-forwarded-for'] || 'local')).digest('hex').slice(0, 24);

  if (useLocal) {
    const store = readLocalStore(storePath, getPeriodKeys(nowMs).dayKey);
    if (!store.settings.gaming_zone_enabled) {
      throw new GamingError(403, 'Gaming Zone is temporarily paused by administrator.', 'ZONE_DISABLED');
    }
    const profile = await ensureLocalProfile(store, user, storePath);
    if (profile.is_suspended) {
      throw new GamingError(403, profile.suspension_reason || 'Gaming access is currently suspended for your account.', 'SUSPENDED');
    }
    const game = store.games.find((g) => g.id === gameId);
    if (!game || !game.is_enabled) {
      throw new GamingError(403, 'This game is currently unavailable.', 'GAME_DISABLED');
    }

    // Rate limit session starts: max 25 in last 10 mins
    const cutoff = nowMs - 10 * 60 * 1000;
    const recentCount = Object.values(store.sessions).filter(
      (s) => s.user_id === user.id && new Date(s.started_at).getTime() >= cutoff
    ).length;
    if (recentCount >= 25) {
      throw new GamingError(429, 'Too many game sessions started recently. Take a short break.', 'RATE_LIMITED');
    }

    const sessionId = randomUUID();
    store.sessions[sessionId] = {
      id: sessionId,
      user_id: user.id,
      game_id: gameId,
      session_nonce: sessionNonce,
      status: 'active',
      started_at: startedAt,
      expires_at: expiresAt,
      completed_at: null,
      client_ip_hash: ipHash,
    };
    writeLocalStore(store, storePath);
    return { success: true, session: { sessionId, sessionNonce, gameId, startedAt, expiresAt } };
  }

  const [settingsRes, gameRes] = await Promise.all([
    serviceClient.from('gaming_reward_settings').select('*').eq('id', 'default').maybeSingle(),
    serviceClient.from('gaming_games').select('*').eq('id', gameId).maybeSingle(),
  ]);
  const settings = settingsRes.data || DEFAULT_SETTINGS;
  if (!settings.gaming_zone_enabled) {
    throw new GamingError(403, 'Gaming Zone is temporarily paused by administrator.', 'ZONE_DISABLED');
  }
  const profile = await ensureSupabaseProfile(serviceClient, user);
  if (profile.is_suspended) {
    throw new GamingError(403, profile.suspension_reason || 'Gaming access is currently suspended for your account.', 'SUSPENDED');
  }
  const game = gameRes.data;
  if (!game || !game.is_enabled) {
    throw new GamingError(403, 'This game is currently unavailable.', 'GAME_DISABLED');
  }

  const cutoffIso = new Date(nowMs - 10 * 60 * 1000).toISOString();
  const { count: recentCount } = await serviceClient
    .from('gaming_sessions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .gte('started_at', cutoffIso);
  if ((recentCount || 0) >= 25) {
    throw new GamingError(429, 'Too many game sessions started recently. Take a short break.', 'RATE_LIMITED');
  }

  const { data: created, error } = await serviceClient
    .from('gaming_sessions')
    .insert({
      user_id: user.id,
      game_id: gameId,
      session_nonce: sessionNonce,
      started_at: startedAt,
      expires_at: expiresAt,
      client_ip_hash: ipHash,
    })
    .select('*')
    .single();
  if (error || !created) {
    throw new GamingError(503, 'Unable to initialize game session.', 'SESSION_CREATE_FAILED');
  }

  return {
    success: true,
    session: {
      sessionId: created.id,
      sessionNonce: created.session_nonce,
      gameId: created.game_id,
      startedAt: created.started_at,
      expiresAt: created.expires_at,
    },
  };
}

export async function submitGameScore(requestHeaders = {}, body = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const now = dependencies.now || Date.now;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);

  const { sessionId, sessionNonce, gameId, rawScore, won = false, durationMs, movesCount = 0, idempotencyKey, telemetry = {} } = body || {};
  if (!sessionId || !sessionNonce || !gameId || !idempotencyKey) {
    throw new GamingError(400, 'Complete session token and submission ID are required.', 'MISSING_FIELDS');
  }

  const nowMs = now();
  const { dayKey, weekKey, monthKey } = getPeriodKeys(nowMs);
  const prevDayKey = getPreviousDayKey(dayKey);

  if (useLocal) {
    const store = readLocalStore(storePath, dayKey);
    if (!store.settings.gaming_zone_enabled) {
      throw new GamingError(403, 'Gaming Zone is temporarily disabled.', 'ZONE_DISABLED');
    }
    const profile = await ensureLocalProfile(store, user, storePath);
    if (profile.is_suspended) {
      throw new GamingError(403, profile.suspension_reason || 'Gaming access is suspended.', 'SUSPENDED');
    }
    const game = store.games.find((g) => g.id === gameId);
    if (!game || !game.is_enabled) {
      throw new GamingError(403, 'Game is currently disabled.', 'GAME_DISABLED');
    }

    const session = store.sessions[sessionId];
    if (!session || session.user_id !== user.id || session.game_id !== gameId) {
      throw new GamingError(404, 'Game session not found.', 'SESSION_NOT_FOUND');
    }
    const nonceBufA = Buffer.from(String(session.session_nonce));
    const nonceBufB = Buffer.from(String(sessionNonce));
    if (nonceBufA.length !== nonceBufB.length || !timingSafeEqual(nonceBufA, nonceBufB)) {
      throw new GamingError(403, 'Invalid game session signature.', 'INVALID_NONCE');
    }
    if (session.status !== 'active') {
      throw new GamingError(409, 'This game session has already been submitted.', 'DUPLICATE_SESSION');
    }
    if (new Date(session.expires_at).getTime() < nowMs) {
      session.status = 'expired';
      writeLocalStore(store, storePath);
      throw new GamingError(410, 'Game session expired. Start a new round.', 'SESSION_EXPIRED');
    }
    if (store.submissions.some((s) => s.submission_idempotency_key === idempotencyKey)) {
      throw new GamingError(409, 'Duplicate score submission detected and blocked.', 'DUPLICATE_SUBMISSION');
    }

    const serverElapsedMs = nowMs - new Date(session.started_at).getTime();
    const validation = validateGameplaySubmission(game, {
      rawScore,
      won,
      durationMs,
      movesCount,
      serverElapsedMs,
    });

    const rawPoints = computeSessionPointsAward(game, validation);

    // Enforce per-game daily cap + global daily cap
    const gameEarnedToday = store.transactions
      .filter((t) => t.user_id === user.id && t.game_id === gameId && t.created_at.slice(0, 10) === dayKey)
      .reduce((sum, t) => sum + (t.points_delta || 0), 0);
    const roomInGameCap = Math.max(0, (game.daily_points_cap || 100) - gameEarnedToday);
    const roomInGlobalCap = Math.max(0, (store.settings.daily_global_points_cap || 150) - (profile.daily_points || 0));
    let sessionPointsAwarded = validation.isSuspicious ? 0 : Math.min(rawPoints, roomInGameCap, roomInGlobalCap);

    // Lock session immediately
    session.status = validation.isSuspicious ? 'flagged' : 'completed';
    session.completed_at = new Date(nowMs).toISOString();

    const prevScore = profile.gaming_score || 350;
    const prevLevel = profile.level_name || 'Bronze Player';
    const nextBestScores = { ...(profile.best_scores || {}) };
    if (!validation.isSuspicious && validation.verifiedScore > (Number(nextBestScores[gameId]) || 0)) {
      nextBestScores[gameId] = validation.verifiedScore;
    }

    let nextStreak = profile.current_streak || 0;
    if (!validation.isSuspicious) {
      if (profile.last_active_date === prevDayKey) {
        nextStreak += 1;
      } else if (profile.last_active_date !== dayKey) {
        nextStreak = 1;
      }
    }
    const nextLongestStreak = Math.max(profile.longest_streak || 0, nextStreak);
    const nextGamesPlayed = (profile.games_played || 0) + (validation.isSuspicious ? 0 : 1);
    const nextGamesWon = (profile.games_won || 0) + (validation.won ? 1 : 0);

    const ownedAchSet = new Set(store.userAchievements.filter((ua) => ua.user_id === user.id).map((ua) => ua.achievement_id));
    const draftProfile = {
      ...profile,
      games_played: nextGamesPlayed,
      games_won: nextGamesWon,
      current_streak: nextStreak,
      longest_streak: nextLongestStreak,
      last_active_date: validation.isSuspicious ? profile.last_active_date : dayKey,
      best_scores: nextBestScores,
    };
    draftProfile.gaming_score = calculateMehandaGamingScore({
      gamesPlayed: draftProfile.games_played,
      gamesWon: draftProfile.games_won,
      currentStreak: draftProfile.current_streak,
      longestStreak: draftProfile.longest_streak,
      bestScores: draftProfile.best_scores,
      badgesCount: ownedAchSet.size,
    });

    const unlockedNow = validation.isSuspicious ? [] : evaluateUnlockedAchievements(draftProfile, store.achievements, ownedAchSet);
    let badgeBonusPoints = 0;
    const unlockedCosmetics = {
      frames: [...(profile.unlocked_cosmetics?.frames || ['navy-classic'])],
      titles: [...(profile.unlocked_cosmetics?.titles || ['Bronze Contender'])],
      themes: [...(profile.unlocked_cosmetics?.themes || ['midnight-navy'])],
    };

    for (const ach of unlockedNow) {
      store.userAchievements.unshift({
        id: randomUUID(),
        user_id: user.id,
        achievement_id: ach.id,
        unlocked_at: new Date(nowMs).toISOString(),
      });
      badgeBonusPoints += Number(ach.reward_points) || 0;
      if (ach.reward_frame && !unlockedCosmetics.frames.includes(ach.reward_frame)) unlockedCosmetics.frames.push(ach.reward_frame);
      if (ach.reward_title && !unlockedCosmetics.titles.includes(ach.reward_title)) unlockedCosmetics.titles.push(ach.reward_title);
    }

    const totalAddedPoints = sessionPointsAwarded + badgeBonusPoints;
    const finalScore = calculateMehandaGamingScore({
      gamesPlayed: draftProfile.games_played,
      gamesWon: draftProfile.games_won,
      currentStreak: draftProfile.current_streak,
      longestStreak: draftProfile.longest_streak,
      bestScores: draftProfile.best_scores,
      badgesCount: ownedAchSet.size,
    });
    const nextLevel = getLevelForGamingScore(finalScore);
    const scoreDelta = finalScore - prevScore;

    const updatedProfile = {
      ...draftProfile,
      gaming_score: finalScore,
      level_name: nextLevel,
      total_points: (profile.total_points || 0) + totalAddedPoints,
      available_points: (profile.available_points || 0) + totalAddedPoints,
      daily_points: (profile.daily_points || 0) + totalAddedPoints,
      weekly_points: (profile.weekly_points || 0) + totalAddedPoints,
      monthly_points: (profile.monthly_points || 0) + totalAddedPoints,
      points_period_day: dayKey,
      points_period_week: weekKey,
      points_period_month: monthKey,
      unlocked_cosmetics: unlockedCosmetics,
      updated_at: new Date(nowMs).toISOString(),
    };
    store.profiles[user.id] = updatedProfile;

    const submissionId = randomUUID();
    const submissionRow = {
      id: submissionId,
      session_id: sessionId,
      user_id: user.id,
      game_id: gameId,
      submission_idempotency_key: idempotencyKey,
      raw_score: validation.rawScore,
      verified_score: validation.verifiedScore,
      won: validation.won,
      duration_ms: validation.durationMs,
      moves_count: validation.movesCount,
      points_awarded: sessionPointsAwarded,
      score_delta: scoreDelta,
      is_suspicious: validation.isSuspicious,
      suspicious_reason: validation.suspiciousReason,
      telemetry: telemetry && typeof telemetry === 'object' ? telemetry : {},
      created_at: new Date(nowMs).toISOString(),
    };
    store.submissions.unshift(submissionRow);

    if (sessionPointsAwarded > 0) {
      store.transactions.unshift({
        id: randomUUID(),
        user_id: user.id,
        submission_id: submissionId,
        game_id: gameId,
        tx_type: 'game_reward',
        points_delta: sessionPointsAwarded,
        balance_after: updatedProfile.available_points - badgeBonusPoints,
        description: `${game.title} verified round (Score ${validation.verifiedScore})`,
        idempotency_key: `tx-${idempotencyKey}`,
        created_at: new Date(nowMs).toISOString(),
      });
      store.notifications.unshift({
        id: randomUUID(),
        user_id: user.id,
        category: 'points',
        title: `+${sessionPointsAwarded} Gaming Points Earned`,
        message: `Earned ${sessionPointsAwarded} pts playing ${game.title}!`,
        is_read: false,
        created_at: new Date(nowMs).toISOString(),
      });
    }

    for (const ach of unlockedNow) {
      if ((ach.reward_points || 0) > 0) {
        store.transactions.unshift({
          id: randomUUID(),
          user_id: user.id,
          submission_id: submissionId,
          game_id: gameId,
          tx_type: 'badge_bonus',
          points_delta: ach.reward_points,
          balance_after: updatedProfile.available_points,
          description: `Badge Unlocked: ${ach.title}`,
          idempotency_key: `ach-${user.id}-${ach.id}`,
          created_at: new Date(nowMs).toISOString(),
        });
      }
      store.notifications.unshift({
        id: randomUUID(),
        user_id: user.id,
        category: 'badge',
        title: `Badge Unlocked: ${ach.title}`,
        message: `${ach.description} (+${ach.reward_points} bonus points)`,
        is_read: false,
        created_at: new Date(nowMs).toISOString(),
      });
    }

    if (nextLevel !== prevLevel && finalScore > prevScore) {
      store.notifications.unshift({
        id: randomUUID(),
        user_id: user.id,
        category: 'level',
        title: `Level Up: ${nextLevel}!`,
        message: `Your Mehanda Gaming Score rose to ${finalScore} (${nextLevel}).`,
        is_read: false,
        created_at: new Date(nowMs).toISOString(),
      });
    }

    writeLocalStore(store, storePath);

    return {
      success: true,
      submission: submissionRow,
      profile: { ...updatedProfile, global_rank: computeUserRankLocal(store, user.id) },
      unlockedAchievements: unlockedNow,
      pointsAwarded: totalAddedPoints,
      capReached: !validation.isSuspicious && rawPoints > sessionPointsAwarded,
    };
  }

  // Supabase Path
  const [settingsRes, gameRes, sessionRes] = await Promise.all([
    serviceClient.from('gaming_reward_settings').select('*').eq('id', 'default').maybeSingle(),
    serviceClient.from('gaming_games').select('*').eq('id', gameId).maybeSingle(),
    serviceClient.from('gaming_sessions').select('*').eq('id', sessionId).maybeSingle(),
  ]);

  const settings = settingsRes.data || DEFAULT_SETTINGS;
  if (!settings.gaming_zone_enabled) {
    throw new GamingError(403, 'Gaming Zone is temporarily disabled.', 'ZONE_DISABLED');
  }
  const profile = await ensureSupabaseProfile(serviceClient, user);
  if (profile.is_suspended) {
    throw new GamingError(403, profile.suspension_reason || 'Gaming access is suspended.', 'SUSPENDED');
  }
  const game = gameRes.data;
  if (!game || !game.is_enabled) {
    throw new GamingError(403, 'Game is currently disabled.', 'GAME_DISABLED');
  }
  const session = sessionRes.data;
  if (!session || session.user_id !== user.id || session.game_id !== gameId) {
    throw new GamingError(404, 'Game session not found.', 'SESSION_NOT_FOUND');
  }

  const nonceBufA = Buffer.from(String(session.session_nonce));
  const nonceBufB = Buffer.from(String(sessionNonce));
  if (nonceBufA.length !== nonceBufB.length || !timingSafeEqual(nonceBufA, nonceBufB)) {
    throw new GamingError(403, 'Invalid game session signature.', 'INVALID_NONCE');
  }
  if (session.status !== 'active') {
    throw new GamingError(409, 'This game session has already been submitted.', 'DUPLICATE_SESSION');
  }
  if (new Date(session.expires_at).getTime() < nowMs) {
    await serviceClient.from('gaming_sessions').update({ status: 'expired' }).eq('id', sessionId).eq('status', 'active');
    throw new GamingError(410, 'Game session expired. Start a new round.', 'SESSION_EXPIRED');
  }

  const serverElapsedMs = nowMs - new Date(session.started_at).getTime();
  const validation = validateGameplaySubmission(game, {
    rawScore,
    won,
    durationMs,
    movesCount,
    serverElapsedMs,
  });

  // Atomically claim session before awarding points
  const nextStatus = validation.isSuspicious ? 'flagged' : 'completed';
  const { data: lockedSession } = await serviceClient
    .from('gaming_sessions')
    .update({ status: nextStatus, completed_at: new Date(nowMs).toISOString() })
    .eq('id', sessionId)
    .eq('status', 'active')
    .select('id')
    .maybeSingle();

  if (!lockedSession) {
    throw new GamingError(409, 'This game session has already been submitted.', 'DUPLICATE_SESSION');
  }

  const rawPoints = computeSessionPointsAward(game, validation);
  const { data: todayGameTx } = await serviceClient
    .from('gaming_point_transactions')
    .select('points_delta')
    .eq('user_id', user.id)
    .eq('game_id', gameId)
    .gte('created_at', `${dayKey}T00:00:00.000Z`);

  const gameEarnedToday = (todayGameTx || []).reduce((s, r) => s + (r.points_delta || 0), 0);
  const roomInGameCap = Math.max(0, (game.daily_points_cap || 100) - gameEarnedToday);
  const roomInGlobalCap = Math.max(0, (settings.daily_global_points_cap || 150) - (profile.daily_points || 0));
  const sessionPointsAwarded = validation.isSuspicious ? 0 : Math.min(rawPoints, roomInGameCap, roomInGlobalCap);

  const prevScore = profile.gaming_score || 350;
  const prevLevel = profile.level_name || 'Bronze Player';
  const nextBestScores = { ...(profile.best_scores || {}) };
  if (!validation.isSuspicious && validation.verifiedScore > (Number(nextBestScores[gameId]) || 0)) {
    nextBestScores[gameId] = validation.verifiedScore;
  }

  let nextStreak = profile.current_streak || 0;
  if (!validation.isSuspicious) {
    if (profile.last_active_date === prevDayKey) nextStreak += 1;
    else if (profile.last_active_date !== dayKey) nextStreak = 1;
  }
  const nextLongestStreak = Math.max(profile.longest_streak || 0, nextStreak);
  const nextGamesPlayed = (profile.games_played || 0) + (validation.isSuspicious ? 0 : 1);
  const nextGamesWon = (profile.games_won || 0) + (validation.won ? 1 : 0);

  const [achListRes, ownedRes] = await Promise.all([
    serviceClient.from('gaming_achievements').select('*').eq('is_active', true),
    serviceClient.from('gaming_user_achievements').select('achievement_id').eq('user_id', user.id),
  ]);
  const allAchievements = (achListRes.data && achListRes.data.length > 0) ? achListRes.data : DEFAULT_ACHIEVEMENTS;
  const ownedSet = new Set((ownedRes.data || []).map((r) => r.achievement_id));

  const draftProfile = {
    ...profile,
    games_played: nextGamesPlayed,
    games_won: nextGamesWon,
    current_streak: nextStreak,
    longest_streak: nextLongestStreak,
    last_active_date: validation.isSuspicious ? profile.last_active_date : dayKey,
    best_scores: nextBestScores,
  };
  draftProfile.gaming_score = calculateMehandaGamingScore({
    gamesPlayed: draftProfile.games_played,
    gamesWon: draftProfile.games_won,
    currentStreak: draftProfile.current_streak,
    longestStreak: draftProfile.longest_streak,
    bestScores: draftProfile.best_scores,
    badgesCount: ownedSet.size,
  });

  const unlockedNow = validation.isSuspicious ? [] : evaluateUnlockedAchievements(draftProfile, allAchievements, ownedSet);
  let badgeBonusPoints = 0;
  const unlockedCosmetics = {
    frames: [...(profile.unlocked_cosmetics?.frames || ['navy-classic'])],
    titles: [...(profile.unlocked_cosmetics?.titles || ['Bronze Contender'])],
    themes: [...(profile.unlocked_cosmetics?.themes || ['midnight-navy'])],
  };

  for (const ach of unlockedNow) {
    badgeBonusPoints += Number(ach.reward_points) || 0;
    if (ach.reward_frame && !unlockedCosmetics.frames.includes(ach.reward_frame)) unlockedCosmetics.frames.push(ach.reward_frame);
    if (ach.reward_title && !unlockedCosmetics.titles.includes(ach.reward_title)) unlockedCosmetics.titles.push(ach.reward_title);
  }

  const totalAddedPoints = sessionPointsAwarded + badgeBonusPoints;
  const finalScore = calculateMehandaGamingScore({
    gamesPlayed: draftProfile.games_played,
    gamesWon: draftProfile.games_won,
    currentStreak: draftProfile.current_streak,
    longestStreak: draftProfile.longest_streak,
    bestScores: draftProfile.best_scores,
    badgesCount: ownedSet.size,
  });
  const nextLevel = getLevelForGamingScore(finalScore);
  const scoreDelta = finalScore - prevScore;

  const { data: submissionRow, error: subErr } = await serviceClient
    .from('gaming_score_submissions')
    .insert({
      session_id: sessionId,
      user_id: user.id,
      game_id: gameId,
      submission_idempotency_key: idempotencyKey,
      raw_score: validation.rawScore,
      verified_score: validation.verifiedScore,
      won: validation.won,
      duration_ms: validation.durationMs,
      moves_count: validation.movesCount,
      points_awarded: sessionPointsAwarded,
      score_delta: scoreDelta,
      is_suspicious: validation.isSuspicious,
      suspicious_reason: validation.suspiciousReason,
      telemetry: telemetry && typeof telemetry === 'object' ? telemetry : {},
    })
    .select('*')
    .single();

  if (subErr) {
    if (subErr.code === '23505') {
      throw new GamingError(409, 'Duplicate score submission detected and blocked.', 'DUPLICATE_SUBMISSION');
    }
    throw new GamingError(503, 'Could not persist score submission.', 'SUBMISSION_FAILED');
  }

  const nextAvailablePoints = (profile.available_points || 0) + totalAddedPoints;
  const nextTotalPoints = (profile.total_points || 0) + totalAddedPoints;
  const nextDailyPoints = (profile.daily_points || 0) + totalAddedPoints;
  const nextWeeklyPoints = (profile.weekly_points || 0) + totalAddedPoints;
  const nextMonthlyPoints = (profile.monthly_points || 0) + totalAddedPoints;

  const { data: updatedProfile } = await serviceClient
    .from('gaming_profiles')
    .update({
      gaming_score: finalScore,
      level_name: nextLevel,
      total_points: nextTotalPoints,
      available_points: nextAvailablePoints,
      daily_points: nextDailyPoints,
      weekly_points: nextWeeklyPoints,
      monthly_points: nextMonthlyPoints,
      points_period_day: dayKey,
      points_period_week: weekKey,
      points_period_month: monthKey,
      games_played: draftProfile.games_played,
      games_won: draftProfile.games_won,
      current_streak: nextStreak,
      longest_streak: nextLongestStreak,
      last_active_date: draftProfile.last_active_date,
      best_scores: nextBestScores,
      unlocked_cosmetics: unlockedCosmetics,
    })
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (sessionPointsAwarded > 0) {
    await serviceClient.from('gaming_point_transactions').insert({
      user_id: user.id,
      submission_id: submissionRow.id,
      game_id: gameId,
      tx_type: 'game_reward',
      points_delta: sessionPointsAwarded,
      balance_after: nextAvailablePoints - badgeBonusPoints,
      description: `${game.title} verified round (Score ${validation.verifiedScore})`,
      idempotency_key: `tx-${idempotencyKey}`,
    });
    await serviceClient.from('gaming_notifications').insert({
      user_id: user.id,
      category: 'points',
      title: `+${sessionPointsAwarded} Gaming Points Earned`,
      message: `Earned ${sessionPointsAwarded} pts playing ${game.title}!`,
    });
  }

  for (const ach of unlockedNow) {
    await serviceClient.from('gaming_user_achievements').upsert(
      { user_id: user.id, achievement_id: ach.id },
      { onConflict: 'user_id,achievement_id' }
    );
    if ((ach.reward_points || 0) > 0) {
      await serviceClient.from('gaming_point_transactions').insert({
        user_id: user.id,
        submission_id: submissionRow.id,
        game_id: gameId,
        tx_type: 'badge_bonus',
        points_delta: ach.reward_points,
        balance_after: nextAvailablePoints,
        description: `Badge Unlocked: ${ach.title}`,
        idempotency_key: `ach-${user.id}-${ach.id}`,
      });
    }
    await serviceClient.from('gaming_notifications').insert({
      user_id: user.id,
      category: 'badge',
      title: `Badge Unlocked: ${ach.title}`,
      message: `${ach.description} (+${ach.reward_points} bonus points)`,
    });
  }

  if (nextLevel !== prevLevel && finalScore > prevScore) {
    await serviceClient.from('gaming_notifications').insert({
      user_id: user.id,
      category: 'level',
      title: `Level Up: ${nextLevel}!`,
      message: `Your Mehanda Gaming Score rose to ${finalScore} (${nextLevel}).`,
    });
  }

  await syncSupabaseLeaderboardsForProfile(serviceClient, updatedProfile || draftProfile, gameId, dayKey, weekKey, monthKey);

  return {
    success: true,
    submission: submissionRow,
    profile: updatedProfile || draftProfile,
    unlockedAchievements: unlockedNow,
    pointsAwarded: totalAddedPoints,
    capReached: !validation.isSuspicious && rawPoints > sessionPointsAwarded,
  };
}

async function syncSupabaseLeaderboardsForProfile(serviceClient, profile, gameId, dayKey, weekKey, monthKey) {
  const base = {
    user_id: profile.user_id,
    display_name: profile.display_name,
    avatar_url: profile.avatar_url,
    selected_frame: profile.selected_frame,
    level_name: profile.level_name,
    gaming_score: profile.gaming_score,
    updated_at: new Date().toISOString(),
  };
  const upserts = [
    { ...base, scope: 'global', period_key: 'all', points_total: profile.total_points || 0, best_game_score: 0 },
    { ...base, scope: 'daily', period_key: dayKey, points_total: profile.daily_points || 0, best_game_score: 0 },
    { ...base, scope: 'weekly', period_key: weekKey, points_total: profile.weekly_points || 0, best_game_score: 0 },
    { ...base, scope: 'monthly', period_key: monthKey, points_total: profile.monthly_points || 0, best_game_score: 0 },
  ];
  if (gameId && (Number(profile.best_scores?.[gameId]) || 0) > 0) {
    const best = Number(profile.best_scores[gameId]);
    upserts.push({ ...base, scope: `game:${gameId}`, period_key: 'all', points_total: best, best_game_score: best });
  }
  await serviceClient.from('gaming_leaderboards').upsert(upserts, { onConflict: 'scope,period_key,user_id' });
}

export async function claimDailyLoginReward(requestHeaders = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const now = dependencies.now || Date.now;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);
  const { dayKey, weekKey, monthKey } = getPeriodKeys(now());
  const prevDayKey = getPreviousDayKey(dayKey);

  if (useLocal) {
    const store = readLocalStore(storePath, dayKey);
    if (!store.settings.gaming_zone_enabled) throw new GamingError(403, 'Gaming Zone is disabled.', 'ZONE_DISABLED');
    const profile = await ensureLocalProfile(store, user, storePath);
    if (profile.is_suspended) throw new GamingError(403, 'Gaming access is suspended.', 'SUSPENDED');
    if (profile.last_login_reward_date === dayKey) {
      throw new GamingError(409, 'Daily login reward already claimed today.', 'ALREADY_CLAIMED');
    }
    const pts = Math.max(0, Number(store.settings.daily_login_points) || 10);
    let nextStreak = profile.current_streak || 0;
    if (profile.last_active_date === prevDayKey) nextStreak += 1;
    else if (profile.last_active_date !== dayKey) nextStreak = 1;
    const nextLongest = Math.max(profile.longest_streak || 0, nextStreak);
    const ownedSet = new Set(store.userAchievements.filter((ua) => ua.user_id === user.id).map((ua) => ua.achievement_id));
    const draft = { ...profile, current_streak: nextStreak, longest_streak: nextLongest };
    const unlockedNow = evaluateUnlockedAchievements(draft, store.achievements, ownedSet);
    let badgeBonus = 0;
    const unlockedCosmetics = {
      frames: [...(profile.unlocked_cosmetics?.frames || ['navy-classic'])],
      titles: [...(profile.unlocked_cosmetics?.titles || ['Bronze Contender'])],
      themes: [...(profile.unlocked_cosmetics?.themes || ['midnight-navy', 'cyber-slate', 'emerald-vault', 'solar-gold'])],
    };
    for (const ach of unlockedNow) {
      store.userAchievements.unshift({ id: randomUUID(), user_id: user.id, achievement_id: ach.id, unlocked_at: new Date(now()).toISOString() });
      badgeBonus += Number(ach.reward_points) || 0;
      if (ach.reward_frame && !unlockedCosmetics.frames.includes(ach.reward_frame)) unlockedCosmetics.frames.push(ach.reward_frame);
      if (ach.reward_title && !unlockedCosmetics.titles.includes(ach.reward_title)) unlockedCosmetics.titles.push(ach.reward_title);
    }
    const nextScore = calculateMehandaGamingScore({
      gamesPlayed: profile.games_played,
      gamesWon: profile.games_won,
      currentStreak: nextStreak,
      longestStreak: nextLongest,
      bestScores: profile.best_scores,
      badgesCount: ownedSet.size,
    });
    const totalAdded = pts + badgeBonus;

    const updated = {
      ...profile,
      last_login_reward_date: dayKey,
      last_active_date: dayKey,
      current_streak: nextStreak,
      longest_streak: nextLongest,
      gaming_score: nextScore,
      level_name: getLevelForGamingScore(nextScore),
      unlocked_cosmetics: unlockedCosmetics,
      total_points: (profile.total_points || 0) + totalAdded,
      available_points: (profile.available_points || 0) + totalAdded,
      daily_points: (profile.daily_points || 0) + totalAdded,
      weekly_points: (profile.weekly_points || 0) + totalAdded,
      monthly_points: (profile.monthly_points || 0) + totalAdded,
    };
    store.profiles[user.id] = updated;
    store.transactions.unshift({
      id: randomUUID(),
      user_id: user.id,
      submission_id: null,
      game_id: null,
      tx_type: 'daily_login',
      points_delta: pts,
      balance_after: updated.available_points - badgeBonus,
      description: `Daily Login Reward (${dayKey})`,
      idempotency_key: `daily-login-${user.id}-${dayKey}`,
      created_at: new Date(now()).toISOString(),
    });
    store.notifications.unshift({
      id: randomUUID(),
      user_id: user.id,
      category: 'challenge',
      title: `Daily Check-in: +${pts} Points`,
      message: `Streak: ${nextStreak} day(s)! Keep playing daily to grow your Mehanda Gaming Score.`,
      is_read: false,
      created_at: new Date(now()).toISOString(),
    });
    for (const ach of unlockedNow) {
      store.notifications.unshift({
        id: randomUUID(),
        user_id: user.id,
        category: 'badge',
        title: `Streak Badge Unlocked: ${ach.title}`,
        message: `${ach.description} (+${ach.reward_points} bonus points)`,
        is_read: false,
        created_at: new Date(now()).toISOString(),
      });
    }
    writeLocalStore(store, storePath);
    return { success: true, pointsAwarded: totalAdded, unlockedAchievements: unlockedNow, profile: { ...updated, global_rank: computeUserRankLocal(store, user.id) } };
  }

  const [settingsRes, achRes, ownedRes] = await Promise.all([
    serviceClient.from('gaming_reward_settings').select('*').eq('id', 'default').maybeSingle(),
    serviceClient.from('gaming_achievements').select('*').eq('is_active', true),
    serviceClient.from('gaming_user_achievements').select('achievement_id').eq('user_id', user.id),
  ]);
  const settings = settingsRes.data || DEFAULT_SETTINGS;
  if (!settings.gaming_zone_enabled) throw new GamingError(403, 'Gaming Zone is disabled.', 'ZONE_DISABLED');
  const profile = await ensureSupabaseProfile(serviceClient, user);
  if (profile.is_suspended) throw new GamingError(403, 'Gaming access is suspended.', 'SUSPENDED');
  if (profile.last_login_reward_date === dayKey) {
    throw new GamingError(409, 'Daily login reward already claimed today.', 'ALREADY_CLAIMED');
  }

  const pts = Math.max(0, Number(settings.daily_login_points) || 10);
  let nextStreak = profile.current_streak || 0;
  if (profile.last_active_date === prevDayKey) nextStreak += 1;
  else if (profile.last_active_date !== dayKey) nextStreak = 1;
  const nextLongest = Math.max(profile.longest_streak || 0, nextStreak);
  const ownedSet = new Set((ownedRes.data || []).map((r) => r.achievement_id));
  const allAchievements = (achRes.data && achRes.data.length > 0) ? achRes.data : DEFAULT_ACHIEVEMENTS;
  const unlockedNow = evaluateUnlockedAchievements({ ...profile, current_streak: nextStreak, longest_streak: nextLongest }, allAchievements, ownedSet);
  let badgeBonus = 0;
  const unlockedCosmetics = {
    frames: [...(profile.unlocked_cosmetics?.frames || ['navy-classic'])],
    titles: [...(profile.unlocked_cosmetics?.titles || ['Bronze Contender'])],
    themes: [...(profile.unlocked_cosmetics?.themes || ['midnight-navy', 'cyber-slate', 'emerald-vault', 'solar-gold'])],
  };
  for (const ach of unlockedNow) {
    badgeBonus += Number(ach.reward_points) || 0;
    if (ach.reward_frame && !unlockedCosmetics.frames.includes(ach.reward_frame)) unlockedCosmetics.frames.push(ach.reward_frame);
    if (ach.reward_title && !unlockedCosmetics.titles.includes(ach.reward_title)) unlockedCosmetics.titles.push(ach.reward_title);
  }
  const nextScore = calculateMehandaGamingScore({
    gamesPlayed: profile.games_played,
    gamesWon: profile.games_won,
    currentStreak: nextStreak,
    longestStreak: nextLongest,
    bestScores: profile.best_scores,
    badgesCount: ownedSet.size,
  });
  const totalAdded = pts + badgeBonus;
  const nextAvail = (profile.available_points || 0) + totalAdded;

  const { error: txErr } = await serviceClient.from('gaming_point_transactions').insert({
    user_id: user.id,
    tx_type: 'daily_login',
    points_delta: pts,
    balance_after: nextAvail - badgeBonus,
    description: `Daily Login Reward (${dayKey})`,
    idempotency_key: `daily-login-${user.id}-${dayKey}`,
  });
  if (txErr) {
    if (txErr.code === '23505') throw new GamingError(409, 'Daily login reward already claimed today.', 'ALREADY_CLAIMED');
    throw new GamingError(503, 'Unable to record daily login reward.', 'CLAIM_FAILED');
  }

  for (const ach of unlockedNow) {
    await serviceClient.from('gaming_user_achievements').upsert({ user_id: user.id, achievement_id: ach.id }, { onConflict: 'user_id,achievement_id' });
    if ((ach.reward_points || 0) > 0) {
      await serviceClient.from('gaming_point_transactions').insert({
        user_id: user.id,
        tx_type: 'badge_bonus',
        points_delta: ach.reward_points,
        balance_after: nextAvail,
        description: `Badge Unlocked: ${ach.title}`,
        idempotency_key: `ach-${user.id}-${ach.id}`,
      });
    }
    await serviceClient.from('gaming_notifications').insert({
      user_id: user.id,
      category: 'badge',
      title: `Streak Badge Unlocked: ${ach.title}`,
      message: `${ach.description} (+${ach.reward_points} bonus points)`,
    });
  }

  const { data: updated } = await serviceClient
    .from('gaming_profiles')
    .update({
      last_login_reward_date: dayKey,
      last_active_date: dayKey,
      current_streak: nextStreak,
      longest_streak: nextLongest,
      gaming_score: nextScore,
      level_name: getLevelForGamingScore(nextScore),
      unlocked_cosmetics: unlockedCosmetics,
      total_points: (profile.total_points || 0) + totalAdded,
      available_points: nextAvail,
      daily_points: (profile.daily_points || 0) + totalAdded,
      weekly_points: (profile.weekly_points || 0) + totalAdded,
      monthly_points: (profile.monthly_points || 0) + totalAdded,
      points_period_day: dayKey,
      points_period_week: weekKey,
      points_period_month: monthKey,
    })
    .eq('user_id', user.id)
    .select('*')
    .single();

  if (updated) {
    await syncSupabaseLeaderboardsForProfile(serviceClient, updated, null, dayKey, weekKey, monthKey);
  }
  return { success: true, pointsAwarded: totalAdded, unlockedAchievements: unlockedNow, profile: updated || profile };
}

export async function claimChallengeReward(requestHeaders = {}, body = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const now = dependencies.now || Date.now;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);
  const { challengeId } = body || {};
  if (!challengeId) throw new GamingError(400, 'Challenge ID is required.', 'MISSING_CHALLENGE');

  const { dayKey, weekKey, monthKey } = getPeriodKeys(now());

  if (useLocal) {
    const store = readLocalStore(storePath, dayKey);
    const profile = await ensureLocalProfile(store, user, storePath);
    if (profile.is_suspended) throw new GamingError(403, 'Gaming access is suspended.', 'SUSPENDED');
    const challenge = store.challenges.find((c) => c.id === challengeId && c.is_active);
    if (!challenge) throw new GamingError(404, 'Challenge not found.', 'NOT_FOUND');
    if (store.challengeClaims.some((c) => c.user_id === user.id && c.challenge_id === challengeId)) {
      throw new GamingError(409, 'Challenge reward already claimed.', 'ALREADY_CLAIMED');
    }

    const eligibleSubs = store.submissions.filter(
      (s) =>
        s.user_id === user.id &&
        s.game_id === challenge.game_id &&
        !s.is_suspicious &&
        (challenge.challenge_type === 'weekly' || getIstDayKeyFromIso(s.created_at) === dayKey)
    );
    const bestSubScore = eligibleSubs.reduce((m, s) => Math.max(m, s.verified_score || 0), 0);
    const winsCount = eligibleSubs.filter((s) => s.won).length;
    if (bestSubScore < (challenge.target_score || 0) || winsCount < (challenge.target_wins || 0)) {
      throw new GamingError(400, 'Complete the challenge target score/wins in a verified game round first.', 'TARGET_NOT_MET');
    }

    const pts = Math.max(0, Number(challenge.reward_points) || 30);
    store.challengeClaims.push({ id: randomUUID(), user_id: user.id, challenge_id: challengeId, claimed_at: new Date(now()).toISOString() });
    const updated = {
      ...profile,
      total_points: (profile.total_points || 0) + pts,
      available_points: (profile.available_points || 0) + pts,
      daily_points: (profile.daily_points || 0) + pts,
      weekly_points: (profile.weekly_points || 0) + pts,
      monthly_points: (profile.monthly_points || 0) + pts,
    };
    store.profiles[user.id] = updated;
    store.transactions.unshift({
      id: randomUUID(),
      user_id: user.id,
      tx_type: challenge.challenge_type === 'weekly' ? 'weekly_challenge' : 'daily_challenge',
      points_delta: pts,
      balance_after: updated.available_points,
      description: `Challenge Completed: ${challenge.title}`,
      idempotency_key: `chal-${user.id}-${challengeId}`,
      created_at: new Date(now()).toISOString(),
    });
    store.notifications.unshift({
      id: randomUUID(),
      user_id: user.id,
      category: 'challenge',
      title: `Challenge Completed: ${challenge.title}`,
      message: `Claimed +${pts} bonus Gaming Points!`,
      is_read: false,
      created_at: new Date(now()).toISOString(),
    });
    writeLocalStore(store, storePath);
    return { success: true, pointsAwarded: pts, profile: { ...updated, global_rank: computeUserRankLocal(store, user.id) } };
  }

  const profile = await ensureSupabaseProfile(serviceClient, user);
  if (profile.is_suspended) throw new GamingError(403, 'Gaming access is suspended.', 'SUSPENDED');
  const { data: challenge } = await serviceClient.from('gaming_daily_challenges').select('*').eq('id', challengeId).eq('is_active', true).maybeSingle();
  if (!challenge) throw new GamingError(404, 'Challenge not found.', 'NOT_FOUND');

  let subQuery = serviceClient
    .from('gaming_score_submissions')
    .select('verified_score, won')
    .eq('user_id', user.id)
    .eq('game_id', challenge.game_id)
    .eq('is_suspicious', false);
  if (challenge.challenge_type === 'daily') {
    subQuery = subQuery.gte('created_at', getIstDayStartUtcIso(dayKey));
  }
  const { data: subs } = await subQuery;
  const bestSubScore = (subs || []).reduce((m, s) => Math.max(m, s.verified_score || 0), 0);
  const winsCount = (subs || []).filter((s) => s.won).length;
  if (bestSubScore < (challenge.target_score || 0) || winsCount < (challenge.target_wins || 0)) {
    throw new GamingError(400, 'Complete the challenge target score/wins in a verified game round first.', 'TARGET_NOT_MET');
  }

  const { error: claimErr } = await serviceClient
    .from('gaming_challenge_claims')
    .insert({ user_id: user.id, challenge_id: challengeId });
  if (claimErr) {
    if (claimErr.code === '23505') throw new GamingError(409, 'Challenge reward already claimed.', 'ALREADY_CLAIMED');
    throw new GamingError(503, 'Could not claim challenge.', 'CLAIM_FAILED');
  }

  const pts = Math.max(0, Number(challenge.reward_points) || 30);
  const nextAvail = (profile.available_points || 0) + pts;
  const { data: updated } = await serviceClient
    .from('gaming_profiles')
    .update({
      total_points: (profile.total_points || 0) + pts,
      available_points: nextAvail,
      daily_points: (profile.daily_points || 0) + pts,
      weekly_points: (profile.weekly_points || 0) + pts,
      monthly_points: (profile.monthly_points || 0) + pts,
    })
    .eq('user_id', user.id)
    .select('*')
    .single();

  await serviceClient.from('gaming_point_transactions').insert({
    user_id: user.id,
    tx_type: challenge.challenge_type === 'weekly' ? 'weekly_challenge' : 'daily_challenge',
    points_delta: pts,
    balance_after: nextAvail,
    description: `Challenge Completed: ${challenge.title}`,
    idempotency_key: `chal-${user.id}-${challengeId}`,
  });

  if (updated) {
    await syncSupabaseLeaderboardsForProfile(serviceClient, updated, null, dayKey, weekKey, monthKey);
  }
  return { success: true, pointsAwarded: pts, profile: updated || profile };
}

export async function updatePermittedProfileFields(requestHeaders = {}, body = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);

  const patch = {};
  if (typeof body.displayName === 'string') {
    const clean = body.displayName.replace(/[<>]/g, '').trim();
    if (clean.length < 2 || clean.length > 48) {
      throw new GamingError(400, 'Display name must be between 2 and 48 characters.', 'INVALID_NAME');
    }
    patch.display_name = clean;
  }

  const ALLOWED_THEMES = new Set(['midnight-navy', 'cyber-slate', 'emerald-vault', 'solar-gold']);
  if (useLocal) {
    const store = readLocalStore(storePath);
    const profile = await ensureLocalProfile(store, user, storePath);
    const unlocked = profile.unlocked_cosmetics || { frames: ['navy-classic'], titles: ['Bronze Contender'], themes: ['midnight-navy'] };
    if (typeof body.selectedFrame === 'string' && unlocked.frames?.includes(body.selectedFrame)) {
      patch.selected_frame = body.selectedFrame;
    }
    if (typeof body.selectedTitle === 'string' && unlocked.titles?.includes(body.selectedTitle)) {
      patch.selected_title = body.selectedTitle;
    }
    if (typeof body.selectedTheme === 'string' && (unlocked.themes?.includes(body.selectedTheme) || ALLOWED_THEMES.has(body.selectedTheme))) {
      patch.selected_theme = body.selectedTheme;
    }
    const updated = { ...profile, ...patch, updated_at: new Date().toISOString() };
    store.profiles[user.id] = updated;
    writeLocalStore(store, storePath);
    return { success: true, profile: { ...updated, global_rank: computeUserRankLocal(store, user.id) } };
  }

  const profile = await ensureSupabaseProfile(serviceClient, user);
  const unlocked = profile.unlocked_cosmetics || { frames: ['navy-classic'], titles: ['Bronze Contender'], themes: ['midnight-navy'] };
  if (typeof body.selectedFrame === 'string' && unlocked.frames?.includes(body.selectedFrame)) {
    patch.selected_frame = body.selectedFrame;
  }
  if (typeof body.selectedTitle === 'string' && unlocked.titles?.includes(body.selectedTitle)) {
    patch.selected_title = body.selectedTitle;
  }
  if (typeof body.selectedTheme === 'string' && (unlocked.themes?.includes(body.selectedTheme) || ALLOWED_THEMES.has(body.selectedTheme))) {
    patch.selected_theme = body.selectedTheme;
  }

  if (Object.keys(patch).length === 0) {
    return { success: true, profile };
  }

  const { data: updated } = await serviceClient.from('gaming_profiles').update(patch).eq('user_id', user.id).select('*').single();
  if (updated) {
    const { dayKey, weekKey, monthKey } = getPeriodKeys();
    await syncSupabaseLeaderboardsForProfile(serviceClient, updated, null, dayKey, weekKey, monthKey);
  }
  return { success: true, profile: updated || profile };
}

export async function markGamingNotificationsRead(requestHeaders = {}, dependencies = {}) {
  const env = dependencies.env || process.env;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const user = await requireCustomer(requestHeaders, { env, createClient: dependencies.createClient });
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);

  if (useLocal) {
    const store = readLocalStore(storePath);
    store.notifications = store.notifications.map((n) => (n.user_id === user.id ? { ...n, is_read: true } : n));
    writeLocalStore(store, storePath);
    return { success: true };
  }
  await serviceClient.from('gaming_notifications').update({ is_read: true }).eq('user_id', user.id).eq('is_read', false);
  return { success: true };
}

// =============================================================================
// ADMIN GAMING MANAGEMENT (Strict Admin Auth Required)
// =============================================================================
export async function getAdminGamingOverview(requestHeaders = {}, dependencies = {}) {
  await requireAdminUser(requestHeaders, dependencies);
  const env = dependencies.env || process.env;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);

  if (useLocal) {
    const store = readLocalStore(storePath);
    const profiles = Object.values(store.profiles).sort((a, b) => b.total_points - a.total_points);
    const nameById = new Map(profiles.map((p) => [p.user_id, p.display_name]));
    const enrich = (rows = []) => rows.map((r) => ({ ...r, playerName: nameById.get(r.user_id) || 'Player' }));
    const submissions = enrich(store.submissions.slice(0, 60));
    const suspiciousActivity = enrich(store.submissions.filter((s) => s.is_suspicious).slice(0, 40));
    const transactions = enrich(store.transactions.slice(0, 60));
    return {
      success: true,
      storageMode: 'local-dev',
      settings: store.settings,
      games: store.games,
      challenges: store.challenges,
      achievements: store.achievements,
      profiles,
      submissions,
      suspiciousActivity,
      transactions,
      leaderboard: computeLocalLeaderboard(store, 'global', '', 1, 20),
      stats: {
        totalPlayers: profiles.length,
        totalSubmissions: store.submissions.length,
        suspiciousCount: suspiciousActivity.length,
        totalPointsCirculated: profiles.reduce((s, p) => s + (p.total_points || 0), 0),
        suspendedPlayers: profiles.filter((p) => p.is_suspended).length,
      },
    };
  }

  const [settingsRes, gamesRes, chalRes, achRes, profRes, subRes, suspRes, txRes] = await Promise.all([
    serviceClient.from('gaming_reward_settings').select('*').eq('id', 'default').maybeSingle(),
    serviceClient.from('gaming_games').select('*').order('sort_order', { ascending: true }),
    serviceClient.from('gaming_daily_challenges').select('*').order('challenge_date', { ascending: false }).limit(20),
    serviceClient.from('gaming_achievements').select('*'),
    serviceClient.from('gaming_profiles').select('*').order('total_points', { ascending: false }).limit(100),
    serviceClient.from('gaming_score_submissions').select('*').order('created_at', { ascending: false }).limit(60),
    serviceClient.from('gaming_score_submissions').select('*').eq('is_suspicious', true).order('created_at', { ascending: false }).limit(40),
    serviceClient.from('gaming_point_transactions').select('*').order('created_at', { ascending: false }).limit(60),
  ]);

  const profiles = profRes.data || [];
  const nameById = new Map(profiles.map((p) => [p.user_id, p.display_name]));
  const enrich = (rows = []) => rows.map((r) => ({ ...r, playerName: nameById.get(r.user_id) || 'Player' }));
  const suspiciousActivity = enrich(suspRes.data || []);
  return {
    success: true,
    storageMode: 'supabase',
    settings: settingsRes.data || DEFAULT_SETTINGS,
    games: gamesRes.data || DEFAULT_GAMES,
    challenges: chalRes.data || [],
    achievements: achRes.data || DEFAULT_ACHIEVEMENTS,
    profiles,
    submissions: enrich(subRes.data || []),
    suspiciousActivity,
    transactions: enrich(txRes.data || []),
    leaderboard: await querySupabaseLeaderboard(serviceClient, 'global', '', 1, 20),
    stats: {
      totalPlayers: profiles.length,
      totalSubmissions: (subRes.data || []).length,
      suspiciousCount: suspiciousActivity.length,
      totalPointsCirculated: profiles.reduce((s, p) => s + (p.total_points || 0), 0),
      suspendedPlayers: profiles.filter((p) => p.is_suspended).length,
    },
  };
}

export async function performAdminGamingAction(requestHeaders = {}, body = {}, dependencies = {}) {
  const admin = await requireAdminUser(requestHeaders, dependencies);
  const env = dependencies.env || process.env;
  const serviceClient = dependencies.serviceClient || createServiceClient(env, dependencies.createClient);
  const storePath = dependencies.localStorePath || LOCAL_DEV_STORE_PATH;
  const useLocal = await shouldUseLocalDevStore(serviceClient, env, dependencies.forceLocal);
  const action = body?.action;

  if (action === 'update-settings') {
    const patch = {
      ...(typeof body.gamingZoneEnabled === 'boolean' ? { gaming_zone_enabled: body.gamingZoneEnabled } : {}),
      ...(body.dailyLoginPoints != null ? { daily_login_points: Math.max(0, Math.min(200, Number(body.dailyLoginPoints) || 0)) } : {}),
      ...(body.dailyChallengeBonusPoints != null ? { daily_challenge_bonus_points: Math.max(0, Math.min(500, Number(body.dailyChallengeBonusPoints) || 0)) } : {}),
      ...(body.dailyGlobalPointsCap != null ? { daily_global_points_cap: Math.max(10, Math.min(5000, Number(body.dailyGlobalPointsCap) || 150)) } : {}),
      ...(typeof body.redemptionEnabled === 'boolean' ? { redemption_enabled: body.redemptionEnabled } : {}),
      ...(typeof body.redemptionNotice === 'string' ? { redemption_notice: body.redemptionNotice.slice(0, 400) } : {}),
      ...(typeof body.activeAnnouncement === 'string' ? { active_announcement: body.activeAnnouncement.slice(0, 300) } : {}),
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    };
    if (useLocal) {
      const store = readLocalStore(storePath);
      store.settings = { ...store.settings, ...patch };
      writeLocalStore(store, storePath);
      return { success: true, settings: store.settings };
    }
    const { data } = await serviceClient.from('gaming_reward_settings').update(patch).eq('id', 'default').select('*').single();
    return { success: true, settings: data };
  }

  if (action === 'update-game') {
    const gameId = String(body.gameId || '').trim();
    if (!gameId) throw new GamingError(400, 'Game ID is required.');
    const patch = {
      ...(typeof body.isEnabled === 'boolean' ? { is_enabled: body.isEnabled } : {}),
      ...(body.maxPointsPerSession != null ? { max_points_per_session: Math.max(0, Math.min(500, Number(body.maxPointsPerSession) || 0)) } : {}),
      ...(body.dailyPointsCap != null ? { daily_points_cap: Math.max(0, Math.min(2000, Number(body.dailyPointsCap) || 0)) } : {}),
      updated_at: new Date().toISOString(),
    };
    if (useLocal) {
      const store = readLocalStore(storePath);
      store.games = store.games.map((g) => (g.id === gameId ? { ...g, ...patch } : g));
      writeLocalStore(store, storePath);
      return { success: true, games: store.games };
    }
    const { data } = await serviceClient.from('gaming_games').update(patch).eq('id', gameId).select('*').single();
    return { success: true, game: data };
  }

  if (action === 'suspend-user') {
    const targetUserId = String(body.userId || '').trim();
    const suspend = Boolean(body.suspend);
    const reason = typeof body.reason === 'string' ? body.reason.trim().slice(0, 200) : '';
    if (!targetUserId) throw new GamingError(400, 'Player User ID is required.');
    if (useLocal) {
      const store = readLocalStore(storePath);
      if (!store.profiles[targetUserId]) throw new GamingError(404, 'Player profile not found.');
      store.profiles[targetUserId].is_suspended = suspend;
      store.profiles[targetUserId].suspension_reason = suspend ? reason || 'Suspended by administrator.' : null;
      writeLocalStore(store, storePath);
      return { success: true, profile: store.profiles[targetUserId] };
    }
    const { data } = await serviceClient
      .from('gaming_profiles')
      .update({ is_suspended: suspend, suspension_reason: suspend ? reason || 'Suspended by administrator.' : null })
      .eq('user_id', targetUserId)
      .select('*')
      .single();
    if (suspend) {
      await serviceClient.from('gaming_leaderboards').delete().eq('user_id', targetUserId);
    } else if (data) {
      const { dayKey, weekKey, monthKey } = getPeriodKeys();
      await syncSupabaseLeaderboardsForProfile(serviceClient, data, null, dayKey, weekKey, monthKey);
    }
    return { success: true, profile: data };
  }

  if (action === 'toggle-challenge') {
    const challengeId = String(body.challengeId || '').trim();
    const isActive = Boolean(body.isActive);
    if (!challengeId) throw new GamingError(400, 'Challenge ID is required.');
    if (useLocal) {
      const store = readLocalStore(storePath);
      store.challenges = store.challenges.map((c) => (c.id === challengeId ? { ...c, is_active: isActive } : c));
      writeLocalStore(store, storePath);
      return { success: true, challenges: store.challenges };
    }
    const { data } = await serviceClient
      .from('gaming_daily_challenges')
      .update({ is_active: isActive })
      .eq('id', challengeId)
      .select('*')
      .single();
    return { success: true, challenge: data };
  }

  if (action === 'review-suspicious') {
    const submissionId = String(body.submissionId || '').trim();
    const clearFlag = body.clearFlag !== false;
    if (!submissionId) throw new GamingError(400, 'Submission ID is required.');
    if (useLocal) {
      const store = readLocalStore(storePath);
      store.submissions = store.submissions.map((s) =>
        s.id === submissionId ? { ...s, is_suspicious: !clearFlag, suspicious_reason: clearFlag ? null : s.suspicious_reason } : s
      );
      writeLocalStore(store, storePath);
      return { success: true };
    }
    const { data } = await serviceClient
      .from('gaming_score_submissions')
      .update({ is_suspicious: !clearFlag, ...(clearFlag ? { suspicious_reason: null } : {}) })
      .eq('id', submissionId)
      .select('*')
      .single();
    return { success: true, submission: data };
  }

  if (action === 'upsert-challenge') {
    const { dayKey } = getPeriodKeys();
    const row = {
      challenge_date: body.challengeDate || dayKey,
      challenge_type: body.challengeType === 'weekly' ? 'weekly' : 'daily',
      game_id: String(body.gameId || 'snake'),
      title: String(body.title || 'Featured Challenge').trim().slice(0, 80),
      description: String(body.description || 'Complete the verified target score.').trim().slice(0, 200),
      target_score: Math.max(0, Number(body.targetScore) || 50),
      target_wins: Math.max(0, Number(body.targetWins) || 0),
      reward_points: Math.max(5, Math.min(500, Number(body.rewardPoints) || 30)),
      is_active: body.isActive !== false,
    };
    if (useLocal) {
      const store = readLocalStore(storePath);
      const id = body.id || `${row.challenge_type}-${row.game_id}-${row.challenge_date}`;
      const idx = store.challenges.findIndex((c) => c.id === id);
      const next = { id, ...row };
      if (idx >= 0) store.challenges[idx] = next;
      else store.challenges.unshift(next);
      writeLocalStore(store, storePath);
      return { success: true, challenge: next };
    }
    const { data } = await serviceClient
      .from('gaming_daily_challenges')
      .upsert(row, { onConflict: 'challenge_date,challenge_type,game_id' })
      .select('*')
      .single();
    return { success: true, challenge: data };
  }

  if (action === 'toggle-achievement') {
    const achievementId = String(body.achievementId || '').trim();
    const isActive = Boolean(body.isActive);
    const rewardPoints = body.rewardPoints != null ? Math.max(0, Math.min(500, Number(body.rewardPoints) || 0)) : undefined;
    if (useLocal) {
      const store = readLocalStore(storePath);
      store.achievements = store.achievements.map((a) =>
        a.id === achievementId
          ? { ...a, is_active: isActive, ...(rewardPoints !== undefined ? { reward_points: rewardPoints } : {}) }
          : a
      );
      writeLocalStore(store, storePath);
      return { success: true, achievements: store.achievements };
    }
    const { data } = await serviceClient
      .from('gaming_achievements')
      .update({ is_active: isActive, ...(rewardPoints !== undefined ? { reward_points: rewardPoints } : {}) })
      .eq('id', achievementId)
      .select('*')
      .single();
    return { success: true, achievement: data };
  }

  throw new GamingError(400, 'Unsupported admin gaming action.');
}
