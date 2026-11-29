/**
 * POST /upload — Generate a presigned S3 URL for image upload (Content Editor+).
 * The client uploads directly to S3, then stores the resulting URL in the flat/gallery.
 *
 * When running locally (no AWS credentials), falls back to saving files to disk.
 */
import { success, error, serverError, parseBody, forbidden } from '../../lib/responses';
import { hasPermission } from '../../lib/auth';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

const s3 = new S3Client({ region: process.env.AWS_REGION || 'eu-west-2' });
const BUCKET = process.env.IMAGES_BUCKET || `hospitality-images-${process.env.AWS_ACCOUNT_ID || '851725604758'}`;
const CLOUDFRONT_URL = process.env.CLOUDFRONT_URL || 'https://yourcompany.com';

// Detect if we're running locally (no AWS Lambda execution env → no IAM credentials)
const IS_LOCAL = !process.env.AWS_EXECUTION_ENV;

// Use STAGE env var to separate dev/prod uploads. Default: 'dev' locally, 'prod' on Lambda.
const STAGE = process.env.STAGE || (IS_LOCAL ? 'dev' : 'prod');

export const handler = async (event: any) => {
  try {
    const auth = event.requestContext?.authorizer;
    if (!auth || !hasPermission(auth.role, 'gallery:write')) {
      return forbidden();
    }

    const body = parseBody(event);
    if (!body || !body.fileName) return error('fileName is required');
    if (!body.contentType) return error('contentType is required');

    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'];
    if (!allowedTypes.includes(body.contentType)) {
      return error('Invalid file type. Allowed: JPEG, PNG, WebP, GIF, AVIF');
    }

    // Generate a unique key with stage prefix to separate dev/prod
    const ext = body.fileName.split('.').pop() || 'jpg';
    const key = `${STAGE}/uploads/${uuidv4()}.${ext}`;

    if (IS_LOCAL) {
      // Local mode: the local dev server handles PUT /upload-local/{key} to save the file
      // and serves the file back at GET /uploads/{key}
      const host = event.headers?.host || 'localhost:3000';
      return success({
        presignedUrl: `http://${host}/upload-local/${key}`,
        publicUrl: `http://${host}/uploads/${key}`,
        key,
      });
    }

    // Generate presigned URL (5 min expiry)
    const command = new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      ContentType: body.contentType,
    });

    const presignedUrl = await getSignedUrl(s3, command, { expiresIn: 300 });

    // The public URL after upload (served via CloudFront)
    const publicUrl = `${CLOUDFRONT_URL}/images/${key}`;

    return success({
      presignedUrl,
      publicUrl,
      key,
    });
  } catch (err: any) {
    console.error('Upload error:', err);
    return serverError(err.message);
  }
};
