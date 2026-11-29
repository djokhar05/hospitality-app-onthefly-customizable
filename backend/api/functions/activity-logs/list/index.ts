/**
 * GET /logs/activity — List activity logs (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'activity:read')) {
      return forbidden();
    }

    const { page = '1', limit = '50', type, bookingRef } = getQueryParams(event);
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const filter: any = {};
    if (type) filter.type = type;
    if (bookingRef) filter.bookingRef = bookingRef;

    const db = await getDb();
    const [logs, total] = await Promise.all([
      db.collection('activity_logs').find(filter).sort({ createdAt: -1 }).skip(skip).limit(parseInt(limit)).toArray(),
      db.collection('activity_logs').countDocuments(filter),
    ]);

    return success({
      logs: logs.map((l: any) => ({ ...l, id: l._id.toString() })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Activity logs error:', err);
    return serverError(err.message);
  }
};