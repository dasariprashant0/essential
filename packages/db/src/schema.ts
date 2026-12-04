// Drizzle schema per docs/architecture/data-model.md. Column names are final once a build reaches beta.

import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import type { AlertRule, FieldValue, ItemStatus, Schedule } from '@munshi/core';

/** Columns every synced row carries (ADR 0004). */
const synced = {
  id: text('id').primaryKey(),
  spaceId: text('space_id').notNull(),
  ownerId: text('owner_id').notNull(),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
};

export const spaces = sqliteTable('spaces', {
  ...synced,
  name: text('name').notNull(),
  kind: text('kind', { enum: ['personal', 'shared'] }).notNull(),
  color: text('color'),
});

export const people = sqliteTable(
  'people',
  {
    ...synced,
    name: text('name').notNull(),
    relation: text('relation', { enum: ['home_help', 'vendor', 'friend', 'family', 'other'] }),
    phone: text('phone'),
    upiId: text('upi_id'),
    userId: text('user_id'),
  },
  (t) => [index('people_space').on(t.spaceId, t.name)],
);

export const items = sqliteTable(
  'items',
  {
    ...synced,
    templateId: text('template_id').notNull(),
    templateVersion: integer('template_version').notNull(),
    title: text('title').notNull(),
    fields: text('fields', { mode: 'json' }).$type<Record<string, FieldValue>>().notNull(),
    schedule: text('schedule', { mode: 'json' }).$type<Schedule>().notNull(),
    alertRules: text('alert_rules', { mode: 'json' }).$type<AlertRule[]>().notNull(),
    moneyDirection: text('money_direction', { enum: ['pay', 'receive'] }),
    amountPaise: integer('amount_paise'),
    personId: text('person_id'),
    assigneeId: text('assignee_id'),
    backupAssigneeId: text('backup_assignee_id'),
    status: text('status').$type<ItemStatus>().notNull(),
    nextDueOn: text('next_due_on'),
    notes: text('notes'),
  },
  (t) => [index('items_space_status_due').on(t.spaceId, t.status, t.nextDueOn)],
);

export const logKinds = [
  'done',
  'paid',
  'received',
  'came',
  'half_day',
  'leave',
  'holiday',
  'advance',
  'delivered',
  'skipped',
  'taken',
  'reading',
  'renewed',
  'expense',
] as const;

export const logEntries = sqliteTable(
  'log_entries',
  {
    ...synced,
    itemId: text('item_id'),
    occurrenceOn: text('occurrence_on'),
    occurredAt: text('occurred_at').notNull(),
    kind: text('kind', { enum: logKinds }).notNull(),
    amountPaise: integer('amount_paise'),
    quantity: real('quantity'),
    category: text('category', {
      enum: ['food', 'transport', 'rent', 'shopping', 'bills', 'health', 'other'],
    }),
    method: text('method', { enum: ['upi', 'card', 'cash', 'bank'] }),
    note: text('note'),
    /** For `expense` entries: the budget part the money came out of. */
    partId: text('part_id'),
  },
  (t) => [
    index('log_item_occurrence').on(t.itemId, t.occurrenceOn),
    index('log_item_occurred').on(t.itemId, t.occurredAt),
  ],
);

/** The salary plan: money coming in each month. One live row per space. */
export const budgets = sqliteTable('budgets', {
  ...synced,
  incomePaise: integer('income_paise').notNull(),
  payDay: integer('pay_day').notNull(),
});

export const budgetParts = sqliteTable(
  'budget_parts',
  {
    ...synced,
    budgetId: text('budget_id').notNull(),
    name: text('name').notNull(),
    share: text('share', { enum: ['amount', 'percent'] }).notNull(),
    amountPaise: integer('amount_paise'),
    /** Basis points: 2000 is 20%. */
    percentBp: integer('percent_bp'),
    role: text('role', { enum: ['needs', 'wants', 'savings', 'other'] }).notNull(),
    /** Savings goal: how much, by when. Money logged to the part counts as saved. */
    targetPaise: integer('target_paise'),
    targetOn: text('target_on'),
    sortOrder: integer('sort_order').notNull(),
  },
  (t) => [index('budget_parts_budget').on(t.budgetId, t.sortOrder)],
);

// Device-local tables below: never synced, no space/owner columns.

export const alerts = sqliteTable(
  'alerts',
  {
    key: text('key').primaryKey(),
    itemId: text('item_id').notNull(),
    occurrenceOn: text('occurrence_on').notNull(),
    fireAt: text('fire_at').notNull(),
    level: text('level', { enum: ['notify', 'nag', 'ring'] }).notNull(),
    osRequestCode: integer('os_request_code').notNull(),
    state: text('state', {
      enum: ['planned', 'booked', 'fired', 'acknowledged', 'missed', 'cancelled'],
    }).notNull(),
    bookedAt: text('booked_at'),
    firedAt: text('fired_at'),
    acknowledgedAt: text('acknowledged_at'),
  },
  (t) => [
    index('alerts_state_fire').on(t.state, t.fireAt),
    index('alerts_item_occurrence').on(t.itemId, t.occurrenceOn),
  ],
);

export const fireLog = sqliteTable(
  'fire_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    alertKey: text('alert_key').notNull(),
    event: text('event', {
      enum: ['booked', 'fired', 'acknowledged', 'snoozed', 'missed_detected', 'rebooked', 'cancelled'],
    }).notNull(),
    at: text('at').notNull(),
    lateMs: integer('late_ms'),
    reason: text('reason', { enum: ['boot', 'update', 'time_change', 'watchdog', 'user', 'planner'] }),
  },
  (t) => [index('fire_log_key_at').on(t.alertKey, t.at)],
);

export const changeLog = sqliteTable(
  'change_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tableName: text('table_name').notNull(),
    rowId: text('row_id').notNull(),
    fields: text('fields', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
    hlc: text('hlc').notNull(),
    spaceId: text('space_id').notNull(),
    sentAt: text('sent_at'),
  },
  (t) => [index('change_log_unsent').on(t.sentAt, t.hlc)],
);

export const deviceKv = sqliteTable('device_kv', {
  key: text('key').primaryKey(),
  value: text('value', { mode: 'json' }).notNull(),
});

// Keyed by SQL table name, which is also what change_log records.
export const syncedTables = {
  spaces,
  people,
  items,
  log_entries: logEntries,
  budgets,
  budget_parts: budgetParts,
} as const;
export type SyncedTableName = keyof typeof syncedTables;
