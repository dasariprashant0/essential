import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { Text } from '@munshi/ui';

export default function MoneyScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('tabs.money')}>
      <Text color="muted">{t('money.empty')}</Text>
    </Screen>
  );
}
