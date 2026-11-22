import { useEffect } from 'react';
import type { ActionMessage } from './useAction';

/** How long a "saved" message stays on screen. */
export const SAVED_NOTICE_MS = 2000;

/** Clears a success message after a short delay; errors stay until the next action. */
export function useFadingSuccess(msg: ActionMessage, clear: () => void, ms = SAVED_NOTICE_MS) {
  useEffect(() => {
    if (msg?.kind !== 'success') return;
    const id = window.setTimeout(clear, ms);
    return () => window.clearTimeout(id);
  }, [msg, clear, ms]);
}
