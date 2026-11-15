import type { fr } from './fr';

/** Both dictionaries must expose exactly the French structure. */
export type Dictionary = { [S in keyof typeof fr]: { [K in keyof (typeof fr)[S]]: string } };
export type Section = keyof Dictionary;
export type Key<S extends Section> = keyof Dictionary[S];
