/**
 * POST /guests/register — Guest portal registration.
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError } from '../../../lib/responses';
import { hashPassword } from '../../../lib/auth';
import { registerGuestSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = registerGuestSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();
    const existing = await db.collection('guests').findOne({ email: validated.data.email.toLowerCase() });
    if (existing) return error('An account with this email already exists', 409);

    const passwordHash = await hashPassword(validated.data.password);
    const result = await db.collection('guests').insertOne({
      name: validated.data.name,
      email: validated.data.email.toLowerCase(),
      phone: validated.data.phone || '',
      passwordHash,
      bookings: [],
      createdAt: new Date(),
      lastLoginAt: null,
    });

    await logActivity({
      type: 'guest_registered',
      guestEmail: validated.data.email.toLowerCase(),
      description: `Guest registered: ${validated.data.name} (${validated.data.email.toLowerCase()})`,
      metadata: { name: validated.data.name, phone: validated.data.phone || '' },
    });

    // Notify admin
    await notifyInfo(
      `New guest registered: ${validated.data.name}`,
      `<h2>New Guest Registration</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Name</td><td style="padding:8px 12px;">${validated.data.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Email</td><td style="padding:8px 12px;"><a href="mailto:${validated.data.email.toLowerCase()}">${validated.data.email.toLowerCase()}</a></td></tr>
        ${validated.data.phone ? `<tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Phone</td><td style="padding:8px 12px;">${validated.data.phone}</td></tr>` : ''}
      </table>`,
    );

    return success({ id: result.insertedId.toString(), message: 'Account created successfully' }, 201);
  } catch (err: any) {
    console.error('Guest register error:', err);
    return serverError(err.message);
  }
};