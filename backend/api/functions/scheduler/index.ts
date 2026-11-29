/**
 * Daily scheduler — runs at 8 AM UTC via EventBridge.
 *
 * 1. Auto-complete bookings whose checkOut date has passed
 * 2. Auto-expire extension requests stuck at pending_payment for >24h
 * 3. Send check-in reminders (check-in is tomorrow)
 * 4. Send check-out reminders (check-out is today)
 */
import { getDb, ensureIndexes } from '../../lib/db';
import { sendTemplatedEmail, emailLayout, detailRow } from '../../lib/email';
import { logActivity } from '../../lib/activity';

function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export const handler = async (event: any) => {
  console.log('Scheduler invoked at', new Date().toISOString());
  try {
    await ensureIndexes();
    const db = await getDb();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const results = { bookingsCompleted: 0, extensionsExpired: 0, checkinRemindersSent: 0, checkoutRemindersSent: 0, reviewRequestsSent: 0, errors: [] as string[] };

    // ── 1. Auto-complete bookings past their check-out date ──────
    try {
      const pastBookings = await db.collection('bookings').find({
        bookingStatus: { $in: ['confirmed', 'checkin'] },
        checkOut: { $lt: today.toISOString() },
      }).toArray();
      for (const b of pastBookings) {
        await db.collection('bookings').updateOne(
          { _id: b._id },
          {
            $set: { bookingStatus: 'completed', updatedAt: now },
            $push: { actionHistory: { at: now.toISOString(), adminName: 'System (Auto)', adminRole: 'system', action: 'Booking auto-completed — check-out date has passed.' } } as any,
          },
        );
        results.bookingsCompleted++;
        console.log('  Auto-completed', b.bookingRef || b._id);
      }
    } catch (err: any) {
      console.error('  Error auto-completing:', err.message);
      results.errors.push('auto-complete: ' + err.message);
    }

    // ── 2. Expire extension requests >24h at pending_payment ──
    try {
      const cutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
      const stale = await db.collection('bookings').find({
        extensionRequests: { $elemMatch: { status: 'pending_payment', createdAt: { $lt: cutoff } } },
      }).toArray();
      for (const b of stale) {
        let expired = 0;
        const updated = (b.extensionRequests || []).map((ext: any) => {
          if (ext.status === 'pending_payment' && new Date(ext.createdAt) < cutoff) {
            expired++;
            return { ...ext, status: 'expired' };
          }
          return ext;
        });
        if (expired > 0) {
          await db.collection('bookings').updateOne(
            { _id: b._id },
            { $set: { extensionRequests: updated, updatedAt: now } },
          );
          results.extensionsExpired += expired;
          console.log('  Expired', expired, 'extension(s) for', b.bookingRef || b._id);
        }
      }
    } catch (err: any) {
      console.error('  Error expiring extensions:', err.message);
      results.errors.push('expire-extensions: ' + err.message);
    }
// ── 3. Check-in reminders (check-in is tomorrow) ─────────────
    try {
      const tomorrowEnd = new Date(tomorrow);
      tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
      const checkins = await db.collection('bookings').find({
        bookingStatus: { $in: ['confirmed', 'pending'] },
        checkIn: { $gte: tomorrow.toISOString(), $lt: tomorrowEnd.toISOString() },
        paymentStatus: { $in: ['confirmed', 'paid'] },
      }).toArray();
      for (const b of checkins) {
        if (!b.guest?.email) continue;
        await sendTemplatedEmail(b.guest.email, 'checkin_reminder', {
          guestName: b.guest.name || 'Guest',
          bookingRef: b.bookingRef,
          flatName: b.flatName,
          checkIn: fmtDate(b.checkIn),
          checkOut: fmtDate(b.checkOut),
          trackingUrl: (process.env.WEBSITE_URL || 'https://yourcompany.com') + '/my-tracking.html',
        }, 'Reminder: Check-in Tomorrow — ' + b.bookingRef, generateCheckinHtml(b));
        results.checkinRemindersSent++;
        console.log('  Check-in reminder sent to', b.guest.email, 'for', b.bookingRef);
        await logActivity({ type: 'checkin_reminder_sent', bookingRef: b.bookingRef, guestEmail: b.guest.email, description: 'Check-in reminder sent' });
      }
    } catch (err: any) {
      console.error('  Error check-in reminders:', err.message);
      results.errors.push('checkin-reminders: ' + err.message);
    }

    // ── 4. Check-out reminders (check-out is today) ──────────────
    try {
      const todayEnd = new Date(today);
      todayEnd.setDate(todayEnd.getDate() + 1);
      const checkouts = await db.collection('bookings').find({
        bookingStatus: { $in: ['confirmed', 'checkin'] },
        checkOut: { $gte: today.toISOString(), $lt: todayEnd.toISOString() },
      }).toArray();
      for (const b of checkouts) {
        if (!b.guest?.email) continue;
        let checkOutTime = '12:00 PM';
        try {
          const flat = await db.collection('flats').findOne({ _id: b.flatId });
          if (flat?.checkOutTime) checkOutTime = flat.checkOutTime;
        } catch {}
        await sendTemplatedEmail(b.guest.email, 'checkout_reminder', {
          guestName: b.guest.name || 'Guest',
          bookingRef: b.bookingRef,
          flatName: b.flatName,
          checkOutTime,
          trackingUrl: (process.env.WEBSITE_URL || 'https://yourcompany.com') + '/contact.html',
        }, 'Reminder: Check-out Today — ' + b.bookingRef, generateCheckoutHtml(b, checkOutTime));
        results.checkoutRemindersSent++;
        console.log('  Check-out reminder sent to', b.guest.email, 'for', b.bookingRef);
        await logActivity({ type: 'checkout_reminder_sent', bookingRef: b.bookingRef, guestEmail: b.guest.email, description: 'Check-out reminder sent' });
      }
    } catch (err: any) {
      console.error('  Error check-out reminders:', err.message);
      results.errors.push('checkout-reminders: ' + err.message);
    }

    // ── 5. Review request emails (check-out was yesterday) ───────
    try {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayEnd = new Date(yesterday);
      yesterdayEnd.setDate(yesterdayEnd.getDate() + 1);
      const reviewCandidates = await db.collection('bookings').find({
        bookingStatus: 'completed',
        checkOut: { $gte: yesterday.toISOString(), $lt: yesterdayEnd.toISOString() },
        reviewRequestedAt: { $exists: false },
      }).toArray();
      for (const b of reviewCandidates) {
        if (!b.guest?.email) continue;
        const reviewUrl = `${process.env.WEBSITE_URL || 'https://yourcompany.com'}/testimonials.html?ref=${b.bookingRef}`;
        await sendTemplatedEmail(b.guest.email, 'review_request', {
          guestName: b.guest.name || 'Guest',
          bookingRef: b.bookingRef,
          flatName: b.flatName,
          reviewUrl,
        }, 'How was your stay? — ' + b.bookingRef, '<div style="text-align:center;margin-bottom:24px;"><p style="font-size:20px;font-weight:700;color:#1a1208;margin:0 0 4px;">We hope you enjoyed your stay, ' + (b.guest?.name || 'Guest') + '!</p><p style="font-size:14px;color:#6b6375;margin:0;">Your stay at ' + b.flatName + ' has ended. We would love your feedback!</p></div><div style="text-align:center;margin-top:24px;"><a href="' + reviewUrl + '" style="display:inline-block;background:#c9a86a;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:50px;font-size:15px;font-weight:600;">Leave a Review</a></div>');
        await db.collection('bookings').updateOne(
          { _id: b._id },
          { $set: { reviewRequestedAt: now, updatedAt: now } },
        );
        results.reviewRequestsSent++;
        console.log('  Review request sent to', b.guest.email, 'for', b.bookingRef);
      }
    } catch (err: any) {
      console.error('  Error review requests:', err.message);
      results.errors.push('review-requests: ' + err.message);
    }

    console.log('Scheduler complete:', JSON.stringify(results));
    return { statusCode: 200, body: JSON.stringify(results) };
  } catch (err: any) {
    console.error('Scheduler fatal error:', err.message);
    return { statusCode: 500, body: JSON.stringify({ error: err.message }) };
  }
};

