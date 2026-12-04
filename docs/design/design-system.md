# Design system

Lifedesk uses [Monoline](https://github.com/dasariprashant0/monoline), the maintainer's open-source UI kit. Monoline is a web kit (plain CSS and React DOM), so its React components don't run in React Native. We use its tokens and rebuild a small set of primitives in `packages/ui`.

## Tokens

`packages/ui/vendor/monoline/native.json` (vendored, see its README for the pinned commit) resolves every colour for 3 themes × 8 accents plus spacing, type sizes, weights, control heights and motion as React Native numbers.

| Use                    | Theme      | Accent                                        |
| ---------------------- | ---------- | --------------------------------------------- |
| App, light             | `warm`     | `orange`                                      |
| App, dark              | `dark`     | `orange`                                      |
| Ringing screen, always | `midnight` | `orange` set (its `accent` is lime `#AAFF00`) |

Theme follows the phone (`useColorScheme`), with an override in You. Accent is fixed to orange for v1.

Key values used everywhere:

| Token                       | Value                             | Use                                                           |
| --------------------------- | --------------------------------- | ------------------------------------------------------------- |
| `background` (warm)         | `#FAFAF5`                         | Screen                                                        |
| `foreground` / `ink-1`      | `#16120E`                         | Text, solid rules                                             |
| `muted`                     | `#706B65`                         | Secondary text, labels                                        |
| `rule`                      | 20% ink                           | Row dividers                                                  |
| `accent`                    | `#FF4500`                         | The one solid button per screen, Ring marks                   |
| `on-accent`                 | `#16120E`                         | Text on accent (dark on orange, checked for contrast)         |
| `accent-text`               | `#D13900`                         | Links                                                         |
| `danger` / `warning` / `ok` | `#B3261E` / `#8A5300` / `#1F6B3A` | Overdue, warnings, healthy                                    |
| `s4` / `s5`                 | 16 / 24                           | Gaps / page padding                                           |
| `control-md` / `control-lg` | 48 / 56                           | Touch targets: inputs and secondary buttons / primary buttons |
| `text-xs` … `text-lg`       | 11, 13, 15, 18                    | Label, small, body, emphasis                                  |
| `radius`                    | 0                                 | Square corners everywhere                                     |

Access tokens through `useTheme()` from `@munshi/ui` (`theme.colors.muted`, `theme.values`), never by hex in a screen. A lint rule against hex literals in `app/` comes with M1.

## Type

- Body and UI: **DM Mono** 400/500.
- Display (screen titles, amounts, the ringing time): **Space Mono** 700, uppercase for titles, letter-spacing -0.02em.
- Tabular numbers for all amounts and dates.
- Load with `expo-font` via the config plugin so fonts are embedded at build time, not fetched.

### Hindi

Neither DM Mono nor Space Mono has Devanagari glyphs. Hindi text needs a paired font, e.g. **Noto Sans Devanagari** (or Mukta, Hind) at a size that matches DM Mono's x-height. React Native falls back per glyph only to system fonts, so pick the family per locale in the `Text` primitive. Test with long Hindi strings; Hindi is often 20 to 40% longer than English.

### Open: mono for a mass audience

Monoline's mono type and stark look suit technical users. The plan is to test the `sans` font option and the `soft` corner option with 5 to 10 non-technical users before launch. Both are one setting each in `packages/ui`.

## Primitives (packages/ui)

About 14, built from tokens. Following Monoline's "second use" rule, move them into a `packages/react-native` in the monoline repo once they settle.

| Primitive         | Variants / notes                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------- |
| `Text`            | Roles: `body`, `small`, `label` (11, uppercase, 0.1em tracking, muted), `display`, `amount` |
| `Button`          | `solid` (accent), `line`, `ghost`, `danger`. One `solid` per screen                         |
| `Row`             | Divider-separated list row: title, meta, trailing value, chevron-free                       |
| `Field` + `Input` | Label above, 1px border, 48 high; money input with ₹ prefix                                 |
| `Segmented`       | Alert level picker, Paid with                                                               |
| `Chip`            | Multi-select (onboarding, categories); pressed = ink fill                                   |
| `Switch`          |                                                                                             |
| `Badge`           | Pack, status                                                                                |
| `Banner`          | Health warning with Fix action; left 3px rule in status colour                              |
| `Toast`           | With Undo, 5 s                                                                              |
| `Facts`           | Key/value list (`dl`)                                                                       |
| `Empty`           | Empty state with one action                                                                 |
| `CheckInRow`      | Name, question, Yes / No (or options sheet)                                                 |
| `TabBar`          | Four word tabs, active underline in accent                                                  |

Rules from the designs: rules not boxes, ink density instead of new colours, plain-words copy, no icons in tabs, no emoji.

## The ringing screen

Always the `midnight` theme regardless of phone theme. Big time (Space Mono 96), date, title, note, "Set by you, N days ago". Stop and open is the one lime button; snooze options below. Must work over the lock screen (`showWhenLocked`, `turnScreenOn` on the activity).

## App icon and splash

- Chosen 2 Dec: **bahi-khata ledger**, an orange cloth-bound book with a white string, on a dark background.
- Made 2 Dec from the design canvas SVG (108-unit grid, book inside the 66 dp safe zone): `apps/mobile/assets/images/` has `icon.png` (1024 master), `android-icon-{foreground,background,monochrome}.png`, `splash-icon.png` and `notification-icon.png` (white glyph, 96 px; wire it into the `expo-notifications` `icon` option in M2 so reminders don't show a grey square). `apps/mobile/assets/store/` has the 512 px Play icon and the 1024 × 500 feature graphic.
- Splash: the mark centred on the theme background, held only until the database opens and migrations run. No animation.

## Accessibility

- Touch targets ≥ 48 dp.
- Text contrast 4.5:1, including muted labels on warm background (`#706B65` on `#FAFAF5` passes).
- Every icon-only control gets an `accessibilityLabel` in both languages.
- Respect the system font scale; test at 1.3×. Layouts must not clip.
- Colour is never the only signal: overdue also says "overdue".
