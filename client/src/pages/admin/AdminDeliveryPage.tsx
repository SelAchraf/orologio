import { useState, type FormEvent } from 'react';
import { useLoaderData, useRevalidator } from 'react-router';
import { pick, useLocale, useT, type Locale } from '@/lib/i18n';
import { formatPrice, MONEY_PATTERN } from '@/lib/format';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteDeliveryRate, upsertDeliveryRate } from '@/services/admin';
import type { AdminWilaya } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input, Label, RequiredLegend, Select } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';
import { useAction } from '@/features/admin/useAction';

export interface AdminDeliveryData {
  wilayas: AdminWilaya[];
}

interface RateDraft {
  homeFee: string;
  stopDeskFee: string;
  isActive: boolean;
}

const emptyDraft: RateDraft = { homeFee: '', stopDeskFee: '', isActive: true };

function wilayaLabel(w: AdminWilaya, locale: Locale) {
  return `${String(w.code).padStart(2, '0')} — ${pick(w, 'name', locale)}`;
}

/** Same amount, ignoring formatting ("600" vs "600.00"); empty only equals empty. */
function sameAmount(a: string, b: string | null | undefined) {
  const x = a.trim();
  const y = (b ?? '').trim();
  if (!x || !y) return x === y;
  return Number(x) === Number(y);
}

function validDraft(d: RateDraft) {
  const home = d.homeFee.trim();
  const stop = d.stopDeskFee.trim();
  return MONEY_PATTERN.test(home) && (!stop || MONEY_PATTERN.test(stop));
}

function toInput(d: RateDraft) {
  return {
    homeFee: d.homeFee.trim(),
    stopDeskFee: d.stopDeskFee.trim() || null,
    isActive: d.isActive,
  };
}

function StatusDot({ active }: { active: boolean }) {
  const t = useT();
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className={`size-2 rounded-full ${active ? 'bg-success' : 'bg-muted'}`}
        aria-hidden="true"
      />
      {t('adminDelivery', active ? 'active' : 'inactive')}
    </span>
  );
}

