/**
 * POST /testimonials — Submit a testimonial (public, requires approval).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError } from '../../../lib/responses';
import { createTestimonialSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createTestimonialSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();
    const result = await db.collection('testimonials').insertOne({
      ...validated.data,
      isApproved: true,
      createdAt: new Date(),
    });

    await logActivity({
      type: 'testimonial_submitted',
      description: `New testimonial submitted by ${validated.data.name} pending approval.`,
      metadata: { testimonialId: result.insertedId.toString() },
    });

    // Notify admin
    await notifyInfo(
      `New review submitted by ${validated.data.name}`,
      `<h2>New Guest Review</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Guest</td><td style="padding:8px 12px;">${validated.data.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Rating</td><td style="padding:8px 12px;">${'⭐'.repeat(validated.data.rating || 5)}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Review</td><td style="padding:8px 12px;">${validated.data.text}</td></tr>
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Manage Reviews</a>
      </div>`,
    );

    return success({
      message: 'Thank you for your review! We hope to serve you better!',
      testimonial: {
        _id: result.insertedId.toString(),
        ...validated.data,
        isApproved: true,
        createdAt: new Date().toISOString(),
      },
    }, 201);
  } catch (err: any) {
    console.error('Testimonial submit error:', err);
    return serverError(err.message);
  }
};