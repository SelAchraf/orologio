/**
 * Creates the information pages and FAQ questions from prisma/seeds/pages.json (D-037, D-052).
 * Only adds what does not exist yet (pages by key, questions by their fixed id); content and
 * publish status already edited in the admin are never overwritten. New pages are created
 * published; questions that still contain a "[À compléter : …]" / "[يُستكمل: …]" marker are
 * created unpublished. The owner replaces the markers left in the pages from the admin.
 * Run: pnpm --filter server db:seed:pages
 */
import { readFile } from 'node:fs/promises';
import { prisma } from '../src/lib/prisma.js';
import { pagesSeedSchema, seedPages } from '../src/modules/pages/pages.seed.js';

const file = new URL('./seeds/pages.json', import.meta.url);
const data = pagesSeedSchema.parse(JSON.parse(await readFile(file, 'utf8')));
const r = await seedPages(data);
console.log(
  `Pages: ${r.pagesCreated} created, ${r.pagesKept} kept. ` +
    `FAQ questions: ${r.faqCreated} created, ${r.faqKept} kept.`,
);
await prisma.$disconnect();
