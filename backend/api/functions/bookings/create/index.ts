/**
 * POST /bookings — Create a new booking. Supports web (guest) and admin (walk-in) bookings.
 * Features: idempotency, availability check, OTP generation, email notifications.
 */
import { getDb } from '../../../lib/db';
import { getRedis, getIdempotentResult, setIdempotentResult, lockBookingDates } from '../../../lib/redis';
import { success, error, serverError, parseBody, conflict, validationError, getIdempotencyKey } from '../../../lib/responses';
import { hasPermission, generateBookingRef, generateOtp, hashOtp, ROLES } from '../../../lib/auth';
import { createBookingSchema } from '../../../lib/validators';
import { logAudit, getActorFromEvent, getClientIp, getUserAgent } from '../../../lib/audit';
import { logActivity } from '../../../lib/activity';
import { sendTemplatedEmail, detailRow, notifyInfo } from '../../../lib/email';
import { ObjectId } from 'mongodb';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    // ── Idempotency Check ──────────────────────────────────────
    const idempotencyKey = getIdempotencyKey(event);
    if (idempotencyKey) {
      const cached = await getIdempotentResult(idempotencyKey);
      if (cached) {
        return JSON.parse(cached);
      }
    }

    // ── Authorization ──────────────────────────────────────────
    const auth = event.requestContext?.authorizer;
    const isAdmin = auth && hasPermission(auth.role, 'bookings:write');
    const isWeb = !isAdmin; // Guest booking via website

    // Validate based on source
    const validated = createBookingSchema.safeParse(body);
    if (!validated.success) return validationError(validated.error.flatten());

    const data = validated.data;

    // For web bookings, force source to 'web'
    if (isWeb) data.source = 'web';

    const db = await getDb();

    // ── Validate Flat ──────────────────────────────────────────
    if (!ObjectId.isValid(data.flatId)) return error('Invalid flat ID');
    const flat = await db.collection('flats').findOne({ _id: new ObjectId(data.flatId) });
    if (!flat) return error('Flat not found', 404);
    if (flat.status === 'maintenance') return error('This flat is currently under maintenance');
    if (flat.status === 'decommissioned') return error('This flat has been decommissioned');

    // ── Calculate Nights ───────────────────────────────────────
    const checkIn = new Date(data.checkIn);
    const checkOut = new Date(data.checkOut);
    if (checkIn >= checkOut) return error('Check-out must be after check-in');
    if (checkIn < new Date(new Date().toDateString())) return error('Check-in cannot be in the past');

    const nights = Math.ceil((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24));
    if (nights < 1) return error('Minimum stay is 1 night');

    // ── Check Availability in MongoDB ──────────────────────────
    const conflictingBooking = await db.collection('bookings').findOne({
      flatId: data.flatId,
      bookingStatus: { $in: ['pending', 'confirmed'] },
      $or: [
        { checkIn: { $lt: checkOut.toISOString() }, checkOut: { $gt: checkIn.toISOString() } },
      ],
    });

    if (conflictingBooking) return conflict('This flat is already booked for the selected dates');

    // ── Try to lock dates in Redis (prevents double-booking) ──
    const dateKey = `${checkIn.toISOString().split('T')[0]}_${checkOut.toISOString().split('T')[0]}`;
    const bookingRef = generateBookingRef();
    const redis = getRedis();
    const lockKey = `bookinglock:${data.flatId}:${dateKey}`;
    const existingLock = await redis.get(lockKey);
    // Only block if there's an active lock AND a matching pending booking in DB
    if (existingLock) {
      const lockedBooking = await db.collection('bookings').findOne({
        bookingRef: existingLock,
        bookingStatus: 'pending',
        paymentStatus: 'pending',
      });
      if (lockedBooking) return conflict('This flat is being booked by someone else. Please try again.');
      // Stale lock — clear it
      await redis.del(lockKey);
    }
    const locked = await lockBookingDates(data.flatId, dateKey, bookingRef, 1800);
    if (!locked) return conflict('This flat is being booked by someone else. Please try again.');

    // ── Promo Code (optional) ──────────────────────────────────
    let discount = 0;
    let promoApplied = null;
    if (data.promoCode) {
      const promo = await db.collection('promo_codes').findOne({
        code: data.promoCode.toUpperCase(),
        isActive: true,
        validFrom: { $lte: new Date().toISOString() },
        validUntil: { $gte: new Date().toISOString() },
      });
      if (promo) {
        if (promo.usedCount < promo.maxUsage) {
          if (nights >= (promo.minNights || 1)) {
            if (promo.discountType === 'percentage') {
              discount = (flat.pricePerNight * nights * promo.discountValue) / 100;
            } else {
              discount = promo.discountValue;
            }
            promoApplied = promo.code;
            await db.collection('promo_codes').updateOne(
              { _id: promo._id },
              { $inc: { usedCount: 1 } },
            );
          }
        }
      }
    }

    // ── Calculate Total ────────────────────────────────────────
    const baseTotal = flat.pricePerNight * nights;
    const totalPrice = Math.max(0, baseTotal - discount);

    // ── Build Booking Document ─────────────────────────────────
    const booking: any = {
      bookingRef,
      guest: {
        name: data.guest.name,
        email: data.guest.email || null,
        phone: data.guest.phone || null,
      },
      flatId: data.flatId,
      flatName: flat.name,
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      nights,
      basePrice: flat.pricePerNight,
      totalPrice,
      discount,
      promoCode: promoApplied,
      paymentMethod: data.paymentMethod || 'bank_transfer',
      paymentStatus: data.paymentStatus || 'pending',
      bookingStatus: data.bookingStatus || 'pending',
      source: data.source,
      specialRequests: data.specialRequests || '',
      adminNotes: data.adminNotes || '',
      extensionRequests: [],
      actionHistory: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Fallback: if auth.name is empty, fetch the admin's name from the database
    let adminName = auth?.name;
    if (!adminName && auth?.adminId) {
      const adminDoc = await db.collection('admins').findOne(
        { _id: new ObjectId(auth.adminId) },
        { projection: { name: 1 } },
      );
      adminName = adminDoc?.name;
    }
    const actorName = adminName || auth?.fullName || auth?.adminName || auth?.email || 'Admin';

    // If admin-created and paid immediately
    if (isAdmin && data.paymentStatus === 'confirmed') {
      booking.paymentConfirmedAt = new Date();
      booking.createdBy = {
        adminId: auth.adminId,
        adminEmail: auth.email,
        adminName: actorName,
      };
      booking.actionHistory.push({
        at: new Date().toISOString(),
        adminId: auth.adminId,
        adminEmail: auth.email,
        adminName: actorName,
        adminFullName: actorName,
        adminRole: auth.role,
        action: 'Booking created by admin (payment confirmed)',
      });
    } else if (isAdmin) {
      booking.createdBy = {
        adminId: auth.adminId,
        adminEmail: auth.email,
        adminName: actorName,
      };
      booking.actionHistory.push({
        at: new Date().toISOString(),
        adminId: auth.adminId,
        adminEmail: auth.email,
        adminName: actorName,
        adminFullName: actorName,
        adminRole: auth.role,
        action: 'Booking created by admin',
      });
    }

    const result = await db.collection('bookings').insertOne(booking);

    // Release the Redis lock — DB record is now the source of truth
    await redis.del(lockKey);

    // ── Generate OTP for tracking ──────────────────────────────
    const otp = generateOtp();
    const otpHash = hashOtp(otp);
    await redis.set(`otp:booking:${bookingRef}`, otpHash, 'EX', 300); // 5 min
    await redis.set(`otp:booking:${bookingRef}:attempts`, '0', 'EX', 300);

    // Store OTP in booking for later reference
    await db.collection('bookings').updateOne(
      { _id: result.insertedId },
      { $set: { trackingOTPHash: otpHash } },
    );

    // ── Activity Log ───────────────────────────────────────────
    const sourceLabel = data.source === 'admin' ? 'admin' : 'web';
    const adminLabel = data.source === 'admin' ? ` by admin ${auth?.email || 'unknown'}` : '';
    await logActivity({
      type: 'booking_created',
      bookingRef,
      guestEmail: data.guest.email || undefined,
      description: `Booking ${bookingRef} was created${adminLabel} for guest ${data.guest.name} at ${flat.name}. ${data.source === 'admin' ? `Paid via ${data.paymentMethod}.` : 'Awaiting payment.'}`,
      metadata: {
        source: data.source,
        paymentMethod: data.paymentMethod,
        paymentStatus: data.paymentStatus,
        flatName: flat.name,
        adminName: auth?.email || null,
      },
    });

    // ── Audit Log (admin-only) — exclude guest PII ────────────────
    if (isAdmin) {
      await logAudit({
        action: 'create',
        resource: 'bookings',
        resourceId: bookingRef,
        actor: { adminId: auth.adminId, email: auth.email, role: auth.role },
        after: {
          bookingRef,
          flatName: booking.flatName,
          flatId: booking.flatId,
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          nights: booking.nights,
          totalPrice: booking.totalPrice,
          discount: booking.discount,
          paymentMethod: booking.paymentMethod,
          paymentStatus: booking.paymentStatus,
          bookingStatus: booking.bookingStatus,
          source: booking.source,
        },
        ip: getClientIp(event),
        userAgent: getUserAgent(event),
      });
    }


    // ── Send Email Notifications ───────────────────────────────
    if (data.guest.email) {
      const trackingUrl = `${process.env.WEBSITE_URL || 'https://yourcompany.com'}/my-tracking.html`;
      const bankDetails = await db.collection('settings').findOne({ key: 'bank_details' });
      const bank = bankDetails?.value?.bankName || '--';
      const acctName = bankDetails?.value?.accountName || '--';
      const acctNum = bankDetails?.value?.accountNumber || '--';

      if (data.source === 'web' || data.paymentStatus === 'pending') {
        // defensively handle optional numeric fields on `data`
        const adults = typeof (data as any).adults === 'number' ? (data as any).adults : 1;
        const children = typeof (data as any).children === 'number' ? (data as any).children : 0;
        const guestsLine = `${adults} adult${adults > 1 ? 's' : ''}${children ? `, ${children} child${children > 1 ? 'ren' : ''}` : ''}`;
        const bodyHtml = `
          <h2 style="margin:0 0 6px;font-size:22px;color:#1a1208;">Booking Received &#127881;</h2>
          <p style="margin:0 0 24px;font-size:15px;color:#6b6375;">Hi ${data.guest.name}, your booking is confirmed. Please complete payment to secure your stay.</p>

          <div style="background:#f4f1eb;border:2px dashed #c9a86a;border-radius:10px;padding:16px 20px;text-align:center;margin-bottom:24px;">
            <p style="margin:0 0 4px;font-size:12px;color:#a08050;letter-spacing:1px;text-transform:uppercase;">Your Booking Reference</p>
            <p style="margin:0;font-size:28px;font-weight:700;color:#c9a86a;letter-spacing:4px;">${bookingRef}</p>
            <p style="margin:6px 0 0;font-size:12px;color:#6b6375;">Save this &#8212; you&#8217;ll need it to track your booking</p>
          </div>

          <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#a08050;text-transform:uppercase;letter-spacing:1px;">Stay Details</p>
          <table width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #f0ece4;border-radius:8px;overflow:hidden;margin-bottom:24px;">
            ${detailRow('Apartment', flat.name)}
            ${detailRow('Check-in', checkIn.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))}
            ${detailRow('Check-out', checkOut.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))}
            ${detailRow('Duration', `${nights} night${nights > 1 ? 's' : ''}`)}
            ${detailRow('Guests', guestsLine)}
            ${detailRow('Total Amount', `&#8358;${totalPrice.toLocaleString()}`)}
            ${discount > 0 ? detailRow('Discount Applied', `-&#8358;${discount.toLocaleString()}${promoApplied ? ` (${promoApplied})` : ''}`) : ''}
          </table>

          <p style="margin:0 0 10px;font-size:13px;font-weight:700;color:#a08050;text-transform:uppercase;letter-spacing:1px;">Payment Instructions</p>
          <div style="background:#fffbf4;border-left:4px solid #c9a86a;border-radius:0 8px 8px 0;padding:16px 20px;margin-bottom:24px;">
            <p style="margin:0 0 8px;font-size:14px;color:#1a1208;"><strong>Bank:</strong> ${bank}</p>
            <p style="margin:0 0 8px;font-size:14px;color:#1a1208;"><strong>Account Name:</strong> ${acctName}</p>
            <p style="margin:0 0 8px;font-size:14px;color:#1a1208;"><strong>Account Number:</strong> <span style="font-size:18px;font-weight:700;letter-spacing:2px;color:#c9a86a;">${acctNum}</span></p>
            <p style="margin:8px 0 0;font-size:13px;color:#6b6375;">Use your booking reference <strong>${bookingRef}</strong> as the transfer narration.</p>
          </div>

          <div style="text-align:center;margin-bottom:24px;">
            <a href="${trackingUrl}" style="display:inline-block;background:#c9a86a;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:50px;font-size:15px;font-weight:600;letter-spacing:0.5px;">Track My Booking</a>
          </div>

          <p style="margin:0;font-size:13px;color:#a08050;text-align:center;">Questions? Reply to this email or call us directly.</p>`;

        sendTemplatedEmail(
          data.guest.email,
          'booking_confirmation',
          {
            guestName: data.guest.name,
            bookingRef,
            flatName: flat.name,
            checkIn: checkIn.toLocaleDateString('en-NG'),
            checkOut: checkOut.toLocaleDateString('en-NG'),
            nights: nights.toString(),
            totalPrice: `\u20a6${totalPrice.toLocaleString()}`,
            bankName: bank,
            accountName: acctName,
            accountNumber: acctNum,
            trackingUrl,
          },
          `Booking Confirmed \u2014 ${bookingRef}`,
          bodyHtml,
        ).catch((err) => console.error('Confirmation email failed:', err));
      }

      // Notify admin about admin-created walk-in bookings
      if (data.source === 'admin') {
        const actor = auth?.email || 'Admin';
        notifyInfo(
          `Admin walk-in booking created: ${bookingRef}`,
          `<h2>Walk-In Booking Created</h2>
          <p>Booking <strong>${bookingRef}</strong> was created by <strong>${actor}</strong>.</p>
          <table style="width:100%;border-collapse:collapse;">
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Guest</td><td style="padding:8px 12px;">${data.guest.name} ${data.guest.email ? `(${data.guest.email})` : ''}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Apartment</td><td style="padding:8px 12px;">${flat.name}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Check-in</td><td style="padding:8px 12px;">${checkIn.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Check-out</td><td style="padding:8px 12px;">${checkOut.toLocaleDateString('en-NG', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Amount</td><td style="padding:8px 12px;">₦${totalPrice.toLocaleString()}</td></tr>
            <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Payment</td><td style="padding:8px 12px;">${data.paymentStatus === 'confirmed' ? '✅ Confirmed' : '⏳ ' + (data.paymentStatus || 'Pending')}</td></tr>
          </table>`,
        ).catch((err) => console.error('Admin notification failed:', err));
      }
    }

    const response = success({
      bookingRef,
      guestName: data.guest.name,
      flatName: flat.name,
      checkIn: checkIn.toISOString(),
      checkOut: checkOut.toISOString(),
      nights,
      totalPrice,
      paymentStatus: booking.paymentStatus,
      bookingStatus: booking.bookingStatus,
      message: data.source === 'admin' ? 'Booking created successfully' : 'Booking created successfully. Please complete payment using the bank details below.',
    }, 201);

    if (idempotencyKey) {
      await setIdempotentResult(idempotencyKey, JSON.stringify(response));
    }

    return response;
  } catch (err: any) {
    console.error('Booking create error:', err);
    return serverError(err.message || 'Failed to create booking');
  }
}