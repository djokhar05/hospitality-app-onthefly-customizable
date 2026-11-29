/**
 * PATCH /gallery/{id} — Update gallery image (toggle active, update metadata).
 * Handles both gallery collection images and flat-sourced images (flat_featured, flat_room).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam, parseBody, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'gallery:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id) return notFound('Image not found');

    const db = await getDb();
    const body = parseBody(event);
    const update: Record<string, any> = {};

    if (typeof body.isActive === 'boolean') update.isActive = body.isActive;
    if (body.title !== undefined) update.title = body.title;
    if (body.alt !== undefined) update.alt = body.alt;
    if (body.category !== undefined) update.category = body.category;

    if (Object.keys(update).length === 0) return success({ message: 'Nothing to update' });

    // ── Handle flat-sourced images (room_*, feat_*) ──
    if (id.startsWith('room_') || id.startsWith('feat_')) {
      // Format: room_<flatId>_<index> or feat_<flatId>_<index>
      const parts = id.split('_');
      const flatIdPart = parts[1]; // The flat's ObjectId string
      if (!flatIdPart || !ObjectId.isValid(flatIdPart)) return notFound('Image not found');

      // For flat-sourced images, we store the toggle state in a separate collection
      // because we can't modify the flat's image array directly (we don't know the index)
      const flatId = new ObjectId(flatIdPart);
      
      // Upsert the toggle state into a gallery_overrides collection
      const existing = await db.collection('gallery_overrides').findOne({ imageId: id });
      if (existing) {
        await db.collection('gallery_overrides').updateOne({ imageId: id }, { $set: { ...update, updatedAt: new Date() } });
      } else {
        await db.collection('gallery_overrides').insertOne({
          imageId: id,
          flatId,
          ...update,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }

      await logAudit({
        action: 'update',
        resource: 'gallery',
        resourceId: id,
        actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
        after: update,
        ip: getClientIp(event),
        userAgent: getUserAgent(event),
      });

      return success({ message: 'Image updated successfully', updates: update });
    }

    // ── Handle gallery collection images ──
    const existing = await db.collection('gallery').findOne({ imageId: id });
    if (!existing) return notFound('Image not found');

    await db.collection('gallery').updateOne({ imageId: id }, { $set: update });

    await logAudit({
      action: 'update',
      resource: 'gallery',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { isActive: existing.isActive },
      after: update,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: 'Image updated successfully', updates: update });
  } catch (err: any) {
    console.error('Gallery update error:', err);
    return serverError(err.message);
  }
};