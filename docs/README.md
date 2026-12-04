# Lifedesk docs

Start with the product spec, then the architecture overview. Everything here is the authoritative, public version of the planning done before the build.

| Doc                                                      | What it answers                                                                                   |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [product/spec.md](product/spec.md)                       | The bet, users, v1 scope, alert levels, template packs, non-goals, glossary                       |
| [product/screens.md](product/screens.md)                 | All 28 designed screens, their purpose, data, version, and where the design and the plan disagree |
| [architecture/overview.md](architecture/overview.md)     | Local-first architecture, package layout, scheduling pipeline, sync in v1.1                       |
| [architecture/data-model.md](architecture/data-model.md) | Tables, columns, id and clock rules, money, indexes, migrations                                   |
| [architecture/templates.md](architecture/templates.md)   | The template JSON format and how a template becomes an item                                       |
| [architecture/alarms.md](architecture/alarms.md)         | Alarm delivery on Android, the reliability checklist, OEM handling, test matrix                   |
| [design/design-system.md](design/design-system.md)       | Monoline tokens on React Native, primitives, type, Hindi, the ringing screen, icon                |
| [engineering/conventions.md](engineering/conventions.md) | Code layout, naming, i18n, money and date handling, testing, git and PRs                          |
| [engineering/config.md](engineering/config.md)           | `app.config.ts`, build variants, env vars, EAS profiles, versioning, secrets                      |
| [roadmap.md](roadmap.md)                                 | Milestones from setup to public v1 and v1.1, with exit criteria                                   |
| [release/checklist.md](release/checklist.md)             | One-time Play setup and the per-release checklist                                                 |
| [decisions/](decisions/README.md)                        | Architecture decision records (ADRs)                                                              |
| [open-questions.md](open-questions.md)                   | Decisions still open, with a recommendation for each                                              |

## Source material

These were the working documents before the repo docs existed. They are private to the maintainer and are not kept in sync; the docs above supersede them.

- Product plan (Claude Doc, 2 Dec 2026)
- Future-date alarms in Expo: research (Claude Doc, 2 Dec 2026)
- Screen designs and flow map (Design canvas, 28 screens)
