import { CLOSING_KINDS, items, logEntries, people, type Item, type LogEntry, type Row } from '@munshi/db';
import { and, asc, desc, eq, isNull } from 'drizzle-orm';
import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { useDb } from './index';

type Person = Row<'people'>;

/** Every item not deleted, soonest first. */
export function useItems(): Item[] {
  const { db } = useDb();
  const { data } = useLiveQuery(
    db.select().from(items).where(isNull(items.deletedAt)).orderBy(asc(items.nextDueOn)),
  );
  return data as Item[];
}

/** `itemId:occurrenceOn` pairs answered by a log entry. */
export function useAnswered(): Set<string> {
  const { db } = useDb();
  const { data } = useLiveQuery(
    db
      .select({ itemId: logEntries.itemId, occurrenceOn: logEntries.occurrenceOn, kind: logEntries.kind })
      .from(logEntries)
      .where(isNull(logEntries.deletedAt)),
  );
  return useMemo(() => {
    const out = new Set<string>();
    for (const r of data) {
      if (r.itemId && r.occurrenceOn && CLOSING_KINDS.has(r.kind)) out.add(`${r.itemId}:${r.occurrenceOn}`);
    }
    return out;
  }, [data]);
}

export function useItem(id: string): Item | undefined {
  const { db } = useDb();
  const { data } = useLiveQuery(db.select().from(items).where(eq(items.id, id)), [id]);
  return data[0] as Item | undefined;
}

export function useItemLog(id: string): LogEntry[] {
  const { db } = useDb();
  const { data } = useLiveQuery(
    db
      .select()
      .from(logEntries)
      .where(and(eq(logEntries.itemId, id), isNull(logEntries.deletedAt)))
      .orderBy(desc(logEntries.occurredAt)),
    [id],
  );
  return data as LogEntry[];
}

export function usePersonName(id: string | null): string | undefined {
  const { db } = useDb();
  const { data } = useLiveQuery(
    db
      .select({ name: people.name })
      .from(people)
      .where(eq(people.id, id ?? '')),
    [id],
  );
  return data[0]?.name;
}

export function usePerson(id: string | null): Person | undefined {
  const { db } = useDb();
  const { data } = useLiveQuery(
    db
      .select()
      .from(people)
      .where(eq(people.id, id ?? '')),
    [id],
  );
  return data[0] as Person | undefined;
}
