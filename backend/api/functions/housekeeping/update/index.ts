/**
 * POST /housekeeping/update — Update cleaning status (Housekeeper+).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { ObjectId } from 'mongodb';
import { logAudit, getActorFromEvent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'housekeeping:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body) return error('Request body is required');

    const db = await getDb();

    if (body.flatId) {
      const taskType = body.taskType || 'maintenance_check';
      const assignedTo = body.assignedTo || 'housekeeper';
      const status = body.status || 'pending';
      const payload = {
        flatId: body.flatId,
        flatName: body.flatName || '',
        taskType,
        assignedTo,
        status,
        notes: body.notes || '',
        createdBy: auth.email,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      await db.collection('housekeeping_tasks').updateOne(
        { flatId: body.flatId, taskType, status: { $ne: 'completed' } },
        { $set: payload },
        { upsert: true },
      );

      return success({ message: 'Housekeeping task assigned', task: payload });
    }

    if (!body.bookingId) return error('bookingId is required');

    const booking = await db.collection('bookings').findOne({ _id: new ObjectId(body.bookingId) });

    const cleaningStatus = body.cleaningStatus || 'ready';
    await db.collection('bookings').updateOne(
      { _id: new ObjectId(body.bookingId) },
      { $set: { cleaningStatus, cleaningNotes: body.notes || '', cleanedBy: auth.email, cleanedAt: new Date() } },
    );

    const actor = getActorFromEvent(event);
    if (actor) {
      await logAudit({
        action: 'update',
        resource: 'housekeeping',
        resourceId: body.bookingId,
        actor,
        after: { cleaningStatus, notes: body.notes || '' },
        metadata: { flatName: booking?.flatName, bookingRef: booking?.bookingRef },
      });
    }

    await logActivity({
      type: 'housekeeping_updated',
      bookingRef: booking?.bookingRef,
      description: `Cleaning status updated to "${cleaningStatus}" for booking ${booking?.bookingRef || body.bookingId} by ${auth.email}`,
      metadata: { bookingId: body.bookingId, cleaningStatus, notes: body.notes || '' },
    });

    return success({ message: 'Cleaning status updated' });
  } catch (err: any) {
    console.error('Housekeeping update error:', err);
    return serverError(err.message);
  }
};