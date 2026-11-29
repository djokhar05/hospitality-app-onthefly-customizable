/**
 * GET /bookings — List bookings (Manager+). Supports filtering.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { buildBookingFilter } from '../../../lib/booking-filters';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'bookings:read')) {
      return forbidden();
    }

    const query = getQueryParams(event);
    const {
      page = '1',
      limit = '50',
      status,
      paymentStatus,
      source,
      flatId,
      flatName,
      guestEmail,
      guestName,
      bookingRef,
      adminEmail,
      extensionStatus,
      dateFrom,
      dateTo,
      checkInFrom,
      checkInTo,
      checkOutFrom,
      checkOutTo,
    } = query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const filter = buildBookingFilter({
      status,
      paymentStatus,
      source,
      flatId,
      flatName,
      guestEmail,
      guestName,
      bookingRef,
      adminEmail,
      extensionStatus,
      dateFrom,
      dateTo,
      checkInFrom,
      checkInTo,
      checkOutFrom,
      checkOutTo,
    });

    const db = await getDb();
    const [bookings, total] = await Promise.all([
      db.collection('bookings')
        .find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit))
        .toArray(),
      db.collection('bookings').countDocuments(filter),
    ]);

    return success({
      bookings: bookings.map((b: any) => {
        // Strip guest PII from listing — keep name, strip email/phone
        const sanitized = { ...b, id: b._id.toString() };
        if (sanitized.guest) {
          sanitized.guest = { ...sanitized.guest };
          sanitized.guest.email = undefined;
          sanitized.guest.phone = undefined;
        }
        return sanitized;
      }),
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Bookings list error:', err);
    return serverError(err.message);
  }
};