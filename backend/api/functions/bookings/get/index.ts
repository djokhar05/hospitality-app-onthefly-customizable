/**
 * GET /bookings/{id} — Get a single booking (Manager+).
 */
import { getDb } from '../../../lib/db';
import { success, notFound, serverError, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'bookings:read')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id) return notFound('Booking not found');

    const db = await getDb();
    const booking = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
    if (!booking) return notFound('Booking not found');

    return success({ booking: { ...booking, id: booking._id.toString() } });
  } catch (err: any) {
    console.error('Booking get error:', err);
    return serverError(err.message);
  }
};