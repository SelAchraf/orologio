import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { Eye, PencilLine } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { usePageMeta } from '@/hooks/usePageMeta';
import {
  createFaqItem,
  deleteFaqItem,
  reorderFaqItems,
  updateFaqItem,
  upsertAdminPage,
} from '@/services/admin';
import { ApiError } from '@/services/api';
import type { AdminFaqItem, AdminPage, PageKey } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label, RequiredLegend } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { useFadingSuccess } from '@/features/admin/useFadingSuccess';
import { useUnsavedChangesGuard } from '@/features/admin/useUnsavedChangesGuard';
import type { ActionMessage } from '@/features/admin/useAction';
import { hasPlaceholder } from '@/features/info/content';
import { RichContent } from '@/features/info/RichContent';
import { FaqEditor } from '@/features/admin/pages/FaqEditor';
import {
  applyFaqChanges,
  pendingFaqSnapshot,
  rowsFromSaved,
  validateRows,
  type FaqApi,
  type FaqErrors,
  type FaqRow,
} from '@/features/admin/pages/faqDraft';

export interface AdminPagesData {
  pages: { key: PageKey; page: AdminPage | null }[];
  faq: AdminFaqItem[];
}

const faqApi: FaqApi = {
  remove: deleteFaqItem,
  create: createFaqItem,
  update: updateFaqItem,
  reorder: reorderFaqItems,
};

type PageText = Pick<AdminPage, 'titleFr' | 'titleAr' | 'contentFr' | 'contentAr'>;

const pageHasPlaceholder = (p: PageText | null) =>
  Boolean(p && hasPlaceholder(p.titleFr, p.titleAr, p.contentFr, p.contentAr));

/** What visitors would see with markers still in it: the page and its published questions. */
function visibleDrafts(page: PageText | null, published: boolean, rows: FaqRow[]) {
  const out = new Set<string>();
  if (!page || !published) return out;
  if (pageHasPlaceholder(page)) out.add('page');
  for (const r of rows) {
    if (r.isPublished && hasPlaceholder(r.questionFr, r.questionAr, r.answerFr, r.answerAr)) {
      out.add(r.id ?? r.key);
    }
  }
  return out;
}

const textarea =
  'w-full border border-line bg-white px-3 py-2.5 text-base focus-visible:border-forest sm:text-sm';

