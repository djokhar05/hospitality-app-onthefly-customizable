/**
 * POST /extensions/confirm — Admin confirms an extension request (updates booking).
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody, notFound, forbidden} from '../../../lib/responses';
import { hasPermission } from '../../../lib/auth';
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

    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const { bookingRef, extensionId, approve } = body;
    if (!bookingRef || !extensionId) return error('bookingRef and extensionId are required');

    const db = await getDb();
    const booking: any = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');

    const extensionIndex = booking.extensionRequests?.findIndex((e: any) => e.extensionId === extensionId);
    if (extensionIndex === -1 || extensionIndex === undefined) return notFound('Extension request not found');

    const extension = booking.extensionRequests[extensionIndex];

    // Fallback: if auth.name is empty, fetch the admin's name from the database
    let adminName = auth.name;
    if (!adminName && auth.adminId) {
      const adminDoc = await db.collection('admins').findOne(
        { _id: new ObjectId(auth.adminId) },
        { projection: { name: 1 } },
      );
      adminName = adminDoc?.name;
    }

    const historyEntry = {
      at: new Date().toISOString(),
      adminId: auth.adminId,
      adminEmail: auth.email,
      adminName: adminName || auth.email,
      adminRole: auth.role,
      action: approve
        ? `Approved extension request — new check-out: ${new Date(extension.requestedCheckOut).toLocaleDateString('en-NG')} (+${extension.extraNights} nights)`
        : `Rejected extension request`,
    };

    if (approve) {
      // Update booking dates
      await db.collection('bookings').updateOne(
        { _id: booking._id },
        {
          $set: {
            checkOut: extension.requestedCheckOut,
            [`extensionRequests.${extensionIndex}.status`]: 'approved',
            updatedAt: new Date(),
          },
          $inc: { nights: extension.extraNights, totalPrice: extension.extraAmount },
          $push: { actionHistory: historyEntry } as any,
        },
      );

      await logActivity({
        type: 'extension_approved',
        bookingRef,
        guestEmail: booking.guest?.email,
        description: `Extension for booking ${bookingRef} was approved by admin. ${extension.extraNights} extra nights added.`,
        metadata: { extensionId, approvedBy: auth.email },
      });

      if (booking.guest?.email) {
        await sendTemplatedEmail(
          booking.guest.email,
          'extension_confirmed',
          { guestName: booking.guest.name, bookingRef, flatName: booking.flatName, newCheckOut: new Date(extension.requestedCheckOut).toLocaleDateString('en-NG'), extraNights: extension.extraNights.toString() },
          `Extension Confirmed — ${bookingRef}`,
          `<h1>Extension Approved</h1><p>Your extension for booking <strong>${bookingRef}</strong> has been approved.</p><p>New check-out: ${new Date(extension.requestedCheckOut).toLocaleDateString('en-NG')}</p>`,
        );
      }
    } else {
      await db.collection('bookings').updateOne(
        { _id: booking._id },
        {
          $set: { [`extensionRequests.${extensionIndex}.status`]: 'rejected', updatedAt: new Date() },
          $push: { actionHistory: historyEntry } as any,
        },
      );
    }

    await logAudit({
      action: approve ? 'approve' : 'reject',
      resource: 'bookings',
      resourceId: bookingRef,
      actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
      after: { extensionId, approved: approve },
      ip: getClientIp(event),
      userAgent: getUserAgent(event),
    });

    return success({ message: `Extension ${approve ? 'approved' : 'rejected'} successfully` });
  } catch (err: any) {
    console.error('Extension confirm error:', err);
    return serverError(err.message);
  }
};