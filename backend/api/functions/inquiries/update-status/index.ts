/**
 * PUT /inquiries/{id} — Update inquiry status (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, parseBody, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'inquiries:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Inquiry not found');
    const body = parseBody(event);
    if (!body || !body.status) return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'status is required' } }) };

    const db = await getDb();
    const existing = await db.collection('inquiries').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Inquiry not found');

    await db.collection('inquiries').updateOne(
      { _id: new ObjectId(id) },
      { $set: { status: body.status, updatedBy: auth.email, updatedAt: new Date() } },
    );

    await logAudit({
      action: 'update',
      resource: 'inquiries',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { status: existing.status },
      after: { status: body.status },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Inquiry updated successfully' });
  } catch (err: any) {
    console.error('Inquiry update error:', err);
    return serverError(err.message);
  }
};