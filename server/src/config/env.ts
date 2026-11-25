import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /** Interface to listen on; `127.0.0.1` in production so only the local reverse proxy reaches the API (D-048). All interfaces when unset. */
  HOST: z.string().min(1).optional(),
  CLIENT_ORIGIN: z.url().default('http://localhost:5173'),
  DATABASE_URL: z
    .string()
    .startsWith('postgresql://', 'DATABASE_URL must be a postgresql:// connection string'),
  /** Cloudinary credentials; uploads are disabled until all three are set. */
  CLOUDINARY_CLOUD_NAME: z.string().min(1).optional(),
  CLOUDINARY_API_KEY: z.string().min(1).optional(),
  CLOUDINARY_API_SECRET: z.string().min(1).optional(),
  CLOUDINARY_FOLDER: z.string().min(1).default('orologio/products'),
  /** Admin session lifetime in hours (absolute). */
  SESSION_TTL_HOURS: z.coerce
    .number()
    .int()
    .positive()
    .max(24 * 30)
    .default(12),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  // Fail fast on invalid configuration; never print secret values.
  console.error('Invalid environment configuration:', z.treeifyError(parsed.error));
  process.exit(1);
}

export const env = parsed.data;
