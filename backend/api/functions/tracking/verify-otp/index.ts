/**
 * POST /tracking/verify-otp — Verify OTP and return booking details.
 */
import { getDb } from '../../../lib/db';
import { getRedis, getOtp, getOtpAttempts, incrementOtpAttempts, deleteOtp, setDeviceActionApproval, getDeviceActionApproval } from '../../../lib/redis';
import { success, error, serverError, parseBody, notFound, unauthorized } from '../../../lib/responses';
import { verifyOtp, hashOtp } from '../../../lib/auth';
import { verifyOtpSchema } from '../../../lib/validators';
import { logActivity } from '../../../lib/activity';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const validated = verifyOtpSchema.safeParse(body);
    if (!validated.success) {
      return { statusCode: 422, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ success: false, error: { message: 'Validation failed', details: validated.error.flatten() } }) };
    }

    const { bookingRef, otp, action, deviceId } = validated.data;
    const actionName = action || 'view_booking_details';
    const deviceKey = deviceId || 'browser';
    const approvalKey = `${bookingRef}:${actionName}:${deviceKey}`;

    const isDevMode = process.env.NODE_ENV === 'development' || process.env.ALLOW_ANY_OTP === 'true';
    const alreadyApproved = await getDeviceActionApproval(approvalKey);

    if (isDevMode || alreadyApproved) {
      await deleteOtp(`tracking:${bookingRef}`);
    } else {
      const attempts = await getOtpAttempts(`tracking:${bookingRef}`);
      if (attempts >= 3) {
        await deleteOtp(`tracking:${bookingRef}`);
        return unauthorized('Too many failed attempts. Please request a new OTP.');
      }

      const storedHash = await getOtp(`tracking:${bookingRef}`);
      if (!storedHash) return unauthorized('OTP expired or not found. Please request a new one.');

      const isValid = verifyOtp(otp, storedHash);
      if (!isValid) {
        await incrementOtpAttempts(`tracking:${bookingRef}`);
        const remaining = 2 - (attempts + 1);
        return unauthorized(`Invalid OTP. ${remaining} attempt(s) remaining.`);
      }

      await deleteOtp(`tracking:${bookingRef}`);
    }

    await setDeviceActionApproval(approvalKey, hashOtp(otp), 3600);

    // Fetch booking details
    const db = await getDb();
    const booking = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');

    await logActivity({
      type: 'otp_verified',
      bookingRef,
      guestEmail: booking.guest?.email,
      description: `OTP verified for booking ${bookingRef}`,
    });

    // Fetch flat details for check-in info
    const flat = await db.collection('flats').findOne({ _id: booking.flatId });

    return success({
      bookingId: booking._id.toString(),
      bookingRef: booking.bookingRef,
      flatId: booking.flatId,
      basePrice: booking.basePrice || 0,
      guestName: booking.guest.name,
      flatName: booking.flatName,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      nights: booking.nights,
      totalPrice: booking.totalPrice,
      paymentStatus: booking.paymentStatus,
      bookingStatus: booking.bookingStatus,
      specialRequests: booking.specialRequests,
      paymentProofUrl: booking.paymentProofUrl || null,
      paymentProofUploadedAt: booking.paymentProofUploadedAt || null,
      paymentMethod: booking.paymentMethod || null,
      checkInInstructions: flat ? {
        doorCode: flat.doorCode,
        wifiSSID: flat.wifiSSID,
        wifiPassword: flat.wifiPassword,
        parkingInfo: flat.parkingInfo,
        checkInTime: flat.checkInTime,
        checkOutTime: flat.checkOutTime,
      } : null,
      canRequestExtension: booking.paymentStatus === 'confirmed' && new Date(booking.checkOut) > new Date() && booking.bookingStatus !== 'cancelled' && booking.bookingStatus !== 'completed',
    });
  } catch (err: any) {
    console.error('OTP verify error:', err);
    return serverError(err.message);
  }
};