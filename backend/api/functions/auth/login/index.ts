/**
 * POST /auth/login — Admin login, returns JWT access + refresh tokens.
 */
import { getDb, ensureIndexes } from '../../../lib/db';
import { getRedis } from '../../../lib/redis';
import { success, error, unauthorized, serverError, parseBody, tooMany } from '../../../lib/responses';
import { verifyPassword, signAccessToken, signRefreshToken, ROLE_PERMISSIONS, ROLES } from '../../../lib/auth';
import { loginSchema } from '../../../lib/validators';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { checkRateLimit } from '../../../lib/redis';
import * as crypto from 'crypto';

export const handler = async (event: any) => {
  try {
    // Rate limit: 20 requests per minute per IP
    const ip = getClientIp(event);
    const ipRateLimit = await checkRateLimit(`auth:login:${ip}`, 20, 60);
    if (!ipRateLimit.allowed) {
      return tooMany('Too many login attempts. Please wait a minute.');
    }

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = loginSchema.safeParse(body);
    if (!validated.success) {
      return error('Validation failed', 422, validated.error.flatten());
    }

    const { email, password } = validated.data;

    // Per-email rate limit: 5 attempts per minute per email
    const emailRateLimit = await checkRateLimit(`auth:login:email:${email.toLowerCase()}`, 5, 60);
    if (!emailRateLimit.allowed) {
      return tooMany('Too many login attempts for this account. Please wait a minute.');
    }

    await ensureIndexes();
    const db = await getDb();

    // Find admin
    const admin = await db.collection('admins').findOne({ email: email.toLowerCase() });
    if (!admin) {
      // Deliberately same message — don't reveal if email exists
      return unauthorized('Invalid email or password');
    }

    if (admin.status !== 'active') {
      return unauthorized('Account is inactive. Contact your administrator.');
    }

    // Verify password
    const passwordValid = await verifyPassword(password, admin.passwordHash);
    if (!passwordValid) {
      return unauthorized('Invalid email or password');
    }

    // Update last login
    await db.collection('admins').updateOne(
      { _id: admin._id },
      { $set: { lastLoginAt: new Date() } },
    );

    // Build token payload
    const tokenPayload = {
      sub: admin._id.toString(),
      email: admin.email,
      name: admin.name || '',
      role: admin.role,
      permissions: ROLE_PERMISSIONS[admin.role] || [],
    };

    const accessToken = signAccessToken(tokenPayload);
    const refreshToken = signRefreshToken(tokenPayload);

    // Store refresh token hash in Redis
    const redis = getRedis();
    const tokenHash = crypto.createHash('sha256').update(refreshToken).digest('hex');
    await redis.set(`refresh:${tokenHash}`, admin._id.toString(), 'EX', 604800); // 7 days

    // Audit log
    await logAudit({
      action: 'login',
      resource: 'admins',
      resourceId: admin._id.toString(),
      actor: {
        adminId: admin._id.toString(),
        email: admin.email,
        role: admin.role,
      },
      ip,
      userAgent: getUserAgent(event),
    });

    return success({
      accessToken,
      refreshToken,
      admin: {
        id: admin._id.toString(),
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: ROLE_PERMISSIONS[admin.role] || [],
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return serverError(err.message || 'Login failed');
  }
};