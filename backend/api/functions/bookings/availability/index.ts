/**
 * GET /bookings/availability — Check availability for a flat. Public endpoint.
 */
import { getDb } from '../../../lib/db';
import { success, serverError, getQueryParams } from '../../../lib/responses';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const { flatId, dateFrom, dateTo, excludeBookingId } = getQueryParams(event);
    if (!flatId || !dateFrom || !dateTo) {
      return { statusCode: 400, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'flatId, dateFrom, and dateTo are required' } }) };
    }

    const db = await getDb();

    const excludeFilter = excludeBookingId && ObjectId.isValid(excludeBookingId)
      ? { _id: { $ne: new ObjectId(excludeBookingId) } }
      : {};

    // Find conflicting bookings
    const conflicting = await db.collection('bookings').find({
      ...excludeFilter,
      flatId,
      bookingStatus: { $in: ['pending', 'confirmed'] },
      $or: [
        { checkIn: { $lt: dateTo }, checkOut: { $gt: dateFrom } },
      ],
    }).project({ bookingRef: 1, checkIn: 1, checkOut: 1 }).toArray();

    // Generate a list of dates and mark availability
    const start = new Date(dateFrom);
    const end = new Date(dateTo);
    const dates: any[] = [];

    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const dateStr = d.toISOString().split('T')[0];
      const isBooked = conflicting.some((b: any) => {
        const ci = new Date(b.checkIn).toISOString().split('T')[0];
        const co = new Date(b.checkOut).toISOString().split('T')[0];
        return dateStr >= ci && dateStr < co;
      });
      dates.push({ date: dateStr, available: !isBooked });
    }

    return success({
      flatId,
      dateFrom,
      dateTo,
      dates,
      available: conflicting.length === 0,
    });
  } catch (err: any) {
    console.error('Availability check error:', err);
    return serverError(err.message);
  }
};