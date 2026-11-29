/**
 * GET /housekeeping — Get today's housekeeping view (Housekeeper+).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'housekeeping:read')) {
      return forbidden();
    }

    const today = new Date().toISOString().split('T')[0];
    const db = await getDb();

    const [checkOuts, checkIns, occupied, maintenance, tasks] = await Promise.all([
      db.collection('bookings').find({
        bookingStatus: { $in: ['confirmed', 'completed'] },
        checkOut: { $regex: `^${today}` },
      }).toArray(),
      db.collection('bookings').find({
        bookingStatus: 'confirmed',
        checkIn: { $regex: `^${today}` },
      }).toArray(),
      db.collection('bookings').find({
        bookingStatus: 'confirmed',
        checkIn: { $lte: new Date().toISOString() },
        checkOut: { $gte: new Date().toISOString() },
      }).toArray(),
      db.collection('flats').find({ status: { $in: ['maintenance', 'decommissioned'] } }).toArray(),
      db.collection('housekeeping_tasks').find({}).sort({ updatedAt: -1 }).toArray(),
    ]);

    return success({
      date: today,
      tasks: tasks.map((task: any) => ({
        _id: task._id,
        flatId: task.flatId,
        flatName: task.flatName,
        taskType: task.taskType,
        assignedTo: task.assignedTo,
        status: task.status,
        notes: task.notes,
        createdAt: task.createdAt,
        updatedAt: task.updatedAt,
      })),
      checkOuts: checkOuts.map((b: any) => ({ bookingRef: b.bookingRef, guestName: b.guest?.name, flatName: b.flatName, cleaningStatus: b.cleaningStatus || 'pending' })),
      checkIns: checkIns.map((b: any) => ({ bookingRef: b.bookingRef, guestName: b.guest?.name, flatName: b.flatName })),
      occupied: occupied.length,
      maintenance: maintenance.map((f: any) => ({ name: f.name, slug: f.slug })),
    });
  } catch (err: any) {
    console.error('Housekeeping today error:', err);
    return serverError(err.message);
  }
};