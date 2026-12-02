# Contributing

Thanks for helping. This is a small project, so the process is light.

## Before you start

- For a bug, open an issue with steps to reproduce, your phone model and Android version.
- For a new feature or a large change, open an issue first so we can agree on the approach before you write code.
- Small fixes (typos, obvious bugs) can go straight to a pull request.

## Development

```bash
npm install
npx expo run:android
```

Before opening a pull request, make sure both of these pass. CI runs the same checks.

```bash
npx tsc --noEmit
npx expo lint
```

## Guidelines

- Use `npx expo install <package>` to add dependencies, so versions match the Expo SDK.
- Keep screen code in `app/` and logic in `lib/`.
- Don't edit `android/` or `ios/` by hand; they are generated. Configure native behaviour in `app.json` or a config plugin.
- Keep pull requests focused on one change, and describe what you tested and on which device.
- User data stays on the device. Don't add analytics, tracking or network calls without discussing it in an issue first.

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
