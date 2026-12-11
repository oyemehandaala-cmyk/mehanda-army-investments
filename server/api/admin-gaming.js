import { adminErrorResponse, assertSameOrigin } from '../adminAuth.js';
import { GamingError, getAdminGamingOverview, performAdminGamingAction } from '../gamingService.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  try {
    if (req.method === 'GET') {
      const result = await getAdminGamingOverview(req.headers || {});
      return res.status(200).json(result);
    }

    if (req.method === 'POST' || req.method === 'PATCH') {
      assertSameOrigin(req.headers || {});
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const result = await performAdminGamingAction(req.headers || {}, body);
      return res.status(200).json(result);
    }

    return res.status(405).json({ success: false, error: 'Method not allowed.' });
  } catch (error) {
    if (error instanceof GamingError || error?.name === 'GamingError') {
      return res.status(error.status || 400).json({ success: false, error: error.message });
    }
    const result = adminErrorResponse(error);
    return res.status(result.status).json(result.body);
  }
}
