/**
 * GET /guests/dashboard — Guest portal dashboard (requires guest JWT).
 */
import { getDb } from '../../../lib/db';
import { success, unauthorized, serverError } from '../../../lib/responses';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth?.adminId) return unauthorized();

    const db = await getDb();
    const bookings = await db.collection('bookings')
      .find({ 'guest.email': auth.email })
      .sort({ createdAt: -1 })
      .toArray();

    const guest = await db.collection('guests').findOne(
      { _id: auth.adminId },
      { projection: { passwordHash: 0 } },
    );

    return success({
      guest: guest ? { id: guest._id.toString(), name: guest.name, email: guest.email, phone: guest.phone } : null,
      bookings: bookings.map((b: any) => ({
        bookingRef: b.bookingRef,
        flatName: b.flatName,
        checkIn: b.checkIn,
        checkOut: b.checkOut,
        nights: b.nights,
        totalPrice: b.totalPrice,
        bookingStatus: b.bookingStatus,
        paymentStatus: b.paymentStatus,
      })),
    });
  } catch (err: any) {
    console.error('Guest dashboard error:', err);
    return serverError(err.message);
  }
};