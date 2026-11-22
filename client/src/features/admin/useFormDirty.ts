import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

/**
 * Snapshot of what the form would send: every named, enabled control (including controls joined
 * through the `form` attribute), in document order. File inputs are left out: a file input is
 * cleared after each pick, so it never holds the chosen image. Image fields keep their pending
 * changes in React state instead and the page passes them as `extra` (D-035).
 */
export function formSnapshot(form: HTMLFormElement) {
  const parts: string[] = [];
  for (const el of Array.from(form.elements) as Field[]) {
    if (!el.name || el.disabled) continue;
    if (el instanceof HTMLInputElement) {
      if (['file', 'submit', 'button', 'reset', 'image'].includes(el.type)) continue;
      if (el.type === 'checkbox' || el.type === 'radio') {
        parts.push(`${el.name}=${el.value}:${el.checked ? 1 : 0}`);
        continue;
      }
    } else if (el instanceof HTMLSelectElement && el.multiple) {
      parts.push(`${el.name}=${Array.from(el.selectedOptions, (o) => o.value).join(',')}`);
      continue;
    } else if (!(el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement)) {
      continue;
    }
    parts.push(`${el.name}=${el.value}`);
  }
  return JSON.stringify(parts);
}

/**
 * Whether a form differs from what it held when the page opened, so Save can stay disabled until
 * something changes. `extra` covers state that is not in form fields (e.g. a list kept in React
 * state, or pending image changes); pass a stable string such as a JSON snapshot. Call `reset()`
 * after a save that keeps the page open, so the saved values become the new starting point. Pass
 * `reset(extraBaseline)` when part of the extra state was not saved: e.g. `reset('')` when `extra`
 * is '' for "no pending changes", so changes that are still pending keep Save enabled.
 */
export function useFormDirty(formRef: RefObject<HTMLFormElement | null>, extra = '') {
  const baseline = useRef<string | null>(null);
  const [extraBaseline, setExtraBaseline] = useState(extra);
  const [formDirty, setFormDirty] = useState(false);

  // Default values are in the DOM by now; take the starting point before the first paint.
  useLayoutEffect(() => {
    if (formRef.current) baseline.current = formSnapshot(formRef.current);
  }, [formRef]);

  useEffect(() => {
    let frame = 0;
    const check = (e: Event) => {
      const form = formRef.current;
      const target = e.target as Field | HTMLFormElement | null;
      if (!form || !target) return;
      const ours = target === form || ('form' in target && target.form === form);
      if (!ours) return;
      // Wait a frame so changes React makes in response to this event are in the DOM too.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (formRef.current && baseline.current !== null) {
          setFormDirty(formSnapshot(formRef.current) !== baseline.current);
        }
      });
    };
    // Captured on the document: controls joined with `form="…"` may sit outside the <form>.
    const events = ['input', 'change', 'reset'] as const;
    for (const type of events) document.addEventListener(type, check, true);
    return () => {
      cancelAnimationFrame(frame);
      for (const type of events) document.removeEventListener(type, check, true);
    };
  }, [formRef]);

  const reset = useCallback(
    (extraBaseline: string = extra) => {
      if (formRef.current) baseline.current = formSnapshot(formRef.current);
      setFormDirty(false);
      setExtraBaseline(extraBaseline);
    },
    [formRef, extra],
  );

  return { dirty: formDirty || extra !== extraBaseline, reset };
}
