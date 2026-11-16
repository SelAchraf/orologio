import { useState, type FormEvent } from 'react';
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
  return (
    <form
      onSubmit={save}
      className="grid items-center gap-3 border-b border-line py-3 sm:grid-cols-12"
    >
      <div className="sm:col-span-3">
        <span className="font-medium">
          {String(wilaya.code).padStart(2, '0')} — {pick(wilaya, 'name', locale)}
        </span>
        {!rate && (
          <span className="block text-xs text-muted">{t('adminDelivery', 'notConfigured')}</span>
        )}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-home`} className="sr-only">
          {t('adminDelivery', 'homeFee')}
        </label>
        <Input
          id={`${id}-home`}
          name="homeFee"
          inputMode="decimal"
          dir="ltr"
          defaultValue={rate?.homeFee ?? ''}
          required
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${id}-stop`} className="sr-only">
          {t('adminDelivery', 'stopDeskFee')}
        </label>
        <Input
          id={`${id}-stop`}
          name="stopDeskFee"
          inputMode="decimal"
          dir="ltr"
          defaultValue={rate?.stopDeskFee ?? ''}
        />
      </div>
      <div className="sm:col-span-2">
        <Checkbox
          id={`${id}-active`}
          name="isActive"
          label={t('adminDelivery', 'active')}
          defaultChecked={rate ? rate.isActive : true}
        />
      </div>
      <div className="flex gap-2 sm:col-span-3 sm:justify-end">
        <Button type="submit" variant="secondary" loading={busy} className="px-4 py-2">
          {t('adminDelivery', 'save')}
        </Button>
        {rate && (
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="text-sm text-muted hover:text-danger"
          >
            {t('adminDelivery', 'delete')}
          </button>
        )}
      </div>
      {msg && (
        <div className="sm:col-span-12">
          <Notice kind={msg.kind}>{msg.text}</Notice>
        </div>
      )}
    </form>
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
      <h1 className="font-display text-3xl text-forest sm:text-4xl">
        {t('adminDelivery', 'title')}
      </h1>
      <p className="max-w-3xl text-sm text-muted">{t('adminDelivery', 'hint')}</p>
      <p className="text-sm" aria-live="polite">
        {t('adminDelivery', 'configured', { count: configured, total: wilayas.length })}
      </p>
      <div className="border border-line bg-white px-4">
        <div className="hidden gap-3 border-b border-line py-2 text-xs tracking-wider text-muted uppercase sm:grid sm:grid-cols-12">
          <span className="sm:col-span-3">{t('adminDelivery', 'wilaya')}</span>
          <span className="sm:col-span-2">{t('adminDelivery', 'homeFee')}</span>
          <span className="sm:col-span-2">{t('adminDelivery', 'stopDeskFee')}</span>
          <span className="sm:col-span-2">{t('adminDelivery', 'active')}</span>
        </div>
        {wilayas.map((w) => (
          <RateRow
            key={`${w.code}-${w.rate?.updatedAt ?? 'none'}`}
            wilaya={w}
            onChanged={() => revalidator.revalidate()}
          />
        ))}
      </div>
    </div>
  );
}
