import { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/errors.js';

/** Unique account fields and the 409 each one maps to (D-040, D-041). */
const TAKEN = {
  username: () => new AppError(409, 'USERNAME_TAKEN', 'Another account already uses this username'),
  phone: () => new AppError(409, 'PHONE_TAKEN', 'Another account already uses this phone number'),
  email: () => new AppError(409, 'EMAIL_TAKEN', 'Another account already uses this email address'),
} as const;

/**
 * Names of the unique constraint or fields a P2002 reports. Classic Prisma puts the fields in
 * `meta.target`; the pg driver adapter puts the index name in `driverAdapterError.cause.constraint`.
 */
function violatedNames(err: Prisma.PrismaClientKnownRequestError): string[] {
  const meta = (err.meta ?? {}) as {
    target?: string | string[];
    driverAdapterError?: { cause?: { constraint?: { index?: string; fields?: string[] } } };
  };
  const constraint = meta.driverAdapterError?.cause?.constraint;
  return [
    ...(Array.isArray(meta.target) ? meta.target : meta.target ? [meta.target] : []),
    ...(constraint?.index ? [constraint.index] : []),
    ...(constraint?.fields ?? []),
  ];
}

/** Turns a unique violation on users into USERNAME_TAKEN / PHONE_TAKEN / EMAIL_TAKEN; rethrows the rest. */
export function rethrowTaken(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const names = violatedNames(err);
    for (const field of ['username', 'phone', 'email'] as const) {
      if (names.some((n) => n === field || n === `users_${field}_key`)) throw TAKEN[field]();
    }
  }
  throw err;
}

/** Accounts migrated from email sign-in carry `pending-<id>` until their owner enters a phone (D-041). */
export const PENDING_PHONE_PREFIX = 'pending-';

export function isPhoneMissing(phone: string): boolean {
  return phone.startsWith(PENDING_PHONE_PREFIX);
}
