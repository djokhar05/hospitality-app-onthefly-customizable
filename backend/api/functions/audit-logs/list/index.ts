/**
 * GET /logs/audit — List audit logs (Super Admin only).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { sanitizeAuditPayload } from '../../../lib/sanitize';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'audit:read')) {
      return forbidden();
    }

    const { page = '1', limit = '50', resource, action, adminEmail } = getQueryParams(event);
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const filter: any = {};
    if (resource) filter.resource = resource;
    if (action) filter.action = action;
    if (adminEmail) filter['actor.email'] = adminEmail;

    const db = await getDb();
    const [logs, total] = await Promise.all([
      db.collection('audit_logs').find(filter).sort({ timestamp: -1 }).skip(skip).limit(parseInt(limit)).toArray(),
      db.collection('audit_logs').countDocuments(filter),
    ]);

    return success({
      logs: logs.map((l: any) => ({
        ...l,
        id: l._id.toString(),
        before: l.before ? sanitizeAuditPayload(l.before) : undefined,
        after: l.after ? sanitizeAuditPayload(l.after) : undefined,
      })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Audit logs error:', err);
    return serverError(err.message);
  }
};