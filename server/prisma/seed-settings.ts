/**
 * Fills the "Boutique" store settings (StoreSetting, the single row id = 1) from
 * prisma/seeds/settings.json (D-021: public values only, never secrets).
 *
 * - The file is validated with the admin form's rules (settings.schemas updateSettingsSchema): an
 *   unknown field, a WhatsApp number not in +213… format, a non-http(s) link or a bad e-mail stops
 *   the seed before anything is written. Fields absent from the file are never touched.
 * - Default mode, safe for production: creates the row if missing; on an existing row only fills
 *   fields that are null or empty. storeNameFr / storeNameAr are replaced only while they still hold
 *   the schema default "OROLOGIO". A value the owner changed in the admin is never overwritten.
 * - `--force` writes every field present in the file, replacing the owner's values.
 * - Prints per field "set", "kept (already set)", "overwritten", "unchanged (same value)" or
 *   "skipped (empty in file)", then a one-line summary. Rerunning is a no-op.
 *
 * Run: pnpm --filter server db:seed:settings [-- --force]
 */
import { readFile } from 'node:fs/promises';
import { prisma } from '../src/lib/prisma.js';
import {
  seedSettings,
  settingsSeedSchema,
  type FieldOutcome,
} from '../src/modules/settings/settings.seed.js';

const args = process.argv.slice(2).filter((a) => a !== '--');
const unknown = args.filter((a) => a !== '--force');
if (unknown.length > 0) {
  console.error(`Unknown argument(s): ${unknown.join(' ')}. Usage: db:seed:settings [-- --force]`);
  process.exit(1);
}
const force = args.includes('--force');

const file = new URL('./seeds/settings.json', import.meta.url);
const parsed = settingsSeedSchema.safeParse(JSON.parse(await readFile(file, 'utf8')));
if (!parsed.success) {
  console.error('prisma/seeds/settings.json is invalid; nothing was written:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.') || '(file)'}: ${issue.message}`);
  }
  process.exit(1);
}

try {
  const { created, outcomes } = await seedSettings(parsed.data, { force });
  if (force) console.log('--force: every field in the file replaces the current value.');
  for (const [field, outcome] of outcomes) console.log(`  ${field.padEnd(15)} ${outcome}`);
  const count = (o: FieldOutcome) => outcomes.filter(([, x]) => x === o).length;
  console.log(
    `Store settings ${created ? 'created' : 'updated'}: ${count('set')} set, ` +
      `${count('kept (already set)')} kept, ${count('overwritten')} overwritten, ` +
      `${count('unchanged (same value)')} unchanged, ${count('skipped (empty in file)')} skipped.`,
  );
} finally {
  await prisma.$disconnect();
}
