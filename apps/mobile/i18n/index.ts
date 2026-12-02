import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import enCommon from './en/common.json';
import enMoney from './en/money.json';
import enYou from './en/you.json';
import hiCommon from './hi/common.json';
import hiMoney from './hi/money.json';
import hiYou from './hi/you.json';

export const LANGUAGES = ['en', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];

export const resources = {
  en: { common: enCommon, money: enMoney, you: enYou },
  hi: { common: hiCommon, money: hiMoney, you: hiYou },
} as const;

function deviceLanguage(): Language {
  const code = getLocales()[0]?.languageCode;
  return code === 'hi' ? 'hi' : 'en';
}

export const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: deviceLanguage(),
  fallbackLng: 'en',
  defaultNS: 'common',
  ns: ['common', 'money', 'you'],
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
