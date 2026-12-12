import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Award,
  Ban,
  Check,
  CheckCircle2,
  Coins,
  Crown,
  Gamepad2,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import {
  fetchAdminGamingOverview,
  reviewAdminSuspiciousSubmission,
  suspendAdminGamingPlayer,
  toggleAdminGamingAchievement,
  toggleAdminGamingChallenge,
  updateAdminGamingGame,
  updateAdminGamingSettings,
  upsertAdminGamingChallenge,
} from '../../lib/gamingService';

export default function AdminGamingTab({ setActionToast }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [subTab, setSubTab] = useState('controls');
  const [busyId, setBusyId] = useState('');

  // Inline game point caps draft
  const [editingGameId, setEditingGameId] = useState('');
  const [gamePtsDraft, setGamePtsDraft] = useState({ maxPts: 20, dailyCap: 80 });

  // Inline player suspension draft
  const [suspendTarget, setSuspendTarget] = useState(null);
  const [suspendReason, setSuspendReason] = useState('Suspicious activity review');

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    gamingZoneEnabled: true,
    dailyLoginPoints: 10,
    dailyChallengeBonusPoints: 30,
    dailyGlobalPointsCap: 150,
    redemptionEnabled: false,
    redemptionNotice: '',
    activeAnnouncement: '',
  });

  // New Challenge form
  const [chalForm, setChalForm] = useState({
    challengeType: 'daily',
    gameId: 'snake',
    title: 'Daily Arcade Target',
    description: 'Score 100+ verified points in Neon Snake Arena.',
    targetScore: 100,
    rewardPoints: 30,
  });

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchAdminGamingOverview();
      setData(res);
      if (res?.settings) {
        setSettingsForm({
          gamingZoneEnabled: res.settings.gaming_zone_enabled !== false,
          dailyLoginPoints: res.settings.daily_login_points ?? 10,
          dailyChallengeBonusPoints: res.settings.daily_challenge_bonus_points ?? 30,
          dailyGlobalPointsCap: res.settings.daily_global_points_cap ?? 150,
          redemptionEnabled: Boolean(res.settings.redemption_enabled),
          redemptionNotice: res.settings.redemption_notice || '',
          activeAnnouncement: res.settings.active_announcement || '',
        });
      }
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message || 'Could not load Gaming Management data.' });
    } finally {
      setLoading(false);
    }
  }, [setActionToast]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setBusyId('settings');
    try {
      await updateAdminGamingSettings(settingsForm);
      setActionToast?.({ type: 'success', message: 'Gaming Zone global settings updated!' });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message || 'Settings update failed.' });
    } finally {
      setBusyId('');
    }
  };

  const handleToggleGame = async (game) => {
    setBusyId(game.id);
    try {
      await updateAdminGamingGame({
        gameId: game.id,
        isEnabled: !game.is_enabled,
      });
      setActionToast?.({ type: 'success', message: `${game.title} ${!game.is_enabled ? 'enabled' : 'disabled'}.` });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleSaveGamePoints = async (gameId) => {
    setBusyId(`pts-${gameId}`);
    try {
      await updateAdminGamingGame({
        gameId,
        maxPointsPerSession: Math.max(0, Number(gamePtsDraft.maxPts) || 0),
        dailyPointsCap: Math.max(0, Number(gamePtsDraft.dailyCap) || 0),
      });
      setEditingGameId('');
      setActionToast?.({ type: 'success', message: 'Game point caps updated!' });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleRestorePlayer = async (profile) => {
    setBusyId(profile.user_id);
    try {
      await suspendAdminGamingPlayer({ userId: profile.user_id, suspend: false, reason: '' });
      setActionToast?.({ type: 'success', message: `${profile.display_name} restored cleanly.` });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmSuspend = async (e) => {
    e.preventDefault();
    if (!suspendTarget) return;
    setBusyId(suspendTarget.user_id);
    try {
      await suspendAdminGamingPlayer({
        userId: suspendTarget.user_id,
        suspend: true,
        reason: suspendReason.trim() || 'Suspended by administrator.',
      });
      setActionToast?.({ type: 'success', message: `${suspendTarget.display_name} suspended from Gaming Zone.` });
      setSuspendTarget(null);
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleCreateChallenge = async (e) => {
    e.preventDefault();
    setBusyId('challenge');
    try {
      await upsertAdminGamingChallenge(chalForm);
      setActionToast?.({ type: 'success', message: 'Challenge published for Gaming Zone!' });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleToggleChallenge = async (ch) => {
    setBusyId(`ch-${ch.id}`);
    try {
      await toggleAdminGamingChallenge({ challengeId: ch.id, isActive: !ch.is_active });
      setActionToast?.({ type: 'success', message: `Challenge "${ch.title}" ${!ch.is_active ? 'activated' : 'paused'}.` });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleToggleAchievement = async (ach) => {
    setBusyId(ach.id);
    try {
      await toggleAdminGamingAchievement({
        achievementId: ach.id,
        isActive: !ach.is_active,
      });
      setActionToast?.({ type: 'success', message: `Badge "${ach.title}" ${!ach.is_active ? 'activated' : 'disabled'}.` });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const handleClearSuspicious = async (submissionId) => {
    setBusyId(`flag-${submissionId}`);
    try {
      await reviewAdminSuspiciousSubmission({ submissionId, clearFlag: true });
      setActionToast?.({ type: 'success', message: 'Anti-cheat alert cleared.' });
      await loadOverview();
    } catch (err) {
      setActionToast?.({ type: 'error', message: err.message });
    } finally {
      setBusyId('');
    }
  };

  const stats = data?.stats || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div>
          <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
            <Gamepad2 size={20} className="text-orange-600" />
            Gaming Management
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Control Gaming Zone status, per-game rewards, daily caps, challenges, badges, anti-cheat alerts, and player access.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh Gaming Data</span>
        </button>
      </div>

      {/* Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Gaming Players</span>
            <Users size={16} className="text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.totalPlayers ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Verified Rounds</span>
            <Trophy size={16} className="text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.totalSubmissions ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Points Circulated</span>
            <Coins size={16} className="text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{stats.totalPointsCirculated ?? 0}</p>
        </div>
        <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs font-semibold text-rose-700">
            <span>Suspicious Alerts</span>
            <ShieldAlert size={16} className="text-rose-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-rose-700">{stats.suspiciousCount ?? 0}</p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'controls', label: 'Zone, Games & Reward Limits' },
          { id: 'challenges', label: 'Challenges & Badges' },
          { id: 'players', label: 'Players & Suspensions' },
          { id: 'activity', label: 'Activity, Leaderboard & Transactions' },
          { id: 'suspicious', label: `Anti-Cheat Alerts (${stats.suspiciousCount ?? 0})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
              subTab === t.id
                ? 'bg-slate-900 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'controls' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSaveSettings} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-4 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Settings size={16} className="text-purple-600" />
              Global Gaming Zone &amp; Daily Limits
            </h3>

            <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer">
              <span className="text-xs font-bold text-slate-800">Enable Mehanda Gaming Zone</span>
              <input
                type="checkbox"
                checked={settingsForm.gamingZoneEnabled}
                onChange={(e) => setSettingsForm((s) => ({ ...s, gamingZoneEnabled: e.target.checked }))}
                className="h-4 w-4 accent-emerald-600"
              />
            </label>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Daily Login Pts</label>
                <input
                  type="number"
                  value={settingsForm.dailyLoginPoints}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, dailyLoginPoints: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Challenge Pts</label>
                <input
                  type="number"
                  value={settingsForm.dailyChallengeBonusPoints}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, dailyChallengeBonusPoints: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Global Daily Cap</label>
                <input
                  type="number"
                  value={settingsForm.dailyGlobalPointsCap}
                  onChange={(e) => setSettingsForm((s) => ({ ...s, dailyGlobalPointsCap: Number(e.target.value) }))}
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Gaming Zone Announcement</label>
              <input
                type="text"
                value={settingsForm.activeAnnouncement}
                onChange={(e) => setSettingsForm((s) => ({ ...s, activeAnnouncement: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3 cursor-pointer">
              <span className="text-xs font-bold text-amber-900">Allow Approved Future Perks Redemption</span>
              <input
                type="checkbox"
                checked={settingsForm.redemptionEnabled}
                onChange={(e) => setSettingsForm((s) => ({ ...s, redemptionEnabled: e.target.checked }))}
                className="h-4 w-4 accent-amber-600"
              />
            </label>

            <button
              type="submit"
              disabled={busyId === 'settings'}
              className="w-full rounded-xl bg-purple-600 hover:bg-purple-700 py-2.5 text-xs font-bold text-white cursor-pointer"
            >
              {busyId === 'settings' ? 'Saving...' : 'Save Global Settings'}
            </button>
          </form>

          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-black text-slate-900">Configure 6 Games &amp; Per-Game Point Limits</h3>
            <div className="space-y-2.5">
              {(data?.games || []).map((g) => {
                const isEditing = editingGameId === g.id;
                return (
                  <div key={g.id} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-slate-900">{g.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Max Session: <strong>{g.max_points_per_session} pts</strong> • Daily Cap: <strong>{g.daily_points_cap} pts</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (isEditing) {
                              setEditingGameId('');
                            } else {
                              setEditingGameId(g.id);
                              setGamePtsDraft({ maxPts: g.max_points_per_session, dailyCap: g.daily_points_cap });
                            }
                          }}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                        >
                          {isEditing ? 'Cancel' : 'Edit Points'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === g.id}
                          onClick={() => handleToggleGame(g)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold cursor-pointer ${
                            g.is_enabled
                              ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                              : 'bg-rose-100 text-rose-800 hover:bg-rose-200'
                          }`}
                        >
                          {g.is_enabled ? 'Enabled' : 'Disabled'}
                        </button>
                      </div>
                    </div>

                    {isEditing && (
                      <div className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-2">
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500">Max / Session</label>
                          <input
                            type="number"
                            value={gamePtsDraft.maxPts}
                            onChange={(e) => setGamePtsDraft((d) => ({ ...d, maxPts: e.target.value }))}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-slate-500">Daily Cap</label>
                          <input
                            type="number"
                            value={gamePtsDraft.dailyCap}
                            onChange={(e) => setGamePtsDraft((d) => ({ ...d, dailyCap: e.target.value }))}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={busyId === `pts-${g.id}`}
                          onClick={() => handleSaveGamePoints(g.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                        >
                          <Check size={12} /> Save
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {subTab === 'challenges' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-12">
            <form onSubmit={handleCreateChallenge} className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Plus size={16} className="text-blue-600" />
                Publish Daily / Weekly Challenge
              </h3>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={chalForm.challengeType}
                  onChange={(e) => setChalForm((c) => ({ ...c, challengeType: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="daily">Daily Challenge</option>
                  <option value="weekly">Weekly Challenge</option>
                </select>
                <select
                  value={chalForm.gameId}
                  onChange={(e) => setChalForm((c) => ({ ...c, gameId: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  {(data?.games || []).map((g) => (
                    <option key={g.id} value={g.id}>{g.title}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="Challenge Title"
                value={chalForm.title}
                onChange={(e) => setChalForm((c) => ({ ...c, title: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="text"
                placeholder="Challenge Description"
                value={chalForm.description}
                onChange={(e) => setChalForm((c) => ({ ...c, description: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Target Score</label>
                  <input
                    type="number"
                    value={chalForm.targetScore}
                    onChange={(e) => setChalForm((c) => ({ ...c, targetScore: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">Bonus Points</label>
                  <input
                    type="number"
                    value={chalForm.rewardPoints}
                    onChange={(e) => setChalForm((c) => ({ ...c, rewardPoints: Number(e.target.value) }))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <button type="submit" disabled={busyId === 'challenge'} className="w-full rounded-xl bg-blue-600 hover:bg-blue-700 py-2.5 text-xs font-bold text-white cursor-pointer">
                Save Challenge
              </button>
            </form>

            <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Award size={16} className="text-amber-600" />
                Manage Badges &amp; Achievements
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {(data?.achievements || []).map((a) => (
                  <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div>
                      <p className="text-xs font-bold text-slate-900">{a.title}</p>
                      <p className="text-[11px] text-slate-500">+{a.reward_points} pts • {a.tier}</p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === a.id}
                      onClick={() => handleToggleAchievement(a)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        a.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {a.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 mb-3">Existing Challenges ({(data?.challenges || []).length})</h3>
            {(data?.challenges || []).length === 0 ? (
              <p className="text-xs text-slate-500">No challenges created yet.</p>
            ) : (
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {(data?.challenges || []).map((ch) => (
                  <div key={ch.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{ch.title}</p>
                      <p className="text-[11px] text-slate-500">{ch.game_id} • {ch.challenge_type} • +{ch.reward_points} pts</p>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === `ch-${ch.id}`}
                      onClick={() => handleToggleChallenge(ch)}
                      className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                        ch.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {ch.is_active ? 'Active' : 'Paused'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'players' && (
        <div className="space-y-4">
          {suspendTarget && (
            <form onSubmit={handleConfirmSuspend} className="flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <span className="text-xs font-bold text-rose-900">Suspend {suspendTarget.display_name}:</span>
              <input
                type="text"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Suspension reason"
                className="flex-1 min-w-[200px] rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs"
              />
              <button type="submit" disabled={busyId === suspendTarget.user_id} className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer">
                Confirm Suspend
              </button>
              <button type="button" onClick={() => setSuspendTarget(null)} className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer">
                Cancel
              </button>
            </form>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5 text-xs font-black uppercase text-slate-700">
              Registered Gaming Players ({(data?.profiles || []).length})
            </div>
            {(data?.profiles || []).length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">No players have joined Gaming Zone yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Player</th>
                      <th className="px-4 py-3">Mehanda Score</th>
                      <th className="px-4 py-3">Points</th>
                      <th className="px-4 py-3">Games / Wins</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Access Control</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.profiles || []).map((p) => (
                      <tr key={p.user_id}>
                        <td className="px-4 py-3 font-bold text-slate-900">{p.display_name}</td>
                        <td className="px-4 py-3 font-black text-blue-700">{p.gaming_score} ({p.level_name})</td>
                        <td className="px-4 py-3 font-bold text-emerald-700">{p.total_points}</td>
                        <td className="px-4 py-3 text-slate-600">{p.games_played} / {p.games_won}</td>
                        <td className="px-4 py-3">
                          {p.is_suspended ? (
                            <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">Suspended</span>
                          ) : (
                            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">Active</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {p.is_suspended ? (
                            <button
                              type="button"
                              disabled={busyId === p.user_id}
                              onClick={() => handleRestorePlayer(p)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <CheckCircle2 size={12} /> Restore Access
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busyId === p.user_id}
                              onClick={() => {
                                setSuspendTarget(p);
                                setSuspendReason('Suspicious activity review');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <Ban size={12} /> Suspend
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'activity' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2 mb-3">
                <Crown size={16} className="text-amber-500" />
                Global Leaderboard Snapshot
              </h3>
              {(data?.leaderboard?.entries || []).length === 0 ? (
                <p className="text-xs text-slate-500">No leaderboard entries yet.</p>
              ) : (
                <div className="space-y-2">
                  {(data?.leaderboard?.entries || []).map((row) => (
                    <div key={row.user_id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                      <span><strong className="text-orange-600">#{row.rank}</strong> {row.display_name}</span>
                      <span className="font-bold text-slate-800">{row.points_total} pts • Score {row.gaming_score}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-black text-slate-900 mb-3">Recent Point Transactions</h3>
              {(data?.transactions || []).length === 0 ? (
                <p className="text-xs text-slate-500">No point transactions yet.</p>
              ) : (
                <div className="max-h-72 space-y-2 overflow-y-auto">
                  {(data?.transactions || []).slice(0, 20).map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                      <div>
                        <p className="font-semibold text-slate-900">{tx.playerName ? `${tx.playerName}: ` : ''}{tx.description}</p>
                        <p className="text-[10px] text-slate-500">{tx.tx_type}</p>
                      </div>
                      <span className="font-black text-emerald-700">+{tx.points_delta}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2 mb-3">
              <Activity size={16} className="text-blue-600" />
              Recent Verified Game Sessions ({(data?.submissions || []).length})
            </h3>
            {(data?.submissions || []).length === 0 ? (
              <p className="text-xs text-slate-500">No game sessions played yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Player</th>
                      <th className="px-3 py-2">Game</th>
                      <th className="px-3 py-2">Verified Score</th>
                      <th className="px-3 py-2">Duration</th>
                      <th className="px-3 py-2">Points</th>
                      <th className="px-3 py-2">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(data?.submissions || []).slice(0, 20).map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2 font-bold text-slate-900">{s.playerName || 'Player'}</td>
                        <td className="px-3 py-2 capitalize">{s.game_id}</td>
                        <td className="px-3 py-2 font-bold">{s.verified_score}</td>
                        <td className="px-3 py-2 text-slate-500">{Math.round((s.duration_ms || 0) / 1000)}s</td>
                        <td className="px-3 py-2 font-black text-emerald-700">+{s.points_awarded}</td>
                        <td className="px-3 py-2 text-slate-500">{new Date(s.created_at).toLocaleString('en-IN')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'suspicious' && (
        <div className="rounded-2xl border border-rose-200 bg-white p-5 shadow-xs">
          <h3 className="text-sm font-black text-rose-800 flex items-center gap-2 mb-3">
            <AlertTriangle size={16} />
            Suspicious Anti-Cheat Submissions
          </h3>
          {(data?.suspiciousActivity || []).length === 0 ? (
            <p className="text-xs text-slate-500">Zero suspicious score submissions detected.</p>
          ) : (
            <div className="space-y-2.5">
              {(data?.suspiciousActivity || []).map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
                  <div>
                    <div className="font-bold">
                      {s.playerName || 'Player'} • Game: {s.game_id} | Raw Score: {s.raw_score}
                    </div>
                    <p className="mt-0.5 text-[11px] text-rose-700">Reason: {s.suspicious_reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === `flag-${s.id}`}
                      onClick={() => handleClearSuspicious(s.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <ShieldCheck size={12} /> Clear Flag
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
