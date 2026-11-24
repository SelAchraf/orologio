-- D-041: sign in with a username instead of an email; every account has a phone; email optional.
-- Existing rows survive: columns are added nullable, backfilled, then made NOT NULL and unique.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "username" TEXT,
ADD COLUMN "phone" TEXT,
ALTER COLUMN "email" DROP NOT NULL;

-- Backfill usernames from the part of the email before "@", lower-cased, every character outside
-- [a-z0-9._-] replaced by "-", padded to 3 and cut to 32 characters. Oldest account first; a taken
-- name gets a numeric suffix (admin, admin2, admin3…), checked against every name given so far.
DO $$
DECLARE
  u RECORD;
  base TEXT;
  candidate TEXT;
  n INT;
BEGIN
  FOR u IN SELECT "id", "email" FROM "users" ORDER BY "createdAt", "id" LOOP
    base := regexp_replace(lower(split_part(coalesce(u."email", ''), '@', 1)), '[^a-z0-9._-]', '-', 'g');
    IF base = '' THEN base := 'user'; END IF;
    -- rpad would also cut longer names, so pad only short ones.
    IF length(base) < 3 THEN base := rpad(base, 3, '0'); END IF;
    base := left(base, 32);
    candidate := base;
    n := 1;
    WHILE EXISTS (SELECT 1 FROM "users" WHERE "username" = candidate) LOOP
      n := n + 1;
      candidate := left(base, 32 - length(n::text)) || n::text;
    END LOOP;
    UPDATE "users" SET "username" = candidate WHERE "id" = u."id";
  END LOOP;
END $$;

-- Placeholder phone, unique per account; the panel asks the person to enter a real one.
UPDATE "users" SET "phone" = 'pending-' || "id" WHERE "phone" IS NULL;

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "username" SET NOT NULL,
ALTER COLUMN "phone" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");
