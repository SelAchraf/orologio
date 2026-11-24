import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { useT } from '@/lib/i18n';
import { looksLikeBarcode } from '@/lib/barcode';
import type { Variant } from '@/types/catalog';
import type { AdminVariant } from '@/types/admin';
import { Checkbox, Input, Label } from '@/components/ui/Field';
import { fieldA11y, type FieldErrors } from './fieldErrors';
import { FieldError, FieldHint } from './FieldError';
import { BarcodeField } from './BarcodeField';

/**
 * Variant inputs shared by the new-product form, the add-variant form and each variant row.
 * `form` attaches the inputs to a form rendered elsewhere on the page; `errors` shows inline
 * messages keyed by input id. With `live` (an existing variant) barcodes are saved at once;
 * otherwise they are sent with the form (D-043).
 */
export function VariantFields({
  prefix,
  variant,
  withStock,
  form,
  errors,
  live,
}: {
  prefix: string;
  variant?: Variant | AdminVariant;
  withStock?: boolean;
  form?: string;
  errors?: FieldErrors;
  live?: { productId: string; onChanged: () => void };
}) {
  const t = useT();
  const id = (name: string) => `${prefix}-${name}`;
  const [priceIsBarcode, setPriceIsBarcode] = useState(false);
  const priceErrors: FieldErrors | undefined = priceIsBarcode
    ? { ...errors, [id('price')]: t('adminCatalog', 'priceLooksLikeBarcode') }
    : errors;

  // A scanner ends with Enter: in the SKU field it moves on instead of submitting the form.
  function skuKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    document.getElementById(id('nameFr'))?.focus();
  }

  // A barcode scanned into the price field blocks saving (custom validity) until it is fixed.
  function checkPrice(e: FormEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const barcode = looksLikeBarcode(input.value);
    input.setCustomValidity(barcode ? t('adminCatalog', 'priceLooksLikeBarcode') : '');
    setPriceIsBarcode(barcode);
  }

  return (
    <>
      <div>
        <Label htmlFor={id('sku')} required>
          {t('adminCatalog', 'sku')}
        </Label>
        <Input
          id={id('sku')}
          form={form}
          name="sku"
          dir="ltr"
          defaultValue={variant?.sku ?? ''}
          placeholder={t('adminCatalog', 'skuPlaceholder')}
          required
          maxLength={64}
          pattern="[A-Za-z0-9._\-]+"
          onKeyDown={skuKeyDown}
          {...fieldA11y(errors, id('sku'))}
        />
        <FieldError errors={errors} id={id('sku')} />
      </div>
      <div>
        <Label htmlFor={id('nameFr')} required>
          {t('adminCatalog', 'variantNameFr')}
        </Label>
        <Input
          id={id('nameFr')}
          form={form}
          name="variantNameFr"
          defaultValue={variant?.nameFr ?? ''}
          placeholder={t('adminCatalog', 'variantNameFrPlaceholder')}
          required
          maxLength={160}
          {...fieldA11y(errors, id('nameFr'))}
        />
        <FieldError errors={errors} id={id('nameFr')} />
      </div>
      <div>
        <Label htmlFor={id('nameAr')} required>
          {t('adminCatalog', 'variantNameAr')}
        </Label>
        <Input
          id={id('nameAr')}
          form={form}
          name="variantNameAr"
          dir="rtl"
          defaultValue={variant?.nameAr ?? ''}
          placeholder={t('adminCatalog', 'variantNameArPlaceholder')}
          required
          maxLength={160}
          {...fieldA11y(errors, id('nameAr'))}
        />
        <FieldError errors={errors} id={id('nameAr')} />
      </div>
      <div>
        <Label htmlFor={id('price')} required>
          {t('adminCatalog', 'price')}
        </Label>
        <Input
          id={id('price')}
          form={form}
          name="price"
          inputMode="decimal"
          dir="ltr"
          defaultValue={variant?.price ?? ''}
          placeholder={t('adminCatalog', 'pricePlaceholder')}
          required
          onInput={checkPrice}
          {...fieldA11y(priceErrors, id('price'), form ? id('price-hint') : undefined)}
        />
        {form && <FieldHint id={id('price-hint')}>{t('adminCatalog', 'priceHint')}</FieldHint>}
        <FieldError errors={priceErrors} id={id('price')} />
      </div>
      {withStock && (
        <div>
          <Label htmlFor={id('stock')} required>
            {t('adminCatalog', 'initialStock')}
          </Label>
          <Input
            id={id('stock')}
            form={form}
            name="stockQuantity"
            type="number"
            min={0}
            max={1000000}
            step={1}
            dir="ltr"
            defaultValue={0}
            required
            {...fieldA11y(errors, id('stock'))}
          />
          <FieldError errors={errors} id={id('stock')} />
        </div>
      )}
      <div>
        <Label htmlFor={id('sort')} required>
          {t('adminCatalog', 'sortOrder')}
        </Label>
        <Input
          id={id('sort')}
          form={form}
          name="sortOrder"
          type="number"
          min={0}
          max={10000}
          step={1}
          dir="ltr"
          defaultValue={variant?.sortOrder ?? 0}
          required
          {...fieldA11y(errors, id('sort'))}
        />
        <FieldError errors={errors} id={id('sort')} />
      </div>
      <div className="self-end pb-2">
        <Checkbox
          id={id('active')}
          form={form}
          name="isActive"
          label={t('adminCatalog', 'active')}
          defaultChecked={variant?.isActive ?? true}
        />
      </div>
      <BarcodeField
        prefix={prefix}
        form={form}
        live={
          live && variant
            ? {
                productId: live.productId,
                variantId: variant.id,
                barcodes: 'barcodes' in variant ? variant.barcodes : [],
                onChanged: live.onChanged,
              }
            : undefined
        }
      />
    </>
  );
}
