/**
 * DELETE /admins/{id} — Delete an admin (Super Admin only).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'admins:manage')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Admin not found');

    const db = await getDb();
    const existing = await db.collection('admins').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Admin not found');

    // Prevent deleting yourself
    if (existing._id.toString() === auth.adminId) {
      return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'You cannot delete your own account' } }) };
    }

    await db.collection('admins').deleteOne({ _id: new ObjectId(id) });

    await logAudit({
      action: 'delete',
      resource: 'admins',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { email: existing.email, role: existing.role },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Admin deleted successfully' });
  } catch (err: any) {
    console.error('Admin delete error:', err);
    return serverError(err.message);
  }
};