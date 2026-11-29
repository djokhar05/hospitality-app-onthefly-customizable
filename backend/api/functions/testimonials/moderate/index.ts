/**
 * PUT /testimonials/{id} — Approve/reject a testimonial (Content Editor+).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, parseBody, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'testimonials:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Testimonial not found');
    const body = parseBody(event);
    if (!body || typeof body.isApproved !== 'boolean') return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'isApproved is required' } }) };

    const db = await getDb();
    const existing = await db.collection('testimonials').findOne({ _id: new ObjectId(id) });
    if (!existing) return notFound('Testimonial not found');

    await db.collection('testimonials').updateOne(
      { _id: new ObjectId(id) },
      { $set: { isApproved: body.isApproved, moderatedBy: auth.email, moderatedAt: new Date() } },
    );

    await logActivity({
      type: 'testimonial_moderated',
      description: `Testimonial by ${existing.name} was ${body.isApproved ? 'approved' : 'rejected'} by ${auth.email}.`,
      metadata: { testimonialId: id, approved: body.isApproved },
    });

    await logAudit({
      action: 'approve',
      resource: 'testimonials',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { isApproved: existing.isApproved },
      after: { isApproved: body.isApproved },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Testimonial moderated successfully' });
  } catch (err: any) {
    console.error('Testimonial moderate error:', err);
    return serverError(err.message);
  }
};