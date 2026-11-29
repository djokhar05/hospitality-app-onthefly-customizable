/**
 * Cloudinary upload helper.
 *
 * Detects Cloudinary config from environment variables.
 * If CLOUDINARY_CLOUD_NAME is set, uses Cloudinary for uploads.
 * Otherwise returns null (caller falls back to S3 / local).
 */

import { v2 as cloudinary } from 'cloudinary';

const CLOUD_NAME = process.env.CLOUDINARY_CLOUD_NAME || '';
const API_KEY = process.env.CLOUDINARY_API_KEY || '';
const API_SECRET = process.env.CLOUDINARY_API_SECRET || '';

const IS_CONFIGURED = !!(CLOUD_NAME && API_KEY && API_SECRET);

if (IS_CONFIGURED) {
  cloudinary.config({
    cloud_name: CLOUD_NAME,
    api_key: API_KEY,
    api_secret: API_SECRET,
  });
}

export { IS_CONFIGURED, cloudinary };

/**
 * Upload a base64-encoded image to Cloudinary.
 * Returns the secure URL.
 */
export async function uploadBase64Image(
  base64DataUri: string,
  options?: { folder?: string; publicId?: string },
): Promise<string> {
  const result = await cloudinary.uploader.upload(base64DataUri, {
    folder: options?.folder || 'hospitality',
    public_id: options?.publicId,
    resource_type: 'image',
  });
  return result.secure_url;
}

/**
 * Upload a file buffer to Cloudinary.
 * Returns the secure URL.
 */
export async function uploadBuffer(
  buffer: Buffer,
  options?: { folder?: string; publicId?: string; contentType?: string },
): Promise<string> {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: options?.folder || 'hospitality',
        public_id: options?.publicId,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result!.secure_url);
      },
    );
    uploadStream.end(buffer);
  });
}