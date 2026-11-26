import { useCallback, useState } from 'react';
import { ApiError } from '@/services/api';
import { useFadingSuccess } from './useFadingSuccess';

export type ActionMessage = { kind: 'success' | 'error'; text: string } | null;

interface ActionText {
  success?: string;
  error: string;
  /** Shown instead of `error` on HTTP 409 (duplicate value, still referenced, …). */
  conflict?: string;
  /** Shown instead of `error` on HTTP 503 (feature not configured on the server). */
  unavailable?: string;
  /** Shown for a specific API error code (`FEATURED_LIMIT`, …); wins over `conflict`. */
  codes?: Record<string, string>;
  /** Builds the message from the error itself (e.g. naming who owns a code); wins over the rest. */
  describe?: (err: unknown) => string | null;
}

/**
 * Busy flag and result message for one admin mutation; picks the message from the HTTP status.
 * A success message clears itself after 2 s (`useFadingSuccess`); errors stay until the next
 * action. `keepSuccess` keeps a success message that must be read (what happened to an account).
 */
export function useAction({ keepSuccess = false }: { keepSuccess?: boolean } = {}) {
  const [msg, setMsg] = useState<ActionMessage>(null);
  const [busy, setBusy] = useState(false);
  const clearMsg = useCallback(() => setMsg(null), []);
  useFadingSuccess(keepSuccess ? null : msg, clearMsg);

  const run = useCallback(async (action: () => Promise<unknown>, text: ActionText) => {
    setBusy(true);
    setMsg(null);
    try {
      await action();
      if (text.success) setMsg({ kind: 'success', text: text.success });
      return true;
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 0;
      setMsg({
        kind: 'error',
        text:
          text.describe?.(err) ||
          (err instanceof ApiError && text.codes?.[err.code]) ||
          (status === 409 && text.conflict) ||
          (status === 503 && text.unavailable) ||
          text.error,
      });
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { msg, setMsg, busy, run };
}
