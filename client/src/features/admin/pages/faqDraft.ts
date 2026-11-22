import type { AdminFaqItem, FaqItemInput } from '@/types/admin';

/**
 * FAQ questions as edited on the Pages screen (D-037). The list is kept in the browser and sent
 * with the page's Save button, like every other admin edit screen.
 */
export interface FaqRow {
  /** Saved questions: their id. New rows: a random key. */
  key: string;
  /** Unset until the question exists on the server. */
  id?: string;
  questionFr: string;
  questionAr: string;
  answerFr: string;
  answerAr: string;
  isPublished: boolean;
}

export type FaqField = 'questionFr' | 'questionAr' | 'answerFr' | 'answerAr';
export type FaqErrors = Record<
  string,
  Partial<Record<FaqField, 'requiredPublished' | 'questionRequired'>>
>;

/** Mirrors the server limits (D-037). */
export const FAQ_LIMITS = { question: 300, answer: 5000, items: 100 } as const;
const FIELDS: FaqField[] = ['questionFr', 'questionAr', 'answerFr', 'answerAr'];

export function rowsFromSaved(items: AdminFaqItem[]): FaqRow[] {
  return items.map(({ id, questionFr, questionAr, answerFr, answerAr, isPublished }) => ({
    key: id,
    id,
    questionFr,
    questionAr,
    answerFr,
    answerAr,
    isPublished,
  }));
}

export function newRow(): FaqRow {
  return {
    key: crypto.randomUUID(),
    questionFr: '',
    questionAr: '',
    answerFr: '',
    answerAr: '',
    isPublished: true,
  };
}

function input(row: FaqRow): FaqItemInput {
  return {
    questionFr: row.questionFr.trim(),
    questionAr: row.questionAr.trim(),
    answerFr: row.answerFr.trim(),
    answerAr: row.answerAr.trim(),
    isPublished: row.isPublished,
  };
}

const sameContent = (row: FaqRow, saved: AdminFaqItem) => {
  const a = input(row);
  return FIELDS.every((f) => a[f] === saved[f]) && a.isPublished === saved.isPublished;
};

/** '' when the list matches the saved questions, otherwise a stable snapshot (useFormDirty). */
export function pendingFaqSnapshot(saved: AdminFaqItem[], rows: FaqRow[]) {
  const snap = (list: FaqRow[]) =>
    JSON.stringify(list.map((r) => [r.id ?? 'new', ...Object.values(input(r))]));
  const next = snap(rows);
  return next === snap(rowsFromSaved(saved)) ? '' : next;
}

/** A published question needs both languages; a hidden draft needs a question in one language. */
export function validateRows(rows: FaqRow[]): FaqErrors {
  const errors: FaqErrors = {};
  for (const row of rows) {
    const values = input(row);
    const rowErrors: FaqErrors[string] = {};
    if (row.isPublished) {
      for (const f of FIELDS) if (!values[f]) rowErrors[f] = 'requiredPublished';
    } else if (!values.questionFr && !values.questionAr) {
      rowErrors.questionFr = 'questionRequired';
    }
    if (Object.keys(rowErrors).length) errors[row.key] = rowErrors;
  }
  return errors;
}

export interface FaqApi {
  remove: (id: string) => Promise<unknown>;
  create: (input: FaqItemInput) => Promise<AdminFaqItem>;
  update: (id: string, input: FaqItemInput) => Promise<AdminFaqItem>;
  reorder: (ids: string[]) => Promise<AdminFaqItem[]>;
}

export interface FaqApplyResult {
  /** Questions on the server after the steps that succeeded, in server order. */
  saved: AdminFaqItem[];
  /** The list with ids filled in for created rows; what is still unsent stays as it was. */
  rows: FaqRow[];
  failure: unknown;
}

/**
 * Sends the list in a safe order: delete removed questions (frees room under the 100 limit),
 * create new ones (added at the end), update changed ones, then set the order when it differs
 * from the server's. Stops at the first failure.
 */
export async function applyFaqChanges(
  saved: AdminFaqItem[],
  rows: FaqRow[],
  api: FaqApi,
): Promise<FaqApplyResult> {
  let server = [...saved];
  let pending = [...rows];
  const done = (failure: unknown = null): FaqApplyResult => ({
    saved: server,
    rows: pending,
    failure,
  });

  const keep = new Set(rows.flatMap((r) => (r.id ? [r.id] : [])));
  for (const item of saved.filter((s) => !keep.has(s.id))) {
    try {
      await api.remove(item.id);
    } catch (err) {
      return done(err);
    }
    server = server.filter((s) => s.id !== item.id);
  }

  // New questions first (each is added at the end on the server)…
  for (const row of rows.filter((r) => !r.id)) {
    try {
      const createdItem = await api.create(input(row));
      server = [...server, createdItem];
      pending = pending.map((r) => (r.key === row.key ? { ...r, id: createdItem.id } : r));
    } catch (err) {
      return done(err);
    }
  }

  // …then the questions whose text or status changed.
  for (const row of rows.filter((r) => r.id)) {
    const before = server.find((s) => s.id === row.id);
    if (!before || sameContent(row, before)) continue;
    try {
      const updated = await api.update(row.id!, input(row));
      server = server.map((s) => (s.id === updated.id ? updated : s));
    } catch (err) {
      return done(err);
    }
  }

  const ids = pending.map((r) => r.id!);
  if (ids.join() !== server.map((s) => s.id).join()) {
    try {
      server = await api.reorder(ids);
    } catch (err) {
      return done(err);
    }
  }
  return done();
}
