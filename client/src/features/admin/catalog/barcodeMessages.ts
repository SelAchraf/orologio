import { pick, type Locale } from '@/lib/i18n';
import type { BarcodeRejection } from '@/lib/barcode';
import { ApiError } from '@/services/api';
import type { CodeOwner } from '@/types/admin';
import type { useT } from '@/lib/i18n';

type T = ReturnType<typeof useT>;

/** Message for a code refused by normalization (client or server, D-043). */
export function rejectionMessage(reason: BarcodeRejection | string, t: T) {
  if (reason === 'INVALID_CHECK_DIGIT') return t('adminCatalog', 'barcodeInvalidCheck');
  if (reason === 'INVALID_CHARACTERS') return t('adminCatalog', 'barcodeInvalidChars');
  return t('adminCatalog', 'barcodeInvalidLength');
}

function isOwner(details: unknown): details is CodeOwner {
  return (
    typeof details === 'object' &&
    details !== null &&
    typeof (details as CodeOwner).sku === 'string' &&
    typeof (details as CodeOwner).productNameFr === 'string'
  );
}

/**
 * Message for a barcode API error: "Ce code appartient déjà à {sku} — {product}" for a 409 that
 * names the owner, the rejection reason for INVALID_BARCODE; null for anything else.
 */
export function barcodeErrorMessage(err: unknown, t: T, locale: Locale) {
  if (!(err instanceof ApiError)) return null;
  if (err.status === 409 && isOwner(err.details)) {
    return t('adminCatalog', 'barcodeInUse', {
      sku: err.details.sku,
      product: pick(err.details, 'productName', locale),
    });
  }
  if (err.code === 'INVALID_BARCODE') {
    const reason = (err.details as { reason?: string } | undefined)?.reason ?? '';
    return rejectionMessage(reason, t);
  }
  return null;
}
