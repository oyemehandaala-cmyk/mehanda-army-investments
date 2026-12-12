import { getApiUrl } from './apiConfig.js';
import { authService } from './supabaseClient.js';
import { getAdminAuthHeaders } from './paymentService.js';

async function customerGamingRequest(path, options = {}, requireSession = true) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  try {
    const { accessToken } = await authService.getAccessToken();
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    } else if (requireSession) {
      throw new Error('Please sign in to play and save verified Gaming Points.');
    }
  } catch (err) {
    if (requireSession) {
      throw new Error(err?.message || 'Please sign in to access your Gaming Profile.');
    }
  }

  const res = await fetch(getApiUrl(path), {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    const error = new Error(data?.error || 'Gaming service request failed.');
    error.status = res.status;
    error.code = data?.code;
    throw error;
  }
  return data;
}

export async function fetchGamingHub({ scope = 'global', gameId = '', page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({
    scope,
    page: String(page),
    limit: String(limit),
  });
  if (gameId) params.set('gameId', gameId);
  return customerGamingRequest(`/api/gaming?${params.toString()}`, {}, false);
}

export async function startGameSession(gameId) {
  return customerGamingRequest('/api/gaming', {
    method: 'POST',
    body: JSON.stringify({ action: 'start-session', gameId }),
  }, true);
}

export async function submitGameScore({
  sessionId,
  sessionNonce,
  gameId,
  rawScore,
  won = false,
  durationMs,
  movesCount = 0,
  idempotencyKey,
  telemetry = {},
}) {
  const safeIdemKey = idempotencyKey || `${sessionId}-${gameId}-${Date.now()}`;
  return customerGamingRequest('/api/gaming', {
    method: 'POST',
    body: JSON.stringify({
      action: 'submit-score',
      sessionId,
      sessionNonce,
      gameId,
      rawScore,
      won,
      durationMs,
      movesCount,
      idempotencyKey: safeIdemKey,
      telemetry,
    }),
  }, true);
}

export async function claimDailyLoginReward() {
  return customerGamingRequest('/api/gaming', {
    method: 'POST',
    body: JSON.stringify({ action: 'claim-daily-login' }),
  }, true);
}

export async function claimChallengeReward(challengeId) {
  return customerGamingRequest('/api/gaming', {
    method: 'POST',
    body: JSON.stringify({ action: 'claim-challenge', challengeId }),
  }, true);
}

export async function updateGamingProfile(payload) {
  return customerGamingRequest('/api/gaming', {
    method: 'PATCH',
    body: JSON.stringify({ action: 'update-profile', ...payload }),
  }, true);
}

export async function markGamingNotificationsRead() {
  return customerGamingRequest('/api/gaming', {
    method: 'POST',
    body: JSON.stringify({ action: 'mark-notifications-read' }),
  }, true);
}

// =============================================================================
// ADMIN GAMING MANAGEMENT REQUESTS
// =============================================================================
async function adminGamingRequest(options = {}) {
  const res = await fetch(getApiUrl('/api/admin-gaming'), {
    ...options,
    credentials: 'include',
    cache: 'no-store',
    headers: getAdminAuthHeaders({
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    }),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data?.success) {
    const err = new Error(data?.error || 'Admin gaming request failed.');
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function fetchAdminGamingOverview() {
  return adminGamingRequest({ method: 'GET' });
}

export async function updateAdminGamingSettings(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'update-settings', ...payload }),
  });
}

export async function updateAdminGamingGame(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'update-game', ...payload }),
  });
}

export async function suspendAdminGamingPlayer(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'suspend-user', ...payload }),
  });
}

export async function upsertAdminGamingChallenge(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'upsert-challenge', ...payload }),
  });
}

export async function toggleAdminGamingAchievement(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'toggle-achievement', ...payload }),
  });
}

export async function toggleAdminGamingChallenge(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'toggle-challenge', ...payload }),
  });
}

export async function reviewAdminSuspiciousSubmission(payload) {
  return adminGamingRequest({
    method: 'POST',
    body: JSON.stringify({ action: 'review-suspicious', ...payload }),
  });
}
