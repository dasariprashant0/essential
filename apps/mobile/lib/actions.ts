// What a user can do with one occurrence of an item, from its template's `action`.

import { toIso, type Template } from '@munshi/core';
import type { Item, LogKind, NewRow } from '@munshi/db';

export type QuickAction = { kind: LogKind };

/** One-tap answers for an occurrence. Renewals need a new date, so they open the item instead. */
export function quickActions(template: Template | undefined, item: Item): QuickAction[] {
  switch (template?.action) {
    case 'done':
      return [{ kind: 'done' }];
    case 'paid':
      return [{ kind: item.moneyDirection === 'receive' ? 'received' : 'paid' }];
    case 'remind_person':
      return [{ kind: 'received' }];
    case 'checkin':
      return (template.checkin?.options ?? ['came', 'leave']).map((kind) => ({ kind }));
    default:
      return [];
  }
}

export function logEntryFor(
  item: Item,
  occurrenceOn: string,
  kind: LogKind,
  now = Date.now(),
): NewRow<'log_entries'> & { itemId: string; occurrenceOn: string } {
  const money = kind === 'paid' || kind === 'received';
  return {
    itemId: item.id,
    occurrenceOn,
    occurredAt: toIso(now),
    kind,
    amountPaise: money ? item.amountPaise : null,
  };
}
