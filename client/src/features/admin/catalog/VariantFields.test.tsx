// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nProvider } from '@/lib/i18n/provider';
import { VariantFields } from './VariantFields';
import { readVariant } from './form';

afterEach(cleanup);

/** The add-variant form: VariantFields inside a plain form with a submit button. */
function renderForm() {
  const onSubmit = vi.fn((e: SubmitEvent | React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    return readVariant(new FormData(e.currentTarget as HTMLFormElement));
  });
  render(
    <I18nProvider locale="fr">
      <form onSubmit={onSubmit} aria-label="variant">
        <VariantFields prefix="v-new" withStock />
        <button type="submit">Save</button>
      </form>
    </I18nProvider>,
  );
  return onSubmit;
}

describe('VariantFields (D-043)', () => {
  it('Enter in the SKU field moves to the next field and never submits', async () => {
    const user = userEvent.setup();
    const onSubmit = renderForm();
    const sku = screen.getByLabelText(/SKU/);
    await user.click(sku);
    await user.keyboard('ORO-1042{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.getElementById('v-new-nameFr'));
  });

  it('turns two scans into two chips sent as barcodes, without submitting', async () => {
    const user = userEvent.setup();
    const onSubmit = renderForm();
    const field = screen.getByLabelText('Codes-barres');
    await user.click(field);
    await user.keyboard('4006381333931{Enter}');
    // A QWERTY scanner on an AZERTY PC, then the same code again (ignored).
    await user.keyboard(`à"-àààéç&'(é{Enter}`);
    await user.keyboard('4006381333931{Enter}');
    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(field);
    expect((field as HTMLInputElement).value).toBe('');
    expect(screen.getByText('4006381333931')).toBeTruthy();
    expect(screen.getByText('0036000291452')).toBeTruthy();
    expect(screen.getByText('Ce code est déjà dans la liste.')).toBeTruthy();

    // Each chip has a labelled remove button.
    expect(
      screen.getByRole('button', { name: 'Retirer le code-barres 4006381333931' }),
    ).toBeTruthy();

    const form = screen.getByRole('form', { name: 'variant' }) as HTMLFormElement;
    expect(new FormData(form).getAll('barcodes')).toEqual(['4006381333931', '0036000291452']);
  });

  it('shows an inline error for an invalid code and adds nothing', async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByLabelText('Codes-barres'));
    await user.keyboard('4006381333932{Enter}');
    expect(screen.getByText(/chiffre de contrôle incorrect/)).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Codes-barres' })).toBeNull();
  });

  it('refuses a price that looks like a barcode and blocks saving', async () => {
    const user = userEvent.setup();
    const onSubmit = renderForm();
    const price = screen.getByLabelText(/Prix/) as HTMLInputElement;
    await user.type(price, '4006381333931');
    expect(screen.getByText('Ceci ressemble à un code-barres')).toBeTruthy();
    expect(price.validity.valid).toBe(false);
    expect(price.getAttribute('aria-invalid')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await user.clear(price);
    await user.type(price, '24500');
    expect(screen.queryByText('Ceci ressemble à un code-barres')).toBeNull();
    expect(price.validity.customError).toBe(false);
  });
});
