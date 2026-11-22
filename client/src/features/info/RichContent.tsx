import { Fragment, useMemo, type ReactNode } from 'react';
import { Link } from 'react-router';
import { parseContent, type Block, type Inline } from './content';

const MARKER = /(\[\s*(?:À|A) compléter[^\]]*\]|\[\s*يُ?ستكمل[^\]]*\])/i;

/** Text, with any "[À compléter : …]" left by a draft shown highlighted rather than hidden. */
function Text({ text }: { text: string }) {
  const parts = text.split(MARKER);
  if (parts.length === 1) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) =>
        i % 2 ? (
          <mark key={i} className="bg-champagne-soft px-1 text-forest-deep">
            {part}
          </mark>
        ) : (
          part
        ),
      )}
    </>
  );
}

const linkClass =
  'link-draw border-b border-champagne text-forest transition-colors hover:border-transparent';

function Inlines({ nodes }: { nodes: Inline[] }): ReactNode {
  return nodes.map((n, i) => {
    if (n.type === 'text') return <Text key={i} text={n.text} />;
    const children = <Inlines nodes={n.children} />;
    if (n.type === 'strong')
      return (
        <strong key={i} className="font-semibold text-forest">
          {children}
        </strong>
      );
    if (n.type === 'em') return <em key={i}>{children}</em>;
    if (n.type !== 'link') return null;
    if (n.href.startsWith('/'))
      return (
        <Link key={i} to={n.href} className={linkClass}>
          {children}
        </Link>
      );
    const external = /^https?:/i.test(n.href);
    return (
      <a
        key={i}
        href={n.href}
        className={linkClass}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {children}
      </a>
    );
  });
}

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case 'h2':
      return (
        <h2
          id={block.id}
          className="mt-14 scroll-mt-28 font-display text-3xl leading-tight text-forest first:mt-0 sm:text-[2.125rem]"
        >
          <Inlines nodes={block.children} />
        </h2>
      );
    case 'h3':
      return (
        <h3
          id={block.id}
          className="mt-9 scroll-mt-28 text-lg font-semibold text-forest first:mt-0"
        >
          <Inlines nodes={block.children} />
        </h3>
      );
    case 'p':
      return (
        <p className="mt-5 first:mt-0">
          {block.lines.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              <Inlines nodes={line} />
            </Fragment>
          ))}
        </p>
      );
    case 'ul':
    case 'ol': {
      const List = block.type;
      return (
        <List
          className={`mt-5 space-y-2.5 ps-6 marker:text-champagne first:mt-0 ${
            block.type === 'ul' ? 'list-disc' : 'list-decimal marker:font-semibold'
          }`}
        >
          {block.items.map((item, i) => (
            <li key={i} className="ps-1.5">
              <Inlines nodes={item} />
            </li>
          ))}
        </List>
      );
    }
  }
}

/** Renders page content written in the formatting subset (see `content.ts`). */
export function RichContent({
  source,
  blocks,
  className = '',
}: {
  source?: string;
  blocks?: Block[];
  className?: string;
}) {
  const parsed = useMemo(() => blocks ?? parseContent(source ?? ''), [blocks, source]);
  return (
    <div className={`text-[1.0625rem] leading-[1.8] text-charcoal ${className}`}>
      {parsed.map((block, i) => (
        <BlockView key={i} block={block} />
      ))}
    </div>
  );
}
