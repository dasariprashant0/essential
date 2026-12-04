// The one save path for new and edited items: the template form and quick add both use it.
// Creates the person row if the item names one, writes the item, then replans the alarms.

import type { ItemDraft, Template } from '@munshi/core';
import { createItem, insertRow, updateItem, type Db, type Item, type WriteContext } from '@munshi/db';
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
): Promise<Item> {
  const personField = template.fields.find((f) => f.type === 'person');
  const personName = personField ? draft.fields[personField.key] : undefined;
  if (personField && typeof personName === 'string' && personName) {
    if (existing?.personId && existing.fields[personField.key] === personName)
      draft.personId = existing.personId;
    else {
      const person = insertRow(db, ctx, 'people', {
        name: personName,
        relation: template.pack === 'home_help' ? 'home_help' : 'other',
        phone: null,
        upiId: null,
        userId: null,
      });
      draft.personId = person.id;
    }
  }
  const item = existing
    ? updateItem(db, ctx, existing.id, {
        title: draft.title,
        fields: draft.fields,
        schedule: draft.schedule,
        amountPaise: draft.amountPaise,
        personId: draft.personId,
      })
    : createItem(db, ctx, draft);
  await requestAlarmPermission().catch(() => false);
  await replan(db).catch(() =>
    Alert.alert(
      i18n.t('form.alarmFailedTitle'),
      `${i18n.t('form.alarmFailedBody')}\n\n${lastAlarmError?.message ?? ''}`,
    ),
  );
  return item;
}
