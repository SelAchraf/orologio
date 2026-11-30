import { prisma } from '../../lib/prisma.js';
import { updateSettingsSchema, type UpdateSettingsInput } from './settings.schemas.js';

/**
 * The seed file is checked with the admin form's own rules (D-021: public values only), so a value
 * the admin would refuse (bad +213 number, non-http link, bad e-mail, unknown field) stops the seed.
 */
export const settingsSeedSchema = updateSettingsSchema.body;

export type SettingsSeed = UpdateSettingsInput;
type Field = keyof SettingsSeed;
type Current = Partial<Record<Field, string | null>>;

/** Schema default of the store names: still holding it means the owner has not named the store. */
const DEFAULT_STORE_NAME = 'OROLOGIO';
const STORE_NAMES: readonly Field[] = ['storeNameFr', 'storeNameAr'];

export type FieldOutcome =
  | 'set'
  | 'kept (already set)'
  | 'overwritten'
  | 'unchanged (same value)'
  | 'skipped (empty in file)';

/** True while a field holds no owner value: null/empty, or a store name still at its default. */
function isUnset(field: Field, value: string | null | undefined) {
  if (value == null || value.trim() === '') return true;
  return STORE_NAMES.includes(field) && value === DEFAULT_STORE_NAME;
}

/**
 * Decides, per field of the seed file, what happens to the current row (null when it does not
 * exist yet). Default mode only fills fields without an owner value; `force` writes every field.
 */
export function planSettingsSeed(current: Current | null, data: SettingsSeed, force: boolean) {
  const changes: SettingsSeed = {};
  const outcomes: [Field, FieldOutcome][] = [];
  for (const field of Object.keys(data) as Field[]) {
    if (data[field] === undefined) continue;
    const next = data[field];
    const now = current?.[field] ?? null;
    let outcome: FieldOutcome;
    if (current && now === next) outcome = 'unchanged (same value)';
    else if (force) outcome = current && !isUnset(field, now) ? 'overwritten' : 'set';
    else if (next === null)
      outcome = isUnset(field, now) ? 'skipped (empty in file)' : 'kept (already set)';
    else outcome = isUnset(field, now) ? 'set' : 'kept (already set)';
    if (outcome === 'set' || outcome === 'overwritten') Object.assign(changes, { [field]: next });
    outcomes.push([field, outcome]);
  }
  return { changes, outcomes };
}

/** Creates the single row (id 1) if missing, then writes only the planned changes. */
export async function seedSettings(data: SettingsSeed, { force = false } = {}) {
  const current = await prisma.storeSetting.findUnique({ where: { id: 1 } });
  const { changes, outcomes } = planSettingsSeed(current, data, force);
  if (!current) {
    await prisma.storeSetting.create({ data: { id: 1, ...changes } });
  } else if (Object.keys(changes).length > 0) {
    await prisma.storeSetting.update({ where: { id: 1 }, data: changes });
  }
  return { created: !current, outcomes };
}
