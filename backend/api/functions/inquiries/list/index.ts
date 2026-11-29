/**
 * GET /inquiries — List inquiries (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'inquiries:read')) {
      return forbidden();
    }

    const { page = '1', limit = '50', type, status } = getQueryParams(event);
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const filter: any = {};
    if (type) filter.type = type;
    if (status) filter.status = status;

    const db = await getDb();
    const [inquiries, total] = await Promise.all([
      db.collection('inquiries').find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).toArray(),
      db.collection('inquiries').countDocuments(filter),
    ]);

    return success({
      inquiries: inquiries.map((i: any) => ({ ...i, id: i._id.toString() })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Inquiries list error:', err);
    return serverError(err.message);
  }
};