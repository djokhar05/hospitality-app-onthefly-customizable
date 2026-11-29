/**
 * PUT /admins/{id} — Update an admin (Super Admin only).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, notFound, getPathParam, forbidden} from '../../../lib/responses';
import { hashPassword, hasPermission } from '../../../lib/auth';
import { updateAdminSchema } from '../../../lib/validators';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    const canManageAdmins = !!auth && hasPermission(auth.role, 'admins:manage');
    if (!auth || (!canManageAdmins && auth.adminId !== getPathParam(event, 'id'))) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Admin not found');

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = updateAdminSchema.safeParse(body);
    if (!validated.success) return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };

    const db = await getDb();
    const existing = await db.collection('admins').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Admin not found');

    const update: any = { ...validated.data };
    if (!canManageAdmins) {
      delete update.role;
      delete update.status;
    }

    if (update.email && update.email !== existing.email) {
      const emailExists = await db.collection('admins').findOne({ email: update.email.toLowerCase(), _id: { $ne: existing._id } });
      if (emailExists) return error('An admin with this email already exists', 409);
    }

    if (update.password) {
      update.passwordHash = await hashPassword(update.password);
      delete update.password;
    }
    if (update.email) update.email = update.email.toLowerCase();

    await db.collection('admins').updateOne({ _id: new ObjectId(id) }, { $set: update });

    // Build safe audit payload — never log passwords, phone, address, or emergency contacts
    const safeAfter: Record<string, any> = {};
    if (update.email) safeAfter.email = update.email;
    if (update.name) safeAfter.name = update.name;
    if (update.role) safeAfter.role = update.role;
    if (update.status) safeAfter.status = update.status;
    if (update.designation) safeAfter.designation = update.designation;
    if (update.department) safeAfter.department = update.department;

    await logAudit({
      action: 'update',
      resource: 'admins',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { email: existing.email, role: existing.role },
      after: safeAfter,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Admin updated successfully' });
  } catch (err: any) {
    console.error('Admin update error:', err);
    return serverError(err.message);
  }
};