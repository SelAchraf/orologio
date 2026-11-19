import type { SVGProps } from 'react';

/**
 * Outline brand marks from Tabler Icons (MIT), drawn like lucide icons: 24px grid, 2px round
 * stroke, no fill, in the current text colour. Decorative: the link around them carries the name.
 */
type IconProps = SVGProps<SVGSVGElement>;

function OutlineIcon({ paths, ...props }: IconProps & { paths: string[] }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

export function WhatsAppIcon(props: IconProps) {
  return (
    <OutlineIcon
      paths={[
        'M3 21l1.65 -3.8a9 9 0 1 1 3.4 2.9l-5.05 .9',
        'M9 10a.5 .5 0 0 0 1 0v-1a.5 .5 0 0 0 -1 0v1a5 5 0 0 0 5 5h1a.5 .5 0 0 0 0 -1h-1a.5 .5 0 0 0 0 1',
      ]}
      {...props}
    />
  );
}

export function InstagramIcon(props: IconProps) {
  return (
    <OutlineIcon
      paths={[
        'M4 8a4 4 0 0 1 4 -4h8a4 4 0 0 1 4 4v8a4 4 0 0 1 -4 4h-8a4 4 0 0 1 -4 -4z',
        'M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0',
        'M16.5 7.5v.01',
      ]}
      {...props}
    />
  );
}

export function FacebookIcon(props: IconProps) {
  return (
    <OutlineIcon
      paths={['M7 10v4h3v7h4v-7h3l1 -4h-4v-2a1 1 0 0 1 1 -1h3v-4h-3a5 5 0 0 0 -5 5v2h-3']}
      {...props}
    />
  );
}

export function TikTokIcon(props: IconProps) {
  return (
    <OutlineIcon
      paths={[
        'M21 7.917v4.034a9.948 9.948 0 0 1 -5 -1.951v4.5a6.5 6.5 0 1 1 -8 -6.326v4.326a2.5 2.5 0 1 0 4 2v-11.5h4.083a6.005 6.005 0 0 0 4.917 4.917z',
      ]}
      {...props}
    />
  );
}
