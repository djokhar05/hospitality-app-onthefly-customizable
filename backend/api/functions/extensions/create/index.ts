/**
 * POST /extensions — Request an extension to a booking (requires prior session approval).
 */
import { getDb } from '../../../lib/db';
import { getDeviceActionApproval } from '../../../lib/redis';
import { success, error, serverError, parseBody, notFound, unauthorized, conflict } from '../../../lib/responses';
import { createExtensionSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';
import { sendTemplatedEmail, notifyInfo } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = createExtensionSchema.safeParse(body);
    if (!validated.success) {
      return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };
    }

    const { bookingRef, newCheckOut, deviceId } = validated.data;
    const deviceKey = deviceId || 'browser';
    const approvalKey = `${bookingRef}:view_booking_details:${deviceKey}`;

    // Verify device approval (set during initial OTP verification)
    const approval = await getDeviceActionApproval(approvalKey);
    if (!approval) {
      return unauthorized('Session expired or not authenticated. Please verify your booking first.');
    }

    const db = await getDb();
    const booking: any = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');
    if (booking.paymentStatus !== 'confirmed') return error('Your payment must be confirmed before requesting an extension');

    const newCheckOutDate = new Date(`${newCheckOut}T00:00:00`);
    const currentCheckOut = new Date(booking.checkOut);
    if (newCheckOutDate <= currentCheckOut) return error('New check-out must be after current check-out');

    // Check availability for the extension dates
    const conflictingBooking = await db.collection('bookings').findOne({
      flatId: booking.flatId,
      bookingStatus: { $in: ['pending', 'confirmed'] },
      _id: { $ne: booking._id },
      $or: [
        { checkIn: { $lt: newCheckOutDate.toISOString() }, checkOut: { $gt: currentCheckOut.toISOString() } },
      ],
    });

    if (conflictingBooking) return conflict('The flat is not available for the requested extension dates');

    // Check if there's already a pending extension for these exact dates
    const existingExtension = (booking.extensionRequests || []).find(
      (ext: any) =>
        ext.requestedCheckOut === newCheckOutDate.toISOString() &&
        ['pending_payment', 'paid'].includes(ext.status),
    );
    if (existingExtension) {
      return error('You already have a pending extension request for these dates');
    }

    // Calculate extra cost
    const extraNights = Math.ceil((newCheckOutDate.getTime() - currentCheckOut.getTime()) / (1000 * 60 * 60 * 24));
    const extraAmount = extraNights * booking.basePrice;

    const extensionId = new ObjectId().toString();
    const extensionRequest = {
      extensionId,
      requestedCheckOut: newCheckOutDate.toISOString(),
      extraNights,
      extraAmount,
      status: 'pending_payment',
      createdAt: new Date(),
    };

    await db.collection('bookings').updateOne(
      { _id: booking._id },
      { $push: { extensionRequests: extensionRequest } as any },
    );

    await logActivity({
      type: 'extension_requested',
      bookingRef,
      guestEmail: booking.guest?.email,
      description: `Extension requested for booking ${bookingRef}: ${extraNights} extra nights (₦${extraAmount.toLocaleString()}). New check-out: ${newCheckOutDate.toLocaleDateString('en-NG')}.`,
      metadata: { extraNights, extraAmount, newCheckOut: newCheckOutDate.toISOString() },
    });

    // Send email to guest with payment details
    if (booking.guest?.email) {
      const bankDetails = await db.collection('settings').findOne({ key: 'bank_details' });
      await sendTemplatedEmail(
        booking.guest.email,
        'extension_request',
        {
          guestName: booking.guest.name,
          bookingRef,
          flatName: booking.flatName,
          newCheckOut: newCheckOutDate.toLocaleDateString('en-NG'),
          extraNights: extraNights.toString(),
          extraAmount: `₦${extraAmount.toLocaleString()}`,
          bankName: bankDetails?.value?.bankName || '--',
          accountName: bankDetails?.value?.accountName || '--',
          accountNumber: bankDetails?.value?.accountNumber || '--',
        },
        `Extension Request — ${bookingRef}`,
        `<h1>Extension Request Received</h1><p>Your extension for booking <strong>${bookingRef}</strong> at ${booking.flatName} has been received.</p><p>Extra nights: ${extraNights} (₦${extraAmount.toLocaleString()})</p><p>Please pay the extra amount to the same bank details and inform the admin.</p>`,
      );

      // Notify admin about extension request
      notifyInfo(
        `Extension requested: ${bookingRef} (+${extraNights} nights)`,
        `<h2>Extension Requested</h2>
        <p>Guest <strong>${booking.guest?.name || 'Unknown'}</strong> wants to extend booking <strong>${bookingRef}</strong>.</p>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Apartment</td><td style="padding:8px 12px;">${booking.flatName}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Extra Nights</td><td style="padding:8px 12px;">${extraNights}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Extra Amount</td><td style="padding:8px 12px;">₦${extraAmount.toLocaleString()}</td></tr>
          <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">New Check-out</td><td style="padding:8px 12px;">${newCheckOutDate.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
        </table>
        <div style="text-align:center;margin-top:24px;">
          <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Review in Admin Panel</a>
        </div>`,
      ).catch((err) => console.error('Extension admin notification failed:', err));
    }

    return success({
      message: 'Extension request submitted successfully',
      extensionId,
      extraNights,
      extraAmount,
      paymentDetails: 'Please pay the extra amount to the same bank account.',
    }, 201);
  } catch (err: any) {
    console.error('Extension create error:', err);
    return serverError(err.message);
  }
};