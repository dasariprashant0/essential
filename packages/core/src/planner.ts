// The pure half of the planner: compare what should be booked with what the OS has, and say what to
// change. Keyed by stable alert keys, never "cancel all and recreate" (docs/architecture/overview.md).

import { parseAlertKey, requestCodeFor, type BookedLevel, type PlannedAlert } from './alerts';

/** What the alarms module books. Mirrors `book()` in docs/architecture/alarms.md. */
export type AlarmRequest = {
  key: string;
  requestCode: number;
  fireAt: string;
  level: BookedLevel;
  title: string;
  body: string;
  itemId: string;
};

/** The surface of @munshi/alarms the planner needs. M2 implements it natively; tests use `createFakeAlarms`. */
export interface AlarmsPort {
  book(alarm: AlarmRequest): Promise<void>;
  cancel(requestCode: number): Promise<void>;
  list(): Promise<AlarmRequest[]>;
}

export type AlarmDiff = {
  book: AlarmRequest[];
  cancel: AlarmRequest[];
  keep: AlarmRequest[];
};

const same = (a: AlarmRequest, b: AlarmRequest) =>
  a.fireAt === b.fireAt &&
  a.level === b.level &&
  a.title === b.title &&
  a.body === b.body &&
  a.requestCode === b.requestCode;

/**
 * Gives each key a request code that no other key in `taken` uses. Codes already booked for a key are
 * kept, so the OS PendingIntent stays the same across runs.
 */
export function assignRequestCodes(keys: string[], booked: AlarmRequest[]): Map<string, number> {
  const byKey = new Map(booked.map((b) => [b.key, b.requestCode]));
  const used = new Map<number, string>(booked.map((b) => [b.requestCode, b.key]));
  const out = new Map<string, number>();
  for (const key of keys) {
    let code = byKey.get(key);
    if (code === undefined) {
      for (let salt = 0; ; salt++) {
        code = requestCodeFor(key, salt);
        const owner = used.get(code);
        if (owner === undefined || owner === key) break;
      }
    }
    used.set(code, key);
    out.set(key, code);
  }
  return out;
}

/**
 * @param planned alerts that should exist, with their text
 * @param booked what the alarms module reports as booked
 * @param liveItemIds items still active; their nag chains are left alone because nag repeats are booked
 *   by the previous fire, not by the planner
 */
export function diffAlarms(
  planned: AlarmRequest[],
  booked: AlarmRequest[],
  liveItemIds: ReadonlySet<string>,
): AlarmDiff {
  const want = new Map(planned.map((p) => [p.key, p]));
  const diff: AlarmDiff = { book: [], cancel: [], keep: [] };
  const handled = new Set<string>();
  for (const b of booked) {
    const p = want.get(b.key);
    if (p && same(p, b)) diff.keep.push(b);
    else if (p) {
      diff.cancel.push(b);
      diff.book.push(p);
    } else if (parseAlertKey(b.key).nag > 0 && liveItemIds.has(b.itemId)) diff.keep.push(b);
    else diff.cancel.push(b);
    handled.add(b.key);
  }
  for (const p of planned) if (!handled.has(p.key)) diff.book.push(p);
  return diff;
}

/** Joins planned alerts with display text and request codes. */
export function toRequests(
  alerts: PlannedAlert[],
  text: (alert: PlannedAlert) => { title: string; body: string },
  booked: AlarmRequest[],
): AlarmRequest[] {
  const codes = assignRequestCodes(
    alerts.map((a) => a.key),
    booked,
  );
  return alerts.map((a) => ({
    key: a.key,
    requestCode: codes.get(a.key)!,
    fireAt: a.fireAt,
    level: a.level,
    itemId: a.itemId,
    ...text(a),
  }));
}

/** In-memory alarms module for tests and the planner's dev tooling. Records every call. */
export function createFakeAlarms() {
  const booked = new Map<number, AlarmRequest>();
  const calls: ({ op: 'book'; alarm: AlarmRequest } | { op: 'cancel'; requestCode: number })[] = [];
  const port: AlarmsPort = {
    async book(alarm) {
      calls.push({ op: 'book', alarm });
      booked.set(alarm.requestCode, alarm);
    },
    async cancel(requestCode) {
      calls.push({ op: 'cancel', requestCode });
      booked.delete(requestCode);
    },
    async list() {
      return [...booked.values()].sort((a, b) => (a.fireAt < b.fireAt ? -1 : 1));
    },
  };
  return {
    ...port,
    calls,
    /** Simulates the OS firing every alarm due at or before `now`; returns what fired. */
    fireDue(now: number): AlarmRequest[] {
      const due = [...booked.values()].filter((a) => Date.parse(a.fireAt) <= now);
      for (const a of due) booked.delete(a.requestCode);
      return due;
    },
    clearCalls: () => void calls.splice(0),
  };
}

export type FakeAlarms = ReturnType<typeof createFakeAlarms>;
