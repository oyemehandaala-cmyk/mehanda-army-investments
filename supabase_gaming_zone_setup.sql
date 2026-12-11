-- =============================================================================
-- Mehanda Army Investments Gaming Zone - Safe Idempotent PostgreSQL Migration
-- Non-destructive additive schema only. Zero modifications to existing loan/
-- customer/admin tables. Enforces strict RLS, indexes, and anti-cheat guards.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Gaming Games Catalog
CREATE TABLE IF NOT EXISTS public.gaming_games (
  id text PRIMARY KEY,
  title text NOT NULL,
  slug text NOT NULL UNIQUE,
  category text NOT NULL,
  description text NOT NULL,
  instructions text NOT NULL,
  thumbnail_theme text NOT NULL DEFAULT 'navy-orange',
  icon_key text NOT NULL DEFAULT 'gamepad',
  is_enabled boolean NOT NULL DEFAULT true,
  max_points_per_session integer NOT NULL DEFAULT 20 CHECK (max_points_per_session >= 0 AND max_points_per_session <= 500),
  daily_points_cap integer NOT NULL DEFAULT 100 CHECK (daily_points_cap >= 0 AND daily_points_cap <= 2000),
  max_score_limit integer NOT NULL DEFAULT 100000 CHECK (max_score_limit > 0),
  min_duration_ms integer NOT NULL DEFAULT 2500 CHECK (min_duration_ms >= 500),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Gaming Reward & Platform Settings (Admin Configured)
CREATE TABLE IF NOT EXISTS public.gaming_reward_settings (
  id text PRIMARY KEY DEFAULT 'default',
  gaming_zone_enabled boolean NOT NULL DEFAULT true,
  daily_login_points integer NOT NULL DEFAULT 10 CHECK (daily_login_points >= 0 AND daily_login_points <= 200),
  daily_challenge_bonus_points integer NOT NULL DEFAULT 30 CHECK (daily_challenge_bonus_points >= 0 AND daily_challenge_bonus_points <= 500),
  weekly_challenge_bonus_points integer NOT NULL DEFAULT 60 CHECK (weekly_challenge_bonus_points >= 0 AND weekly_challenge_bonus_points <= 1000),
  daily_global_points_cap integer NOT NULL DEFAULT 150 CHECK (daily_global_points_cap >= 10 AND daily_global_points_cap <= 5000),
  redemption_enabled boolean NOT NULL DEFAULT false,
  redemption_notice text NOT NULL DEFAULT 'Gaming Points are for entertainment, badges, titles, and visual themes only. Any future reward redemption requires explicit Admin approval and is never cash or financial credit.',
  active_announcement text NOT NULL DEFAULT 'Welcome to Mehanda Army Investments Gaming Zone! Play skill games daily to grow your Mehanda Gaming Score (300-900).',
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Gaming Profiles (Per Authenticated User)
CREATE TABLE IF NOT EXISTS public.gaming_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  avatar_url text,
  selected_frame text NOT NULL DEFAULT 'navy-classic',
  selected_title text NOT NULL DEFAULT 'Bronze Contender',
  selected_theme text NOT NULL DEFAULT 'midnight-navy',
  gaming_score integer NOT NULL DEFAULT 350 CHECK (gaming_score >= 300 AND gaming_score <= 900),
  level_name text NOT NULL DEFAULT 'Bronze Player' CHECK (level_name IN ('Bronze Player', 'Silver Player', 'Gold Player', 'Platinum Player', 'Diamond Player')),
  total_points integer NOT NULL DEFAULT 0 CHECK (total_points >= 0),
  available_points integer NOT NULL DEFAULT 0 CHECK (available_points >= 0),
  daily_points integer NOT NULL DEFAULT 0 CHECK (daily_points >= 0),
  weekly_points integer NOT NULL DEFAULT 0 CHECK (weekly_points >= 0),
  monthly_points integer NOT NULL DEFAULT 0 CHECK (monthly_points >= 0),
  points_period_day date NOT NULL DEFAULT CURRENT_DATE,
  points_period_week text NOT NULL DEFAULT to_char(CURRENT_DATE, 'IYYY-"W"IW'),
  points_period_month text NOT NULL DEFAULT to_char(CURRENT_DATE, 'YYYY-MM'),
  games_played integer NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  games_won integer NOT NULL DEFAULT 0 CHECK (games_won >= 0),
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak integer NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  last_active_date date,
  last_login_reward_date date,
  best_scores jsonb NOT NULL DEFAULT '{}'::jsonb,
  unlocked_cosmetics jsonb NOT NULL DEFAULT '{"frames":["navy-classic"],"titles":["Bronze Contender"],"themes":["midnight-navy"]}'::jsonb,
  is_suspended boolean NOT NULL DEFAULT false,
  suspension_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Gaming Sessions (Server-Issued Nonces for Anti-Cheat)
CREATE TABLE IF NOT EXISTS public.gaming_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES public.gaming_games(id) ON DELETE CASCADE,
  session_nonce text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'expired', 'flagged')),
  started_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '4 hours'),
  completed_at timestamptz,
  client_ip_hash text
);

