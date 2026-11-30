import { COMMUNE_ROWS } from './communes-data.js';

/** A commune of the reference list (D-051). `code` is the ONS administrative code, not a postal code. */
export interface Commune {
  code: number;
  wilayaCode: number;
  nameFr: string;
  nameAr: string;
}

const BY_CODE = new Map<number, Commune>();
const BY_WILAYA = new Map<number, Commune[]>();
for (const [code, wilayaCode, nameFr, nameAr] of COMMUNE_ROWS) {
  const commune = { code, wilayaCode, nameFr, nameAr };
  BY_CODE.set(code, commune);
  const list = BY_WILAYA.get(wilayaCode) ?? [];
  list.push(commune);
  BY_WILAYA.set(wilayaCode, list);
}

/** The communes of one wilaya in code order (empty for an unknown wilaya). Clients sort by name per language. */
export function communesOf(wilayaCode: number): readonly Commune[] {
  return BY_WILAYA.get(wilayaCode) ?? [];
}

/** The commune with this code when it belongs to this wilaya; null otherwise. */
export function findCommune(wilayaCode: number, code: number): Commune | null {
  const commune = BY_CODE.get(code);
  return commune && commune.wilayaCode === wilayaCode ? commune : null;
}
