import { useRef, useState, type FormEvent } from 'react';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { useLoaderData, useRevalidator } from 'react-router';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import { upsertAdminPage } from '@/services/admin';
import type { AdminPage, PageKey } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';

export interface AdminPagesData {
  pages: { key: PageKey; page: AdminPage | null }[];
}

function PageEditor({
  pageKey,
  page,
  onSaved,
}: {
  pageKey: PageKey;
  page: AdminPage | null;
  onSaved: () => void;
}) {
  const t = useT();
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // Remounted after each save (keyed by updatedAt), so the starting point is always the saved page.
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty } = useFormDirty(formRef);
  const textarea =
    'w-full border border-line bg-white px-3 py-2.5 text-base focus-visible:border-forest sm:text-sm';

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setMsg(null);
    try {
      await upsertAdminPage(pageKey, {
        titleFr: String(form.get('titleFr') ?? '').trim(),
        titleAr: String(form.get('titleAr') ?? '').trim(),
        contentFr: String(form.get('contentFr') ?? '').trim(),
        contentAr: String(form.get('contentAr') ?? '').trim(),
        isPublished: form.get('isPublished') === 'on',
      });
      setMsg({ kind: 'success', text: t('admin', 'saved') });
      onSaved();
    } catch {
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="grid gap-4 border border-line bg-white p-6 sm:grid-cols-2"
    >
      <div>
        <Label htmlFor="titleFr">{t('adminPages', 'titleFr')}</Label>
        <Input
          id="titleFr"
          name="titleFr"
          defaultValue={page?.titleFr ?? ''}
          required
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor="titleAr">{t('adminPages', 'titleAr')}</Label>
        <Input
          id="titleAr"
          name="titleAr"
          dir="rtl"
          defaultValue={page?.titleAr ?? ''}
          required
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor="contentFr">{t('adminPages', 'contentFr')}</Label>
        <textarea
          id="contentFr"
          name="contentFr"
          rows={14}
          className={textarea}
          defaultValue={page?.contentFr ?? ''}
          required
        />
      </div>
      <div>
        <Label htmlFor="contentAr">{t('adminPages', 'contentAr')}</Label>
        <textarea
          id="contentAr"
          name="contentAr"
          rows={14}
          dir="rtl"
          className={textarea}
          defaultValue={page?.contentAr ?? ''}
          required
        />
      </div>
      <div className="flex flex-wrap items-center gap-6 sm:col-span-2">
        <Checkbox
          id="isPublished"
          name="isPublished"
          label={t('adminPages', 'published')}
          defaultChecked={page?.isPublished ?? false}
        />
        <Button type="submit" loading={busy} disabled={Boolean(page) && !dirty}>
          {busy ? t('admin', 'saving') : t('admin', 'save')}
        </Button>
        {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}
      </div>
    </form>
  );
}

export function AdminPagesPage() {
  const { pages } = useLoaderData() as AdminPagesData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminPages', 'title'));
  const [selected, setSelected] = useState<PageKey>('ABOUT');
  const current = pages.find((p) => p.key === selected) ?? pages[0]!;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-display-3 text-forest">{t('adminPages', 'title')}</h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminPages', 'hint')}</p>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label={t('adminPages', 'select')}>
        {pages.map((p) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={p.key === selected}
            onClick={() => setSelected(p.key)}
            className={`border px-3 py-1.5 text-sm ${
              p.key === selected ? 'border-forest bg-forest text-ivory' : 'border-line bg-white'
            }`}
          >
            {t('adminPages', `key_${p.key}`)}
            {!p.page && (
              <span className="ms-2 text-xs opacity-70">({t('adminPages', 'notWritten')})</span>
            )}
            {p.page && !p.page.isPublished && <span className="ms-2 text-xs opacity-70">●</span>}
          </button>
        ))}
      </div>
      <PageEditor
        key={`${current.key}-${current.page?.updatedAt ?? 'new'}`}
        pageKey={current.key}
        page={current.page}
        onSaved={() => revalidator.revalidate()}
      />
    </div>
  );
}
