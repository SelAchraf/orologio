import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app.js';

describe('public settings', () => {
  it('returns public store settings without secrets or ids', async () => {
    const res = await request(createApp()).get('/api/v1/settings');
    expect(res.status).toBe(200);
    expect(res.body.settings).toMatchObject({ storeNameFr: 'OROLOGIO', storeNameAr: 'OROLOGIO' });
    expect(res.body.settings.id).toBeUndefined();
    expect(Object.keys(res.body.settings)).toEqual(
      expect.arrayContaining([
        'whatsappNumber',
        'contactPhone',
        'contactEmail',
        'addressAr',
        'addressFr',
      ]),
    );
  });
});
