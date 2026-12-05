// The one save path for new and edited items: the template form and quick add both use it.
// Creates the person row if the item names one, writes the item, then replans the alarms.

import type { ItemDraft, Template } from '@munshi/core';
import {
  createItem,
  insertRow,
  updateItem,
  updateRow,
  type Db,
  type Item,
  type WriteContext,
} from '@munshi/db';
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
    if (existing?.personId && existing.fields[personField.key] === personName) {
      draft.personId = existing.personId;
      updateRow(db, ctx, 'people', existing.personId, details);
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
  const note = notes === undefined ? undefined : notes?.trim() || null;
  const item = existing
    ? updateItem(db, ctx, existing.id, {
        title: draft.title,
        fields: draft.fields,
        schedule: draft.schedule,
        amountPaise: draft.amountPaise,
        personId: draft.personId,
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
