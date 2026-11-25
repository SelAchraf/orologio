/**
 * Upserts the per-wilaya delivery fees from prisma/seeds/delivery-rates.json (D-019).
 * Source: indicative public table at https://dropdz.space/livraison-algerie (2026, carrier and origin
 * not stated), matched to the official wilaya codes by name. Wilayas 59–69 (D-033) copy the fee of
 * the wilaya they were split from, since carriers still ship them under the former code. The owner
 * reviews and edits the amounts in the admin before launch. Idempotent: goes through the same upsert as the admin screen, so
 * names always come from the reference list. Rates absent from the file are left unchanged.
 * Run: pnpm --filter server db:seed:delivery
 * With `-- --missing-only`, only wilayas that have no rate yet are created; existing rates (and the
 * owner's edits to them) are not touched.
 */
import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { prisma } from '../src/lib/prisma.js';
import { findWilaya } from '../src/lib/wilayas.js';
import { upsert } from '../src/modules/delivery/delivery.service.js';
import { upsertRateSchema, wilayaCodeSchema } from '../src/modules/delivery/delivery.schemas.js';

const seedSchema = z
  .array(
    upsertRateSchema.body
      .extend({ wilayaCode: wilayaCodeSchema, nameFr: z.string().min(1) })
      .refine((r) => findWilaya(r.wilayaCode)?.nameFr === r.nameFr, {
        message: 'nameFr does not match the reference name for this wilaya code',
      }),
  )
  .refine(
    (rows) => new Set(rows.map((r) => r.wilayaCode)).size === rows.length,
    'Duplicate wilaya codes',
  );

const file = new URL('./seeds/delivery-rates.json', import.meta.url);
const rates = seedSchema.parse(JSON.parse(await readFile(file, 'utf8')));

const existing = new Set(
  (await prisma.deliveryRate.findMany({ select: { wilayaCode: true } })).map((r) => r.wilayaCode),
);

const missingOnly = process.argv.includes('--missing-only');
const toWrite = missingOnly ? rates.filter((r) => !existing.has(r.wilayaCode)) : rates;

for (const { wilayaCode, homeFee, stopDeskFee, isActive } of toWrite) {
  await upsert(wilayaCode, { homeFee, stopDeskFee, isActive });
}

const created = toWrite.filter((r) => !existing.has(r.wilayaCode));
console.log(
  `Delivery rates: ${created.length} created` +
    (created.length ? ` (wilayas ${created.map((r) => r.wilayaCode).join(', ')})` : '') +
    `, ${toWrite.length - created.length} updated` +
    (missingOnly ? `, ${rates.length - toWrite.length} left unchanged.` : '.'),
);
await prisma.$disconnect();
