/**
 * GET /flats — List all flats. Public endpoint (active flats only for guests).
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const { page = '1', limit = '50', status, includeInactive, checkIn, checkOut, excludeBookingId } = getQueryParams(event);
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const auth = event.requestContext?.authorizer;
    const canSeeAll = auth && hasPermission(auth.role, 'flats:read');

    const filter: any = {};
    if (status) {
      filter.status = status;
    } else if (canSeeAll && includeInactive !== 'true') {
      filter.status = 'active';
    }
    // For public: show only active flats
    if (!canSeeAll) {
      filter.status = 'active';
    }

    const db = await getDb();
    const [flats, total] = await Promise.all([
      db.collection('flats')
        .find(filter)
        .sort({ 'price.pricePerNight': 1 })
        .skip(skip)
        .limit(parseInt(limit))
        .toArray(),
      db.collection('flats').countDocuments(filter),
    ]);

    // Find all flats with active bookings (for "booked" badge)
    const activeBookings = await db.collection('bookings').find({
      bookingStatus: { $in: ['pending', 'confirmed'] },
    }).project({ flatId: 1 }).toArray();
    const bookedFlatIds = new Set(activeBookings.map(b => b.flatId));

    let resultFlats = flats.map(f => ({
      ...f,
      id: f._id.toString(),
      booked: bookedFlatIds.has(f._id.toString()),
    }));

    // If checkIn/checkOut provided, filter out flats with conflicting bookings for those dates
    if (checkIn && checkOut) {
      const excludeFilter = excludeBookingId && ObjectId.isValid(excludeBookingId)
        ? { _id: { $ne: new ObjectId(excludeBookingId) } }
        : {};

      const conflicting = await db.collection('bookings').find({
        ...excludeFilter,
        flatId: { $in: resultFlats.map(f => f.id) },
        bookingStatus: { $in: ['pending', 'confirmed'] },
        $or: [
          { checkIn: { $lt: checkOut }, checkOut: { $gt: checkIn } },
        ],
      }).project({ flatId: 1 }).toArray();
      const conflictingFlatIds = new Set(conflicting.map(b => b.flatId));
      resultFlats = resultFlats.filter(f => !conflictingFlatIds.has(f.id));
    }

    return success({
      flats: resultFlats,
      pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / parseInt(limit)) },
    });
  } catch (err: any) {
    console.error('Flats list error:', err);
    return serverError(err.message);
  }
};