-- 5. Verified Score Submissions (1:1 per session + idempotency key)
CREATE TABLE IF NOT EXISTS public.gaming_score_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL UNIQUE REFERENCES public.gaming_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id text NOT NULL REFERENCES public.gaming_games(id) ON DELETE CASCADE,
  submission_idempotency_key text NOT NULL UNIQUE,
  raw_score integer NOT NULL CHECK (raw_score >= 0),
  verified_score integer NOT NULL CHECK (verified_score >= 0),
  won boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL CHECK (duration_ms >= 0),
  moves_count integer NOT NULL DEFAULT 0 CHECK (moves_count >= 0),
  points_awarded integer NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
  score_delta integer NOT NULL DEFAULT 0,
  is_suspicious boolean NOT NULL DEFAULT false,
  suspicious_reason text,
  telemetry jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Immutable Gaming Point Transactions Ledger
CREATE TABLE IF NOT EXISTS public.gaming_point_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  submission_id uuid REFERENCES public.gaming_score_submissions(id) ON DELETE SET NULL,
  game_id text REFERENCES public.gaming_games(id) ON DELETE SET NULL,
  tx_type text NOT NULL CHECK (tx_type IN ('game_reward', 'daily_login', 'daily_challenge', 'weekly_challenge', 'badge_bonus', 'admin_adjustment')),
  points_delta integer NOT NULL,
  balance_after integer NOT NULL CHECK (balance_after >= 0),
  description text NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 7. Pre-Computed Server-Verified Leaderboards (No Private PII)
CREATE TABLE IF NOT EXISTS public.gaming_leaderboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL,
  period_key text NOT NULL,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  avatar_url text,
  selected_frame text NOT NULL DEFAULT 'navy-classic',
  level_name text NOT NULL DEFAULT 'Bronze Player',
  gaming_score integer NOT NULL DEFAULT 350 CHECK (gaming_score >= 300 AND gaming_score <= 900),
  points_total integer NOT NULL DEFAULT 0 CHECK (points_total >= 0),
  best_game_score integer NOT NULL DEFAULT 0 CHECK (best_game_score >= 0),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (scope, period_key, user_id)
);

-- 8. Gaming Achievements / Badges Catalog
CREATE TABLE IF NOT EXISTS public.gaming_achievements (
  id text PRIMARY KEY,
  title text NOT NULL,
  description text NOT NULL,
  badge_icon text NOT NULL DEFAULT 'award',
  tier text NOT NULL DEFAULT 'bronze' CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum', 'diamond')),
  reward_points integer NOT NULL DEFAULT 10 CHECK (reward_points >= 0),
  reward_frame text,
  reward_title text,
  rule_key text NOT NULL,
  rule_threshold integer NOT NULL DEFAULT 1,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. User Earned Achievements
CREATE TABLE IF NOT EXISTS public.gaming_user_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id text NOT NULL REFERENCES public.gaming_achievements(id) ON DELETE CASCADE,
  unlocked_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, achievement_id)
);

-- 10. Daily & Weekly Challenges + Claim Tracking
CREATE TABLE IF NOT EXISTS public.gaming_daily_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_date date NOT NULL,
  challenge_type text NOT NULL DEFAULT 'daily' CHECK (challenge_type IN ('daily', 'weekly')),
  game_id text NOT NULL REFERENCES public.gaming_games(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL,
  target_score integer NOT NULL DEFAULT 0 CHECK (target_score >= 0),
  target_wins integer NOT NULL DEFAULT 0 CHECK (target_wins >= 0),
  reward_points integer NOT NULL DEFAULT 30 CHECK (reward_points >= 0),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (challenge_date, challenge_type, game_id)
);

CREATE TABLE IF NOT EXISTS public.gaming_challenge_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge_id uuid NOT NULL REFERENCES public.gaming_daily_challenges(id) ON DELETE CASCADE,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, challenge_id)
);

-- 11. Gaming Notifications (In-Zone Toast / Feed)
CREATE TABLE IF NOT EXISTS public.gaming_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('points', 'badge', 'level', 'challenge', 'leaderboard', 'announcement')),
  title text NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- =============================================================================
