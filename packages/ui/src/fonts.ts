// Font family names as embedded by the expo-font config plugin in apps/mobile/app.config.ts.
// On Android the family name is the font file name without its extension.
export const fonts = {
  body: 'DMMono_400Regular',
  bodyMedium: 'DMMono_500Medium',
  display: 'SpaceMono_700Bold',
  devanagari: 'NotoSansDevanagari_400Regular',
  devanagariMedium: 'NotoSansDevanagari_500Medium',
  devanagariBold: 'NotoSansDevanagari_700Bold',
} as const;

export type Script = 'latin' | 'devanagari';
