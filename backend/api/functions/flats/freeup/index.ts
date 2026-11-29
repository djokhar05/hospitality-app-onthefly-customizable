/**
 * POST /flats/{id}/freeup — Free up an occupied flat.
 * - If the active booking's check-out time has passed, the booking is auto-completed.
 * - Otherwise a `reason` is required to force the free-up (booking is cancelled).
 * Full audit trail recorded for both cases.
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, notFound, getPathParam, parseBody, forbidden } from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { logAudit, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'flats:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id || !ObjectId.isValid(id)) return notFound('Flat not found');

    const body = parseBody(event);
    if (!body) return error('Invalid request body');
    const reason = typeof body.reason === 'string' ? body.reason.trim() : '';

    const db = await getDb();
    const flat = await db.collection('flats').findOne({ _id: new ObjectId(id) });
    if (!flat) return notFound('Flat not found');

    // Find the active booking (pending, confirmed, or checked-in)
    const booking = await db.collection('bookings').findOne({
      flatId: id,
      bookingStatus: { $in: ['pending', 'confirmed', 'checkin'] },
    });

    if (!booking) {
      return error('Flat is not currently occupied', 409);
    }

    const now = new Date();
    const checkOut = new Date(booking.checkOut);
    const checkoutExpired = checkOut.getTime() < now.getTime();

    // If check-out has NOT expired, a reason is mandatory (force free-up)
    if (!checkoutExpired && !reason) {
      return error(
        'This booking has not reached its check-out time yet. Provide a reason to force free up the flat.',
        422,
        { checkoutExpired: false, checkOut: booking.checkOut },
      );
    }

    const newStatus = checkoutExpired ? 'completed' : 'cancelled';
    const historyEntry = {
      at: now.toISOString(),
      adminId: auth.adminId,
      adminEmail: auth.email,
      adminName: auth.name || auth.email,
      adminRole: auth.role,
      action: checkoutExpired
        ? `Flat freed up — booking ${booking.bookingRef} auto-completed (check-out time reached).`
        : `Flat freed up FORCEFULLY — booking ${booking.bookingRef} cancelled. Reason: ${reason}`,
    };

    const beforeBooking = {
      bookingStatus: booking.bookingStatus,
      checkOut: booking.checkOut,
      guest: booking.guest,
    };

    // Update the booking
    const updateData: any = {
      bookingStatus: newStatus,
      bookingStatusLabel: newStatus,
      freedAt: now,
      freedBy: { adminId: auth.adminId, email: auth.email, name: auth.name || auth.email, role: auth.role },
      ...(reason ? { freeReason: reason } : {}),
      updatedAt: now,
    };
    await db.collection('bookings').updateOne(
      { _id: booking._id },
      { $set: updateData, $push: { actionHistory: historyEntry } } as any,
    );

    // Mark the flat as released (clear any transient occupancy flag)
    await db.collection('flats').updateOne(
      { _id: new ObjectId(id) },
      { $set: { lastFreedAt: now, lastFreedBy: auth.email, updatedAt: now } },
    );

    // ── Audit log ──────────────────────────────────────────────
    await logAudit({
      action: 'free_up',
      resource: 'flats',
      resourceId: id,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: {
        flat: { name: flat.name, status: flat.status },
        booking: beforeBooking,
      },
      after: {
        flat: { name: flat.name, lastFreedAt: now, lastFreedBy: auth.email },
        booking: {
          id: booking._id.toString(),
          ref: booking.bookingRef,
          bookingStatus: newStatus,
          forceFreeUp: !checkoutExpired,
          reason: reason || null,
        },
      },
      metadata: {
        checkoutExpired,
        checkOut: booking.checkOut,
        now: now.toISOString(),
        forceFreeUp: !checkoutExpired,
        reason: reason || null,
      },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    // ── Activity log ───────────────────────────────────────────
    await logActivity({
      type: checkoutExpired ? 'flat_freed' : 'flat_force_freed',
      bookingRef: booking.bookingRef,
      guestEmail: booking.guest?.email,
      description: checkoutExpired
        ? `Flat "${flat.name}" (${booking.bookingRef}) freed — check-out time reached. Booking completed.`
        : `Flat "${flat.name}" (${booking.bookingRef}) FORCE freed. Reason: ${reason}`,
      metadata: {
        flatId: id,
        flatName: flat.name,
        bookingRef: booking.bookingRef,
        forceFreeUp: !checkoutExpired,
        reason: reason || null,
        freedBy: auth.email,
      },
    });

    return success({
      message: checkoutExpired
        ? `Flat freed up. Booking ${booking.bookingRef} was completed (check-out reached).`
        : `Flat force-freed. Booking ${booking.bookingRef} was cancelled. Reason recorded.`,
      bookingRef: booking.bookingRef,
      newStatus,
      checkoutExpired,
      forceFreeUp: !checkoutExpired,
      reason: reason || null,
    });
  } catch (err: any) {
    console.error('Free-up error:', err);
    return serverError(err.message || 'Failed to free up flat');
  }
};