# Contributing

Thanks for helping. This is a small project, so the process is light.

## Before you start

- Read [AGENTS.md](AGENTS.md) for the rules every change follows, and the [docs](docs/README.md) for the area you're touching.
- For a bug, open an issue with steps to reproduce, your phone model and Android version.
- For a new feature or a large change, open an issue first. Many use cases can be a new template (see [docs/architecture/templates.md](docs/architecture/templates.md)) rather than new code.
- Small fixes (typos, obvious bugs) can go straight to a pull request.

## Development

```bash
npm ci
npx expo run:android
```

Before opening a pull request, this must pass. CI runs the same.

```bash
npm run check     # format check, typecheck, lint, i18n parity, tests
```

## Guidelines

- Add app dependencies with `npx expo install <package>` so versions match the Expo SDK.
- Don't edit `android/`; it's generated. Configure native behaviour in `apps/mobile/app.config.ts` or a config plugin.
- Money is integer paise; every user-facing string goes through i18n in English and Hindi. See [conventions](docs/engineering/conventions.md).
- Keep pull requests focused on one change, and say what you tested and on which phone. Anything touching alarms must be tested on a real device.
- User data stays on the device. Don't add analytics, tracking or network calls without an ADR.
- A change to behaviour, schema or a decision updates the matching doc in the same PR.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
