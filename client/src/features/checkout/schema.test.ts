import { describe, expect, it } from 'vitest';
import { validateCheckout } from './schema';

const communes = new Set([5501, 5502]);
const home = {
  fullName: 'Amine Test',
  phone: '0551234567',
  wilayaCode: '55',
  deliveryType: 'HOME',
  communeCode: '5501',
  address: 'Cité 200 logements, bât. B',
};

describe('checkout validation (D-051)', () => {
  it('accepts a home delivery with a listed commune and an address', () => {
    const { values, errors } = validateCheckout(home, communes);
    expect(errors).toEqual({});
    expect(values).toMatchObject({
      communeCode: 5501,
      deliveryType: 'HOME',
      address: home.address,
    });
  });

  it('makes the address optional for home delivery; a blank one is no address', () => {
    const { address: _address, ...noAddress } = home;
    for (const raw of [{ ...home, address: '  ' }, noAddress]) {
      const { values, errors } = validateCheckout(raw, communes);
      expect(errors).toEqual({});
      expect(values?.deliveryType).toBe('HOME');
      expect(values && 'address' in values ? values.address : undefined).toBeUndefined();
    }
  });

  it('reports every field error in one pass', () => {
    const { values, errors } = validateCheckout(
      { ...home, fullName: '', communeCode: '' },
      communes,
    );
    expect(values).toBeNull();
    expect(errors).toMatchObject({ fullName: 'nameRequired', communeCode: 'communeRequired' });
  });

  it('needs no address for stop desk and never returns one', () => {
    const noAddress = { ...home, deliveryType: 'STOP_DESK', address: null };
    const { values, errors } = validateCheckout(noAddress, communes);
    expect(errors).toEqual({});
    expect(values).not.toHaveProperty('address');
    const stale = validateCheckout({ ...home, deliveryType: 'STOP_DESK' }, communes).values;
    expect(stale).not.toHaveProperty('address');
  });

  it('refuses a missing commune or one outside the chosen wilaya', () => {
    expect(validateCheckout({ ...home, communeCode: '' }, communes).errors.communeCode).toBe(
      'communeRequired',
    );
    const other = validateCheckout({ ...home, communeCode: '101' }, communes);
    expect(other.values).toBeNull();
    expect(other.errors.communeCode).toBe('communeRequired');
  });
});
