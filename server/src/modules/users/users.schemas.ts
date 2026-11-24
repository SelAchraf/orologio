import { z } from 'zod';
import { paginationQuery } from '../../lib/pagination.js';
import {
  accountPhoneSchema,
  fullNameSchema,
  optionalEmailSchema,
  passwordPolicy,
  usernameSchema,
} from '../auth/auth.schemas.js';

/** Roles listed and managed in the panel (D-040, D-042). CUSTOMER stays reserved for D-015. */
export const STAFF_ROLES = ['SUPER_ADMIN', 'ADMIN', 'SELLER'] as const;
export type StaffRole = (typeof STAFF_ROLES)[number];

/** Roles the API can give (D-042). SUPER_ADMIN is never assigned through it: 400 if sent. */
export const ASSIGNABLE_ROLES = ['ADMIN', 'SELLER'] as const;
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];

const role = z.enum(ASSIGNABLE_ROLES);

export const userIdParams = z.object({ id: z.string().min(1) });

export const listUsersSchema = {
  query: paginationQuery.extend({
    search: z.string().trim().min(1).max(100).optional(),
    role: z.enum(STAFF_ROLES).optional(),
    status: z.enum(['active', 'inactive']).optional(),
  }),
};

export const userParamsSchema = { params: userIdParams };

export const createUserSchema = {
  body: z
    .object({
      username: usernameSchema,
      fullName: fullNameSchema,
      phone: accountPhoneSchema,
      email: optionalEmailSchema.optional().transform((v) => v ?? null),
      role,
      password: passwordPolicy,
    })
    .strict(),
};

export const updateUserSchema = {
  params: userIdParams,
  body: z
    .object({
      username: usernameSchema,
      fullName: fullNameSchema,
      phone: accountPhoneSchema,
      email: optionalEmailSchema,
      role,
      isActive: z.boolean(),
    })
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, 'No fields to update'),
};

export const resetPasswordSchema = {
  params: userIdParams,
  body: z.object({ password: passwordPolicy }).strict(),
};

export type ListUsersQuery = z.output<typeof listUsersSchema.query>;
export type CreateUserInput = z.output<typeof createUserSchema.body>;
export type UpdateUserInput = z.output<typeof updateUserSchema.body>;
