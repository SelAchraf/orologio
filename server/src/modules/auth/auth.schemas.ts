import { z } from 'zod';
import { phoneSchema } from '../orders/orders.schemas.js';

/** Sign-in identifier (D-041): 3–32 characters among a–z, 0–9, ".", "_" and "-", lower-cased. */
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,32}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_PATTERN, 'Username: 3–32 characters among a-z, 0-9, ".", "_" and "-"');

export const fullNameSchema = z.string().trim().min(1).max(120);

/** Algerian phone, normalized to the local form (same rules as checkout). */
export const accountPhoneSchema = phoneSchema;

/** Optional contact email: trimmed and lower-cased; null or "" clears it. */
export const optionalEmailSchema = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? null : v),
  z.string().trim().toLowerCase().max(254).pipe(z.email()).nullable(),
);

/**
 * Login by username only (D-041). The field is not checked against the username pattern, so an
 * email or any unknown value gets the same 401 as a wrong password, never a 400 that tells them apart.
 */
export const loginSchema = {
  body: z.object({
    username: z.string().trim().toLowerCase().min(1).max(254),
    password: z.string().min(1).max(256),
  }),
};

export const passwordPolicy = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(256, 'Password must be at most 256 characters');

/** Own profile (D-040, D-041): name, phone and contact email. Username and role are admin-only. */
export const updateMeSchema = {
  body: z
    .object({ fullName: fullNameSchema, phone: accountPhoneSchema, email: optionalEmailSchema })
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export type UpdateMeInput = z.output<typeof updateMeSchema.body>;

/** The super admin's own username (D-042), confirmed with the current password. */
export const changeUsernameSchema = {
  body: z
    .object({
      username: usernameSchema,
      currentPassword: z.string().min(1).max(256),
    })
    .strict(),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1).max(256),
      newPassword: passwordPolicy,
    })
    .strict(),
};
