import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { Checkbox, Input, Label, Textarea } from '@/components/ui/Field';
import { FAQ_LIMITS, newRow, type FaqErrors, type FaqField, type FaqRow } from './faqDraft';

const iconButton =
  'flex size-10 shrink-0 items-center justify-center text-forest transition-colors hover:bg-ivory disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent';

/**
 * The FAQ questions on the Pages screen (D-037): one collapsible row per question with the FR
 * question, its status and actions (move, delete); expanded, the FR and AR fields side by side.
 * Controlled: nothing is sent from here, the page's Save button sends the list.
 */
export function FaqEditor({
  rows,
  onChange,
  errors,
  disabled,
}: {
  rows: FaqRow[];
  onChange: (rows: FaqRow[]) => void;
  errors: FaqErrors;
  disabled: boolean;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  // Rows with an error open by themselves so the message is visible.
  const isOpen = (key: string) => expanded.has(key) || Boolean(errors[key]);
  const full = rows.length >= FAQ_LIMITS.items;

  const update = (key: string, patch: Partial<FaqRow>) =>
    onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  function toggle(key: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function move(index: number, to: number) {
    if (to < 0 || to >= rows.length) return;
    const next = [...rows];
    const [row] = next.splice(index, 1);
    next.splice(to, 0, row!);
    onChange(next);
  }

  function remove(row: FaqRow) {
    if (!window.confirm(t('adminPages', 'confirmDeleteQuestion'))) return;
    onChange(rows.filter((r) => r.key !== row.key));
  }

  function add() {
    const row = newRow();
    onChange([...rows, row]);
    setExpanded((prev) => new Set(prev).add(row.key));
  }

  const field = (row: FaqRow, name: FaqField, multiline: boolean) => {
    const id = `faq-${row.key}-${name}`;
    const error = errors[row.key]?.[name];
    const rtl = name.endsWith('Ar');
    const props = {
      id,
      value: row[name],
      dir: rtl ? 'rtl' : undefined,
      disabled,
      maxLength: multiline ? FAQ_LIMITS.answer : FAQ_LIMITS.question,
      'aria-invalid': error ? true : undefined,
      'aria-describedby': error ? `${id}-error` : undefined,
      onChange: (e: { currentTarget: { value: string } }) =>
        update(row.key, { [name]: e.currentTarget.value }),
    };
    return (
      <div>
        <Label htmlFor={id} required={row.isPublished}>
          {t('adminPages', name)}
        </Label>
        {multiline ? <Textarea rows={6} {...props} /> : <Input {...props} />}
        {error && (
          <p id={`${id}-error`} className="mt-1 text-xs text-danger">
            {t('adminPages', error)}
          </p>
        )}
      </div>
    );
  };

  return (
    <section className="sm:col-span-2" aria-labelledby="faq-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="faq-title" className="font-display text-2xl text-forest">
          {t('adminPages', 'faqTitle')}
        </h2>
        <span className="text-sm text-muted tabular-nums">
          {rows.length} / {FAQ_LIMITS.items}
        </span>
      </div>
      <p className="mt-1 text-sm text-muted">{t('adminPages', 'faqHint')}</p>

      {rows.length === 0 ? (
        <p className="mt-4 border border-dashed border-line p-6 text-center text-sm text-muted">
          {t('adminPages', 'noQuestions')}
        </p>
      ) : (
        <ol className="mt-4 space-y-2">
          {rows.map((row, index) => {
            const open = isOpen(row.key);
            const n = index + 1;
            const panelId = `faq-${row.key}-panel`;
            const label =
              row.questionFr.trim() || row.questionAr.trim() || t('adminPages', 'newQuestion');
            return (
              <li
                key={row.key}
                className={`border bg-white ${errors[row.key] ? 'border-danger' : 'border-line'}`}
              >
                <div className="flex items-center gap-1 ps-2 pe-1">
                  <button
                    type="button"
                    onClick={() => toggle(row.key)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    aria-label={t('adminPages', 'editQuestion', { n })}
                    className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-start"
                  >
                    <ChevronDown
                      className={`size-4 shrink-0 text-muted transition-transform duration-200 motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                    <span className="text-xs text-muted tabular-nums">{n}.</span>
                    <span className="truncate text-sm font-medium text-charcoal">{label}</span>
                  </button>
                  <span className="hidden items-center gap-2 sm:flex">
                    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-muted">
                      <span
                        className={`size-1.5 rounded-full ${row.isPublished ? 'bg-success' : 'bg-muted'}`}
                        aria-hidden="true"
                      />
                      {t('adminPages', row.isPublished ? 'questionPublished' : 'questionHidden')}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, index - 1)}
                    disabled={disabled || index === 0}
                    aria-label={t('adminPages', 'moveUp', { n })}
                    title={t('adminPages', 'moveUp', { n })}
                  >
                    <ArrowUp className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={iconButton}
                    onClick={() => move(index, index + 1)}
                    disabled={disabled || index === rows.length - 1}
                    aria-label={t('adminPages', 'moveDown', { n })}
                    title={t('adminPages', 'moveDown', { n })}
                  >
                    <ArrowDown className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={`${iconButton} hover:text-danger`}
                    onClick={() => remove(row)}
                    disabled={disabled}
                    aria-label={t('adminPages', 'deleteQuestion', { n })}
                    title={t('adminPages', 'deleteQuestion', { n })}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                  </button>
                </div>
                <div id={panelId} hidden={!open} className="border-t border-line p-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    {field(row, 'questionFr', false)}
                    {field(row, 'questionAr', false)}
                    {field(row, 'answerFr', true)}
                    {field(row, 'answerAr', true)}
                  </div>
                  <Checkbox
                    id={`faq-${row.key}-published`}
                    label={t('adminPages', 'publishQuestion')}
                    checked={row.isPublished}
                    disabled={disabled}
                    onChange={(e) => update(row.key, { isPublished: e.currentTarget.checked })}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}

      <button
        type="button"
        onClick={add}
        disabled={disabled || full}
        className="mt-3 inline-flex min-h-11 items-center gap-2 border border-dashed border-line px-4 text-sm text-forest transition-colors hover:border-forest disabled:cursor-not-allowed disabled:opacity-50"
      >
        <Plus className="size-4" aria-hidden="true" />
        {t('adminPages', 'addQuestion')}
      </button>
      {full && <p className="mt-2 text-xs text-muted">{t('adminPages', 'faqLimit')}</p>}
    </section>
  );
}
