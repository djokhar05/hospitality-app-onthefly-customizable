/**
 * POST /flats — Create a new flat (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { createFlatSchema } from '../../../lib/validators';
import { logAudit, getActorFromEvent, getClientIp, getUserAgent } from '../../../lib/audit';
import { notifyInfo } from '../../../lib/email';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createFlatSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();

    // Check slug uniqueness
    const existing = await db.collection('flats').findOne({ slug: validated.data.slug });
    if (existing) return error('A flat with this slug already exists', 409);

    const result = await db.collection('flats').insertOne({
      ...validated.data,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await logAudit({
      action: 'create',
      resource: 'flats',
      resourceId: result.insertedId.toString(),
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: validated.data,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    // Notify admin
    const flatData = validated.data;
    await notifyInfo(
      `Flat created: ${flatData.name}`,
      `<h2>New Apartment Created</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Name</td><td style="padding:8px 12px;">${flatData.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Slug</td><td style="padding:8px 12px;">${flatData.slug}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Price/Night</td><td style="padding:8px 12px;">₦${(flatData.pricePerNight || 0).toLocaleString()}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Created by</td><td style="padding:8px 12px;">${auth?.email || 'Unknown'}</td></tr>
      </table>`,
    );

    return success({ id: result.insertedId.toString(), ...validated.data }, 201);
  } catch (err: any) {
    console.error('Flat create error:', err);
    return serverError(err.message);
  }
};