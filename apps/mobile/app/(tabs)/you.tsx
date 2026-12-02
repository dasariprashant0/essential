import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { LANGUAGES, type Language } from '@/i18n';
import { Text, useTheme } from '@munshi/ui';

export default function YouScreen() {
  const { t, i18n } = useTranslation();
  const theme = useTheme();
  const names: Record<Language, string> = { en: t('you.english'), hi: t('you.hindi') };

  return (
    <Screen title={t('tabs.you')}>
      <Text variant="label">{t('you.language')}</Text>
      <View accessibilityRole="radiogroup" style={[styles.segmented, { borderColor: theme.colors.rule }]}>
        {LANGUAGES.map((lng) => {
          const selected = i18n.language === lng;
          return (
            <Pressable
              key={lng}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              onPress={() => i18n.changeLanguage(lng)}
              style={[
                styles.option,
                { minHeight: theme.values['control-md'] },
                selected && { backgroundColor: theme.colors.foreground },
              ]}>
              <Text color={selected ? 'background' : 'foreground'}>{names[lng]}</Text>
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', borderWidth: 1 },
  option: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
