import { useRef, useState, type FormEvent } from 'react';
import { useFormDirty } from '@/features/admin/useFormDirty';
import { useLoaderData, useRevalidator } from 'react-router';
import { pick, useLocale, useT } from '@/lib/i18n';
import { MONEY_PATTERN } from '@/lib/format';
import { usePageMeta } from '@/hooks/usePageMeta';
import { deleteDeliveryRate, upsertDeliveryRate } from '@/services/admin';
import type { AdminWilaya } from '@/types/admin';
import { Button } from '@/components/ui/Button';
import { Checkbox, Input } from '@/components/ui/Field';
import { Notice } from '@/components/admin/Notice';

export interface AdminDeliveryData {
  wilayas: AdminWilaya[];
}

function RateRow({ wilaya, onChanged }: { wilaya: AdminWilaya; onChanged: () => void }) {
  const { locale } = useLocale();
  const t = useT();
  const [msg, setMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const rate = wilaya.rate;
  // Remounted after each save (keyed by updatedAt), so the starting point is the saved rate.
  const formRef = useRef<HTMLFormElement>(null);
  const { dirty } = useFormDirty(formRef);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const homeFee = String(form.get('homeFee') ?? '').trim();
    const stopDesk = String(form.get('stopDeskFee') ?? '').trim();
    if (!MONEY_PATTERN.test(homeFee) || (stopDesk && !MONEY_PATTERN.test(stopDesk))) {
      setMsg({ kind: 'error', text: t('adminDelivery', 'rowError') });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await upsertDeliveryRate(wilaya.code, {
        homeFee,
        stopDeskFee: stopDesk || null,
        isActive: form.get('isActive') === 'on',
      });
      setMsg({ kind: 'success', text: t('admin', 'saved') });
      onChanged();
    } catch {
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    try {
      await deleteDeliveryRate(wilaya.code);
      onChanged();
    } catch {
      setMsg({ kind: 'error', text: t('admin', 'saveError') });
    } finally {
      setBusy(false);
    }
  }

  const id = `w${wilaya.code}`;
  const formId = `${id}-form`;
  return (
    <>
      <tr className="hover:bg-ivory">
        <td className="px-4 py-3">
          <span className="font-medium">
            {String(wilaya.code).padStart(2, '0')} — {pick(wilaya, 'name', locale)}
          </span>
          {!rate && (
            <span className="block text-xs text-muted">{t('adminDelivery', 'notConfigured')}</span>
          )}
        </td>
        <td className="px-4 py-3">
          <label htmlFor={`${id}-home`} className="sr-only">
            {t('adminDelivery', 'homeFee')}
          </label>
          <Input
            id={`${id}-home`}
            form={formId}
            name="homeFee"
            inputMode="decimal"
            dir="ltr"
            defaultValue={rate?.homeFee ?? ''}
            required
            className="w-32"
          />
        </td>
        <td className="px-4 py-3">
          <label htmlFor={`${id}-stop`} className="sr-only">
            {t('adminDelivery', 'stopDeskFee')}
          </label>
          <Input
            id={`${id}-stop`}
            form={formId}
            name="stopDeskFee"
            inputMode="decimal"
            dir="ltr"
            defaultValue={rate?.stopDeskFee ?? ''}
            className="w-32"
          />
        </td>
        <td className="px-4 py-3">
          <Checkbox
            id={`${id}-active`}
            form={formId}
            name="isActive"
            label={t('adminDelivery', 'active')}
            defaultChecked={rate ? rate.isActive : true}
          />
        </td>
        <td className="px-4 py-3">
          <form
            ref={formRef}
            id={formId}
            onSubmit={save}
            className="flex items-center justify-end gap-4"
          >
            <Button
              type="submit"
              variant="secondary"
              loading={busy}
              disabled={Boolean(rate) && !dirty}
              className="px-4 py-2"
            >
              {t('adminDelivery', 'save')}
            </Button>
            {rate && (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="whitespace-nowrap text-muted hover:text-danger disabled:opacity-50"
              >
                {t('adminDelivery', 'delete')}
              </button>
            )}
          </form>
        </td>
      </tr>
      {msg && (
        <tr>
          <td colSpan={5} className="px-4 pb-3">
            <Notice kind={msg.kind}>{msg.text}</Notice>
          </td>
        </tr>
      )}
    </>
  );
}

export function AdminDeliveryPage() {
  const { wilayas } = useLoaderData() as AdminDeliveryData;
  const revalidator = useRevalidator();
  const t = useT();
  usePageMeta(t('adminDelivery', 'title'));
  const configured = wilayas.filter((w) => w.rate).length;

  return (
    <div className="space-y-6">
      <h1 className="font-display text-display-3 text-forest">{t('adminDelivery', 'title')}</h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminDelivery', 'hint')}</p>
      <p className="text-sm" aria-live="polite">
        {t('adminDelivery', 'configured', { count: configured, total: wilayas.length })}
      </p>
      <div className="overflow-x-auto border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="text-xs tracking-wider text-muted uppercase">
            <tr className="border-b border-line">
              <th className="px-4 py-3 text-start">{t('adminDelivery', 'wilaya')}</th>
              <th className="px-4 py-3 text-start">{t('adminDelivery', 'homeFee')}</th>
              <th className="px-4 py-3 text-start">{t('adminDelivery', 'stopDeskFee')}</th>
              <th className="px-4 py-3 text-start">{t('adminDelivery', 'active')}</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {wilayas.map((w) => (
              <RateRow
                key={`${w.code}-${w.rate?.updatedAt ?? 'none'}`}
                wilaya={w}
                onChanged={() => revalidator.revalidate()}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
