-- AlterEnum (D-040): sellers record boutique sales and handle website orders.
ALTER TYPE "UserRole" ADD VALUE 'SELLER' BEFORE 'CUSTOMER';

-- AlterTable (D-040): forced first-login password change, and the last login date.
ALTER TABLE "users" ADD COLUMN     "lastLoginAt" TIMESTAMP(3),
ADD COLUMN     "mustChangePassword" BOOLEAN NOT NULL DEFAULT false;
