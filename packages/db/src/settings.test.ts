import { describe, expect, it } from 'vitest';

import { DEFAULT_SETTINGS, getSettings, setSetting } from './settings';
import { setup } from './test/fixtures';

describe('settings', () => {
  it('starts from defaults, stores, overwrites and clears', () => {
    const { db } = setup();
    expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
    setSetting(db, 'myUpiId', 'me@okaxis');
    setSetting(db, 'paidLeaves', 4);
    setSetting(db, 'paidLeaves', 3);
    expect(getSettings(db)).toEqual({
      myName: null,
      myUpiId: 'me@okaxis',
      paidLeaves: 3,
      currency: 'INR',
      appearance: 'system',
    });
    setSetting(db, 'myUpiId', null);
    expect(getSettings(db).myUpiId).toBeNull();
  });
});
