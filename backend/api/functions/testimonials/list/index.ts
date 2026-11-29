/**
 * GET /testimonials — List testimonials. Public (approved only).
 */
import { getDb } from '../../../lib/db';
import { success, serverError } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    const canSeeAll = auth && hasPermission(auth.role, 'testimonials:read');
    const { page = '1', limit = '10' } = event.queryStringParameters || {};
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const db = await getDb();
    const filter: any = {};
    if (!canSeeAll) filter.isApproved = true;

    const [testimonials, total] = await Promise.all([
      db.collection('testimonials')
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .toArray(),
      db.collection('testimonials').countDocuments(filter),
    ]);

    return success({
      testimonials: testimonials.map((t: any) => ({ ...t, id: t._id.toString() })),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Testimonials list error:', err);
    return serverError(err.message);
  }
};