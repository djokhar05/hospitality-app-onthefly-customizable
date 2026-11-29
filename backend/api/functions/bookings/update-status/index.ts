/**
 * PUT /bookings/{id} — Update booking status (confirm payment, cancel, etc.).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, notFound, getPathParam, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
import { updateBookingStatusSchema } from '../../../lib/validators';
import { logAudit, getActorFromEvent, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { sendTemplatedEmail } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'bookings:write')) {
      return forbidden();
    }

    const id = getPathParam(event, 'id');
    if (!id) return notFound('Booking not found');

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = updateBookingStatusSchema.safeParse(body);
    if (!validated.success) return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };

    const db = await getDb();
    const booking: any = await db.collection('bookings').findOne({ _id: new ObjectId(id) });
    if (!booking) return notFound('Booking not found');

    // Fallback: if auth.name is empty, fetch the admin's name from the database
    let adminName = auth.name;
    if (!adminName && auth.adminId) {
      const adminDoc = await db.collection('admins').findOne(
        { _id: new ObjectId(auth.adminId) },
        { projection: { name: 1 } },
      );
      adminName = adminDoc?.name;
    }

    const update: any = { updatedAt: new Date() };

    // Record which admin performed this update
    update.lastProcessedBy = {
      adminId: auth.adminId,
      email: auth.email,
      name: adminName || auth.email,
      role: auth.role,
      at: new Date().toISOString(),
    };

    const actorName = adminName || auth.fullName || auth.adminName || auth.email || 'Admin';

    // Build action history entry
    const historyEntry: any = {
      at: new Date().toISOString(),
      adminId: auth.adminId,
      adminEmail: auth.email,
      adminName: actorName,
      adminFullName: actorName,
      adminRole: auth.role,
    };

    if (validated.data.bookingStatus) {
      // Map frontend statuses to backend-compatible ones
      const rawStatus = validated.data.bookingStatus as string;
      let mappedStatus = rawStatus;
      if (rawStatus === 'checkin') mappedStatus = 'confirmed';
      if (rawStatus === 'checkout') mappedStatus = 'completed';
      update.bookingStatus = mappedStatus;
      update.bookingStatusLabel = rawStatus;
      historyEntry.action = `Changed booking status to "${rawStatus}"`;
    }
    if (validated.data.paymentStatus) {
      update.paymentStatus = validated.data.paymentStatus;
      historyEntry.action = historyEntry.action
        ? `${historyEntry.action}; payment status set to "${validated.data.paymentStatus}"`
        : `Changed payment status to "${validated.data.paymentStatus}"`;
    }
    if (validated.data.adminNotes) {
      update.adminNotes = validated.data.adminNotes;
      historyEntry.action = historyEntry.action ? `${historyEntry.action}; updated admin notes` : 'Updated admin notes';
    }

    if (!historyEntry.action) historyEntry.action = 'Updated booking';

    if (validated.data.paymentStatus === 'confirmed') {
      update.paymentConfirmedAt = new Date();
      update.paymentConfirmedBy = {
        adminId: auth.adminId,
        email: auth.email,
        name: auth.name || auth.email,
        role: auth.role,
        at: new Date().toISOString(),
      };
    }

    await db.collection('bookings').updateOne(
      { _id: new ObjectId(id) },
      { $set: update, $push: { actionHistory: historyEntry } as any },
    );

    await logAudit({
      action: 'update',
      resource: 'bookings',
      resourceId: booking.bookingRef,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      before: { bookingStatus: booking.bookingStatus, paymentStatus: booking.paymentStatus },
      after: update,
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    // Send email notifications
    if (booking.guest?.email) {
      if (validated.data.paymentStatus === 'confirmed') {
        await logActivity({
          type: 'payment_confirmed',
          bookingRef: booking.bookingRef,
          guestEmail: booking.guest.email,
          description: `Payment for booking ${booking.bookingRef} was confirmed by admin.`,
          metadata: { adminName: auth.email },
        });

        await sendTemplatedEmail(
          booking.guest.email,
          'payment_confirmed',
          { guestName: booking.guest.name, bookingRef: booking.bookingRef, flatName: booking.flatName, checkIn: new Date(booking.checkIn).toLocaleDateString('en-NG'), checkOut: new Date(booking.checkOut).toLocaleDateString('en-NG') },
          `Payment Confirmed — ${booking.bookingRef}`,
          `<h1>Payment Confirmed</h1><p>Your payment for booking <strong>${booking.bookingRef}</strong> at ${booking.flatName} has been confirmed.</p>`,
        );
      }
      if (validated.data.bookingStatus === 'cancelled') {
        await logActivity({
          type: 'booking_cancelled',
          bookingRef: booking.bookingRef,
          guestEmail: booking.guest.email,
          description: `Booking ${booking.bookingRef} was cancelled by admin.`,
          metadata: { adminName: auth.email },
        });

        await sendTemplatedEmail(
          booking.guest.email,
          'booking_cancelled',
          { guestName: booking.guest.name, bookingRef: booking.bookingRef, flatName: booking.flatName },
          'Booking Cancelled',
          `<h1>Booking Cancelled</h1><p>Hi ${booking.guest.name},</p><p>Your booking <strong>${booking.bookingRef}</strong> at ${booking.flatName} has been cancelled.</p><p>If you have any questions, please contact us directly.</p>`,
        );
      }
    }

    return success({ message: 'Booking updated successfully' });
  } catch (err: any) {
    console.error('Booking update error:', err);
    return serverError(err.message);
  }
};