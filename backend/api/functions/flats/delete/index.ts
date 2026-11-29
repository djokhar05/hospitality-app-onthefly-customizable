/**
 * DELETE /flats/{id} — Delete a flat (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { notifyInfo } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:delete')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Flat not found');

    const db = await getDb();
    const existing = await db.collection('flats').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Flat not found');

    await db.collection('flats').deleteOne({ _id: new ObjectId(id) });

    await logAudit({
      action: 'delete',
      resource: 'flats',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { name: existing.name, slug: existing.slug },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    // Notify admin
    await notifyInfo(
      `Flat deleted: ${existing.name}`,
      `<h2>Apartment Deleted</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Name</td><td style="padding:8px 12px;">${existing.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Slug</td><td style="padding:8px 12px;">${existing.slug}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Deleted by</td><td style="padding:8px 12px;">${auth?.email || 'Unknown'}</td></tr>
      </table>`,
    );

    return success({ message: 'Flat deleted successfully' });
  } catch (err: any) {
    console.error('Flat delete error:', err);
    return serverError(err.message);
  }
};