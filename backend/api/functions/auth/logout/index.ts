/**
 * POST /auth/logout — Invalidate the refresh token.
 */
import { getRedis } from '../../../lib/redis';
import { success, error, serverError, parseBody } from '../../../lib/responses';
import { logAudit, getActorFromEvent, getClientIp, getUserAgent } from '../../../lib/audit';
import * as crypto from 'crypto';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body?.refreshToken) return error('Refresh token is required');

    const tokenHash = crypto.createHash('sha256').update(body.refreshToken).digest('hex');

    const redis = getRedis();
    await redis.del(`refresh:${tokenHash}`);

    // Audit log
    const actor = getActorFromEvent(event);
    if (actor) {
      await logAudit({
        action: 'logout',
        resource: 'admins',
        resourceId: actor.adminId,
        actor,
        ip: getClientIp(event),
        userAgent: getUserAgent(event),
      });
    }

    return success({ message: 'Logged out successfully' });
  } catch (err: any) {
    console.error('Logout error:', err);
    return serverError(err.message || 'Logout failed');
  }
};