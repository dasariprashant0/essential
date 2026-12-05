// Sample data for preview and development builds: a filled-in household to try every screen with.
// Never offered in production builds (see app/sample.tsx).

import { addDays, instantToLocal, itemFromTemplate, toIso, type FieldValue } from '@munshi/core';
import {
  addExpense,
  addPart,
  createItem,
  liveItems,
  insertRow,
  saveIncome,
  type Db,
  type WriteContext,
} from '@munshi/db';
import { getTemplate } from '@munshi/templates';

import { setKv } from '@/db';
import { deviceTimeZone, locale } from '@/lib/format';
import { replan } from '@/services/planner';

export async function loadSample(db: Db, ctx: WriteContext): Promise<void> {
  // Only on a phone with nothing on it: opening the link twice, or on real data, adds no copies.
  if (liveItems(db).length > 0) return;
  const tz = deviceTimeZone();
  const today = instantToLocal(Date.now(), tz).date;
  const day = (n: number) => addDays(today, n);
  const add = (id: string, values: Record<string, FieldValue>, personName?: string) => {
    const template = getTemplate(id);
    if (!template) return;
    const draft = itemFromTemplate(template, values, { tz, locale: locale(), today });
    if (!draft.ok) return;
    if (personName) {
      const p = insertRow(db, ctx, 'people', {
        name: personName,
        relation: template.pack === 'home_help' ? 'home_help' : 'friend',
        phone: null,
        upiId: null,
        userId: null,
      });
      draft.value.personId = p.id;
    }
    createItem(db, ctx, draft.value);
  };

  add('bills.credit_card', { card: 'HDFC Millennia', firstDue: day(-1), amount: 18_450_00 });
  add('bills.rent', { firstDue: day(3), amount: 25_000_00 });
  add('bills.electricity', { board: 'BESCOM', firstDue: day(6), amount: 1_840_00 });
  add('bills.sip', { fund: 'Nifty 50 index', firstDue: day(10), amount: 5_000_00 });
  add('documents.passport', { holder: 'Me', expiresOn: day(200) });
  add('dates.birthday', { name: 'Amma', date: day(2) });
  add('dates.alarm', { label: 'Flight to Delhi', on: day(45), at: '05:30' });
  add('health.medicine', { medicine: 'Vitamin D', at: '09:00', startOn: today });
  add('health.doctor_visit', { doctor: 'Dr. Rao', on: day(4), at: '18:30' });
  add('home.warranty', { product: 'Fridge', expiresOn: day(25) });
  add('home_help.maid', { person: 'Lakshmi', salary: 6_000_00, at: '07:30' }, 'Lakshmi');
  add('lent.money_lent', { person: 'Rahul', amount: 3_000_00, dueOn: day(-2) }, 'Rahul');

  const budget = saveIncome(db, ctx, { incomePaise: 90_000_00, payDay: 1 });
  const parts = [
    { name: 'Rent and bills', role: 'needs', percentBp: 4000 },
    { name: 'Groceries', role: 'needs', percentBp: 1500 },
    { name: 'Spending', role: 'wants', percentBp: 1500 },
    { name: 'Family', role: 'other', percentBp: 1000 },
  ] as const;
  const made = parts.map((p) => addPart(db, ctx, budget.id, { ...p, share: 'percent', amountPaise: null }));
  const trip = addPart(db, ctx, budget.id, {
    name: 'Goa trip',
    role: 'savings',
    share: 'amount',
    amountPaise: 10_000_00,
    percentBp: null,
    targetPaise: 60_000_00,
    targetOn: day(180),
  });
  const now = Date.now();
  addExpense(db, ctx, {
    partId: made[1]!.id,
    amountPaise: 4_250_00,
    occurredAt: toIso(now),
    note: 'Weekly groceries',
  });
  addExpense(db, ctx, {
    partId: made[2]!.id,
    amountPaise: 1_200_00,
    occurredAt: toIso(now),
    note: 'Dinner out',
  });
  addExpense(db, ctx, { partId: trip.id, amountPaise: 10_000_00, occurredAt: toIso(now), note: null });

  setKv(db, 'onboarded', true);
  await replan(db).catch(() => undefined);
}
