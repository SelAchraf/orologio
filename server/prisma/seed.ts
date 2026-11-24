/**
 * Creates the super admin, the boutique owner's account (D-042), from ADMIN_USERNAME / ADMIN_PHONE /
 * ADMIN_PASSWORD, with ADMIN_NAME and an optional contact ADMIN_EMAIL (D-013, D-041). Idempotent:
 * does nothing if a user with that username exists, and never changes that user's role.
 * Run: pnpm db:seed
 */
import 'dotenv/config';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';
import {
  accountPhoneSchema,
  optionalEmailSchema,
  passwordPolicy,
  usernameSchema,
} from '../src/modules/auth/auth.schemas.js';

const seedEnv = z
  .object({
    ADMIN_USERNAME: usernameSchema,
    ADMIN_PHONE: accountPhoneSchema,
    ADMIN_EMAIL: optionalEmailSchema.optional().transform((v) => v ?? null),
    ADMIN_PASSWORD: passwordPolicy,
    ADMIN_NAME: z.string().trim().min(1).default('Store Admin'),
  })
  .safeParse(process.env);

if (!seedEnv.success) {
  // Field names and rule messages only; never the values (the password is one of them).
  console.error('Seed configuration invalid:', z.treeifyError(seedEnv.error));
  process.exit(1);
}

const { ADMIN_USERNAME, ADMIN_PHONE, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = seedEnv.data;

const existing = await prisma.user.findUnique({ where: { username: ADMIN_USERNAME } });
if (existing) {
  console.log(`User ${ADMIN_USERNAME} already exists (role ${existing.role}); nothing to do.`);
} else {
  await prisma.user.create({
    data: {
      username: ADMIN_USERNAME,
      phone: ADMIN_PHONE,
      email: ADMIN_EMAIL,
      fullName: ADMIN_NAME,
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      role: 'SUPER_ADMIN',
    },
  });
  console.log(`Created super admin ${ADMIN_USERNAME}.`);
}

await prisma.$disconnect();
