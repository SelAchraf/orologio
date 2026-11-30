import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';
import { prisma } from '../../lib/prisma.js';
import { adminSession } from '../../test/admin-session.js';
import { deleteTestUsers } from '../../test/users.js';
import { seedPages, type PagesSeed } from '../pages/pages.seed.js';

/*
 * This file owns the FAQ page row, the FAQ questions and (for the seed test) the SHIPPING page.
 * Tests run against the local database, so real rows are backed up and restored: only the
 * questions created here are deleted, and existing questions get their order back.
 */
const ADMIN = 'faq-admin@test.local';
const app = createApp();
let admin: Awaited<ReturnType<typeof adminSession>>;
const created: string[] = [];
let pagesBackup: Awaited<ReturnType<typeof prisma.page.findMany>>;
let orderBackup: { id: string; sortOrder: number }[];

const question = (n: string, extra: Record<string, unknown> = {}) => ({
  questionFr: `Question ${n} ?`,
  questionAr: `سؤال ${n}؟`,
  answerFr: `Réponse ${n}.`,
  answerAr: `جواب ${n}.`,
  ...extra,
});

async function createItem(body: Record<string, unknown>) {
  const res = await admin.post('/api/v1/admin/faq').send(body);
  if (res.status === 201) created.push(res.body.item.id);
  return res;
}

beforeAll(async () => {
  admin = await adminSession(app, ADMIN);
  pagesBackup = await prisma.page.findMany({ where: { key: { in: ['FAQ', 'SHIPPING'] } } });
  orderBackup = await prisma.faqItem.findMany({ select: { id: true, sortOrder: true } });
  await prisma.page.upsert({
    where: { key: 'FAQ' },
    create: { key: 'FAQ', titleFr: 'FAQ', titleAr: 'أسئلة', contentFr: '', contentAr: '' },
    update: {},
  });
});

afterAll(async () => {
  await prisma.faqItem.deleteMany({ where: { id: { in: created } } });
  for (const { id, sortOrder } of orderBackup) {
    await prisma.faqItem.updateMany({ where: { id }, data: { sortOrder } });
  }
  await prisma.page.deleteMany({ where: { key: { in: ['FAQ', 'SHIPPING'] } } });
  // Recreated with their own updatedAt, so the storefront date does not change.
  for (const page of pagesBackup) await prisma.page.create({ data: page });
  await deleteTestUsers(ADMIN);
});

describe('admin FAQ', () => {
  it('requires an admin session on every route', async () => {
    expect((await request(app).get('/api/v1/admin/faq')).status).toBe(401);
    expect((await request(app).post('/api/v1/admin/faq').send(question('x'))).status).toBe(401);
    expect((await request(app).put('/api/v1/admin/faq/reorder').send({ ids: [] })).status).toBe(
      401,
    );
    expect((await request(app).put('/api/v1/admin/faq/abc').send(question('x'))).status).toBe(401);
    expect((await request(app).delete('/api/v1/admin/faq/abc')).status).toBe(401);
  });

  it('creates, lists, updates and deletes questions', async () => {
    const res = await createItem(question('A'));
    expect(res.status).toBe(201);
    expect(res.body.item).toMatchObject({ ...question('A'), isPublished: true });
    const id = res.body.item.id as string;

    const list = await admin.get('/api/v1/admin/faq');
    expect(list.status).toBe(200);
    expect(list.body.items.at(-1).id).toBe(id);

    const upd = await admin
      .put(`/api/v1/admin/faq/${id}`)
      .send(question('B', { isPublished: false }));
    expect(upd.status).toBe(200);
    expect(upd.body.item).toMatchObject({ questionFr: 'Question B ?', isPublished: false });

    expect((await admin.delete(`/api/v1/admin/faq/${id}`)).status).toBe(204);
    expect((await admin.delete(`/api/v1/admin/faq/${id}`)).status).toBe(404);
    expect((await admin.put(`/api/v1/admin/faq/${id}`).send(question('C'))).status).toBe(404);
  });

  it('validates lengths and requires both languages on a published question', async () => {
    const long = await createItem(question('L', { questionFr: 'x'.repeat(301) }));
    expect(long.status).toBe(400);
    expect((await createItem(question('L', { answerAr: 'x'.repeat(5001) }))).status).toBe(400);
    expect((await createItem(question('M', { answerAr: '' }))).status).toBe(400);
    expect((await createItem(question('M', { questionFr: '   ' }))).status).toBe(400);
    expect((await createItem({ ...question('U'), extra: 1 })).status).toBe(400);
    // A draft (unpublished) may miss one language, but not the question itself.
    const draft = await createItem({ questionFr: 'Brouillon ?', isPublished: false });
    expect(draft.status).toBe(201);
    expect((await createItem({ answerFr: 'Sans question', isPublished: false })).status).toBe(400);
  });

  it('reorders with the full id list and refuses a mismatched list', async () => {
    await createItem(question('R1'));
    await createItem(question('R2'));
    const ids = (await admin.get('/api/v1/admin/faq')).body.items.map((i: { id: string }) => i.id);
    const reversed = [...ids].reverse();

    const ok = await admin.put('/api/v1/admin/faq/reorder').send({ ids: reversed });
    expect(ok.status).toBe(200);
    expect(ok.body.items.map((i: { id: string }) => i.id)).toEqual(reversed);

    expect((await admin.put('/api/v1/admin/faq/reorder').send({ ids: ids.slice(1) })).status).toBe(
      400,
    );
    expect(
      (await admin.put('/api/v1/admin/faq/reorder').send({ ids: [...ids.slice(1), 'unknown'] }))
        .status,
    ).toBe(400);
    expect(
      (await admin.put('/api/v1/admin/faq/reorder').send({ ids: [ids[0], ...ids.slice(0, -1)] }))
        .status,
    ).toBe(400);
    await admin.put('/api/v1/admin/faq/reorder').send({ ids });
  });

  it('keeps the FAQ intro optional while other pages still need content', async () => {
    const page = { titleFr: 'FAQ', titleAr: 'أسئلة', isPublished: false };
    expect((await admin.put('/api/v1/admin/pages/FAQ').send(page)).status).toBe(200);
    expect(
      (
        await admin
          .put('/api/v1/admin/pages/FAQ')
          .send({ ...page, contentFr: 'Intro', contentAr: 'مقدمة' })
      ).status,
    ).toBe(200);
  });
});

