import { useT } from '@/lib/i18n';
import type { Variant } from '@/types/catalog';
import { Checkbox, Input, Label } from '@/components/ui/Field';

/** Variant inputs shared by the new-product form, the add-variant form and each variant row. */
export function VariantFields({
  prefix,
  variant,
  withStock,
}: {
  prefix: string;
  variant?: Variant;
  withStock?: boolean;
}) {
  const t = useT();
  return (
    <>
      <div>
        <Label htmlFor={`${prefix}-sku`}>{t('adminCatalog', 'sku')}</Label>
        <Input
          id={`${prefix}-sku`}
          name="sku"
          dir="ltr"
          defaultValue={variant?.sku ?? ''}
          required
          maxLength={64}
          pattern="[A-Za-z0-9._\-]+"
        />
      </div>
      <div>
        <Label htmlFor={`${prefix}-nameFr`}>{t('adminCatalog', 'variantNameFr')}</Label>
        <Input
          id={`${prefix}-nameFr`}
          name="variantNameFr"
          defaultValue={variant?.nameFr ?? ''}
          required
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor={`${prefix}-nameAr`}>{t('adminCatalog', 'variantNameAr')}</Label>
        <Input
          id={`${prefix}-nameAr`}
          name="variantNameAr"
          dir="rtl"
          defaultValue={variant?.nameAr ?? ''}
          required
          maxLength={160}
        />
      </div>
      <div>
        <Label htmlFor={`${prefix}-price`}>{t('adminCatalog', 'price')}</Label>
        <Input
          id={`${prefix}-price`}
          name="price"
          inputMode="decimal"
          dir="ltr"
          defaultValue={variant?.price ?? ''}
          required
        />
      </div>
      {withStock && (
        <div>
          <Label htmlFor={`${prefix}-stock`}>{t('adminCatalog', 'initialStock')}</Label>
          <Input
            id={`${prefix}-stock`}
            name="stockQuantity"
            type="number"
            min={0}
            max={1000000}
            step={1}
            dir="ltr"
            defaultValue={0}
            required
          />
        </div>
      )}
      <div>
        <Label htmlFor={`${prefix}-sort`}>{t('adminCatalog', 'sortOrder')}</Label>
        <Input
          id={`${prefix}-sort`}
          name="sortOrder"
          type="number"
          min={0}
          max={10000}
          step={1}
          dir="ltr"
          defaultValue={variant?.sortOrder ?? 0}
          required
        />
      </div>
      <div className="self-end pb-2">
        <Checkbox
          id={`${prefix}-active`}
          name="isActive"
          label={t('adminCatalog', 'active')}
          defaultChecked={variant?.isActive ?? true}
        />
      </div>
    </>
  );
}
