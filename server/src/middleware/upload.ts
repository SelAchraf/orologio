import multer from 'multer';
import type { RequestHandler } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import { AppError } from '../lib/errors.js';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Image types the admin upload accepts (D-012, D-026); the category seed reuses the same rules. */
export const ALLOWED_MIME: ReadonlySet<string> = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const storage = multer.memoryStorage();

/** Accepts a single image in field `image`, capped at 5 MB, by declared type. Content is checked next. */
export const singleImage = multer({
  storage,
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(AppError.badRequest('Unsupported image type; use JPEG, PNG, WebP or AVIF'));
    }
    cb(null, true);
  },
}).single('image');

/** Sniffs the uploaded bytes so a renamed file cannot pass as an image. */
export const verifyImageContent: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.file) throw AppError.badRequest('Missing image file in field "image"');
    const detected = await fileTypeFromBuffer(req.file.buffer);
    if (!detected || !ALLOWED_MIME.has(detected.mime)) {
      throw AppError.badRequest('File content is not a supported image');
    }
    req.file.mimetype = detected.mime;
    next();
  } catch (err) {
    next(err);
  }
};
