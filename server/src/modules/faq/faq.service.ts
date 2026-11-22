import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../lib/errors.js';
import { FAQ_LIMITS, type FaqItemInput } from './faq.schemas.js';

const itemSelect = {
  id: true,
  questionFr: true,
  questionAr: true,
  answerFr: true,
  answerAr: true,
  sortOrder: true,
  isPublished: true,
  updatedAt: true,
} as const;

const order = [{ sortOrder: 'asc' as const }, { createdAt: 'asc' as const }];

export function listAdmin() {
  return prisma.faqItem.findMany({ select: itemSelect, orderBy: order });
}

/** Published questions in display order; the caller checks that the FAQ page is published. */
export function listPublic() {
  return prisma.faqItem.findMany({
    where: { isPublished: true },
    select: { id: true, questionFr: true, questionAr: true, answerFr: true, answerAr: true },
    orderBy: order,
  });
}

/** Adds a question at the end of the list. */
export async function create(data: FaqItemInput) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.faqItem.count();
    if (count >= FAQ_LIMITS.items) {
      throw AppError.conflict(`The FAQ can hold at most ${FAQ_LIMITS.items} questions`);
    }
    const last = await tx.faqItem.findFirst({
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    });
    return tx.faqItem.create({
      data: { ...data, sortOrder: (last?.sortOrder ?? -1) + 1 },
      select: itemSelect,
    });
  });
}

async function ensureExists(id: string) {
  const found = await prisma.faqItem.findUnique({ where: { id }, select: { id: true } });
  if (!found) throw AppError.notFound('Question not found');
}

export async function update(id: string, data: FaqItemInput) {
  await ensureExists(id);
  return prisma.faqItem.update({ where: { id }, data, select: itemSelect });
}

export async function remove(id: string) {
  await ensureExists(id);
  await prisma.faqItem.delete({ where: { id } });
}

/** Sets the order by position. The list must name every question exactly once. */
export async function reorder(ids: string[]) {
  const existing = await prisma.faqItem.findMany({ select: { id: true } });
  const known = new Set(existing.map((i) => i.id));
  const unique = new Set(ids);
  if (unique.size !== ids.length || ids.length !== known.size || ids.some((id) => !known.has(id))) {
    throw AppError.badRequest('ids must list every question exactly once');
  }
  await prisma.$transaction(
    ids.map((id, index) => prisma.faqItem.update({ where: { id }, data: { sortOrder: index } })),
  );
  return listAdmin();
}
