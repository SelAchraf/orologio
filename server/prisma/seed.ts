/**
 * Creates the first admin user from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME.
 * Idempotent: does nothing if a user with that email exists. Run: pnpm db:seed
 */
import 'dotenv/config';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/password.js';
import { passwordPolicy } from '../src/modules/auth/auth.schemas.js';

const seedEnv = z
  .object({
    ADMIN_EMAIL: z.email().transform((v) => v.trim().toLowerCase()),
    ADMIN_PASSWORD: passwordPolicy,
    ADMIN_NAME: z.string().trim().min(1).default('Store Admin'),
  })
  .safeParse(process.env);

if (!seedEnv.success) {
  console.error('Seed configuration invalid:', z.treeifyError(seedEnv.error));
  process.exit(1);
}

const { ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = seedEnv.data;

const existing = await prisma.user.findUnique({ where: { email: ADMIN_EMAIL } });
if (existing) {
  console.log(`Admin ${ADMIN_EMAIL} already exists; nothing to do.`);
} else {
  await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      fullName: ADMIN_NAME,
      passwordHash: await hashPassword(ADMIN_PASSWORD),
      role: 'ADMIN',
    },
  });
  console.log(`Created admin ${ADMIN_EMAIL}.`);
}

await prisma.$disconnect();
