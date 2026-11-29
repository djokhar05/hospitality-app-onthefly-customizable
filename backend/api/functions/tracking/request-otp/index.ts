/**
 * POST /tracking/request-otp — Request an OTP for booking tracking.
 */
import { getDb } from '../../../lib/db';
import { getRedis, checkRateLimit, getDeviceActionApproval } from '../../../lib/redis';
import { success, error, serverError, parseBody, notFound, tooMany } from '../../../lib/responses';
import { generateOtp, hashOtp } from '../../../lib/auth';
import { requestOtpSchema } from '../../../lib/validators';
import { sendTemplatedEmail } from '../../../lib/email';
import { logActivity } from '../../../lib/activity';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = requestOtpSchema.safeParse(body);
    if (!validated.success) return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };

    const { bookingRef, action, deviceId } = validated.data;
    const actionName = action || 'view_booking_details';
    const deviceKey = deviceId || 'browser';
    const approvalKey = `${bookingRef}:${actionName}:${deviceKey}`;

    const approvedHash = await getDeviceActionApproval(approvalKey);
    if (approvedHash) {
      return success({
        message: 'This device is already approved for this action for the next hour.',
        deviceApproved: true,
        action: actionName,
        deviceId: deviceKey,
      });
    }

    const rateLimit = await checkRateLimit(`otp:request:${bookingRef}`, 3, 3600);
    if (!rateLimit.allowed) return tooMany('Too many OTP requests. Please try again in an hour.');

    const db = await getDb();
    const booking = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');

    if (!booking.guest?.email) return error('No email on file for this booking. Please contact the property directly.');

    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    const redis = getRedis();
    await redis.set(`otp:tracking:${bookingRef}`, otpHash, 'EX', 300);
    await redis.set(`otp:tracking:${bookingRef}:attempts`, '0', 'EX', 300);

    const isDevMode = process.env.NODE_ENV === 'development' || process.env.ALLOW_ANY_OTP === 'true';
    const digits = otp.split('').map((d: string) =>
      `<span style="display:inline-block;width:44px;height:52px;line-height:52px;text-align:center;font-size:26px;font-weight:700;color:#1a1208;background:#f4f1eb;border:2px solid #e0d5c0;border-radius:8px;margin:0 3px;">${d}</span>`
    ).join('');

    const bodyHtml = `
      <h2 style="margin:0 0 6px;font-size:22px;color:#1a1208;">Your Verification Code</h2>
      <p style="margin:0 0 24px;font-size:15px;color:#6b6375;">Hi ${booking.guest.name}, here is your one-time code to access booking <strong style="color:#1a1208;">${bookingRef}</strong>.</p>

      <div style="text-align:center;margin-bottom:24px;padding:24px;background:#fffbf4;border-radius:12px;border:1px solid #f0ece4;">
        <p style="margin:0 0 16px;font-size:13px;color:#a08050;text-transform:uppercase;letter-spacing:1px;">One-Time Code</p>
        <div style="margin-bottom:16px;">${digits}</div>
        <p style="margin:0;font-size:13px;color:#6b6375;">Expires in <strong>5 minutes</strong></p>
      </div>

      <div style="background:#fff3cd;border-left:4px solid #ffc107;border-radius:0 8px 8px 0;padding:12px 16px;margin-bottom:24px;">
        <p style="margin:0;font-size:13px;color:#856404;">If you did not request this code, you can safely ignore this email. Do not share this code with anyone.</p>
      </div>

      <p style="margin:0;font-size:13px;color:#a08050;text-align:center;">Need help? Reply to this email or contact us directly.</p>`;

    try {
      await sendTemplatedEmail(
        booking.guest.email,
        'tracking_otp',
        {
          guestName: booking.guest.name,
          bookingRef,
          otpCode: otp,
          expiryMinutes: '5',
        },
        `Your Tracking Code \u2014 ${bookingRef}`,
        bodyHtml,
      );
    } catch (emailErr) {
      console.error('OTP email delivery failed:', emailErr);
    }

    await logActivity({
      type: 'otp_requested',
      bookingRef,
      guestEmail: booking.guest.email,
      description: `OTP requested for booking ${bookingRef}`,
    });

    return success({
      message: isDevMode ? 'OTP generated in development mode. Any code will work for testing.' : 'OTP sent to your email on file',
      otpCode: isDevMode ? otp : undefined,
    });
  } catch (err: any) {
    console.error('OTP request error:', err);
    return serverError(err.message);
  }
};