describe('public FAQ', () => {
  it('returns the published questions in order, and nothing while the page is unpublished', async () => {
    const first = (await createItem(question('P1'))).body.item.id as string;
    const hidden = (await createItem(question('P2', { isPublished: false }))).body.item
      .id as string;
    const last = (await createItem(question('P3'))).body.item.id as string;

    await prisma.page.update({ where: { key: 'FAQ' }, data: { isPublished: false } });
    const off = await request(app).get('/api/v1/pages/FAQ');
    expect(off.status).toBe(404);
    expect(off.body.faq).toBeUndefined();

    await prisma.page.update({ where: { key: 'FAQ' }, data: { isPublished: true } });
    const on = await request(app).get('/api/v1/pages/FAQ');
    expect(on.status).toBe(200);
    const ids = on.body.faq.map((i: { id: string }) => i.id);
    expect(ids).not.toContain(hidden);
    expect(ids.indexOf(first)).toBeLessThan(ids.indexOf(last));
    expect(on.body.faq.find((i: { id: string }) => i.id === first)).toEqual({
      id: first,
      ...question('P1'),
    });
  });
});

describe('pages seed', () => {
  const data: PagesSeed = {
    pages: [
      {
        key: 'SHIPPING',
        titleFr: 'Livraison',
        titleAr: 'التوصيل',
        contentFr: 'Délai : [À compléter : délai]',
        contentAr: 'المدة: [يُستكمل: المدة]',
      },
    ],
    faq: [
      { id: 'faq-seed-test-a', ...question('S1') },
      { id: 'faq-seed-test-b', ...question('S2', { answerFr: '[À compléter : réponse]' }) },
    ],
  };

  it('creates pages published once, questions unpublished where incomplete, and never overwrites edits', async () => {
    created.push('faq-seed-test-a', 'faq-seed-test-b');
    await prisma.page.deleteMany({ where: { key: 'SHIPPING' } });

    const first = await seedPages(data);
    expect(first).toEqual({ pagesCreated: 1, pagesKept: 0, faqCreated: 2, faqKept: 0 });
    expect(await prisma.page.findUnique({ where: { key: 'SHIPPING' } })).toMatchObject({
      titleFr: 'Livraison',
      isPublished: true,
    });
    expect(
      (
        await prisma.faqItem.findMany({
          where: { id: { in: ['faq-seed-test-a', 'faq-seed-test-b'] } },
          orderBy: { id: 'asc' },
        })
      ).map((i) => i.isPublished),
    ).toEqual([true, false]);

    await prisma.page.update({
      where: { key: 'SHIPPING' },
      data: { titleFr: 'Édité', isPublished: false },
    });
    await prisma.faqItem.update({ where: { id: 'faq-seed-test-a' }, data: { answerFr: 'Édité.' } });

    const second = await seedPages(data);
    expect(second).toEqual({ pagesCreated: 0, pagesKept: 1, faqCreated: 0, faqKept: 2 });
    expect(await prisma.page.findUnique({ where: { key: 'SHIPPING' } })).toMatchObject({
      titleFr: 'Édité',
      isPublished: false,
    });
    expect((await prisma.faqItem.findUnique({ where: { id: 'faq-seed-test-a' } }))?.answerFr).toBe(
      'Édité.',
    );
  });

  it('keeps the publish status and content of a page that already exists', async () => {
    created.push('faq-seed-test-a', 'faq-seed-test-b');
    await prisma.page.deleteMany({ where: { key: 'SHIPPING' } });
    await prisma.page.create({
      data: {
        key: 'SHIPPING',
        titleFr: 'Existante',
        titleAr: 'موجودة',
        contentFr: 'Texte du propriétaire',
        contentAr: 'نص المالك',
        isPublished: false,
      },
    });

    const result = await seedPages(data);
    expect(result.pagesCreated).toBe(0);
    expect(result.pagesKept).toBe(1);
    expect(await prisma.page.findUnique({ where: { key: 'SHIPPING' } })).toMatchObject({
      titleFr: 'Existante',
      contentFr: 'Texte du propriétaire',
      isPublished: false,
    });
  });
});
