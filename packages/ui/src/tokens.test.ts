import { describe, expect, it } from 'vitest';

import { resolveTheme, themeForScheme } from './tokens';

describe('tokens', () => {
  it('uses the warm theme with the orange accent for light mode', () => {
    const t = themeForScheme('light');
    expect(t.name).toBe('warm');
    expect(t.colors.background).toBe('#FAFAF5');
    expect(t.colors.accent).toBe('#FF4500');
  });

  it('falls back to warm when the scheme is unknown', () => {
    expect(themeForScheme(null).name).toBe('warm');
  });

  it('uses dark for dark mode', () => {
    expect(themeForScheme('dark').colors.background).toBe('#111110');
  });

  it('gives the ringing screen a lime action colour', () => {
    expect(resolveTheme('midnight').colors.accent).toBe('#AAFF00');
  });

  it('keeps touch targets at least 48', () => {
    expect(resolveTheme('warm').values['control-md']).toBeGreaterThanOrEqual(48);
  });
});
