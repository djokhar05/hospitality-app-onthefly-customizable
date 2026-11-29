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
import { IS_CONFIGURED as IS_CLOUDINARY } from '../../lib/cloudinary';

const s3 = new S3Client({ region: process.env.AWS_REGION });

// Cloudinary detection — if CLOUDINARY_CLOUD_NAME is set, use it
const CLOUDINARY_CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME;
const BUCKET = process.env.IMAGES_BUCKET;
const CLOUDFRONT_URL = process.env.CLOUDFRONT_URL;

// Detect if we're running locally (no AWS Lambda execution env → no IAM credentials)
const IS_LOCAL = !process.env.AWS_EXECUTION_ENV && !CLOUDINARY_CLOUD_NAME;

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

    if (IS_CLOUDINARY) {
      // Cloudinary dev mode: return upload config (frontend uploads directly)
      return success({
        cloudName: CLOUDINARY_CLOUD_NAME,
        uploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || 'hospitality_dev',
        publicUrl: `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${key}`,
        key,
      });
    }

    if (IS_LOCAL) {
      // Local mode: save to disk
      const host = event.headers?.host || 'localhost:3000';
      const proto = event.headers?.['x-forwarded-proto'] || event.headers?.['X-Forwarded-Proto'] || 'http';
      return success({
        presignedUrl: `${proto}://${host}/upload-local/${key}`,
        publicUrl: `${proto}://${host}/uploads/${key}`,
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
