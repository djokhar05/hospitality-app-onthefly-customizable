/**
 * PUT /content — Update page content (Content Editor+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'content:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body) return error('Invalid request body');
    if (!body.pageId) return error('pageId is required');

    const db = await getDb();
    const update: any = { ...body, updatedAt: new Date() };

    // Upsert (create if not exists)
    await db.collection('content').updateOne(
      { pageId: body.pageId, section: body.section || 'main' },
      { $set: update },
      { upsert: true },
    );

    await logAudit({
      action: 'update',
      resource: 'content',
      resourceId: body.pageId,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: body,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    await logActivity({
      type: 'content_updated',
      description: `Content updated for page "${body.pageId}" (section: ${body.section || 'main'}) by ${auth.email}`,
      metadata: { pageId: body.pageId, section: body.section || 'main' },
    });

    return success({ message: 'Content updated successfully' });
  } catch (err: any) {
    console.error('Content update error:', err);
    return serverError(err.message);
  }
};