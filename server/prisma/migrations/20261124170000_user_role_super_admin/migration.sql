-- D-042: the boutique owner's role, above ADMIN.
-- On its own migration: PostgreSQL cannot use a new enum value in the transaction that adds it,
-- so the data step that promotes the first super admin is the next migration.

-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'SUPER_ADMIN' BEFORE 'ADMIN';
