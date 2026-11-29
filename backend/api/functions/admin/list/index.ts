/**
 * GET /admins — List all admins (Super Admin only).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission, ROLE_PERMISSIONS } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || (!hasPermission(auth.role, 'admins:manage') && !hasPermission(auth.role, 'admins:read'))) {
      return forbidden();
    }

    const db = await getDb();
    const { page = '1', limit = '50' } = getQueryParams(event);
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [admins, total] = await Promise.all([
      db.collection('admins')
        .find({}, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .toArray(),
      db.collection('admins').countDocuments(),
    ]);

    return success({
      admins: admins.map(a => ({ ...a, id: a._id.toString() })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Admin list error:', err);
    return serverError(err.message);
  }
};