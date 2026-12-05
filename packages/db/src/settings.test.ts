import { sql } from 'drizzle-orm';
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
      language: null,
    });
    setSetting(db, 'myUpiId', null);
    expect(getSettings(db).myUpiId).toBeNull();
  });

  it('ignores values it cannot trust instead of failing to open', () => {
    const { db } = setup();
    db.run(sql`insert into device_kv (key, value) values ('setting.paidLeaves', 'not json')`);
    db.run(sql`insert into device_kv (key, value) values ('setting.currency', '"XYZ"')`);
    db.run(sql`insert into device_kv (key, value) values ('setting.appearance', '"dark"')`);
    expect(getSettings(db)).toEqual({ ...DEFAULT_SETTINGS, appearance: 'dark' });
  });
});
