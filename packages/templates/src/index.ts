import type { Template } from '@munshi/core';

import billsCreditCard from './data/bills.credit_card.json';
import billsRent from './data/bills.rent.json';
import datesAlarm from './data/dates.alarm.json';
import datesBirthday from './data/dates.birthday.json';
import documentsPassport from './data/documents.passport.json';
import homeWaterPurifier from './data/home.water_purifier.json';
import homeHelpMaid from './data/home_help.maid.json';
import lentMoneyLent from './data/lent.money_lent.json';
import taxAdvanceTax from './data/tax.advance_tax.json';
import vehiclePuc from './data/vehicle.puc.json';
import packsJson from './packs.json';
import { packSchema, templateSchema, type Pack } from './schema';

export { packSchema, templateSchema, type Pack } from './schema';
export { checkTemplate } from './check';

// Parsed once at load so a malformed bundled template fails loudly in tests, not on a user's phone.
export const templates: readonly Template[] = [
  datesAlarm,
  datesBirthday,
  billsCreditCard,
  billsRent,
  documentsPassport,
  vehiclePuc,
  homeWaterPurifier,
  homeHelpMaid,
  lentMoneyLent,
  taxAdvanceTax,
].map((t) => templateSchema.parse(t));

export const packs: readonly Pack[] = packSchema
  .array()
  .parse(packsJson)
  .sort((a, b) => a.order - b.order);

const byId = new Map(templates.map((t) => [t.id, t]));

export const getTemplate = (id: string): Template | undefined => byId.get(id);

export const onboardingChips = (): Template[] =>
  templates.filter((t) => t.onboarding?.chip).sort((a, b) => a.onboarding!.order - b.onboarding!.order);
