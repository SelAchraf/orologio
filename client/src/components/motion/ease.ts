/** Shared motion values, so every entrance on the site decelerates the same way. */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;

/** Slow start and slow finish, for long soft fades (the home hero's overlay and title, D-030). */
export const EASE_SOFT = [0.65, 0, 0.35, 1] as const;

/** Elements animate once, shortly after they start to enter the viewport. */
export const IN_VIEW = { once: true, amount: 0.2 } as const;
