# Vendored Monoline tokens

`native.json` (used by `src/tokens.ts`) is copied from [dasariprashant0/monoline](https://github.com/dasariprashant0/monoline) `packages/tokens/dist/native.json` at commit `1f23a5cefee079a83f4fb052cf13e76633346b9a` (monoline 0.5.0). `@monoline/tokens` is not published to npm, so it is vendored. MIT licence in `LICENSE`.

Don't edit it here. To update: build tokens in the monoline repo (`npm run tokens`), copy the file over, update the commit above, and check `docs/design/design-system.md` and `src/tokens.test.ts` still pass.

Shape: `colors.<theme>.<accent>.<token>` with themes `warm`, `dark`, `midnight` and accents `orange`, `green`, `blue`, `violet`, `rose`, `teal`, `amber`, `slate`; `values.<token>` holds spacing (`s1`–`s9`), type sizes, weights, control heights, motion durations and easing.
