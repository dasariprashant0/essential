import { createContext, useContext, type ReactNode } from 'react';

import type { Script } from './fonts';
import { resolveTheme, type Theme, type ThemeName } from './tokens';

type UiContext = { theme: Theme; script: Script };

const Context = createContext<UiContext>({ theme: resolveTheme('warm'), script: 'latin' });

type Props = {
  theme: ThemeName;
  /** Devanagari when the UI language is Hindi, so Text picks a font that has the glyphs. */
  script: Script;
  children: ReactNode;
};

export function ThemeProvider({ theme, script, children }: Props) {
  return <Context.Provider value={{ theme: resolveTheme(theme), script }}>{children}</Context.Provider>;
}

export function useTheme(): Theme {
  return useContext(Context).theme;
}

export function useScript(): Script {
  return useContext(Context).script;
}
