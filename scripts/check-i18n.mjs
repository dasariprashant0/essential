// Fails if a translation key exists in one language and not the other (ADR 0008).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../apps/mobile/i18n/', import.meta.url).pathname;
const languages = ['en', 'hi'];

const keys = (obj, prefix = '') =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === 'object' ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );

let failed = false;
const namespaces = new Set(languages.flatMap((l) => readdirSync(join(root, l))));
for (const ns of namespaces) {
  const sets = Object.fromEntries(
    languages.map((l) => {
      try {
        return [l, new Set(keys(JSON.parse(readFileSync(join(root, l, ns), 'utf8'))))];
      } catch {
        return [l, new Set()];
      }
    }),
  );
  for (const a of languages) {
    for (const b of languages) {
      if (a === b) continue;
      for (const k of sets[a]) {
        if (!sets[b].has(k)) {
          console.error(`${ns}: "${k}" is in ${a} but missing from ${b}`);
          failed = true;
        }
      }
    }
  }
}
if (failed) process.exit(1);
console.log(`i18n: ${namespaces.size} namespace(s) match across ${languages.join(', ')}`);
