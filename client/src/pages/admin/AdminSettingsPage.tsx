import { useCallback, useRef, useState, type FormEvent } from 'react';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { useFadingSuccess } from '@/features/admin/useFadingSuccess';
import type { ActionMessage } from '@/features/admin/useAction';
import { useLoaderData, useRevalidator } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { updateAdminSettings } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminSettings } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label, RequiredLegend } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';

export interface AdminSettingsData {
  settings: AdminSettings;
}

// contactPhone stays in the database but is no longer edited or shown; the update is partial,
// so leaving it out of the form keeps whatever is stored.
type Field = Exclude<keyof AdminSettings, 'updatedAt' | 'contactPhone'>;
const FIELDS: {
  name: Field;
  type?: string;
  dir?: 'ltr' | 'rtl';
  hint?: 'whatsappHint' | 'addressMapsUrlHint';
  /** Spans both columns of the form. */
  wide?: boolean;
  placeholder?: string;
  /** The server refuses an empty value (settings.schemas.ts). */
  required?: boolean;
}[] = [
  { name: 'storeNameFr', required: true },
  { name: 'storeNameAr', dir: 'rtl', required: true },
  { name: 'whatsappNumber', type: 'tel', dir: 'ltr', hint: 'whatsappHint' },
  { name: 'contactEmail', type: 'email', dir: 'ltr' },
  { name: 'addressFr' },
  { name: 'addressAr', dir: 'rtl' },
  {
    name: 'addressMapsUrl',
    type: 'url',
    dir: 'ltr',
    hint: 'addressMapsUrlHint',
    wide: true,
    placeholder: 'https://maps.app.goo.gl/…',
  },
  { name: 'instagramUrl', type: 'url', dir: 'ltr' },
  { name: 'facebookUrl', type: 'url', dir: 'ltr' },
  { name: 'tiktokUrl', type: 'url', dir: 'ltr' },
];

export function AdminSettingsPage() {
  const { settings } = useLoaderData() as AdminSettingsData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminSettings', 'title'));
  const [msg, setMsg] = useState<ActionMessage>(null);
  const clearMsg = useCallback(() => setMsg(null), []);
  useFadingSuccess(msg, clearMsg);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const input = Object.fromEntries(
      FIELDS.map((f) => [f.name, String(form.get(f.name) ?? '').trim()]),
    ) as Record<Field, string>;
    setBusy(true);
    setMsg(null);
    setFieldErrors({});
    try {
      await updateAdminSettings(input);
      setMsg({ kind: 'success', text: t('admin', 'saved') });
      await revalidator.revalidate();
      // What was just saved is the new starting point.
      reset();
    } catch (err) {
      if (err instanceof ApiError && Array.isArray(err.details)) {
        setFieldErrors(
          Object.fromEntries(
            (err.details as { path: string; message: string }[]).map((d) => [d.path, d.message]),
          ),
        );
      }
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-display text-display-3 text-forest">{t('adminSettings', 'title')}</h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminSettings', 'hint')}</p>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2"
      >
        <RequiredLegend className="sm:col-span-2" />
        {FIELDS.map((f) => (
          <div key={f.name} className={f.wide ? 'sm:col-span-2' : undefined}>
            <Label htmlFor={f.name} required={f.required}>
              {t('adminSettings', f.name)}
            </Label>
            <Input
              id={f.name}
              name={f.name}
              type={f.type ?? 'text'}
              dir={f.dir}
              required={f.required}
              defaultValue={settings[f.name] ?? ''}
              placeholder={f.placeholder}
              aria-describedby={f.hint ? `${f.name}-hint` : undefined}
              aria-invalid={Boolean(fieldErrors[f.name])}
            />
            {f.hint && (
              <p id={`${f.name}-hint`} className="mt-1 text-xs text-muted">
                {t('adminSettings', f.hint)}
              </p>
            )}
            {fieldErrors[f.name] && (
              <p className="mt-1 text-sm text-danger">{fieldErrors[f.name]}</p>
            )}
          </div>
        ))}
        <div className="flex flex-wrap items-center gap-6 pt-1 sm:col-span-2" aria-live="polite">
          <Button type="submit" loading={busy} disabled={!dirty}>
            {busy ? t('admin', 'saving') : t('admin', 'save')}
          </Button>
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
        </div>
      </form>
    </div>
  );
}
