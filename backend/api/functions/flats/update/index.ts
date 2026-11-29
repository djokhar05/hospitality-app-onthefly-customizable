/**
 * PUT /flats/{id} — Update a flat (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, notFound, validationError, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { updateFlatSchema } from '../../../lib/validators';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { notifyInfo } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Flat not found');

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = updateFlatSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();
    const existing = await db.collection('flats').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Flat not found');

    const update: any = { ...validated.data, updatedAt: new Date() };

    await db.collection('flats').updateOne(
      { _id: new ObjectId(id) },
      { $set: update },
    );

    await logAudit({
      action: 'update',
      resource: 'flats',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { name: existing.name, slug: existing.slug },
      after: update,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    // Notify admin
    const updatedFields = Object.keys(validated.data).join(', ');
    await notifyInfo(
      `Flat updated: ${existing.name}`,
      `<h2>Apartment Updated</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Name</td><td style="padding:8px 12px;">${existing.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Updated by</td><td style="padding:8px 12px;">${auth?.email || 'Unknown'}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Fields Changed</td><td style="padding:8px 12px;">${updatedFields}</td></tr>
      </table>`,
    );

    return success({ message: 'Flat updated successfully' });
  } catch (err: any) {
    console.error('Flat update error:', err);
    return serverError(err.message);
  }
};