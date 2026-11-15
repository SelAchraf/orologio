import { useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { updateAdminSettings } from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminSettings } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';

export interface AdminSettingsData {
  settings: AdminSettings;
}

type Field = Exclude<keyof AdminSettings, 'updatedAt'>;
const FIELDS: { name: Field; type?: string; dir?: 'ltr' | 'rtl'; hint?: boolean }[] = [
  { name: 'storeNameFr' },
  { name: 'storeNameAr', dir: 'rtl' },
  { name: 'whatsappNumber', type: 'tel', dir: 'ltr', hint: true },
  { name: 'contactPhone', type: 'tel', dir: 'ltr' },
  { name: 'contactEmail', type: 'email', dir: 'ltr' },
  { name: 'addressFr' },
  { name: 'addressAr', dir: 'rtl' },
  { name: 'instagramUrl', type: 'url', dir: 'ltr' },
  { name: 'facebookUrl', type: 'url', dir: 'ltr' },
  { name: 'tiktokUrl', type: 'url', dir: 'ltr' },
];

export function AdminSettingsPage() {
  const { settings } = useLoaderData() as AdminSettingsData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminSettings', 'title'));
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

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
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminSettings', 'title')}
      </h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminSettings', 'hint')}</p>
      <form
        onSubmit={onSubmit}
        className="grid max-w-3xl gap-4 border border-line bg-white p-6 sm:grid-cols-2"
      >
        {FIELDS.map((f) => (
          <div key={f.name}>
            <Label htmlFor={f.name}>{t('adminSettings', f.name)}</Label>
            <Input
              id={f.name}
              name={f.name}
              type={f.type ?? 'text'}
              dir={f.dir}
              defaultValue={settings[f.name] ?? ''}
              aria-invalid={Boolean(fieldErrors[f.name])}
            />
            {f.hint && (
              <p className="mt-1 text-xs text-muted">{t('adminSettings', 'whatsappHint')}</p>
            )}
            {fieldErrors[f.name] && (
              <p className="mt-1 text-sm text-danger">{fieldErrors[f.name]}</p>
            )}
          </div>
        ))}
        <div className="sm:col-span-2">
          {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
          <Button type="submit" className="mt-3" loading={busy}>
            {busy ? t('admin', 'saving') : t('admin', 'save')}
          </Button>
        </div>
      </form>
    </div>
  );
}
