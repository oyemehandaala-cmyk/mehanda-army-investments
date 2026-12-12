import React, { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Bell,
  Car,
  CheckCircle2,
  Coins,
  Crown,
  Flame,
  Gamepad2,
  Grid,
  Home,
  Layers,
  Lock,
  LogIn,
  Medal,
  Play,
  RefreshCw,
  Shield,
  ShieldAlert,
  Sparkles,
  Trophy,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import {
  claimChallengeReward,
  claimDailyLoginReward,
  fetchGamingHub,
  markGamingNotificationsRead,
  startGameSession,
  submitGameScore,
  updateGamingProfile,
} from '../../lib/gamingService';
import MehandaGamingScoreCard from './MehandaGamingScoreCard';

const SnakeGame = lazy(() => import('./games/SnakeGame'));
const TicTacToeGame = lazy(() => import('./games/TicTacToeGame'));
const Game2048 = lazy(() => import('./games/Game2048'));
const MemoryMatchGame = lazy(() => import('./games/MemoryMatchGame'));
const BrickBreakerGame = lazy(() => import('./games/BrickBreakerGame'));
const CarRacingGame = lazy(() => import('./games/CarRacingGame'));

const GAME_COMPONENTS = {
  snake: SnakeGame,
  'tic-tac-toe': TicTacToeGame,
  2048: Game2048,
  'memory-match': MemoryMatchGame,
  'brick-breaker': BrickBreakerGame,
  'car-racing': CarRacingGame,
};

const GAME_THEMES = {
  'emerald-navy': 'from-emerald-500/20 via-blue-900/30 to-[#0B192E] border-emerald-500/30',
  'blue-amber': 'from-blue-500/20 via-indigo-900/30 to-[#0B192E] border-blue-500/30',
  'amber-navy': 'from-orange-500/20 via-amber-900/25 to-[#0B192E] border-orange-500/30',
  'indigo-emerald': 'from-indigo-500/20 via-teal-900/25 to-[#0B192E] border-indigo-500/30',
  'orange-blue': 'from-orange-500/25 via-blue-900/30 to-[#0B192E] border-orange-500/30',
  'crimson-amber': 'from-rose-500/20 via-orange-900/25 to-[#0B192E] border-rose-500/30',
};

const GAME_ICONS = {
  zap: Zap,
  grid: Grid,
  layers: Layers,
  sparkles: Sparkles,
  shield: Shield,
  car: Car,
};

const FRAME_RINGS = {
  'navy-classic': 'ring-2 ring-blue-400/60',
  'emerald-pulse': 'ring-2 ring-emerald-400 shadow-[0_0_12px_rgba(16,185,129,0.5)]',
  'amber-flame': 'ring-2 ring-orange-400 shadow-[0_0_12px_rgba(249,115,22,0.5)]',
  'gold-forge': 'ring-2 ring-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.6)]',
  'orange-turbo': 'ring-2 ring-rose-400 shadow-[0_0_14px_rgba(244,63,94,0.55)]',
  'platinum-aura': 'ring-2 ring-sky-300 shadow-[0_0_14px_rgba(56,189,248,0.55)]',
  'diamond-crest': 'ring-2 ring-emerald-300 shadow-[0_0_16px_rgba(52,211,153,0.7)]',
};

const FRAME_LABELS = {
  'navy-classic': 'Navy Classic',
  'emerald-pulse': 'Emerald Pulse',
  'amber-flame': 'Amber Flame',
  'gold-forge': 'Gold Forge',
  'orange-turbo': 'Orange Turbo',
  'platinum-aura': 'Platinum Aura',
  'diamond-crest': 'Diamond Crest',
};

const THEME_BACKGROUNDS = {
  'midnight-navy': 'bg-[#071222]',
  'cyber-slate': 'bg-gradient-to-b from-[#0A0F1E] via-[#0F172A] to-[#090D16]',
  'emerald-vault': 'bg-gradient-to-b from-[#06181A] via-[#071E22] to-[#061018]',
  'solar-gold': 'bg-gradient-to-b from-[#171107] via-[#121629] to-[#071020]',
};

export default function GamingZone({ authenticatedUser, setCurrentView }) {
  const [activeTab, setActiveTab] = useState('arena');
  const [hub, setHub] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState(null);

  // Leaderboard state
  const [lbScope, setLbScope] = useState('global');
  const [lbGameId, setLbGameId] = useState('snake');
  const [lbPage, setLbPage] = useState(1);

  // Active Game Modal state
  const [activeGame, setActiveGame] = useState(null);
  const [activeSession, setActiveSession] = useState(null);
  const [startingGame, setStartingGame] = useState(false);
  const [submittingScore, setSubmittingScore] = useState(false);
  const [lastGameResult, setLastGameResult] = useState(null);

  // Notifications popover
  const [notifOpen, setNotifOpen] = useState(false);

  // Profile editor state
  const [editName, setEditName] = useState('');
  const [editFrame, setEditFrame] = useState('navy-classic');
  const [editTitle, setEditTitle] = useState('Bronze Contender');
  const [editTheme, setEditTheme] = useState('midnight-navy');
  const [savingProfile, setSavingProfile] = useState(false);
  const [busyAction, setBusyAction] = useState('');

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.setTimeout(() => {
      setToast((cur) => (cur?.message === message ? null : cur));
    }, 5500);
  }, []);

  const loadHub = useCallback(async (opts = {}) => {
    const scope = opts.scope ?? lbScope;
    const gameId = opts.gameId ?? (scope === 'game' ? lbGameId : '');
    const page = opts.page ?? lbPage;
    setError('');
    try {
      const data = await fetchGamingHub({ scope, gameId, page, limit: 10 });
      setHub(data);
      if (data?.profile) {
        setEditName(data.profile.display_name || '');
        setEditFrame(data.profile.selected_frame || 'navy-classic');
        setEditTitle(data.profile.selected_title || 'Bronze Contender');
        setEditTheme(data.profile.selected_theme || 'midnight-navy');
      }
    } catch (err) {
      setError(err.message || 'Unable to load Gaming Zone.');
    } finally {
      setLoading(false);
    }
  }, [lbGameId, lbPage, lbScope]);

  useEffect(() => {
    loadHub();
  }, [loadHub, authenticatedUser?.id]);

  const handleLaunchGame = async (game) => {
    if (!authenticatedUser) {
      showToast('error', 'Please sign in first to play verified games and earn Gaming Points.');
      setCurrentView('auth-login');
      return;
    }
    if (!hub?.settings?.gaming_zone_enabled || !game.is_enabled) {
      showToast('error', 'This game is currently paused by the administrator.');
      return;
    }
    setStartingGame(true);
    setLastGameResult(null);
    try {
      const res = await startGameSession(game.id);
      setActiveGame(game);
      setActiveSession(res.session);
    } catch (err) {
      showToast('error', err.message || 'Unable to start verified game session.');
    } finally {
      setStartingGame(false);
    }
  };

  const handleGameComplete = async (payload) => {
    if (!activeGame || !activeSession) return;
    setSubmittingScore(true);
    try {
      const idempotencyKey = `${activeSession.sessionId}-${Date.now()}`;
      const res = await submitGameScore({
        sessionId: activeSession.sessionId,
        sessionNonce: activeSession.sessionNonce,
        gameId: activeGame.id,
        rawScore: payload.rawScore,
        won: payload.won,
        durationMs: payload.durationMs,
        movesCount: payload.movesCount,
        idempotencyKey,
        telemetry: payload.telemetry,
      });

      const badgesText = res.unlockedAchievements?.length
        ? ` | Unlocked: ${res.unlockedAchievements.map((a) => a.title).join(', ')}`
        : '';
      if (res.submission?.is_suspicious) {
        showToast('error', 'Score flagged by anti-cheat verification. No points awarded.');
      } else {
        setLastGameResult({
          gameId: activeGame.id,
          verifiedScore: res.submission?.verified_score || 0,
          pointsAwarded: res.pointsAwarded || 0,
          gamingScore: res.profile?.gaming_score || 350,
          unlockedAchievements: res.unlockedAchievements || [],
        });
        showToast(
          'success',
          `Verified Score ${res.submission?.verified_score}! +${res.pointsAwarded} Gaming Points${badgesText}`
        );
      }

      // Immediately mint a fresh session nonce in case user hits "Play Again" inside the game component
      try {
        const nextSess = await startGameSession(activeGame.id);
        setActiveSession(nextSess.session);
      } catch (_) {}

      await loadHub();
    } catch (err) {
      showToast('error', err.message || 'Score verification failed.');
    } finally {
      setSubmittingScore(false);
    }
  };

  const handleDailyCheckIn = async () => {
    if (!authenticatedUser) {
      setCurrentView('auth-login');
      return;
    }
    setBusyAction('daily-login');
    try {
      const res = await claimDailyLoginReward();
      showToast('success', `Daily Check-in Bonus: +${res.pointsAwarded} Gaming Points!`);
      await loadHub();
    } catch (err) {
      showToast('error', err.message || 'Daily check-in already claimed today.');
    } finally {
      setBusyAction('');
    }
  };

  const handleClaimChallenge = async (challengeId) => {
    if (!authenticatedUser) {
      setCurrentView('auth-login');
      return;
    }
    setBusyAction(challengeId);
    try {
      const res = await claimChallengeReward(challengeId);
      showToast('success', `Challenge Reward Claimed: +${res.pointsAwarded} Gaming Points!`);
      await loadHub();
    } catch (err) {
      showToast('error', err.message || 'Complete challenge target first.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updateGamingProfile({
        displayName: editName,
        selectedFrame: editFrame,
        selectedTitle: editTitle,
        selectedTheme: editTheme,
      });
      showToast('success', 'Gaming profile appearance updated!');
      await loadHub();
    } catch (err) {
      showToast('error', err.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleToggleNotifs = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next && authenticatedUser && unreadNotifs > 0) {
      try {
        await markGamingNotificationsRead();
        setHub((cur) => cur ? {
          ...cur,
          notifications: (cur.notifications || []).map((n) => ({ ...n, is_read: true })),
        } : cur);
      } catch (_) {}
    }
  };

  const profile = hub?.profile;
  const settings = hub?.settings;
  const games = hub?.games || [];
  const challenges = hub?.challenges || [];
  const achievements = hub?.achievements || [];
  const ownedAchIds = new Set((hub?.userAchievements || []).map((ua) => ua.achievement_id));
  const claimedSet = new Set(hub?.claimedChallengeIds || []);
  const unreadNotifs = (hub?.notifications || []).filter((n) => !n.is_read).length;
  const leaderboard = hub?.leaderboard || { entries: [], total: 0, page: 1, limit: 10 };
  const ActiveGameComp = activeGame ? GAME_COMPONENTS[activeGame.id] : null;

  const themeBackgroundClass = THEME_BACKGROUNDS[profile?.selected_theme || editTheme] || 'bg-[#071222]';

  return (
    <div className={`min-h-screen ${themeBackgroundClass} text-slate-100 transition-colors duration-300`}>
      {/* Top Dark-Navy Gaming Header */}
      <header className="sticky top-0 z-40 border-b border-blue-500/20 bg-[#081525]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCurrentView('home')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0D1E38] px-3 py-2 text-xs font-bold text-slate-200 hover:border-blue-400 hover:text-white cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span className="hidden sm:inline">Website</span>
            </button>
            <div className="flex items-center gap-2.5">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-slate-950 shadow-lg shadow-orange-500/20">
                <Gamepad2 size={20} />
              </div>
              <div>
                <h1 className="text-sm sm:text-base font-black tracking-tight text-white leading-tight">
                  Mehanda Army <span className="text-orange-400">Gaming Zone</span> 🎮
                </h1>
                <p className="text-[11px] text-slate-400">Skill Arcade • Leaderboards • Mehanda Gaming Score</p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {profile && (
              <div className="hidden md:flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
                <Coins size={15} className="text-emerald-400" />
                <span className="text-xs font-black text-emerald-300">{profile.available_points} pts</span>
                <span className="text-slate-600">|</span>
                <Trophy size={14} className="text-orange-400" />
                <span className="text-xs font-black text-orange-300">{profile.gaming_score}</span>
              </div>
            )}

            {authenticatedUser && (
              <div className="relative">
                <button
                  type="button"
                  onClick={handleToggleNotifs}
                  aria-label="Gaming notifications"
                  className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-700 bg-[#0D1E38] text-slate-200 hover:border-orange-400 cursor-pointer"
                >
                  <Bell size={16} />
                  {unreadNotifs > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-500 px-1 text-[10px] font-black text-slate-950">
                      {unreadNotifs}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-slate-700 bg-[#0B182D] p-3 shadow-2xl z-50">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                      <span className="text-xs font-black text-white">Gaming Notifications</span>
                      <button type="button" onClick={() => setNotifOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">
                        <X size={14} />
                      </button>
                    </div>
                    <div className="max-h-64 space-y-2 overflow-y-auto">
                      {(hub?.notifications || []).length === 0 ? (
                        <p className="py-4 text-center text-xs text-slate-400">No gaming alerts yet. Play a round!</p>
                      ) : (
                        (hub?.notifications || []).map((n) => (
                          <div key={n.id} className="rounded-xl border border-slate-800 bg-[#071222] p-2.5">
                            <p className="text-xs font-bold text-orange-300">{n.title}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {authenticatedUser ? (
              <button
                type="button"
                onClick={() => setCurrentView('client-dashboard')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
              >
                <Home size={14} />
                <span>Dashboard</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setCurrentView('auth-login')}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-3.5 py-2 text-xs font-black text-slate-950 cursor-pointer"
              >
                <LogIn size={14} />
                <span>Sign In to Play</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 space-y-6">
        {/* Global Status Toast */}
        {toast && (
          <div
            role="status"
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold shadow-lg ${
              toast.type === 'error'
                ? 'border-rose-500/40 bg-rose-950/80 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-950/80 text-emerald-200'
            }`}
          >
            <span>{toast.message}</span>
            <button type="button" onClick={() => setToast(null)} className="cursor-pointer opacity-70 hover:opacity-100">
              <X size={14} />
            </button>
          </div>
        )}

        {/* Announcement Banner */}
        {settings?.active_announcement && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-gradient-to-r from-[#0C1D38] via-[#102749] to-[#0B192E] px-4 py-3">
            <div className="flex items-center gap-2.5 text-xs text-blue-100">
              <Sparkles size={16} className="shrink-0 text-orange-400" />
              <span>{settings.active_announcement}</span>
            </div>
            {profile?.is_suspended && (
              <span className="rounded-full bg-rose-500/20 border border-rose-500/40 px-3 py-1 text-[11px] font-bold text-rose-300">
                Suspended: {profile.suspension_reason || 'Contact Admin'}
              </span>
            )}
          </div>
        )}

        {settings && !settings.gaming_zone_enabled && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/40 p-4 text-xs font-bold text-rose-200">
            Mehanda Gaming Zone is currently paused for maintenance by the administrator.
          </div>
        )}

        {!authenticatedUser && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-orange-500/35 bg-gradient-to-r from-[#13223D] via-[#0D1A30] to-[#1A1A2E] p-5 shadow-xl">
            <div>
              <h2 className="text-base sm:text-lg font-black text-white">Sign In Required to Save Points &amp; Climb Ranks</h2>
              <p className="text-xs text-slate-300 mt-1">
                Browse games &amp; live leaderboards below, or log in with your Mehanda Army account to unlock all 6 games, Gaming Points, streaks, and badges.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCurrentView('auth-login')}
                className="rounded-xl bg-orange-500 hover:bg-orange-400 px-4 py-2.5 text-xs font-black text-slate-950 cursor-pointer"
              >
                Log In
              </button>
              <button
                type="button"
                onClick={() => setCurrentView('auth-signup')}
                className="rounded-xl border border-blue-400/50 bg-blue-500/15 hover:bg-blue-500/25 px-4 py-2.5 text-xs font-bold text-blue-200 cursor-pointer"
              >
                Create Account
              </button>
            </div>
          </div>
        )}

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'arena', label: 'Arcade Arena (6 Games)', icon: Gamepad2 },
              { id: 'challenges', label: 'Challenges & Badges', icon: Award },
              { id: 'leaderboards', label: 'Leaderboards', icon: Crown },
              { id: 'wallet', label: 'Points Wallet', icon: Wallet },
              { id: 'profile', label: 'Gaming Profile', icon: User },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold transition cursor-pointer ${
                  activeTab === id
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-slate-950 shadow-lg shadow-orange-500/20'
                    : 'border border-slate-700/70 bg-[#0B192E] text-slate-300 hover:border-blue-400/60 hover:text-white'
                }`}
              >
                <Icon size={14} />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadHub()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B192E] px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            <span>Sync</span>
          </button>
        </div>

        {error && (
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/50 p-4 text-xs text-rose-200">
            {error}
          </div>
        )}

        {loading && !hub ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="h-52 animate-pulse rounded-3xl border border-slate-800 bg-[#0B192E]" />
            ))}
          </div>
        ) : (
          <>
            {/* TAB 1: ARCADE ARENA */}
            {activeTab === 'arena' && (
              <div className="space-y-6">
                {profile && (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-2xl border border-orange-500/30 bg-[#0B192E] p-4">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Mehanda Gaming Score</p>
                      <p className="mt-1 text-3xl font-black text-orange-400">{profile.gaming_score}</p>
                      <p className="text-xs font-semibold text-slate-300 mt-0.5">{profile.level_name} • Rank #{profile.global_rank || 1}</p>
                    </div>
                    <div className="rounded-2xl border border-emerald-500/30 bg-[#0B192E] p-4">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Gaming Points Wallet</p>
                      <p className="mt-1 text-3xl font-black text-emerald-400">{profile.available_points}</p>
                      <p className="text-xs font-semibold text-slate-300 mt-0.5">Today: +{profile.daily_points} pts</p>
                    </div>
                    <div className="rounded-2xl border border-blue-500/30 bg-[#0B192E] p-4">
                      <p className="text-[11px] font-bold uppercase text-slate-400">Daily Streak</p>
                      <p className="mt-1 text-3xl font-black text-blue-400">{profile.current_streak} Days</p>
                      <p className="text-xs font-semibold text-slate-300 mt-0.5">Best Streak: {profile.longest_streak}d</p>
                    </div>
                    <div className="rounded-2xl border border-amber-500/30 bg-[#0B192E] p-4 flex flex-col justify-between">
                      <div>
                        <p className="text-[11px] font-bold uppercase text-slate-400">Daily Check-In</p>
                        <p className="text-xs text-slate-300 mt-1">Claim +{settings?.daily_login_points ?? 10} verified daily pts</p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === 'daily-login'}
                        onClick={handleDailyCheckIn}
                        className="mt-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-3 py-2 text-xs font-black text-slate-950 hover:brightness-110 disabled:opacity-50 cursor-pointer"
                      >
                        {busyAction === 'daily-login' ? 'Claiming...' : 'Claim Daily Login Reward'}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {games.map((game) => {
                    const IconComp = GAME_ICONS[game.icon_key] || Gamepad2;
                    const themeCls = GAME_THEMES[game.thumbnail_theme] || GAME_THEMES['emerald-navy'];
                    const best = profile?.best_scores?.[game.id] ?? 0;
                    const disabled = !game.is_enabled || !settings?.gaming_zone_enabled;

                    return (
                      <div
                        key={game.id}
                        className={`flex flex-col justify-between rounded-3xl border bg-gradient-to-br p-5 shadow-xl transition hover:-translate-y-0.5 ${themeCls}`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <span className="rounded-lg bg-slate-950/60 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-blue-300">
                              {game.category}
                            </span>
                            <span className="rounded-lg bg-emerald-500/15 border border-emerald-400/30 px-2.5 py-1 text-[10px] font-black text-emerald-300">
                              Up to {game.max_points_per_session} pts/round
                            </span>
                          </div>

                          <div className="mt-4 flex items-center gap-3">
                            <div className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-slate-950/70 border border-white/10 text-orange-400">
                              <IconComp size={24} />
                            </div>
                            <div>
                              <h3 className="text-base font-black text-white">{game.title}</h3>
                              <p className="text-[11px] text-slate-300">Personal Best: <strong className="text-emerald-300">{best}</strong></p>
                            </div>
                          </div>

                          <p className="mt-3 text-xs text-slate-300 leading-relaxed">{game.description}</p>
                          <p className="mt-2 text-[11px] text-slate-400">
                            <strong className="text-slate-300">Controls:</strong> {game.instructions}
                          </p>
                        </div>

                        <div className="mt-5 flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                          <span className="text-[11px] text-slate-400">Daily Cap: {game.daily_points_cap} pts</span>
                          <button
                            type="button"
                            disabled={disabled || startingGame}
                            onClick={() => handleLaunchGame(game)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 px-4 py-2 text-xs font-black text-slate-950 shadow-md hover:brightness-110 disabled:opacity-40 cursor-pointer"
                          >
                            {disabled ? <Lock size={13} /> : <Play size={13} />}
                            <span>{disabled ? 'Paused' : startingGame ? 'Starting...' : 'Play Now'}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 2: CHALLENGES & BADGES */}
            {activeTab === 'challenges' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/25 bg-[#0B192E] p-5">
                  <div>
                    <h3 className="text-base font-black text-white flex items-center gap-2">
                      <Flame size={18} className="text-orange-400" />
                      Daily Check-In &amp; Streak Bonus
                    </h3>
                    <p className="text-xs text-slate-300 mt-1">
                      Build consecutive daily activity streaks to unlock 7-Day Streak &amp; 30-Day Streak badges plus Gaming Score boosts.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyAction === 'daily-login'}
                    onClick={handleDailyCheckIn}
                    className="rounded-xl bg-emerald-500 hover:bg-emerald-400 px-4 py-2.5 text-xs font-black text-slate-950 disabled:opacity-50 cursor-pointer"
                  >
                    {busyAction === 'daily-login' ? 'Checking in...' : `Claim +${settings?.daily_login_points ?? 10} Daily Pts`}
                  </button>
                </div>

                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-blue-300 mb-3">Active Daily &amp; Weekly Challenges</h3>
                  {challenges.length === 0 ? (
                    <div className="rounded-2xl border border-slate-800 bg-[#0B192E] p-6 text-center text-xs text-slate-400">
                      No active challenges configured today.
                    </div>
                  ) : (
                    <div className="grid gap-4 md:grid-cols-3">
                      {challenges.map((ch) => {
                        const isClaimed = claimedSet.has(ch.id);
                        const prog = ch.progress || {};
                        const target = Math.max(1, Number(prog.targetScore || ch.target_score) || 1);
                        const current = Math.min(target, Number(prog.currentScore) || 0);
                        const pct = Math.min(100, Math.round((current / target) * 100));
                        return (
                          <div key={ch.id} className="rounded-2xl border border-blue-500/25 bg-[#0B192E] p-4 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between">
                                <span className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                                  ch.challenge_type === 'weekly' ? 'bg-indigo-500/20 text-indigo-300' : 'bg-orange-500/20 text-orange-300'
                                }`}>
                                  {ch.challenge_type} Challenge
                                </span>
                                <span className="text-xs font-black text-emerald-400">+{ch.reward_points} pts</span>
                              </div>
                              <h4 className="mt-2.5 text-sm font-black text-white">{ch.title}</h4>
                              <p className="mt-1 text-xs text-slate-300">{ch.description}</p>
                              <div className="mt-3">
                                <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 mb-1">
                                  <span>Verified Best: {prog.currentScore || 0} / {ch.target_score || 0}</span>
                                  <span className={prog.isEligible ? 'text-emerald-400' : 'text-blue-300'}>{pct}%</span>
                                </div>
                                <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                                  <div
                                    className={`h-full transition-all ${prog.isEligible || isClaimed ? 'bg-emerald-400' : 'bg-blue-500'}`}
                                    style={{ width: `${isClaimed ? 100 : pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={isClaimed || busyAction === ch.id}
                              onClick={() => handleClaimChallenge(ch.id)}
                              className={`mt-4 w-full rounded-xl py-2 text-xs font-black transition cursor-pointer ${
                                isClaimed
                                  ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                  : prog.isEligible
                                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                                    : 'bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50'
                              }`}
                            >
                              {isClaimed ? '✓ Reward Claimed' : busyAction === ch.id ? 'Verifying...' : prog.isEligible ? 'Eligible! Claim Bonus' : 'Verify & Claim Bonus'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-orange-300 mb-3">Achievement Badges &amp; Unlockable Perks</h3>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {achievements.map((ach) => {
                      const unlocked = ownedAchIds.has(ach.id);
                      return (
                        <div
                          key={ach.id}
                          className={`rounded-2xl border p-4 transition ${
                            unlocked
                              ? 'border-emerald-400/50 bg-gradient-to-br from-emerald-500/15 to-[#0B192E]'
                              : 'border-slate-800 bg-[#0B192E]/75 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <Medal size={20} className={unlocked ? 'text-emerald-400' : 'text-slate-500'} />
                            <span className="rounded-md bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-300">
                              +{ach.reward_points} pts
                            </span>
                          </div>
                          <h4 className="mt-2.5 text-sm font-black text-white">{ach.title}</h4>
                          <p className="mt-1 text-[11px] text-slate-300">{ach.description}</p>
                          <div className="mt-3 flex items-center justify-between text-[10px] font-bold">
                            <span className="text-blue-300">Title: {ach.reward_title}</span>
                            <span className={unlocked ? 'text-emerald-400' : 'text-slate-500'}>
                              {unlocked ? '✓ Unlocked' : 'Locked'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: LEADERBOARDS */}
            {activeTab === 'leaderboards' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-blue-500/25 bg-[#0B192E] p-4">
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'global', label: 'Global' },
                      { id: 'daily', label: 'Daily' },
                      { id: 'weekly', label: 'Weekly' },
                      { id: 'monthly', label: 'Monthly' },
                      { id: 'game', label: 'Game-Wise' },
                    ].map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setLbScope(s.id);
                          setLbPage(1);
                          loadHub({ scope: s.id, gameId: s.id === 'game' ? lbGameId : '', page: 1 });
                        }}
                        className={`rounded-xl px-3 py-1.5 text-xs font-bold cursor-pointer ${
                          lbScope === s.id ? 'bg-blue-600 text-white' : 'border border-slate-700 bg-[#071222] text-slate-300'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>

                  {lbScope === 'game' && (
                    <select
                      value={lbGameId}
                      onChange={(e) => {
                        setLbGameId(e.target.value);
                        setLbPage(1);
                        loadHub({ scope: 'game', gameId: e.target.value, page: 1 });
                      }}
                      className="rounded-xl border border-slate-700 bg-[#071222] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {games.map((g) => (
                        <option key={g.id} value={g.id}>{g.title}</option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B192E]">
                  {leaderboard.entries.length === 0 ? (
                    <div className="p-8 text-center text-xs text-slate-400">
                      No verified leaderboard entries in this period yet. Play a game to claim #1!
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-slate-800 bg-[#081325] text-[11px] uppercase text-slate-400">
                          <tr>
                            <th className="px-4 py-3">Rank</th>
                            <th className="px-4 py-3">Player</th>
                            <th className="px-4 py-3">Level</th>
                            <th className="px-4 py-3">Mehanda Score</th>
                            <th className="px-4 py-3 text-right">{lbScope === 'game' ? 'Best Game Score' : 'Points'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {leaderboard.entries.map((row) => (
                            <tr key={row.user_id} className={row.user_id === authenticatedUser?.id ? 'bg-blue-500/10' : 'hover:bg-slate-900/40'}>
                              <td className="px-4 py-3 font-black text-orange-400">#{row.rank}</td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                  <div className={`h-8 w-8 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden text-xs font-black text-white ${FRAME_RINGS[row.selected_frame] || ''}`}>
                                    {row.avatar_url ? (
                                      <img src={row.avatar_url} alt={row.display_name} className="h-full w-full object-cover" />
                                    ) : (
                                      row.display_name?.slice(0, 1).toUpperCase() || 'P'
                                    )}
                                  </div>
                                  <span className="font-bold text-white">{row.display_name}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 text-slate-300">{row.level_name}</td>
                              <td className="px-4 py-3 font-black text-blue-300">{row.gaming_score}</td>
                              <td className="px-4 py-3 text-right font-black text-emerald-400">
                                {lbScope === 'game' ? row.best_game_score : row.points_total}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {leaderboard.total > leaderboard.limit && (
                    <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
                      <span>Page {leaderboard.page} of {Math.ceil(leaderboard.total / leaderboard.limit)}</span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={lbPage <= 1}
                          onClick={() => {
                            const nextP = Math.max(1, lbPage - 1);
                            setLbPage(nextP);
                            loadHub({ page: nextP });
                          }}
                          className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40 cursor-pointer"
                        >
                          Prev
                        </button>
                        <button
                          type="button"
                          disabled={lbPage * leaderboard.limit >= leaderboard.total}
                          onClick={() => {
                            const nextP = lbPage + 1;
                            setLbPage(nextP);
                            loadHub({ page: nextP });
                          }}
                          className="rounded-lg border border-slate-700 px-3 py-1 disabled:opacity-40 cursor-pointer"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 4: POINTS WALLET */}
            {activeTab === 'wallet' && (
              <div className="space-y-5">
                {!profile ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0B192E] p-8 text-center text-xs text-slate-300">
                    Sign in to view your personal Gaming Points wallet and transaction history.
                  </div>
                ) : (
                  <>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                      {[
                        { label: 'Available Points', val: profile.available_points, cls: 'text-emerald-400' },
                        { label: 'Total Earned', val: profile.total_points, cls: 'text-orange-400' },
                        { label: 'Daily Points', val: profile.daily_points, cls: 'text-blue-400' },
                        { label: 'Weekly Points', val: profile.weekly_points, cls: 'text-indigo-300' },
                        { label: 'Monthly Points', val: profile.monthly_points, cls: 'text-amber-300' },
                      ].map((box) => (
                        <div key={box.label} className="rounded-2xl border border-slate-800 bg-[#0B192E] p-4">
                          <p className="text-[11px] font-bold uppercase text-slate-400">{box.label}</p>
                          <p className={`mt-1 text-2xl font-black ${box.cls}`}>{box.val}</p>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-start gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                      <ShieldAlert size={16} className="mt-0.5 shrink-0 text-amber-400" />
                      <span>{settings?.redemption_notice}</span>
                    </div>

                    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B192E]">
                      <div className="border-b border-slate-800 px-4 py-3 text-xs font-black uppercase text-slate-300">
                        Reward Transaction History
                      </div>
                      {(hub?.transactions || []).length === 0 ? (
                        <p className="p-6 text-center text-xs text-slate-400">No point transactions yet.</p>
                      ) : (
                        <div className="divide-y divide-slate-800/80">
                          {(hub?.transactions || []).map((tx) => (
                            <div key={tx.id} className="flex items-center justify-between px-4 py-3 text-xs">
                              <div>
                                <p className="font-bold text-white">{tx.description}</p>
                                <p className="text-[11px] text-slate-400">{new Date(tx.created_at).toLocaleString('en-IN')}</p>
                              </div>
                              <div className="text-right">
                                <p className="font-black text-emerald-400">+{tx.points_delta} pts</p>
                                <p className="text-[10px] text-slate-400">Bal: {tx.balance_after}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB 5: GAMING PROFILE */}
            {activeTab === 'profile' && (
              <div className="space-y-6">
                {!profile ? (
                  <div className="rounded-2xl border border-slate-800 bg-[#0B192E] p-8 text-center text-xs text-slate-300">
                    Sign in to view and customize your Gaming Profile.
                  </div>
                ) : (
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-6 space-y-5">
                      <div className="rounded-3xl border border-blue-500/25 bg-[#0B192E] p-5">
                        <div className="flex items-center gap-4">
                          <div className={`h-16 w-16 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden text-xl font-black text-white ${FRAME_RINGS[profile.selected_frame] || ''}`}>
                            {profile.avatar_url ? (
                              <img src={profile.avatar_url} alt={profile.display_name} className="h-full w-full object-cover" />
                            ) : (
                              profile.display_name?.slice(0, 1).toUpperCase() || 'P'
                            )}
                          </div>
                          <div>
                            <h3 className="text-lg font-black text-white">{profile.display_name}</h3>
                            <p className="text-xs font-bold text-orange-400">{profile.selected_title} • {profile.level_name}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Global Rank #{profile.global_rank || 1} • {profile.games_played} Played / {profile.games_won} Won
                            </p>
                          </div>
                        </div>

                        <form onSubmit={handleSaveProfile} className="mt-5 space-y-3 border-t border-slate-800 pt-4">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-400 mb-1">Display Name</label>
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              maxLength={48}
                              className="w-full rounded-xl border border-slate-700 bg-[#071222] px-3 py-2 text-xs text-white"
                            />
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 mb-1">Profile Frame</label>
                              <select
                                value={editFrame}
                                onChange={(e) => setEditFrame(e.target.value)}
                                className="w-full rounded-xl border border-slate-700 bg-[#071222] px-3 py-2 text-xs text-white"
                              >
                                {(profile.unlocked_cosmetics?.frames || ['navy-classic']).map((f) => (
                                  <option key={f} value={f}>{FRAME_LABELS[f] || f}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 mb-1">Gaming Title</label>
                              <select
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                className="w-full rounded-xl border border-slate-700 bg-[#071222] px-3 py-2 text-xs text-white"
                              >
                                {(profile.unlocked_cosmetics?.titles || ['Bronze Contender']).map((t) => (
                                  <option key={t} value={t}>{t}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-bold text-slate-400 mb-1">Zone Visual Theme</label>
                              <select
                                value={editTheme}
                                onChange={(e) => setEditTheme(e.target.value)}
                                className="w-full rounded-xl border border-slate-700 bg-[#071222] px-3 py-2 text-xs text-white"
                              >
                                <option value="midnight-navy">Midnight Navy</option>
                                <option value="cyber-slate">Cyber Slate</option>
                                <option value="emerald-vault">Emerald Vault</option>
                                <option value="solar-gold">Solar Gold</option>
                              </select>
                            </div>
                          </div>
                          <button
                            type="submit"
                            disabled={savingProfile}
                            className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                          >
                            {savingProfile ? 'Saving...' : 'Save Permitted Profile Settings'}
                          </button>
                        </form>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-[#0B192E] p-4">
                        <h4 className="text-xs font-black uppercase text-slate-300 mb-3">Personal Best Scores (6 Games)</h4>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {games.map((g) => (
                            <div key={g.id} className="rounded-xl border border-slate-800 bg-[#071222] p-2.5">
                              <p className="text-[10px] font-bold text-slate-400 truncate">{g.title}</p>
                              <p className="text-base font-black text-emerald-400 mt-0.5">{profile.best_scores?.[g.id] || 0}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-2xl border border-slate-800 bg-[#0B192E] p-4">
                        <h4 className="text-xs font-black uppercase text-slate-300 mb-3">Recent Verified Game History</h4>
                        {(hub?.recentSubmissions || []).length === 0 ? (
                          <p className="text-xs text-slate-400 py-3">Play any game to see verified rounds here.</p>
                        ) : (
                          <div className="space-y-2">
                            {(hub?.recentSubmissions || []).slice(0, 8).map((sub) => (
                              <div key={sub.id} className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#071222] px-3 py-2 text-xs">
                                <div>
                                  <span className="font-bold text-white capitalize">{sub.game_id}</span>
                                  <span className="ml-2 text-[11px] text-slate-400">Score: {sub.verified_score}</span>
                                </div>
                                <span className={`font-black ${sub.is_suspicious ? 'text-rose-400' : 'text-emerald-400'}`}>
                                  {sub.is_suspicious ? 'Flagged' : `+${sub.points_awarded} pts`}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-6">
                      <MehandaGamingScoreCard
                        score={profile.gaming_score}
                        levelName={profile.level_name}
                        gamesPlayed={profile.games_played}
                        gamesWon={profile.games_won}
                        currentStreak={profile.current_streak}
                        badgesCount={ownedAchIds.size}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>

      {/* ACTIVE GAME ARENA MODAL */}
      {activeGame && ActiveGameComp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-5 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-lg rounded-3xl border border-blue-500/30 bg-[#081525] p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div>
                <h3 className="text-base font-black text-white">{activeGame.title}</h3>
                <p className="text-[11px] text-slate-400">{activeGame.instructions}</p>
              </div>
              <button
                type="button"
                aria-label="Exit game"
                onClick={() => {
                  setActiveGame(null);
                  setActiveSession(null);
                }}
                className="grid h-9 w-9 place-items-center rounded-xl border border-slate-700 bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <Suspense
              fallback={
                <div className="py-16 text-center text-xs text-slate-400">Loading verified game engine...</div>
              }
            >
              <ActiveGameComp
                onGameComplete={handleGameComplete}
                submitting={submittingScore}
                bestScore={profile?.best_scores?.[activeGame.id] || 0}
                lastResult={lastGameResult}
              />
            </Suspense>
          </div>
        </div>
      )}
    </div>
  );
}
