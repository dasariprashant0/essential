# Product spec

Status: agreed direction, 2 Dec 2026. Name "Lifedesk" is a working name (see [open questions](../open-questions.md)).

## The bet

Lifedesk is the life-admin app for households anywhere, starting with India (ADR 0017): one place for everything with a date, a due amount or a daily routine, that never fails to remind you, and that your family can share (from v1.1).

It is not a grab-bag super app. One clear job with dozens of uses: passport renewal, the credit card bill, the maid's salary, the milk account, money lent to a friend, the car's PUC, a parent's insurance premium, a free trial that turns into a charge. Today these live in separate single-purpose apps, a notebook, or a WhatsApp chat with yourself.

The moat is three things together, which nobody does well:

1. **Reminders that never fail silently.** Android OEM battery managers (HyperOS, Funtouch/OriginOS, ColorOS) kill reminder apps. Reliability is the product.
2. **Templates built for real life.** Universal packs (documents, subscriptions, bills, money lent) plus regional packs, India first: PUC, EMIs, advance tax, maid attendance, milk delivery, udhaar, later tithi dates.
3. **Family sharing** (v1.1). In India, admin is a family job.

## Users

First users: urban professionals aged 22 to 40, on Android, starting in India, who run their own admin and increasingly their parents'. The maintainer is one of them. Build for that person first, widen later.

Design for people who are not technical: plain words, one primary action per screen, no jargon, Hindi as a first-class language, more languages as translation work.

## Principles

- **Value in the first minute.** No sign-up, no blank screen. First run asks what to track and gets real dates in.
- **Say what was booked.** After every save, state when it will remind you: "Reminds you Sat 3 Apr and Wed 15 Apr. Booked with your phone."
- **Offline always.** Everything works with no network.
- **Trust.** No ads, no data sale, data stays on the phone until the user turns on sync. Telemetry is opt-in and never includes content.
- **We never message anyone on our own.** Shares to WhatsApp and UPI open the other app; the user taps Send.

## The engine

Every feature is an **item** made from a **template**. A new use case is a new template written as data.

An item has:

| Part     | Meaning                                                                                                                                                        |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What     | Title plus the fields its template defines (policy number, vehicle number, person, amount)                                                                     |
| When     | A schedule: one-off, a repeat rule (every 3 months, 2nd Saturday, last working day), or an expiry with countdown reminders (90, 30, 7 days). Tithi dates in v2 |
| How loud | One of four alert levels per reminder (below)                                                                                                                  |
| Money    | Optional. Amount in paise, direction (you pay / you get paid), counterparty                                                                                    |
| People   | Optional. Owner, assignee, watchers. Escalation in v1.1                                                                                                        |
| Log      | Dated entries: paid, done, present, absent, half day, taken, an odometer reading. One table powers attendance, deliveries, payments history                    |
| Action   | What the main button does: Mark done, Mark paid, Renew, Remind them, Check in                                                                                  |

### Alert levels

| Level  | Behaviour                                              | Android delivery                                                      |
| ------ | ------------------------------------------------------ | --------------------------------------------------------------------- |
| Quiet  | Shows on Today and the timeline only                   | Nothing booked with the OS                                            |
| Notify | One normal notification                                | Notification channel `notify`                                         |
| Nag    | Repeats every N minutes (default 30) until marked done | Channel `nag`, one exact alarm per repeat, re-booked after each fire  |
| Ring   | Full-screen alarm that sounds through silent mode      | Exact `setAlarmClock()` with a full-screen intent, alarm audio stream |

Details and failure handling: [architecture/alarms.md](../architecture/alarms.md).

## v1 scope (public Android launch)

v1 must be useful to one person on day one and bring them back daily. Date reminders are used a few times a month; home help check-ins and daily deliveries are the daily habit.

1. **Engine and the four alert levels.**
2. **Template library with search.** 57 templates across the packs below, including a health pack (medicines, refills, doctor visits, vaccinations, check-ups, pets).
3. **Quick add in plain words or by voice.** "Car insurance renews 14 Mar 2027" or "kal subah 7 baje passport" fills the right template. English, Hindi and Hinglish, typed or spoken, rule-based and on-device (ADR 0015).
4. **Reliability layer and health screen.** Every safeguard in the alarms doc, a count of booked reminders, OEM battery guidance, a one-minute test alarm.
5. **Money tied to obligations.** Bills and EMIs with Mark paid, IOUs, home help salaries, delivery bills. The Money tab answers what's due, what's paid and who owes whom this month. An optional quick-expense entry exists, but general expense tracking is not the pitch.
6. **Home help and daily services.** One-tap check-in from Today, leave and advances, month-end salary worked out. Same for milk and newspaper.
7. **Share out through WhatsApp and UPI.** IOU nudge with a `upi://pay` link, salary slip, renewal reminder to a parent.
8. **Backup, restore and app lock.** Automatic encrypted backup to Google Drive (Standard, or Private with a passphrase the user holds; ADR 0014), restore on a new phone with every alarm re-booked, biometric lock.
9. **English and Hindi** from the first screen.

### Template packs

