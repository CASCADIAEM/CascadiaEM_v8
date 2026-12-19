import { describe, expect, it } from 'vitest';
import {
  WA_SEOC_REGIONAL_SEED,
  mergeSeocContactsSeed,
} from '../modules/contacts/seocContactsSeed';

describe('WA State EMD / SEOC Contacts Seed', () => {
  it('contains sanitized official duty desks with zero personal phone numbers or emails', () => {
    expect(WA_SEOC_REGIONAL_SEED.length).toBeGreaterThanOrEqual(5);
    for (const contact of WA_SEOC_REGIONAL_SEED) {
      expect(contact.contactInfo.phoneHome).toBe('');
      expect(contact.contactInfo.phonePersonalCell).toBe('');
      expect(contact.contactInfo.emailPersonal).toBe('');
      expect(contact.contactInfo.phoneWork.length).toBeGreaterThan(0);
    }
  });

  it('merges without duplicating already-imported SEOC contacts', () => {
    const first = mergeSeocContactsSeed([]);
    expect(first.addedCount).toBe(WA_SEOC_REGIONAL_SEED.length);
    expect(first.merged).toHaveLength(WA_SEOC_REGIONAL_SEED.length);

    const second = mergeSeocContactsSeed(first.merged);
    expect(second.addedCount).toBe(0);
    expect(second.merged).toHaveLength(WA_SEOC_REGIONAL_SEED.length);
  });
});
