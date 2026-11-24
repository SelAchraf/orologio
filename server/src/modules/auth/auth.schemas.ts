import { z } from 'zod';

export const loginSchema = {
  body: z.object({
    email: z
      .email()
      .max(254)
      .transform((v) => v.trim().toLowerCase()),
    password: z.string().min(1).max(256),
  }),
};

export const passwordPolicy = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .max(256, 'Password must be at most 256 characters');

export const updateMeSchema = {
  body: z.object({ fullName: z.string().trim().min(1).max(120) }).strict(),
};

export const changePasswordSchema = {
  body: z
    .object({
      currentPassword: z.string().min(1).max(256),
      newPassword: passwordPolicy,
    })
    .strict(),
};
