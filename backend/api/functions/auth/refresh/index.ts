/**
 * POST /auth/refresh — Exchange a refresh token for a new access token.
 */
import { getDb } from '../../../lib/db';
import { getRedis } from '../../../lib/redis';
import { success, error, unauthorized, serverError, parseBody } from '../../../lib/responses';
import { verifyRefreshToken, signAccessToken, ROLE_PERMISSIONS, ROLES } from '../../../lib/auth';
import { refreshSchema } from '../../../lib/validators';
import * as crypto from 'crypto';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = refreshSchema.safeParse(body);
    if (!validated.success) {
      return error('Validation failed', 422, validated.error.flatten());
    }

    const { refreshToken } = validated.data;

    // Hash the token to look it up in Redis
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');

    const redis = getRedis();
    const storedAdminId = await redis.get(`refresh:${tokenHash}`);
    if (!storedAdminId) {
      return unauthorized('Invalid or expired refresh token');
    }

    // Verify the JWT signature
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (err) {
      await redis.del(`refresh:${tokenHash}`);
      return unauthorized('Invalid or expired refresh token');
    }

    if (decoded.type !== 'refresh') {
      return unauthorized('Invalid token type');
    }

    // Fetch fresh admin data
    const db = await getDb();
    const admin = await db.collection('admins').findOne({ _id: decoded.sub });
    if (!admin || admin.status !== 'active') {
      await redis.del(`refresh:${tokenHash}`);
      return unauthorized('Account not found or inactive');
    }

    // Issue a new access token
    const tokenPayload = {
      sub: admin._id.toString(),
      email: admin.email,
      name: admin.name || '',
      role: admin.role,
      permissions: ROLE_PERMISSIONS[admin.role] || [],
    };

    const accessToken = signAccessToken(tokenPayload);

    return success({
      accessToken,
      expiresIn: 900, // 15 min
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: ROLE_PERMISSIONS[admin.role] || [],
      },
    });
  } catch (err: any) {
    console.error('Refresh error:', err);
    return serverError(err.message || 'Refresh failed');
  }
};