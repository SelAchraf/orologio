import { v2 as cloudinary, type UploadApiResponse } from 'cloudinary';
import { env } from '../config/env.js';

const configured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

if (configured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface UploadedImage {
  url: string;
  publicId: string;
  width: number;
  height: number;
}

export function isConfigured(): boolean {
  return configured;
}

/** Uploads an image buffer into the configured folder. The caller has already validated the content. */
export function uploadImage(buffer: Buffer, folder: string): Promise<UploadedImage> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `${env.CLOUDINARY_FOLDER}/${folder}`,
        resource_type: 'image',
        overwrite: false,
        unique_filename: true,
      },
      (error, result?: UploadApiResponse) => {
        if (error || !result) return reject(error ?? new Error('Empty upload result'));
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          width: result.width,
          height: result.height,
        });
      },
    );
    stream.end(buffer);
  });
}

/** Deletes an image; a missing asset is not an error. */
export async function deleteImage(publicId: string): Promise<void> {
  const result = (await cloudinary.uploader.destroy(publicId, { resource_type: 'image' })) as {
    result?: string;
  };
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error(`Cloudinary delete failed: ${result.result ?? 'unknown'}`);
  }
}
