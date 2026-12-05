import { describe, expect, it } from 'vitest';

import { deleteAllData, exportBackup, readBackup, restoreBackup } from './backup';
import { addLogEntry, deleteItem, liveItems as listItems, undoLogEntry } from './items';
import { runPlanner } from './planner';
import { getSettings, setSetting } from './settings';
import { addFromTemplate, setup } from './test/fixtures';

describe('backup', () => {
  it('round-trips items, people, logs and settings into a fresh phone, then the planner re-books', async () => {
    const a = setup();
    addFromTemplate(a.db, a.ctx, 'dates.alarm', { label: 'Flight', on: '2026-12-20', at: '06:00' });
    addFromTemplate(a.db, a.ctx, 'bills.credit_card', {
      card: 'HDFC',
      firstDue: '2026-12-12',
      amount: 1500000,
    });
    setSetting(a.db, 'myUpiId', 'me@okaxis');
    const file = JSON.parse(
      JSON.stringify(exportBackup(a.db, { spaceId: a.ctx.spaceId, ownerId: a.ctx.ownerId }, a.clock.now)),
    );

    const b = setup();
    addFromTemplate(b.db, b.ctx, 'dates.alarm', { label: 'Old', on: '2026-12-03', at: '07:00' });
    const read = readBackup(file);
    expect(read.ok).toBe(true);
    if (!read.ok) return;
    expect(restoreBackup(b.db, read.value)).toEqual({ items: 2 });
    expect(
      listItems(b.db)
        .map((i) => i.title)
        .sort(),
    ).toEqual(['Flight', 'HDFC bill']);
    expect(getSettings(b.db).myUpiId).toBe('me@okaxis');

    const diff = await runPlanner(b.db, b.alarms, { now: b.clock.now });
    expect(diff.book.length).toBeGreaterThan(0);
  });

  it('leaves out deleted items, their history and undone entries', () => {
    const a = setup();
    const kept = addFromTemplate(a.db, a.ctx, 'dates.alarm', {
      label: 'Keep',
      on: '2026-12-20',
      at: '06:00',
    });
    const gone = addFromTemplate(a.db, a.ctx, 'dates.alarm', {
      label: 'Gone',
      on: '2026-12-21',
      at: '06:00',
    });
    addLogEntry(a.db, a.ctx, {
      itemId: gone.id,
      occurrenceOn: '2026-12-21',
      occurredAt: '2026-12-21T01:00:00.000Z',
      kind: 'done',
    });
    const undone = addLogEntry(a.db, a.ctx, {
      itemId: kept.id,
      occurrenceOn: '2026-12-20',
      occurredAt: '2026-12-20T01:00:00.000Z',
      kind: 'done',
    });
    undoLogEntry(a.db, a.ctx, undone.id);
    deleteItem(a.db, a.ctx, gone.id);
    const file = exportBackup(a.db, { spaceId: a.ctx.spaceId, ownerId: a.ctx.ownerId }, a.clock.now);
    expect(file.tables.items.map((i) => i.id)).toEqual([kept.id]);
    expect(file.tables.log_entries).toEqual([]);
  });

  it('rejects files that are not backups or are from a newer app', () => {
    expect(readBackup({ hello: 1 })).toEqual({ ok: false, error: 'not_a_backup' });
    expect(readBackup(null)).toEqual({ ok: false, error: 'not_a_backup' });
    const a = setup();
    const file = { ...exportBackup(a.db, { spaceId: 's', ownerId: 'o' }, 0), version: 99 };
    expect(readBackup(file)).toEqual({ ok: false, error: 'newer_version' });
  });

  it('deletes all entered data but keeps the space', () => {
    const a = setup();
    addFromTemplate(a.db, a.ctx, 'dates.alarm', { label: 'Flight', on: '2026-12-20', at: '06:00' });
    deleteAllData(a.db);
    expect(listItems(a.db)).toEqual([]);
  });
});