-- INDEXES FOR FAST QUERIES & RLS PERFORMANCE
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_gaming_profiles_score_pts ON public.gaming_profiles (gaming_score DESC, total_points DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_sessions_user_game ON public.gaming_sessions (user_id, game_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_submissions_user_created ON public.gaming_score_submissions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_submissions_suspicious ON public.gaming_score_submissions (is_suspicious, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_tx_user_created ON public.gaming_point_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_leaderboards_rank ON public.gaming_leaderboards (scope, period_key, points_total DESC, gaming_score DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_user_ach_user ON public.gaming_user_achievements (user_id, unlocked_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_challenges_date ON public.gaming_daily_challenges (challenge_date DESC, is_active);
CREATE INDEX IF NOT EXISTS idx_gaming_notif_user ON public.gaming_notifications (user_id, is_read, created_at DESC);

-- =============================================================================
-- PROTECT GAMING BALANCES / SCORES FROM DIRECT CLIENT TAMPERING
-- =============================================================================
CREATE OR REPLACE FUNCTION public.protect_gaming_profile_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF COALESCE(current_setting('request.jwt.claim.role', true), '') <> 'service_role' THEN
    NEW.gaming_score := OLD.gaming_score;
    NEW.level_name := OLD.level_name;
    NEW.total_points := OLD.total_points;
    NEW.available_points := OLD.available_points;
    NEW.daily_points := OLD.daily_points;
    NEW.weekly_points := OLD.weekly_points;
    NEW.monthly_points := OLD.monthly_points;
    NEW.games_played := OLD.games_played;
    NEW.games_won := OLD.games_won;
    NEW.current_streak := OLD.current_streak;
    NEW.longest_streak := OLD.longest_streak;
    NEW.last_active_date := OLD.last_active_date;
    NEW.last_login_reward_date := OLD.last_login_reward_date;
    NEW.best_scores := OLD.best_scores;
    NEW.unlocked_cosmetics := OLD.unlocked_cosmetics;
    NEW.is_suspended := OLD.is_suspended;
    NEW.suspension_reason := OLD.suspension_reason;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_gaming_profile ON public.gaming_profiles;
CREATE TRIGGER trg_protect_gaming_profile
  BEFORE UPDATE ON public.gaming_profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_gaming_profile_fields();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================
ALTER TABLE public.gaming_games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_reward_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_score_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_point_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_leaderboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_user_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_daily_challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_challenge_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_notifications ENABLE ROW LEVEL SECURITY;

-- Public Catalog / Non-PII Read Policies
DROP POLICY IF EXISTS "Public read gaming games" ON public.gaming_games;
CREATE POLICY "Public read gaming games" ON public.gaming_games
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read reward settings" ON public.gaming_reward_settings;
CREATE POLICY "Public read reward settings" ON public.gaming_reward_settings
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read leaderboards" ON public.gaming_leaderboards;
CREATE POLICY "Public read leaderboards" ON public.gaming_leaderboards
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read achievements" ON public.gaming_achievements;
CREATE POLICY "Public read achievements" ON public.gaming_achievements
  FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "Public read daily challenges" ON public.gaming_daily_challenges;
CREATE POLICY "Public read daily challenges" ON public.gaming_daily_challenges
  FOR SELECT TO anon, authenticated USING (true);

-- Owner-Scoped Private Read / Permitted Appearance Update Policies
DROP POLICY IF EXISTS "Own gaming profile read" ON public.gaming_profiles;
CREATE POLICY "Own gaming profile read" ON public.gaming_profiles
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own gaming profile appearance update" ON public.gaming_profiles;
CREATE POLICY "Own gaming profile appearance update" ON public.gaming_profiles
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own gaming sessions read" ON public.gaming_sessions;
CREATE POLICY "Own gaming sessions read" ON public.gaming_sessions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own gaming submissions read" ON public.gaming_score_submissions;
CREATE POLICY "Own gaming submissions read" ON public.gaming_score_submissions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own point transactions read" ON public.gaming_point_transactions;
CREATE POLICY "Own point transactions read" ON public.gaming_point_transactions
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own achievements read" ON public.gaming_user_achievements;
CREATE POLICY "Own achievements read" ON public.gaming_user_achievements
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own challenge claims read" ON public.gaming_challenge_claims;
CREATE POLICY "Own challenge claims read" ON public.gaming_challenge_claims
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own gaming notifications read" ON public.gaming_notifications;
CREATE POLICY "Own gaming notifications read" ON public.gaming_notifications
  FOR SELECT TO authenticated USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Own gaming notifications update" ON public.gaming_notifications;
CREATE POLICY "Own gaming notifications update" ON public.gaming_notifications
  FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

-- =============================================================================
-- SEED DEFAULT SETTINGS, 6 GAMES, AND STARTER BADGES
-- =============================================================================
INSERT INTO public.gaming_reward_settings (id) VALUES ('default')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.gaming_games (id, title, slug, category, description, instructions, thumbnail_theme, icon_key, max_points_per_session, daily_points_cap, max_score_limit, min_duration_ms, sort_order)
VALUES
  ('snake', 'Neon Snake Arena', 'snake', 'Arcade', 'Steer the cyber serpent across the dark navy grid, collect golden orbs, and avoid walls or your tail.', 'Use Arrow Keys / WASD on desktop or directional touch pads / swipe on mobile.', 'emerald-navy', 'zap', 20, 80, 5000, 3000, 1),
  ('tic-tac-toe', 'Strategic Tic Tac Toe', 'tic-tac-toe', 'Strategy', 'Challenge our smart minimax tactical AI or play Quick Match rounds to earn strategic victory points.', 'Tap or click any empty tile to place X before the AI completes a 3-in-a-row.', 'blue-amber', 'grid', 15, 60, 1000, 2000, 2),
  ('2048', '2048 Vault Fusion', '2048', 'Puzzle', 'Merge matching numbered tiles on a 4x4 grid to forge the legendary 2048 tile and rack up combo points.', 'Use Arrow Keys / WASD or swipe in any direction to slide and combine tiles.', 'amber-navy', 'layers', 25, 100, 100000, 4000, 3),
  ('memory-match', 'Memory Card Match', 'memory-match', 'Brain', 'Flip and pair encrypted finance & strategy symbols with minimum moves and maximum speed bonus.', 'Tap cards two at a time to match all 8 pairs cleanly.', 'indigo-emerald', 'sparkles', 20, 80, 5000, 3000, 4),
  ('brick-breaker', 'Brick Breaker Blitz', 'brick-breaker', 'Action', 'Shatter layered neon barrier blocks using precision paddle angles and multi-hit momentum.', 'Move paddle with Arrow Keys / Mouse or drag left/right on mobile touch.', 'orange-blue', 'shield', 20, 80, 20000, 3500, 5),
  ('car-racing', '2D Turbo Highway', 'car-racing', 'Racing', 'Dodge incoming traffic lanes at rising highway speeds and collect nitro shields cleanly.', 'Steer lanes with Left/Right Arrows, A/D, or left/right touch steer buttons.', 'crimson-amber', 'car', 25, 100, 30000, 3500, 6)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.gaming_achievements (id, title, description, badge_icon, tier, reward_points, reward_frame, reward_title, rule_key, rule_threshold)
VALUES
  ('first-game', 'First Game', 'Complete your first verified game session in Mehanda Gaming Zone.', 'gamepad', 'bronze', 10, 'navy-classic', 'Rookie Challenger', 'games_played', 1),
  ('first-victory', 'First Victory', 'Achieve your very first verified game victory.', 'trophy', 'bronze', 15, 'emerald-pulse', 'Victor I', 'games_won', 1),
  ('hundred-games', '100 Games Played', 'Reach 100 verified games across the Mehanda Gaming Zone.', 'medal', 'platinum', 50, 'platinum-aura', 'Centurion Gamer', 'games_played', 100),
  ('high-score-champion', 'High Score Champion', 'Achieve a Mehanda Gaming Score of 750 or higher.', 'crown', 'diamond', 40, 'diamond-crest', 'Apex Champion', 'gaming_score', 750),
  ('streak-7', '7-Day Streak', 'Play verified sessions for 7 consecutive days.', 'flame', 'silver', 25, 'amber-flame', 'Consistent Player', 'current_streak', 7),
  ('streak-30', '30-Day Streak', 'Maintain a verified 30-day consecutive gaming streak.', 'star', 'diamond', 75, 'diamond-crest', 'Legendary Streaker', 'current_streak', 30),
  ('puzzle-master', 'Puzzle Master', 'Reach 1024+ verified score in 2048 Vault Fusion.', 'brain', 'gold', 25, 'gold-forge', 'Puzzle Master', 'best_2048', 1024),
  ('racing-champion', 'Racing Champion', 'Score 1200+ verified points in 2D Turbo Highway.', 'gauge', 'gold', 25, 'orange-turbo', 'Racing Champion', 'best_car_racing', 1200)
ON CONFLICT (id) DO NOTHING;
