// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

const noRN = [
  'react',
  'react-native',
  'react-native-*',
  'expo',
  'expo-*',
  '@expo/*',
  '@munshi/ui',
  '@munshi/alarms',
];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['**/dist/*', '**/node_modules/*', '**/.expo/*', '.claude/*'],
  },
  {
    settings: {
      'import/resolver': {
        typescript: { project: ['apps/mobile/tsconfig.json', 'packages/*/tsconfig.json'] },
      },
    },
  },
  // Layering rules: docs/architecture/overview.md#layering-rules
  {
    files: ['packages/core/**', 'packages/templates/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: noRN, message: 'core and templates are pure TypeScript (ADR 0009).' }] },
      ],
    },
  },
  {
    files: ['apps/mobile/app/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'expo-sqlite', message: 'Screens go through hooks and @munshi/db.' },
            { name: 'expo-notifications', message: 'Screens never book alerts; use the planner (ADR 0007).' },
            { name: '@munshi/alarms', message: 'Screens never book alerts; use the planner (ADR 0007).' },
          ],
        },
      ],
    },
  },
]);