export function AdminDeliveryPage() {
  const { wilayas } = useLoaderData() as AdminDeliveryData;
  const revalidator = useRevalidator();
  const { locale } = useLocale();
  const t = useT();
  usePageMeta(t('adminDelivery', 'title'));
  const { msg, setMsg, busy, run } = useAction();

  const configured = wilayas.filter((w) => w.rate);
  const available = wilayas.filter((w) => !w.rate);

  // Add panel
  const [adding, setAdding] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newDraft, setNewDraft] = useState<RateDraft>(emptyDraft);

  // Inline edit: one row at a time
  const [editing, setEditing] = useState<number | null>(null);
  const [draft, setDraft] = useState<RateDraft>(emptyDraft);
  const editedRate = configured.find((w) => w.code === editing)?.rate ?? null;
  const dirty =
    editedRate !== null &&
    (!sameAmount(draft.homeFee, editedRate.homeFee) ||
      !sameAmount(draft.stopDeskFee, editedRate.stopDeskFee) ||
      draft.isActive !== editedRate.isActive);

  function openAdd() {
    setEditing(null);
    setNewCode('');
    setNewDraft(emptyDraft);
    setMsg(null);
    setAdding(true);
  }

  function startEdit(w: AdminWilaya) {
    if (!w.rate) return;
    setAdding(false);
    setMsg(null);
    setDraft({
      homeFee: w.rate.homeFee,
      stopDeskFee: w.rate.stopDeskFee ?? '',
      isActive: w.rate.isActive,
    });
    setEditing(w.code);
  }

  async function submitAdd(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!newCode) return;
    if (!validDraft(newDraft)) {
      setMsg({ kind: 'error', text: t('adminDelivery', 'rowError') });
      return;
    }
    const ok = await run(() => upsertDeliveryRate(Number(newCode), toInput(newDraft)), {
      success: t('adminDelivery', 'added'),
      error: t('admin', 'saveError'),
    });
    if (ok) {
      setAdding(false);
      revalidator.revalidate();
    }
  }

  async function submitEdit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (editing === null || !dirty) return;
    if (!validDraft(draft)) {
      setMsg({ kind: 'error', text: t('adminDelivery', 'rowError') });
      return;
    }
    const ok = await run(() => upsertDeliveryRate(editing, toInput(draft)), {
      success: t('admin', 'saved'),
      error: t('admin', 'saveError'),
    });
    if (ok) {
      setEditing(null);
      revalidator.revalidate();
    }
  }

  async function remove(w: AdminWilaya) {
    if (!window.confirm(t('adminDelivery', 'confirmDelete', { wilaya: wilayaLabel(w, locale) }))) {
      return;
    }
    const ok = await run(() => deleteDeliveryRate(w.code), {
      success: t('adminDelivery', 'removed'),
      error: t('admin', 'saveError'),
    });
    if (ok) {
      if (editing === w.code) setEditing(null);
      revalidator.revalidate();
    }
  }

  const canAdd = Boolean(newCode) && newDraft.homeFee.trim() !== '';
  const editFormId = 'delivery-edit-form';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-display-3 text-forest">{t('adminDelivery', 'title')}</h1>
        <Button type="button" onClick={openAdd} disabled={adding || available.length === 0}>
          {t('adminDelivery', 'add')}
        </Button>
      </div>

      <p className="max-w-3xl text-sm text-muted">{t('adminDelivery', 'hint')}</p>

      {msg && <Notice kind={msg.kind}>{msg.text}</Notice>}

      {adding && (
        <form
          onSubmit={submitAdd}
          className="grid gap-3 border border-line bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
          aria-label={t('adminDelivery', 'add')}
        >
          <RequiredLegend className="sm:col-span-2 lg:col-span-6" />
          <div className="lg:col-span-2">
            <Label htmlFor="new-wilaya" required>
              {t('adminDelivery', 'wilaya')}
            </Label>
            <Select
              id="new-wilaya"
              value={newCode}
              onChange={(e) => setNewCode(e.target.value)}
              required
              autoFocus
            >
              <option value="">{t('adminDelivery', 'chooseWilaya')}</option>
              {available.map((w) => (
                <option key={w.code} value={w.code}>
                  {wilayaLabel(w, locale)}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="new-home" required>
              {t('adminDelivery', 'homeFee')}
            </Label>
            <Input
              id="new-home"
              inputMode="decimal"
              dir="ltr"
              value={newDraft.homeFee}
              onChange={(e) => setNewDraft({ ...newDraft, homeFee: e.target.value })}
              required
            />
          </div>
          <div>
            <Label htmlFor="new-stop">{t('adminDelivery', 'stopDeskFee')}</Label>
            <Input
              id="new-stop"
              inputMode="decimal"
              dir="ltr"
              value={newDraft.stopDeskFee}
              onChange={(e) => setNewDraft({ ...newDraft, stopDeskFee: e.target.value })}
            />
          </div>
          <div className="flex items-end">
            <Checkbox
              id="new-active"
              label={t('adminDelivery', 'active')}
              checked={newDraft.isActive}
              onChange={(e) => setNewDraft({ ...newDraft, isActive: e.target.checked })}
            />
          </div>
          <div className="flex items-end gap-2">
            <Button type="submit" loading={busy} disabled={!canAdd}>
              {t('adminDelivery', 'addSubmit')}
            </Button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className="px-2 py-3 text-sm underline-offset-4 hover:underline"
            >
              {t('admin', 'cancel')}
            </button>
          </div>
        </form>
      )}

      <p className="text-sm text-muted" aria-live="polite">
        {t('adminDelivery', 'configured', { count: configured.length, total: wilayas.length })}
      </p>

      {configured.length === 0 ? (
        <p className="border border-dashed border-line p-8 text-center text-muted">
          {t('adminDelivery', 'empty')}
        </p>
      ) : (
        <div className="overflow-x-auto border border-line bg-white">
          <form id={editFormId} onSubmit={submitEdit} />
          <table className="w-full text-sm">
            <thead className="text-xs tracking-wider text-muted uppercase">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start">{t('adminDelivery', 'wilaya')}</th>
                <th className="px-4 py-3 text-end">{t('adminDelivery', 'home')}</th>
                <th className="px-4 py-3 text-end">{t('adminDelivery', 'stopDesk')}</th>
                <th className="px-4 py-3 text-start">{t('adminDelivery', 'status')}</th>
                <th className="relative px-4 py-3">
                  <span className="sr-only">{t('admin', 'actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {configured.map((w) => {
                const rate = w.rate!;
                const id = `w${w.code}`;
                if (editing === w.code) {
                  return (
                    <tr key={w.code} className="bg-ivory">
                      <td className="px-4 py-3 font-medium">{wilayaLabel(w, locale)}</td>
                      <td className="px-4 py-3">
                        <label htmlFor={`${id}-home`} className="sr-only">
                          {t('adminDelivery', 'homeFee')}
                        </label>
                        <Input
                          id={`${id}-home`}
                          form={editFormId}
                          inputMode="decimal"
                          dir="ltr"
                          value={draft.homeFee}
                          onChange={(e) => setDraft({ ...draft, homeFee: e.target.value })}
                          required
                          autoFocus
                          className="ms-auto w-32 text-end"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <label htmlFor={`${id}-stop`} className="sr-only">
                          {t('adminDelivery', 'stopDeskFee')}
                        </label>
                        <Input
                          id={`${id}-stop`}
                          form={editFormId}
                          inputMode="decimal"
                          dir="ltr"
                          value={draft.stopDeskFee}
                          onChange={(e) => setDraft({ ...draft, stopDeskFee: e.target.value })}
                          className="ms-auto w-32 text-end"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Checkbox
                          id={`${id}-active`}
                          form={editFormId}
                          label={t('adminDelivery', 'active')}
                          checked={draft.isActive}
                          onChange={(e) => setDraft({ ...draft, isActive: e.target.checked })}
                        />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-4">
                          <Button
                            type="submit"
                            form={editFormId}
                            variant="secondary"
                            loading={busy}
                            disabled={!dirty}
                            className="px-4 py-2"
                          >
                            {t('adminDelivery', 'save')}
                          </Button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            className="text-muted underline-offset-4 hover:underline"
                          >
                            {t('admin', 'cancel')}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                }
                return (
                  <tr key={w.code} className="hover:bg-ivory">
                    <td className="px-4 py-3 font-medium">{wilayaLabel(w, locale)}</td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {formatPrice(rate.homeFee, locale)}
                    </td>
                    <td className="px-4 py-3 text-end tabular-nums">
                      {rate.stopDeskFee === null
                        ? t('admin', 'none')
                        : formatPrice(rate.stopDeskFee, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusDot active={rate.isActive} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-4">
                        <button
                          type="button"
                          onClick={() => startEdit(w)}
                          disabled={busy}
                          className="underline underline-offset-4 disabled:opacity-50"
                        >
                          {t('adminDelivery', 'edit')}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(w)}
                          disabled={busy}
                          className="text-muted hover:text-danger disabled:opacity-50"
                        >
                          {t('adminDelivery', 'delete')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
