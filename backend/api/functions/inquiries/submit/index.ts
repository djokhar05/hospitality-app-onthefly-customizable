/**
 * POST /inquiries — Submit a contact form inquiry (public).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, validationError } from '../../../lib/responses';
import { createInquirySchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createInquirySchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const db = await getDb();
    const result = await db.collection('inquiries').insertOne({
      ...validated.data,
      status: 'new',
      createdAt: new Date(),
    });

    await logActivity({
      type: 'inquiry_submitted',
      guestEmail: validated.data.email,
      description: `New ${validated.data.type} inquiry from ${validated.data.name}: "${validated.data.subject}"`,
      metadata: { type: validated.data.type, inquiryId: result.insertedId.toString() },
    });

    // Notify admin
    const d = validated.data;
    await notifyInfo(
      `New ${d.type} inquiry from ${d.name}`,
      `<h2>New Inquiry Received</h2>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Name</td><td style="padding:8px 12px;">${d.name}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Email</td><td style="padding:8px 12px;"><a href="mailto:${d.email}">${d.email}</a></td></tr>
        ${d.phone ? `<tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Phone</td><td style="padding:8px 12px;">${d.phone}</td></tr>` : ''}
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Type</td><td style="padding:8px 12px;">${d.type}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Subject</td><td style="padding:8px 12px;">${d.subject}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Message</td><td style="padding:8px 12px;">${d.message}</td></tr>
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Open Admin Panel</a>
      </div>`,
    );

    return success({ message: 'Your message has been received. We will get back to you shortly.' }, 201);
  } catch (err: any) {
    console.error('Inquiry submit error:', err);
    return serverError(err.message);
  }
};