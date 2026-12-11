import {
  claimChallengeReward,
  claimDailyLoginReward,
  GamingError,
  getGamingHubData,
  markGamingNotificationsRead,
  startGameSession,
  submitGameScore,
  updatePermittedProfileFields,
} from '../gamingService.js';
import { assertSameOrigin } from '../adminAuth.js';

function gamingErrorResponse(error) {
  if (error instanceof GamingError || error?.name === 'GamingError') {
    return {
      status: error.status || 400,
      body: { success: false, error: error.message, code: error.code || 'GAMING_ERROR' },
    };
  }
  if (Number.isInteger(error?.status)) {
    return { status: error.status, body: { success: false, error: error.message } };
  }
  return {
    status: 500,
    body: { success: false, error: error?.message || 'Gaming service request failed.' },
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  try {
    if (req.method === 'GET') {
      const result = await getGamingHubData(req.headers || {}, req.query || {});
      return res.status(200).json(result);
    }

    if (req.method === 'POST' || req.method === 'PATCH') {
      assertSameOrigin(req.headers || {});
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const action = body.action;

      if (req.method === 'PATCH' || action === 'update-profile') {
        const result = await updatePermittedProfileFields(req.headers || {}, body);
        return res.status(200).json(result);
      }

      if (action === 'start-session') {
        const result = await startGameSession(req.headers || {}, body);
        return res.status(200).json(result);
      }

      if (action === 'submit-score') {
        const result = await submitGameScore(req.headers || {}, body);
        return res.status(200).json(result);
      }

      if (action === 'claim-daily-login') {
        const result = await claimDailyLoginReward(req.headers || {});
        return res.status(200).json(result);
      }

      if (action === 'claim-challenge') {
        const result = await claimChallengeReward(req.headers || {}, body);
        return res.status(200).json(result);
      }

      if (action === 'mark-notifications-read') {
        const result = await markGamingNotificationsRead(req.headers || {});
        return res.status(200).json(result);
      }

      return res.status(400).json({ success: false, error: 'Unsupported gaming action.' });
    }

    return res.status(405).json({ success: false, error: 'Method not allowed.' });
  } catch (error) {
    const formatted = gamingErrorResponse(error);
    return res.status(formatted.status).json(formatted.body);
  }
}
