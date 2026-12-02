import native from '../vendor/monoline/native.json';

export type ThemeName = 'warm' | 'dark' | 'midnight';
export type ColorScheme = 'light' | 'dark';

type Palette = (typeof native.colors)['warm']['orange'];
export type ColorToken = keyof Palette;
export type ValueToken = keyof typeof native.values;
export type SpaceToken = 's1' | 's2' | 's3' | 's4' | 's5' | 's6' | 's7' | 's8' | 's9';

export type Theme = {
  name: ThemeName;
  colors: Palette;
  values: typeof native.values;
};

// Munshi uses the orange accent everywhere (docs/design/design-system.md).
const ACCENT = 'orange';

export function resolveTheme(name: ThemeName): Theme {
  return { name, colors: native.colors[name][ACCENT], values: native.values };
}

export function themeForScheme(scheme: ColorScheme | null | undefined): Theme {
  return resolveTheme(scheme === 'dark' ? 'dark' : 'warm');
}
