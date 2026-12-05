// Backup to a file the user keeps (Files, Drive, WhatsApp to self), restore from one, and delete all.
// Every path replans afterwards so booked alarms match the data.

import {
  deleteAllData,
  exportBackup,
  exportCsv,
  getSettings,
  readBackup,
  restoreBackup,
  type Backup,
  type BackupError,
} from '@munshi/db';
import Constants from 'expo-constants';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { setKv, type AppDb } from '@/db';
import { applySettings, deviceTimeZone } from '@/lib/format';

import { replan } from './planner';

function backupJson({ db, ctx }: AppDb, now: number): string {
  const backup = exportBackup(db, { spaceId: ctx.spaceId, ownerId: ctx.ownerId }, now);
  return JSON.stringify({ ...backup, app: Constants.expoConfig?.version ?? null });
}

/** Writes the backup to the cache and opens the share sheet. The copy left in the cache is removed after. */
export async function shareBackup(appDb: AppDb): Promise<void> {
  const now = Date.now();
  const stamp = new Date(now).toISOString().slice(0, 10);
  const file = new File(Paths.cache, `lifedesk-backup-${stamp}.json`);
  if (file.exists) file.delete();
  file.create();
  try {
    await file.write(backupJson(appDb, now));
    await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Lifedesk backup' });
  } finally {
    if (file.exists) file.delete();
  }
}

// Before Delete everything or a restore, the app keeps one copy of what was there, so a wrong tap or the
// wrong file can be taken back. Private app storage only, never shared.
const snapshotFile = () => new File(Paths.document, 'lifedesk-before-last-change.json');

async function takeSnapshot(appDb: AppDb): Promise<void> {
  const file = snapshotFile();
  if (file.exists) file.delete();
  file.create();
  await file.write(backupJson(appDb, Date.now()));
}

/** When the copy taken before the last delete or restore was made, if there is one. */
export function snapshotDate(): string | null {
  const file = snapshotFile();
  if (!file.exists) return null;
  try {
    const parsed = JSON.parse(file.textSync()) as { exportedAt?: unknown };
    return typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null;
  } catch {
    return null;
  }
}

/** Puts back what was there before the last delete or restore. */
export async function undoLastChange(appDb: AppDb): Promise<number> {
  const read = readBackup(JSON.parse(await snapshotFile().text()));
  if (!read.ok) throw new Error(read.error);
  return applyBackup(appDb, read.value, false);
}

async function applyBackup(appDb: AppDb, backup: Backup, snapshot: boolean): Promise<number> {
  const { db, ctx } = appDb;
  if (snapshot) await takeSnapshot(appDb);
  const { items } = restoreBackup(db, backup);
  ctx.spaceId = backup.identity.spaceId;
  ctx.ownerId = backup.identity.ownerId;
  setKv(db, 'space.id', ctx.spaceId);
  setKv(db, 'owner.id', ctx.ownerId);
  setKv(db, 'onboarded', true);
  applySettings(getSettings(db));
  await replan(db);
  return items;
}

/** Everything logged as a spreadsheet file, for Sheets or Excel. */
export async function shareCsv({ db }: AppDb): Promise<void> {
  const stamp = new Date().toISOString().slice(0, 10);
  const file = new File(Paths.cache, `lifedesk-history-${stamp}.csv`);
  if (file.exists) file.delete();
  file.create();
  // The byte order mark tells Excel the file is UTF-8, so Hindi and ₹ don't turn into junk.
  await file.write('\uFEFF' + exportCsv(db, deviceTimeZone()));
  await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Lifedesk history' });
}

export type PickedBackup =
  | { ok: true; restore: () => Promise<number>; items: number; exportedAt: string }
  | { ok: false; error: BackupError | 'canceled' | 'unreadable' };

/** Lets the user pick a file and checks it. Nothing is replaced until `restore` is called. */
export async function pickBackup(appDb: AppDb): Promise<PickedBackup> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (picked.canceled || !picked.assets[0]) return { ok: false, error: 'canceled' };
  let data: unknown;
  try {
    data = JSON.parse(await new File(picked.assets[0].uri).text());
  } catch {
    return { ok: false, error: 'unreadable' };
  }
  const read = readBackup(data);
  if (!read.ok) return read;
  const backup = read.value;
  return {
    ok: true,
    items: backup.tables.items.length,
    exportedAt: backup.exportedAt,
    restore: () => applyBackup(appDb, backup, true),
  };
}

/** Rejects if alarms couldn't be cancelled, so the screen can say so; the data is gone either way. */
export async function deleteEverything(appDb: AppDb): Promise<void> {
  await takeSnapshot(appDb);
  deleteAllData(appDb.db);
  applySettings(getSettings(appDb.db));
  await replan(appDb.db);
}
