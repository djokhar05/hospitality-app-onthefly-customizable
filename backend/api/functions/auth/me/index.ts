/**
 * GET /auth/me — Get current admin profile.
 */
import { getDb } from '../../../lib/db';
import { success, unauthorized, serverError } from '../../../lib/responses';
import { ROLE_PERMISSIONS } from '../../../lib/auth';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth?.adminId) return unauthorized();

    const db = await getDb();
    const admin = await db.collection('admins').findOne(
      { _id: new ObjectId(auth.adminId) },
      { projection: { passwordHash: 0 } },
    );

    if (!admin) return unauthorized('Admin not found');

    // Check if account is active
    if (admin.status !== 'active') {
      return unauthorized('Account is inactive. Please contact your administrator.');
    }

    return success({
      id: admin._id.toString(),
      name: admin.name,
      email: admin.email,
      role: admin.role,
      permissions: ROLE_PERMISSIONS[admin.role] || [],
      status: admin.status,
      lastLoginAt: admin.lastLoginAt,
      createdAt: admin.createdAt,
    });
  } catch (err: any) {
    console.error('Me error:', err);
    return serverError(err.message || 'Failed to get profile');
  }
};