function generateCheckinHtml(b: any): string {
  const url = (process.env.WEBSITE_URL || 'https://yourcompany.com') + '/my-tracking.html';
  return [
    '<div style="text-align:center;margin-bottom:24px;">',
    '<p style="font-size:20px;font-weight:700;color:#1a1208;margin:0 0 4px;">You check in tomorrow, ' + (b.guest?.name || 'Guest') + '!</p>',
    '<p style="font-size:14px;color:#6b6375;margin:0;">Your stay at ' + b.flatName + ' begins tomorrow.</p></div>',
    '<table style="width:100%;border-collapse:collapse;">',
    detailRow('Booking Ref', b.bookingRef),
    detailRow('Apartment', b.flatName),
    detailRow('Check-in', fmtDate(b.checkIn)),
    detailRow('Check-out', fmtDate(b.checkOut)),
    '</table>',
    '<div style="text-align:center;margin-top:24px;"><a href="' + url + '" style="display:inline-block;background:#c9a86a;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:50px;font-size:15px;font-weight:600;">View Booking Details</a></div>',
  ].join('\n');
}

function generateCheckoutHtml(b: any, checkOutTime: string): string {
  const url = (process.env.WEBSITE_URL || 'https://yourcompany.com') + '/contact.html';
  return [
    '<div style="text-align:center;margin-bottom:24px;">',
    '<p style="font-size:20px;font-weight:700;color:#1a1208;margin:0 0 4px;">Check-out is today, ' + (b.guest?.name || 'Guest') + '!</p>',
    '<p style="font-size:14px;color:#6b6375;margin:0;">We hope you enjoyed your stay at ' + b.flatName + '.</p></div>',
    '<table style="width:100%;border-collapse:collapse;">',
    detailRow('Booking Ref', b.bookingRef),
    detailRow('Apartment', b.flatName),
    detailRow('Check-out Time', checkOutTime),
    '</table>',
    '<p style="font-size:14px;color:#6b6375;margin-top:20px;">Please check out by <strong>' + checkOutTime + '</strong>. Late check-out may incur extra charges.</p>',
    '<div style="text-align:center;margin-top:24px;"><a href="' + url + '" style="display:inline-block;background:#c9a86a;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:50px;font-size:15px;font-weight:600;">Contact Us</a></div>',
  ].join('\n');
}
