// OEM battery and autostart guidance as data (docs/architecture/alarms.md, reliability item 7).
// Step ids are i18n keys under `oem.steps` in the app; `settings` is what openSettings() opens.
import oppo from '../oem/oppo.json';
import samsung from '../oem/samsung.json';
import stock from '../oem/stock.json';
import vivo from '../oem/vivo.json';
import xiaomi from '../oem/xiaomi.json';
import type { OemProfile, PermissionKind } from './types';

export type OemStep = { id: string; settings?: PermissionKind };
export type OemGuide = {
  id: string;
  label: string;
  manufacturers: string[];
  source: string;
  steps: OemStep[];
};

// JSON imports widen `settings` to string; port.test.ts checks every value is a PermissionKind.
export const OEM_GUIDES = [xiaomi, vivo, oppo, samsung, stock] as unknown as OemGuide[];

/** The guide for this phone. Matches manufacturer or brand, so a Redmi sold under Xiaomi still matches. */
export function oemGuide(profile: Pick<OemProfile, 'manufacturer' | 'brand'>): OemGuide {
  const names = [profile.manufacturer, profile.brand].map((s) => s.toLowerCase());
  return (
    OEM_GUIDES.find((g) => g.manufacturers.some((m) => names.includes(m))) ?? (stock as unknown as OemGuide)
  );
}
