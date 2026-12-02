import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { Text } from '@munshi/ui';

export default function TodayScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.today')}>
      <Text color="muted">{t('today.empty')}</Text>
    </Screen>
  );
}
