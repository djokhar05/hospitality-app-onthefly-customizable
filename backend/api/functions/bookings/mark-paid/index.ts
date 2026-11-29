/**
 * POST /bookings/mark-paid — Mark a booking as paid (guest, OTP-verified).
 * Verifies the tracking OTP to confirm identity, then sets paymentStatus to 'confirmed'.
 */
import { getDb } from '../../../lib/db';
import { getRedis, getOtp, getOtpAttempts, incrementOtpAttempts, deleteOtp } from '../../../lib/redis';
import { success, error, serverError, parseBody, notFound, unauthorized } from '../../../lib/responses';
import { verifyOtp } from '../../../lib/auth';
import { verifyOtpSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = verifyOtpSchema.safeParse(body);
    if (!validated.success) {
      return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };
    }

    const { bookingRef, otp } = validated.data;

    // Check attempts
    const attempts = await getOtpAttempts(`tracking:${bookingRef}`);
    if (attempts >= 3) {
      await deleteOtp(`tracking:${bookingRef}`);
      return unauthorized('Too many failed attempts. Please request a new OTP.');
    }

    // Get stored OTP hash
    const storedHash = await getOtp(`tracking:${bookingRef}`);
    if (!storedHash) return unauthorized('OTP expired or not found. Please request a new one.');

    // Verify OTP
    const isValid = verifyOtp(otp, storedHash);
    if (!isValid) {
      await incrementOtpAttempts(`tracking:${bookingRef}`);
      const remaining = 2 - (attempts + 1);
      return unauthorized(`Invalid OTP. ${remaining} attempt(s) remaining.`);
    }

    // OTP verified — clean up
    await deleteOtp(`tracking:${bookingRef}`);

    const db = await getDb();
    const booking = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');

    // If already confirmed by admin, nothing to do
    if (booking.paymentStatus === 'confirmed') {
      return success({ message: 'This booking has already been confirmed by our team.', alreadyPaid: true });
    }

    // Don't allow re-marking if already marked as paid
    if (booking.paymentStatus === 'paid') {
      return success({ message: 'You have already marked this booking as paid. Our team will confirm it shortly.', alreadyPaid: true });
    }

    // Also allow optional proof URL to be attached
    const update: any = {
      paymentStatus: 'paid', // user says they paid — admin will verify and set to 'confirmed'
      paymentMarkedAt: new Date().toISOString(),
      updatedAt: new Date(),
    };
    if (body.proofUrl && typeof body.proofUrl === 'string') {
      update.paymentProofUrl = body.proofUrl;
      update.paymentProofUploadedAt = new Date().toISOString();
    }

    await db.collection('bookings').updateOne({ bookingRef }, { $set: update });

    await logActivity({
      type: 'booking_marked_paid',
      bookingRef,
      guestEmail: booking.guest?.email,
      description: `Booking ${bookingRef} was marked as paid by guest via tracking.`,
    });

    // Notify admin
    await notifyInfo(
      `Guest marked booking ${bookingRef} as paid`,
      `<h2>Payment Marked by Guest</h2>
      <p>Guest <strong>${booking.guest?.name || 'Unknown'}</strong> has marked booking <strong>${bookingRef}</strong> as paid.</p>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Guest</td><td style="padding:8px 12px;">${booking.guest?.name || 'Unknown'} (${booking.guest?.email || 'no email'})</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Apartment</td><td style="padding:8px 12px;">${booking.flatName || 'Unknown'}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Amount</td><td style="padding:8px 12px;">₦${(booking.totalPrice || 0).toLocaleString()}</td></tr>
        ${body.proofUrl ? `<tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Proof</td><td style="padding:8px 12px;"><a href="${body.proofUrl}">View Payment Proof</a></td></tr>` : ''}
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Confirm Payment in Admin</a>
      </div>`,
    );

    return success({ message: 'Booking marked as paid successfully!' });
  } catch (err: any) {
    console.error('Mark paid error:', err);
    return serverError(err.message || 'Failed to mark booking as paid');
  }
};