# Vendored Expo agent skills

- Source: https://github.com/expo/skills (MIT, 650 Industries / Expo, see `EXPO_LICENSE`)
- Commit: `a857fb5364531d58c6e702b3398acfbf40bbaf4b`
- Path in source: `plugins/expo/skills/`

## Vendored (copied as-is)

expo-overview, expo-project-structure, expo-router, expo-ui, expo-native-ui,
expo-design-system, expo-animation, expo-data-fetching, expo-dev-client,
expo-module, expo-examples, expo-upgrade, eas-app-stores, eas-update,
eas-update-insights, eas-workflows, eas-observe

## Deliberately skipped

- eas-hosting: no web target yet
- eas-simulator: paid remote simulators; local emulator is enough
- expo-app-clip: iOS-only and not planned
- expo-brownfield, expo-dom, expo-web-to-native: not migrating an existing app
- everything under `plugins/expo-experiments`

## Updating

```bash
git clone https://github.com/expo/skills.git /tmp/expo-skills
# for each vendored skill above:
rm -rf .claude/skills/<name> && cp -R /tmp/expo-skills/plugins/expo/skills/<name> .claude/skills/
cp /tmp/expo-skills/LICENSE .claude/skills/EXPO_LICENSE
```

Then update the commit SHA above (`git -C /tmp/expo-skills rev-parse HEAD`).
