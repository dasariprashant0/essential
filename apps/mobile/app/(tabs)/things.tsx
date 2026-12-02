import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { Text } from '@munshi/ui';

export default function ThingsScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.things')}>
      <Text color="muted">{t('things.empty')}</Text>
    </Screen>
  );
}
