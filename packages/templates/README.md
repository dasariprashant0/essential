# @munshi/templates

Template JSON in `src/data/<id>.json`, packs in `src/packs.json`, the zod schema in `src/schema.ts` and cross-field checks in `src/check.ts`. Format: `docs/architecture/templates.md`.

To add a template: add the JSON file, register it in `src/index.ts`, run `npm test`. The test fails if the file and the registry disagree.