function PageEditor({
  pageKey,
  page,
  faqItems,
  justSaved,
  onSaved,
  onDirtyChange,
}: {
  pageKey: PageKey;
  page: AdminPage | null;
  faqItems: AdminFaqItem[];
  /** The editor is remounted with fresh data after a save; this keeps the success message. */
  justSaved: boolean;
  onSaved: () => void;
  onDirtyChange: (dirty: boolean) => void;
}) {
  const t = useT();
  const isFaq = pageKey === 'FAQ';
  const [msg, setMsg] = useState<ActionMessage>(() =>
    justSaved ? { kind: 'success', text: t('admin', 'saved') } : null,
  );
  const clearMsg = useCallback(() => setMsg(null), []);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [text, setText] = useState<PageText>({
    titleFr: page?.titleFr ?? '',
    titleAr: page?.titleAr ?? '',
    contentFr: page?.contentFr ?? '',
    contentAr: page?.contentAr ?? '',
  });
  // Questions on the server (updated after a partly failed save) and the edited list.
  const [serverItems, setServerItems] = useState(faqItems);
  const [rows, setRows] = useState<FaqRow[]>(() => rowsFromSaved(faqItems));
  const [errors, setErrors] = useState<FaqErrors>({});
  const pendingFaq = isFaq ? pendingFaqSnapshot(serverItems, rows) : '';
  // Remounted after each successful save (keyed by updatedAt): the saved page is the baseline.
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty, reset } = useFormDirty(formRef, pendingFaq);

  useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);
  useFadingSuccess(msg, clearMsg);
  // A new change replaces the "saved" message with the usual hint.
  const [seenDirty, setSeenDirty] = useState(dirty);
  if (dirty !== seenDirty) {
    setSeenDirty(dirty);
    if (dirty && msg?.kind === 'success') setMsg(null);
  }

  // Read the value now: currentTarget is null once the event has been dispatched.
  const set = (key: keyof PageText) => (e: { currentTarget: { value: string } }) => {
    const value = e.currentTarget.value;
    setText((prev) => ({ ...prev, [key]: value }));
  };

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const isPublished = new FormData(e.currentTarget).get('isPublished') === 'on';
    const input = {
      titleFr: text.titleFr.trim(),
      titleAr: text.titleAr.trim(),
      contentFr: text.contentFr.trim(),
      contentAr: text.contentAr.trim(),
      isPublished,
    };

    if (isFaq) {
      const found = validateRows(rows);
      setErrors(found);
      if (Object.keys(found).length) {
        setMsg({ kind: 'error', text: t('adminCatalog', 'fixErrors') });
        return;
      }
    }

    // Ask before showing visitors text that still has "[À compléter" in it.
    const before = visibleDrafts(page, page?.isPublished ?? false, rowsFromSaved(serverItems));
    const after = visibleDrafts(input, isPublished, rows);
    if (
      [...after].some((k) => !before.has(k)) &&
      !window.confirm(t('adminPages', 'confirmPublishPlaceholders'))
    ) {
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      await upsertAdminPage(pageKey, input);
    } catch {
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
      setBusy(false);
      return;
    }
    if (isFaq && pendingFaq) {
      const result = await applyFaqChanges(serverItems, rows, faqApi);
      if (result.failure) {
        // The page is saved; what was not sent stays in the list so Save can be pressed again.
        setServerItems(result.saved);
        setRows(result.rows);
        reset('');
        const limit = result.failure instanceof ApiError && result.failure.status === 409;
        setMsg({ kind: 'error', text: t('adminPages', limit ? 'faqLimit' : 'faqSaveError') });
        setBusy(false);
        return;
      }
    }
    setBusy(false);
    onSaved();
  }

  const contentLabel = (lang: 'Fr' | 'Ar') =>
    t('adminPages', isFaq ? (`intro${lang}` as const) : (`content${lang}` as const));

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className="grid grid-cols-1 gap-4 border border-line bg-white p-6 sm:grid-cols-2"
    >
      <RequiredLegend className="sm:col-span-2" />
      <div>
        <Label htmlFor="titleFr" required>
          {t('adminPages', 'titleFr')}
        </Label>
        <Input
          id="titleFr"
          name="titleFr"
          value={text.titleFr}
          onChange={set('titleFr')}
          required
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor="titleAr" required>
          {t('adminPages', 'titleAr')}
        </Label>
        <Input
          id="titleAr"
          name="titleAr"
          dir="rtl"
          value={text.titleAr}
          onChange={set('titleAr')}
          required
          maxLength={160}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
        <p id="content-hint" className="max-w-3xl text-xs text-muted">
          {t('adminPages', 'contentHint')}
        </p>
        <button
          type="button"
          onClick={() => setPreview((v) => !v)}
          aria-pressed={preview}
          className="inline-flex min-h-10 items-center gap-2 border border-line px-3 text-sm text-forest transition-colors hover:border-forest"
        >
          {preview ? (
            <PencilLine className="size-4" aria-hidden="true" />
          ) : (
            <Eye className="size-4" aria-hidden="true" />
          )}
          {t('adminPages', preview ? 'editText' : 'preview')}
        </button>
      </div>

      {(['Fr', 'Ar'] as const).map((lang) => {
        const name = `content${lang}` as const;
        return (
          <div key={lang}>
            <Label htmlFor={name} required={!isFaq}>
              {contentLabel(lang)}
            </Label>
            {/* Kept mounted while previewing, so the form still holds the text. */}
            <textarea
              id={name}
              name={name}
              rows={isFaq ? 5 : 16}
              dir={lang === 'Ar' ? 'rtl' : undefined}
              className={`${textarea} ${preview ? 'hidden' : ''}`}
              value={text[name]}
              onChange={set(name)}
              required={!isFaq}
              maxLength={50_000}
              aria-describedby="content-hint"
            />
            {preview && (
              <div
                dir={lang === 'Ar' ? 'rtl' : 'ltr'}
                lang={lang === 'Ar' ? 'ar' : 'fr'}
                className="max-h-128 overflow-y-auto border border-line bg-ivory px-5 py-4"
              >
                <RichContent source={text[name]} />
              </div>
            )}
          </div>
        );
      })}

      <div className="sm:col-span-2">
        <Checkbox
          id="isPublished"
          name="isPublished"
          label={t('adminPages', 'published')}
          defaultChecked={page?.isPublished ?? false}
        />
      </div>

      {isFaq && (
        <div className="border-t border-line pt-6 sm:col-span-2">
          <FaqEditor rows={rows} onChange={setRows} errors={errors} disabled={busy} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-6 border-t border-line pt-4 sm:col-span-2">
        <Button type="submit" loading={busy} disabled={Boolean(page) && !dirty}>
          {busy ? t('admin', 'saving') : t('admin', 'save')}
        </Button>
        {msg ? (
          <Notice kind={msg.kind}>{msg.text}</Notice>
        ) : (
          page && !dirty && <p className="text-sm text-muted">{t('admin', 'noChanges')}</p>
        )}
      </div>
    </form>
  );
}

export function AdminPagesPage() {
  const { pages, faq } = useLoaderData() as AdminPagesData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminPages', 'title'));
  const [selected, setSelected] = useState<PageKey>('ABOUT');
  const [dirty, setDirty] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const current = pages.find((p) => p.key === selected) ?? pages[0]!;
  useUnsavedChangesGuard(dirty, t('adminPages', 'unsavedConfirm'));

  function select(key: PageKey) {
    if (key === selected) return;
    if (dirty && !window.confirm(t('adminPages', 'unsavedConfirm'))) return;
    setDirty(false);
    setJustSaved(false);
    setSelected(key);
  }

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
            onClick={() => select(p.key)}
            className={`inline-flex min-h-10 items-center border px-3 text-sm ${
              p.key === selected ? 'border-forest bg-forest text-ivory' : 'border-line bg-white'
            }`}
          >
            {t('adminPages', `key_${p.key}`)}
            {!p.page && (
              <span className="ms-2 text-xs opacity-70">({t('adminPages', 'notWritten')})</span>
            )}
            {p.page && !p.page.isPublished && (
              <span className="ms-2 text-xs opacity-70" aria-hidden="true">
                ●
              </span>
            )}
          </button>
        ))}
      </div>
      <PageEditor
        key={`${current.key}-${current.page?.updatedAt ?? 'new'}-${
          current.key === 'FAQ' ? faq.map((q) => q.updatedAt).join() : ''
        }`}
        pageKey={current.key}
        page={current.page}
        faqItems={current.key === 'FAQ' ? faq : []}
        justSaved={justSaved}
        onSaved={() => {
          setJustSaved(true);
          revalidator.revalidate();
        }}
        onDirtyChange={setDirty}
      />
    </div>
  );
}
