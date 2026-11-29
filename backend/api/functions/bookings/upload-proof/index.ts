/**
 * POST /bookings/upload-proof — Upload payment proof screenshot (public, no auth required).
 * Accepts a base64-encoded image and saves it to the filesystem (local) or S3 (production).
 * Updates the booking record with the proof URL.
 */
import { getDb } from '../../../lib/db';
import { success, error, serverError, parseBody } from '../../../lib/responses';
import { v4 as uuidv4 } from 'uuid';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';
import { notifyInfo } from '../../../lib/email';

const IS_LOCAL = !process.env.AWS_EXECUTION_ENV;
const UPLOADS_DIR = path.join(__dirname, '..', '..', '..', 'uploads', 'proofs');
const s3 = IS_LOCAL ? null : new S3Client({ region: process.env.AWS_REGION || 'eu-west-2' });
const BUCKET = process.env.IMAGES_BUCKET || `hospitality-images-${process.env.AWS_ACCOUNT_ID || '851725604758'}`;
const CLOUDFRONT_URL = process.env.CLOUDFRONT_URL || 'https://d1x7l7l7l7l7l7.cloudfront.net';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const { bookingRef, image } = body;
    if (!bookingRef) return error('bookingRef is required');
    if (!image) return error('image is required (base64-encoded)');

    // Validate booking exists
    const db = await getDb();
    const booking = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return error('Booking not found', 404);

    // Decode base64 image
    const matches = image.match(/^data:image\/([a-zA-Z]+);base64,(.+)$/);
    if (!matches) return error('Invalid image format. Expected data:image/*;base64,...');

    const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
    const buffer = Buffer.from(matches[2], 'base64');
    const filename = `proofs/proof_${bookingRef}_${uuidv4().slice(0, 8)}.${ext}`;

    let publicUrl: string;

    if (IS_LOCAL) {
      // Local mode: save to disk
      const filePath = path.join(UPLOADS_DIR, path.basename(filename));
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      fs.writeFileSync(filePath, buffer);
      const host = event.headers?.host || 'localhost:3000';
      publicUrl = `http://${host}/uploads/proofs/${path.basename(filename)}`;
    } else {
      // Production mode: upload to S3
      const command = new PutObjectCommand({
        Bucket: BUCKET,
        Key: filename,
        Body: buffer,
        ContentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
      });
      await s3!.send(command);
      publicUrl = `${CLOUDFRONT_URL}/images/${filename}`;
    }

    const currentBooking = await db.collection('bookings').findOne({ bookingRef });

    // Update booking record with proof URL and mark as paid if not already confirmed.
    await db.collection('bookings').updateOne(
      { bookingRef },
      {
        $set: {
          paymentProofUrl: publicUrl,
          paymentProofUploadedAt: new Date().toISOString(),
          paymentStatus: currentBooking?.paymentStatus === 'confirmed' ? 'confirmed' : 'paid',
          paymentMarkedAt: new Date().toISOString(),
          updatedAt: new Date(),
        },
      },
    );

    // Notify admin
    await notifyInfo(
      `Payment proof uploaded for booking ${bookingRef}`,
      `<h2>Payment Proof Uploaded</h2>
      <p>Guest <strong>${booking.guest?.name || 'Unknown'}</strong> uploaded a payment receipt for booking <strong>${bookingRef}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Guest</td><td style="padding:8px 12px;">${booking.guest?.name || 'Unknown'} (${booking.guest?.email || 'no email'})</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Apartment</td><td style="padding:8px 12px;">${booking.flatName || 'Unknown'}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Amount</td><td style="padding:8px 12px;">₦${(booking.totalPrice || 0).toLocaleString()}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Receipt</td><td style="padding:8px 12px;"><a href="${publicUrl}">View Uploaded Receipt</a></td></tr>
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Review in Admin Panel</a>
      </div>`,
    );

    return success({
      message: 'Payment proof uploaded successfully',
      url: publicUrl,
      paymentStatus: currentBooking?.paymentStatus === 'confirmed' ? 'confirmed' : 'paid',
    });
  } catch (err: any) {
    console.error('Payment proof upload error:', err);
    return serverError(err.message || 'Failed to upload payment proof');
  }
};
