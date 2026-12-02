# Templates

A template is a versioned JSON definition of a kind of item. Adding a use case means adding a template file to `packages/templates/`, not new screens or tables. The test for any new idea: can it be a template on this engine? If yes, it costs days. If it needs a new primitive (a new field type, schedule kind, action or log kind), that primitive needs an ADR.

## Example

```json
{
  "id": "vehicle.puc",
  "version": 1,
  "pack": "vehicle",
  "name": { "en": "PUC certificate", "hi": "पीयूसी सर्टिफिकेट" },
  "keywords": { "en": ["puc", "pollution", "car", "bike"], "hi": ["प्रदूषण", "गाड़ी"] },
  "fields": [
    {
      "key": "vehicle",
      "type": "text",
      "label": { "en": "Vehicle number", "hi": "गाड़ी नंबर" },
      "required": true,
      "placeholder": "KA 05 MN 4821"
    },
    {
      "key": "expiresOn",
      "type": "date",
      "label": { "en": "Expires on", "hi": "समाप्ति तिथि" },
      "required": true,
      "role": "primaryDate"
    },
    {
      "key": "photo",
      "type": "photo",
      "label": { "en": "Photo of the certificate", "hi": "सर्टिफिकेट की फोटो" },
      "since": "1.1"
    }
  ],
  "schedule": { "kind": "expiry", "from": "expiresOn", "renewEveryMonths": 6 },
  "alerts": [
    { "offset": { "days": -15 }, "level": "notify" },
    { "offset": { "days": -3 }, "level": "nag" }
  ],
  "money": null,
  "action": "renew",
  "title": { "en": "PUC · {vehicle}", "hi": "पीयूसी · {vehicle}" },
  "summary": { "en": "Expires {expiresOn:date}", "hi": "{expiresOn:date} को समाप्त" },
  "onboarding": { "chip": true, "order": 40 }
}
```

## Fields

| Key                                    | Meaning                                                                                                                 |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `id`                                   | `<pack>.<slug>`. Permanent. Items store it; never rename                                                                |
| `version`                              | Integer, bump on any change. Items keep the version they were made with; a newer template must still render older items |
| `pack`                                 | One of the pack ids in `packs.json`                                                                                     |
| `name`, `keywords`, `title`, `summary` | Localised. Every key needs `en` and `hi`. Placeholders `{fieldKey}` and `{fieldKey:date                                 | money}`are filled by`core` |
| `fields[]`                             | `key`, `type`, `label`, `required`, optional `placeholder`, `options`, `role`, `since`                                  |
| `schedule`                             | Default schedule; values can point at fields with `from`, `startFrom`, `atFrom`, `untilFrom` (see below)                |
| `alerts[]`                             | Default alert rules, same shape as an item's `alert_rules`                                                              |
| `money`                                | `null` or `{ "direction": "pay" \| "receive", "from": "<fieldKey>" }`                                                   |
| `action`                               | Main button: `done`, `paid`, `renew`, `checkin`, `remind_person`, `none`                                                |
| `checkin`                              | For daily services: `{ "options": ["came", "half_day", "leave", "holiday"] }` or `["delivered", "skipped"]`             |
| `onboarding`                           | Whether it appears as a first-run chip and in what order                                                                |

### Template schedules

```ts
type TemplateSchedule =
  | { kind: 'once'; from: string; atFrom?: string; at?: LocalTime }
  | { kind: 'repeat'; rrule: string; startFrom?: string; at?: LocalTime; atFrom?: string; untilFrom?: string }
  | { kind: 'expiry'; from: string; renewEveryMonths?: number }
  | { kind: 'daily_service'; days: Weekday[]; at?: LocalTime; atFrom?: string };
```

`*From` names a field whose value fills that part; a repeat without `startFrom` starts on the day the item is created. The item's zone comes from settings. Types live in `packages/core/src/template.ts`; the zod schema is checked against them at compile time.

### Field types

`text`, `number`, `money` (stored as paise), `date`, `time`, `person` (picks or creates a `people` row), `phone`, `upi_id`, `select`, `multiline`, `photo` (v1.1), `odometer` (v1.1).

### Field roles

`primaryDate` (what onboarding asks for and what the countdown shows), `amount`, `counterparty`, `reference` (policy or account number, shown masked in shares).

## Validation

`packages/templates/src/schema.ts` defines the zod schema. Template files live in `packages/templates/src/data/<id>.json` and are registered in `src/index.ts`. A unit test loads every template and checks:

- it parses;
- `en` and `hi` exist for every localised string;
- every `{placeholder}` and `from` names a real field;
- ids are unique and match `<pack>.<slug>`;
- the default schedule and alerts produce at least one alert for a sample date (daily services may be all Quiet: they show on Today instead).

The cross-field checks are `checkTemplate()` in `packages/templates/src/check.ts`.

## Packs

`packs.json` lists pack ids, localised names, order and the version they ship. Packs from the [spec](../product/spec.md#template-packs) marked v1 are the launch set (about 40 templates).

## How a template becomes an item

1. User picks a template (search, onboarding chip or quick add).
2. The form renders `fields` in order, pre-filled by quick add if it came from there.
3. On save, `core.itemFromTemplate(template, values, settings)` produces the item: title, `fields`, resolved `schedule`, `alert_rules`, money.
4. The planner books alerts and the UI states the booked times in words.

## Template ids are a contract

Once a build with a template reaches users, its `id` and field keys are frozen. To change meaning, add a new field or a new template and migrate items in code. Remote template updates (after launch) can add templates and bump versions; they cannot remove one that items reference.
