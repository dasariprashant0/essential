// The one save path for new and edited items: the template form and quick add both use it.
// Creates the person row if the item names one, writes the item, then replans the alarms.

import type { ItemDraft, Template } from '@munshi/core';
import {
  createItem,
  insertRow,
  people,
  updateItem,
  updateRow,
  type Db,
  type Item,
  type WriteContext,
} from '@munshi/db';
import { and, eq, isNull, sql } from 'drizzle-orm';
import { Alert } from 'react-native';

import i18n from '@/i18n';
import { requestAlarmPermission } from '@/services/alarms';
import { lastAlarmError, replan } from '@/services/planner';

export async function saveItem(
  db: Db,
  ctx: WriteContext,
  template: Template,
  draft: ItemDraft,
  existing?: Item,
  notes?: string | null,
): Promise<Item> {
  const personField = template.fields.find((f) => f.type === 'person');
  const personName = personField ? draft.fields[personField.key] : undefined;
  if (personField && typeof personName === 'string' && personName) {
    // The person's number and UPI id live on the person, so nudges and pay links can use them.
    const contact = (type: string) => {
      const key = template.fields.find((f) => f.type === type)?.key;
      const v = key ? draft.fields[key] : undefined;
      return typeof v === 'string' && v ? v : null;
    };
    const details = { phone: contact('phone'), upiId: contact('upi_id') };
    // Editing renames the same person; a new item reuses someone already known by that name.
    const known = existing?.personId
      ? existing.personId
      : db
          .select({ id: people.id })
          .from(people)
          .where(and(isNull(people.deletedAt), sql`lower(${people.name}) = lower(${personName})`))
          .get()?.id;
    if (known) {
      draft.personId = known;
      const keep = Object.fromEntries(Object.entries(details).filter(([, v]) => v !== null));
      updateRow(db, ctx, 'people', known, { name: personName, ...(existing ? details : keep) });
    } else {
      const person = insertRow(db, ctx, 'people', {
        name: personName,
        relation: template.pack === 'home_help' ? 'home_help' : 'other',
        userId: null,
        ...details,
      });
      draft.personId = person.id;
    }
  }
  if (existing) {
    // The form rebuilds the schedule. Keep the original start where no field sets it (home help,
    // monthly items without a date field) and keep the item's home time zone.
    const s = template.schedule;
    const old = existing.schedule;
    const keepStart = s.kind === 'daily_service' || (s.kind === 'repeat' && !s.startFrom);
    draft.schedule = {
      ...draft.schedule,
      tz: old.tz,
      ...(keepStart && 'start' in old && old.start ? { start: old.start } : {}),
    } as typeof draft.schedule;
  }
  const note = notes === undefined ? undefined : notes?.trim() || null;
  const item = existing
    ? updateItem(db, ctx, existing.id, {
        title: draft.title,
        fields: draft.fields,
        schedule: draft.schedule,
        amountPaise: draft.amountPaise,
        personId: draft.personId,
        templateVersion: draft.templateVersion,
        alertRules: draft.alertRules,
        ...(note !== undefined ? { notes: note } : {}),
      })
    : createItem(db, ctx, { ...draft, ...(note ? { notes: note } : {}) });
  await requestAlarmPermission().catch(() => false);
  await replan(db).catch(() =>
    Alert.alert(
      i18n.t('form.alarmFailedTitle'),
      `${i18n.t('form.alarmFailedBody')}\n\n${lastAlarmError?.message ?? ''}`,
    ),
  );
  return item;
}
