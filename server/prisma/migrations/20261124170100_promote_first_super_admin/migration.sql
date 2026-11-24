-- D-042: there must always be one active SUPER_ADMIN. When none exists, the oldest active ADMIN
-- (by createdAt, then id) becomes it. Does nothing when a SUPER_ADMIN already exists or when there
-- is no active ADMIN. One statement, so users.migration.test.ts can run this file as written.
UPDATE "users"
SET "role" = 'SUPER_ADMIN', "updatedAt" = CURRENT_TIMESTAMP
WHERE "id" = (
    SELECT "id" FROM "users"
    WHERE "role" = 'ADMIN' AND "isActive"
    ORDER BY "createdAt", "id"
    LIMIT 1
  )
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "role" = 'SUPER_ADMIN');
