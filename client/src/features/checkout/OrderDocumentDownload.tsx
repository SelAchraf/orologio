import { useCallback, useEffect, useState } from 'react';
import { useRouteLoaderData } from 'react-router';
import { Download } from 'lucide-react';
import { useLocale, useT } from '@/lib/i18n';
import type { LayoutData } from '@/components/layout/SiteLayout';
import { Button } from '@/components/ui/Button';
import { shouldAutoDownloadDocument, type StoredOrder } from './last-order';
import { buildOrderDocument } from './order-document';

/**
 * "Télécharger le bon de commande" (D-049). The PDF downloads by itself the first time the
 * confirmation page shows this order; the button is the fallback for browsers that block
 * automatic downloads and is always available. A failure stays a quiet line under the button.
 */
export function OrderDocumentDownload({ stored }: { stored: StoredOrder }) {
  const { locale, dict } = useLocale();
  const t = useT();
  const settings = (useRouteLoaderData('layout') as LayoutData | undefined)?.settings ?? null;
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const generate = useCallback(async () => {
    const doc = buildOrderDocument(stored, settings, locale, dict);
    // The drawing code is its own chunk: nothing is added to the main bundle (D-047).
    const { createOrderPdf, saveFile } = await import('./order-pdf');
    saveFile(await createOrderPdf(doc), doc.fileName);
  }, [stored, settings, locale, dict]);

  const orderNumber = stored.order.orderNumber;
  useEffect(() => {
    if (!shouldAutoDownloadDocument(orderNumber)) return;
    generate().catch(() => setFailed(true));
    // Once per order: later changes (language switch) never trigger it again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber]);

  async function onClick() {
    setBusy(true);
    setFailed(false);
    try {
      await generate();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-8 flex flex-col items-center gap-2">
      <Button
        type="button"
        variant="secondary"
        className="w-full sm:w-auto"
        loading={busy}
        onClick={onClick}
      >
        {!busy && <Download className="size-4" aria-hidden="true" />}
        {busy ? t('orderDocument', 'preparing') : t('orderDocument', 'download')}
      </Button>
      <p className="min-h-5 text-sm text-danger" role="status">
        {failed ? t('orderDocument', 'error') : ''}
      </p>
    </div>
  );
}
