/**
 * DELETE /gallery/{id} — Delete a gallery image (Content Editor+).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'gallery:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id) return notFound('Image not found');

    const db = await getDb();

    // ── Handle flat-sourced images ──
    if (id.startsWith('room_') || id.startsWith('feat_')) {
      // Remove the override if it exists
      await db.collection('gallery_overrides').deleteOne({ imageId: id });

      await logAudit({
        action: 'delete',
        resource: 'gallery',
        resourceId: id,
        actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
        ip: getClientIp(event),
        userAgent: getUserAgent(event),
      });

      return success({ message: 'Image hidden from gallery (flat image cannot be permanently deleted here)' });
    }

    // ── Handle gallery collection images ──
    const existing = await db.collection('gallery').findOne({ imageId: id });
    if (!existing) return notFound('Image not found');

    await db.collection('gallery').deleteOne({ imageId: id });

    await logAudit({
      action: 'delete',
      resource: 'gallery',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { imageId: existing.imageId, imageUrl: existing.imageUrl, title: existing.title },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Image deleted successfully' });
  } catch (err: any) {
    console.error('Gallery delete error:', err);
    return serverError(err.message);
  }
};
