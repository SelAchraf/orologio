import { Check } from 'lucide-react';

/**
 * A short success message beside a form's button, with a check mark. The status region is always
 * rendered so screen readers announce the text when it appears; in a narrow card the text wraps
 * beside the button rather than under it; the caller clears it after 2 s
 * (`useFadingSuccess`, `SAVED_NOTICE_MS`).
 */
export function SavedInline({ text }: { text?: string | null }) {
  return (
    <span role="status" className="inline-flex min-w-0 items-center gap-1.5 text-sm text-success">
      {text && (
        <>
          <Check className="size-4 shrink-0" aria-hidden="true" />
          {text}
        </>
      )}
    </span>
  );
}
