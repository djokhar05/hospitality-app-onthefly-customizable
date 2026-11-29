/**
 * POST /gallery — Upload a gallery image (Content Editor+).
 * Returns a presigned S3 URL for the client to upload to.
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { v4 as uuidv4 } from 'uuid';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'gallery:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body || !body.imageUrl) return error('imageUrl is required');

    const db = await getDb();
    const imageId = uuidv4();

    await db.collection('gallery').insertOne({
      imageId,
      imageUrl: body.imageUrl,
      thumbnailUrl: body.thumbnailUrl || body.imageUrl,
      title: body.title || '',
      alt: body.alt || '',
      category: body.category || 'general',
      isActive: true,
      sortOrder: body.sortOrder || 0,
      createdAt: new Date(),
    });

    await logAudit({
      action: 'create',
      resource: 'gallery',
      resourceId: imageId,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: { imageUrl: body.imageUrl, title: body.title },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ id: imageId, message: 'Image added to gallery' }, 201);
  } catch (err: any) {
    console.error('Gallery upload error:', err);
    return serverError(err.message);
  }
};