| Pack                         | Templates                                                                                                                                                               | Ships                      |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Dates and alarms             | Alarm on a date, countdown, birthday, anniversary, exam, travel                                                                                                         | v1                         |
| Bills and dues               | Credit card, EMI, rent, SIP, insurance and LIC premium, electricity, broadband, mobile postpaid, OTT subscription, free trial ending, property tax, society maintenance | v1                         |
| Documents and renewals       | Passport, driving licence, vehicle RC, visa, PAN-Aadhaar tasks, health insurance, domain or software licence                                                            | v1                         |
| Vehicle                      | Insurance, PUC, service due by date, FASTag top-up                                                                                                                      | v1 (service by km in v1.1) |
| Home                         | Water purifier filter, AC service, pest control, gas cylinder booking, chimney cleaning                                                                                 | v1                         |
| Home help and daily services | Maid, cook, driver, nanny (attendance, salary, leave, advances); milk, newspaper, water can (daily delivery, monthly bill)                                              | v1                         |
| Lent and borrowed            | Money lent or borrowed, due date, WhatsApp nudge with UPI link                                                                                                          | v1                         |
| Tax and money calendar       | Advance tax instalments, ITR due date, FD maturity, 80C proof deadline                                                                                                  | v1                         |
| Warranties and receipts      | Product, purchase date, warranty end, receipt photo                                                                                                                     | v1.1                       |
| Kids and school              | Fee instalments, PTMs, exam dates                                                                                                                                       | v1.1                       |
| Family health                | Medicines with "alert me if not taken", follow-ups, vaccinations                                                                                                        | v1.2                       |
| Festivals and tithi          | Ekadashi, shraddh, tithi anniversaries                                                                                                                                  | v2                         |
| Your own                     | Copy or build a template                                                                                                                                                | v1.1                       |

## Later

| Version | What                                                                                                                                                             |
| ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v1.1    | Accounts, sync, family spaces with roles and backup-person escalation, home screen widgets, custom templates, warranties, kids and school, vehicle service by km |
| v1.2    | Family health, bank SMS import (only if Play grants the SMS exception), regional-language quick add (Tamil, Telugu, Marathi, Bengali)                            |
| v2      | Tithi-based dates, web view for bulk entry, iOS                                                                                                                  |

## Not building

| Idea                             | Why not                                                                                             |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Notes and general to-dos         | Keep and Todoist own it. Dated to-dos fit as Nag items                                              |
| Password manager, ID scans       | Breach risk; DigiLocker holds official documents. Store numbers and expiry dates, not images of IDs |
| Bank account aggregation         | Needs a licensed FIU                                                                                |
| Investments, net worth           | Different upkeep; INDmoney and spreadsheets cover it                                                |
| Full expense tracker as headline | Crowded, high churn, distrusted                                                                     |
| Splitting with friends           | Splitwise owns it; IOUs cover the simple case                                                       |
| Weather, calculator, converters  | The phone has them                                                                                  |
| AI chat assistant                | Sends private data out for little gain; offline quick add gets most of the value                    |
| Ads, ever                        | Breaks the trust pitch                                                                              |

## Navigation

Four tabs, labelled in words: **Today, Things, Money, You**. Each has one Add button, and Add always opens the same template search.

- **Today**: what needs you now (overdue, nagging), today's items, one-tap check-ins, then the next 7 days.
- **Things**: everything tracked, grouped by space or pack, with a month view.
- **Money**: due this month, paid this month, owed to you and by you, home help salaries.
- **You**: reminder health, backup, lock, language, theme, templates, family (v1.1), feedback.

## Key flows

1. **First run.** Welcome, pick what to track (chips), fill one date each, make reminders reliable (permissions one at a time, OEM steps, test alarm), land on Today. No account.
2. **Add from a template.** Add, search "PUC", pick, enter vehicle and expiry, app suggests reminders 15 and 3 days ahead, save states the booked times.
3. **Add in plain words.** "Lent Rahul 2000 till 15 Jan" becomes a Lent money item to confirm.
4. **Daily check-in.** Maid row on Today: "Came today?" Yes / No. A Nag item that isn't done stays on top.
5. **Month-end salary.** "November: 26 days, 2 leaves, ₹500 advance, ₹7,500 due." Pay opens a UPI app with the amount; Share slip sends a summary on WhatsApp.
6. **Pay a bill.** Heads-up, bill screen, Mark paid: logs the payment, rolls the due date, toast with Undo.
7. **Nudge for money lent.** On the due date, "Remind Rahul" opens WhatsApp with a polite message and UPI link.
8. **Alarm rings.** Full screen with when it was set and why. Stop and open, snooze 10 min, snooze to later today.
9. **Reboot or update.** Everything is re-booked; anything missed while off shows once.
10. **Invite family (v1.1).** Share a space by WhatsApp link.

## Success measures for v1

Not a dashboard, a short list to check during the closed beta:

- Zero confirmed silent misses on the test phones across reboot, update and 3 idle days.
- Day-7 retention of beta users who set up a home help or delivery item, compared with those who didn't.
- Median items per user after a week.
- Which templates get added (tells us which packs to deepen).

## Glossary

| Term       | Meaning                                                                                |
| ---------- | -------------------------------------------------------------------------------------- |
| Item       | One tracked thing, created from a template                                             |
| Template   | Versioned JSON definition of a kind of item                                            |
| Pack       | A group of templates shown together in search and onboarding                           |
| Occurrence | One dated instance of an item's schedule                                               |
| Alert      | One planned reminder for an occurrence, at a level                                     |
| Booking    | An alert registered with the Android OS                                                |
| Log entry  | A dated record against an item (paid, came, taken)                                     |
| Space      | A shared list of items. "Only me" is the default space                                 |
| Paise      | 1/100 of a rupee. All money is stored as integer paise                                 |
| Bahi-khata | Traditional red cloth-bound ledger; the app icon                                       |
| Udhaar     | Money lent or borrowed informally                                                      |
| PUC        | Pollution Under Control certificate for vehicles, expires every 6 to 12 months         |
| Tithi      | Lunar day in the Hindu calendar                                                        |
| OEM        | Phone maker (Xiaomi, Vivo, Oppo, Samsung), whose battery managers kill background apps |
