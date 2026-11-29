/**
 * POST /extensions/mark-paid — Guest uploads payment proof for an extension request (requires prior session approval).
 */
import { getDb } from '../../../lib/db';
import { getDeviceActionApproval } from '../../../lib/redis';
import { success, error, serverError, parseBody, notFound, unauthorized } from '../../../lib/responses';
import { logActivity } from '../../../lib/activity';
import { notifyInfo } from '../../../lib/email';
import { v4 as uuidv4 } from 'uuid';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import * as fs from 'fs';
import * as path from 'path';

const IS_LOCAL = !process.env.AWS_EXECUTION_ENV;
const UPLOADS_DIR = path.join(__dirname, '..', '..', '..', 'uploads', 'proofs');
const s3 = IS_LOCAL ? null : new S3Client({ region: process.env.AWS_REGION || 'eu-west-2' });
const BUCKET = process.env.IMAGES_BUCKET || `hospitality-images-${process.env.AWS_ACCOUNT_ID || '851725604758'}`;
const CLOUDFRONT_URL = process.env.CLOUDFRONT_URL || 'https://d1x7l7l7l7l7l7.cloudfront.net';

export const handler = async (event: any) => {
  try {
    const body = parseBody(event);
    if (!body) return error('Invalid request body');

    const { bookingRef, extensionId, image, deviceId } = body;
    if (!bookingRef || !extensionId) {
      return error('bookingRef and extensionId are required');
    }

    // Verify device approval (set during initial OTP verification)
    const deviceKey = deviceId || 'browser';
    const approvalKey = `${bookingRef}:view_booking_details:${deviceKey}`;
    const approval = await getDeviceActionApproval(approvalKey);
    if (!approval) {
      return unauthorized('Session expired or not authenticated. Please verify your booking first.');
    }

    const db = await getDb();
    const booking: any = await db.collection('bookings').findOne({ bookingRef });
    if (!booking) return notFound('Booking not found');

    // Find the matching extension request
    const extIndex = (booking.extensionRequests || []).findIndex(
      (e: any) => e.extensionId === extensionId,
    );
    if (extIndex === -1) return notFound('Extension request not found');

    const ext = booking.extensionRequests[extIndex];
    if (ext.status !== 'pending_payment') {
      return error('This extension request has already been processed');
    }

    let publicUrl: string | null = null;

    // Handle image upload if provided
    if (image) {
      const matches = image.match(/^data:image\/([a-zA-Z]+);base64,(.+)$/);
      if (!matches) return error('Invalid image format. Expected data:image/*;base64,...');

      const imgExt = matches[1] === 'jpeg' ? 'jpg' : matches[1];
      const buffer = Buffer.from(matches[2], 'base64');
      const filename = `ext-proofs/proof_${bookingRef}_${extensionId.slice(0, 8)}.${imgExt}`;

      if (IS_LOCAL) {
        const filePath = path.join(UPLOADS_DIR, path.basename(filename));
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        fs.writeFileSync(filePath, buffer);
        const host = event.headers?.host || 'localhost:3000';
        publicUrl = `http://${host}/uploads/proofs/${path.basename(filename)}`;
      } else {
        const command = new PutObjectCommand({
          Bucket: BUCKET,
          Key: filename,
          Body: buffer,
          ContentType: `image/${imgExt === 'jpg' ? 'jpeg' : imgExt}`,
        });
        await s3!.send(command);
        publicUrl = `${CLOUDFRONT_URL}/images/${filename}`;
      }
    }

    // Update extension request status to 'paid'
    const updatePath = `extensionRequests.${extIndex}.status`;
    const paidAtPath = `extensionRequests.${extIndex}.paidAt`;
    const proofUrlPath = `extensionRequests.${extIndex}.paymentProofUrl`;

    await db.collection('bookings').updateOne(
      { bookingRef },
      {
        $set: {
          [updatePath]: 'paid',
          [paidAtPath]: new Date().toISOString(),
          ...(publicUrl ? { [proofUrlPath]: publicUrl } : {}),
          updatedAt: new Date(),
        },
      },
    );

    await logActivity({
      type: 'extension_paid',
      bookingRef,
      guestEmail: booking.guest?.email,
      description: `Payment proof uploaded for extension ${extensionId} on booking ${bookingRef}. Extra nights: ${ext.extraNights}, Amount: ₦${(ext.extraAmount || 0).toLocaleString()}.`,
      metadata: { extensionId, extraNights: ext.extraNights, extraAmount: ext.extraAmount, proofUrl: publicUrl },
    });

    // Notify admin
    await notifyInfo(
      `Extension payment proof: ${bookingRef}`,
      `<h2>Extension Payment Proof Uploaded</h2>
      <p>Guest <strong>${booking.guest?.name || 'Unknown'}</strong> uploaded payment proof for extension on booking <strong>${bookingRef}</strong>.</p>
      <table style="width:100%;border-collapse:collapse;">
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Extension ID</td><td style="padding:8px 12px;">${extensionId}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Extra Nights</td><td style="padding:8px 12px;">${ext.extraNights}</td></tr>
        <tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Amount</td><td style="padding:8px 12px;">₦${(ext.extraAmount || 0).toLocaleString()}</td></tr>
        ${publicUrl ? `<tr><td style="padding:8px 12px;font-weight:600;color:#6b6375;">Proof</td><td style="padding:8px 12px;"><a href="${publicUrl}">View Receipt</a></td></tr>` : ''}
      </table>
      <div style="text-align:center;margin-top:24px;">
        <a href="${process.env.ADMIN_URL || 'https://admin.yourcompany.com'}" style="display:inline-block;background:#c9a86a;color:#fff;text-decoration:none;padding:12px 28px;border-radius:50px;font-size:14px;font-weight:600;">Confirm Extension</a>
      </div>`,
    );

    return success({
      message: 'Extension payment proof uploaded successfully. Admin will confirm shortly.',
      extensionId,
      status: 'paid',
    });
  } catch (err: any) {
    console.error('Extension mark paid error:', err);
    return serverError(err.message || 'Failed to process extension payment');
  }
};