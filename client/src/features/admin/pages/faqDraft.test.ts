import { describe, expect, it, vi } from 'vitest';
import type { AdminFaqItem, FaqItemInput } from '@/types/admin';
import {
  applyFaqChanges,
  newRow,
  pendingFaqSnapshot,
  rowsFromSaved,
  validateRows,
  type FaqApi,
} from './faqDraft';

const item = (id: string, extra: Partial<AdminFaqItem> = {}): AdminFaqItem => ({
  id,
  questionFr: `Q ${id}`,
  questionAr: `س ${id}`,
  answerFr: `R ${id}`,
  answerAr: `ج ${id}`,
  sortOrder: 0,
  isPublished: true,
  updatedAt: '2026-11-22T10:00:00.000Z',
  ...extra,
});

function fakeApi(initial: AdminFaqItem[], failOn?: keyof FaqApi) {
  let server = [...initial];
  let seq = 0;
  const calls: string[] = [];
  const api: FaqApi = {
    remove: vi.fn(async (id: string) => {
      calls.push(`remove ${id}`);
      if (failOn === 'remove') throw new Error('boom');
      server = server.filter((s) => s.id !== id);
    }),
    create: vi.fn(async (input: FaqItemInput) => {
      calls.push(`create ${input.questionFr}`);
      if (failOn === 'create') throw new Error('boom');
      const created = item(`n${++seq}`, input);
      server.push(created);
      return created;
    }),
    update: vi.fn(async (id: string, input: FaqItemInput) => {
      calls.push(`update ${id}`);
      if (failOn === 'update') throw new Error('boom');
      const updated = { ...server.find((s) => s.id === id)!, ...input };
      server = server.map((s) => (s.id === id ? updated : s));
      return updated;
    }),
    reorder: vi.fn(async (ids: string[]) => {
      calls.push(`reorder ${ids.join(',')}`);
      server = ids.map((id) => server.find((s) => s.id === id)!);
      return server;
    }),
  };
  return { api, calls, server: () => server };
}

describe('FAQ draft', () => {
  const saved = [item('a'), item('b'), item('c')];

  it('is clean when it matches the saved list and dirty again after a change, clean after undo', () => {
    const rows = rowsFromSaved(saved);
    expect(pendingFaqSnapshot(saved, rows)).toBe('');
    const edited = rows.map((r) => (r.key === 'b' ? { ...r, answerFr: 'Autre' } : r));
    expect(pendingFaqSnapshot(saved, edited)).not.toBe('');
    expect(pendingFaqSnapshot(saved, [rows[1]!, rows[0]!, rows[2]!])).not.toBe('');
    // Surrounding spaces are trimmed when sending, so they are not a change.
    expect(
      pendingFaqSnapshot(
        saved,
        rows.map((r) => ({ ...r, questionFr: ` ${r.questionFr} ` })),
      ),
    ).toBe('');
  });

  it('requires both languages for a published question, a question for a hidden one', () => {
    const empty = newRow();
    const hidden = { ...newRow(), isPublished: false };
    const hiddenOk = { ...newRow(), isPublished: false, questionAr: 'سؤال؟' };
    const errors = validateRows([...rowsFromSaved(saved), empty, hidden, hiddenOk]);
    expect(Object.keys(errors)).toEqual([empty.key, hidden.key]);
    expect(errors[empty.key]).toEqual({
      questionFr: 'requiredPublished',
      questionAr: 'requiredPublished',
      answerFr: 'requiredPublished',
      answerAr: 'requiredPublished',
    });
    expect(errors[hidden.key]).toEqual({ questionFr: 'questionRequired' });
  });

  it('deletes, creates, updates, then reorders with the created ids', async () => {
    const rows = rowsFromSaved(saved);
    const fresh = {
      ...newRow(),
      questionFr: 'Nouvelle',
      questionAr: 'جديد',
      answerFr: 'R',
      answerAr: 'ج',
    };
    // Remove a, edit c, put the new question first.
    const draft = [fresh, rows[1]!, { ...rows[2]!, answerFr: 'Modifiée' }];
    const { api, calls, server } = fakeApi(saved);

    const result = await applyFaqChanges(saved, draft, api);

    expect(calls).toEqual(['remove a', 'create Nouvelle', 'update c', 'reorder n1,b,c']);
    expect(result.failure).toBeNull();
    expect(server().map((s) => s.id)).toEqual(['n1', 'b', 'c']);
    expect(result.rows[0]!.id).toBe('n1');
    expect(pendingFaqSnapshot(result.saved, result.rows)).toBe('');
  });

  it('skips the reorder when the server order already matches', async () => {
    const draft = [
      ...rowsFromSaved(saved),
      { ...newRow(), questionFr: 'D', questionAr: 'د', answerFr: 'R', answerAr: 'ج' },
    ];
    const { api, calls } = fakeApi(saved);
    await applyFaqChanges(saved, draft, api);
    expect(calls).toEqual(['create D']);
  });

  it('stops at a failure and keeps what was not sent', async () => {
    const rows = rowsFromSaved(saved);
    const fresh = { ...newRow(), questionFr: 'X', questionAr: 'س', answerFr: 'R', answerAr: 'ج' };
    const draft = [rows[0]!, rows[1]!, fresh];
    const { api, calls } = fakeApi(saved, 'create');

    const result = await applyFaqChanges(saved, draft, api);

    expect(calls).toEqual(['remove c', 'create X']);
    expect(result.failure).toBeInstanceOf(Error);
    // c is gone on the server; the new question is still pending without an id.
    expect(result.saved.map((s) => s.id)).toEqual(['a', 'b']);
    expect(result.rows[2]!.id).toBeUndefined();
    expect(pendingFaqSnapshot(result.saved, result.rows)).not.toBe('');
  });
});
