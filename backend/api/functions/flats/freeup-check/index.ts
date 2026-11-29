/**
 * GET /flats/{id}/freeup-check — Check if a flat can be freed up.
 * Returns the active booking and whether its check-out time has expired.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, notFound, getPathParam, forbidden } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:read')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Flat not found');

    const db = await getDb();
    const flat = await db.collection('flats').findOne({ _id: new ObjectId(id) });
    if (!flat) return notFound('Flat not found');

    // Find the active booking (pending, confirmed, or checked-in)
    const booking = await db.collection('bookings').findOne({
      flatId: id,
      bookingStatus: { $in: ['pending', 'confirmed', 'checkin'] },
    });

    if (!booking) {
      return success({
        occupied: false,
        message: 'Flat is not currently occupied',
      });
    }

    const now = new Date();
    const checkOut = new Date(booking.checkOut);
    const checkoutExpired = checkOut.getTime() < now.getTime();

    return success({
      occupied: true,
      checkoutExpired,
      now: now.toISOString(),
      booking: {
        id: booking._id.toString(),
        bookingRef: booking.bookingRef,
        bookingStatus: booking.bookingStatus,
        paymentStatus: booking.paymentStatus,
        guest: booking.guest || null,
        flatName: booking.flatName || flat.name,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        nights: booking.nights,
        totalPrice: booking.totalPrice,
        createdAt: booking.createdAt,
      },
    });
  } catch (err: any) {
    console.error('Free-up check error:', err);
    return serverError(err.message || 'Failed to check flat availability');
  }
};