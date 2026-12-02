import type { ConfigContext, ExpoConfig } from 'expo/config';

// Build variant, set per EAS profile in eas.json. Local `expo start` defaults to development.
// See docs/engineering/config.md.
type Variant = 'development' | 'preview' | 'production';
const VARIANT = (process.env.APP_VARIANT ?? 'development') as Variant;

// Decided 2 Dec 2026. PERMANENT once uploaded to Google Play. See docs/decisions/0011-name-and-package-id.md.
const PACKAGE_ID = 'com.prashantdasari.munshi';

const VARIANTS: Record<Variant, { name: string; packageSuffix: string; scheme: string }> = {
  development: { name: 'Munshi (Dev)', packageSuffix: '.dev', scheme: 'munshi-dev' },
  preview: { name: 'Munshi (Preview)', packageSuffix: '.preview', scheme: 'munshi-preview' },
  production: { name: 'Munshi', packageSuffix: '', scheme: 'munshi' },
};

const v = VARIANTS[VARIANT];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: v.name,
  slug: 'munshi',
  owner: process.env.EXPO_OWNER || undefined,
  version: '0.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: v.scheme,
  userInterfaceStyle: 'automatic',
  platforms: ['android'],
  runtimeVersion: { policy: 'fingerprint' },
  android: {
    package: `${PACKAGE_ID}${v.packageSuffix}`,
    adaptiveIcon: {
      backgroundColor: '#16120E',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    permissions: ['android.permission.SCHEDULE_EXACT_ALARM', 'android.permission.USE_EXACT_ALARM'],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        resizeMode: 'contain',
        backgroundColor: '#FAFAF5',
        dark: { backgroundColor: '#111110' },
      },
    ],
    '@react-native-community/datetimepicker',
    ['expo-notifications', { defaultChannel: 'alarms' }],
  ],
  experiments: {
    typedRoutes: true,
  },
  extra: {
    variant: VARIANT,
    eas: process.env.EAS_PROJECT_ID ? { projectId: process.env.EAS_PROJECT_ID } : undefined,
  },
});
