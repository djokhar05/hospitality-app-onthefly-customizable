/**
 * POST /admins — Create a new admin (Super Admin only).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError, forbidden} from '../../../lib/responses';
import { hashPassword, hasPermission } from '../../../lib/auth';
import { createAdminSchema } from '../../../lib/validators';
import { logAudit, getActorFromEvent, getClientIp, getUserAgent } from '../../../lib/audit';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'admins:manage')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createAdminSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const { email, password, name, role, gender, phone, designation, department, address, emergencyContactName, emergencyContactPhone, bio, status } = validated.data;

    const db = await getDb();

    const existing = await db.collection('admins').findOne({ email: email.toLowerCase() });
    if (existing) return error('An admin with this email already exists', 409);

    const passwordHash = await hashPassword(password);

    const result = await db.collection('admins').insertOne({
      email: email.toLowerCase(),
      passwordHash,
      name,
      role,
      gender,
      phone,
      designation,
      department,
      address,
      emergencyContactName,
      emergencyContactPhone,
      bio,
      status: status || 'active',
      createdAt: new Date(),
      lastLoginAt: null,
    });

    await logAudit({
      action: 'create',
      resource: 'admins',
      resourceId: result.insertedId.toString(),
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: { email, name, role },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ id: result.insertedId.toString(), email, name, role }, 201);
  } catch (err: any) {
    console.error('Admin create error:', err);
    return serverError(err.message);
  }
};