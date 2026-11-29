/**
 * POST /guests/login — Guest portal login.
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, unauthorized, parseBody } from '../../../lib/responses';
import { verifyPassword, signAccessToken, ROLES } from '../../../lib/auth';
import { loginGuestSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = loginGuestSchema.safeParse(body);
    if (!validated.success) return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };

    const db = await getDb();
    const guest = await db.collection('guests').findOne({ email: validated.data.email.toLowerCase() });
    if (!guest) return unauthorized('Invalid email or password');

    const passwordValid = await verifyPassword(validated.data.password, guest.passwordHash);
    if (!passwordValid) return unauthorized('Invalid email or password');

    await db.collection('guests').updateOne({ _id: guest._id }, { $set: { lastLoginAt: new Date() } });

    const tokenPayload = {
      sub: guest._id.toString(),
      email: guest.email,
      name: guest.name || '',
      role: 'guest',
      permissions: ['guest:read'],
    };
    const accessToken = signAccessToken(tokenPayload);

    await logActivity({
      type: 'guest_login',
      guestEmail: guest.email,
      description: `Guest logged in: ${guest.name} (${guest.email})`,
      metadata: { guestId: guest._id.toString() },
    });

    return success({ accessToken, guest: { id: guest._id.toString(), name: guest.name, email: guest.email } });
  } catch (err: any) {
    console.error('Guest login error:', err);
    return serverError(err.message);
  }
};