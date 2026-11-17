/**
 * Regenerates the catalog reference docs from the database:
 * docs/catalog/categories.md, docs/catalog/attributes.md, docs/catalog/marques.md.
 * Documents the business fields of each table; technical fields (ids, timestamps, foreign keys,
 * storage ids such as imagePublicId) are left out. Run: pnpm docs:catalog (repository root).
 */
import { writeFile } from 'node:fs/promises';
import { prisma } from '../src/lib/prisma.js';

const OUT = new URL('../../docs/catalog/', import.meta.url);
const today = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date());

type Cell = string | number | boolean | null;

/** Table cell text: booleans as Oui/Non, empty as an em dash, pipes and line breaks escaped. */
function cell(value: Cell) {
  if (value === null || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  return String(value)
    .replace(/\|/g, '\\|')
    .replace(/\s*\n\s*/g, ' ');
}

const code = (value: string) => `\`${value}\``;

function fieldTable(rows: [string, Cell][]) {
  return [
    '| Champ | Valeur |',
    '|---|---|',
    ...rows.map(([label, value]) => `| **${label}** | ${cell(value)} |`),
  ].join('\n');
}

function table(headers: string[], rows: Cell[][]) {
  return [
    `| ${headers.join(' | ')} |`,
    `|${headers.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${r.map(cell).join(' | ')} |`),
  ].join('\n');
}

function document(title: string, source: string, sections: string[]) {
  const header = `# ${title}\n\n> Généré le ${today} à partir de ${source}.`;
  const body = sections.length ? sections.join('\n\n---\n\n') : '_Aucun élément._';
  return `${header}\n\n---\n\n${body}\n`;
}

async function categoriesDoc() {
  const categories = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { nameFr: 'asc' }],
  });
  return document(
    'Catégories de montres',
    'la base de données (table `categories`)',
    categories.map((c, i) =>
      [
        `## ${i + 1}. ${c.nameFr}`,
        fieldTable([
          ['Nom (français)', c.nameFr],
          ['Nom (arabe)', c.nameAr],
          ['Slug (adresse web)', code(c.slug)],
          ['Ordre', c.sortOrder],
          ['Description (français)', c.descriptionFr],
          ['Description (arabe)', c.descriptionAr],
          ['Image (URL)', c.imageUrl],
          ['Active', c.isActive],
        ]),
      ].join('\n\n'),
    ),
  );
}

async function attributesDoc() {
  const attributes = await prisma.attribute.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { values: { orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }] } },
  });
  return document(
    'Attributs de montres (filtres)',
    'la base de données (tables `attributes` et `attribute_values`)',
    attributes.map((a, i) =>
      [
        `## ${i + 1}. ${a.name}`,
        fieldTable([
          ['Nom (français)', a.name],
          ['Nom (arabe)', a.nameAr],
          ['Slug (adresse web)', code(a.slug)],
          ['Ordre', a.sortOrder],
          ['Plusieurs valeurs par produit', a.allowMultiple],
        ]),
        '### Valeurs',
        a.values.length
          ? table(
              ['Ordre', 'Libellé (français)', 'Libellé (arabe)', 'Slug (adresse web)'],
              a.values.map((v) => [v.sortOrder, v.label, v.labelAr, code(v.slug)]),
            )
          : '_Aucune valeur._',
      ].join('\n\n'),
    ),
  );
}

async function brandsDoc() {
  const brands = await prisma.brand.findMany({
    orderBy: { name: 'asc' },
    include: { _count: { select: { products: true } } },
  });
  return document(
    'Marques',
    'la base de données (tables `brands` et `products`)',
    brands.map((b, i) =>
      [
        `## ${i + 1}. ${b.name}`,
        fieldTable([
          ['Nom', b.name],
          ['Slug (adresse web)', code(b.slug)],
          ['Logo (URL)', b.imageUrl],
          ['Active', b.isActive],
          ['Nombre de produits', b._count.products],
        ]),
      ].join('\n\n'),
    ),
  );
}

const files: [string, string][] = [
  ['categories.md', await categoriesDoc()],
  ['attributes.md', await attributesDoc()],
  ['marques.md', await brandsDoc()],
];
for (const [name, content] of files) {
  await writeFile(new URL(name, OUT), content, 'utf8');
  console.log(`Wrote docs/catalog/${name}`);
}
await prisma.$disconnect();
