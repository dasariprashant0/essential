import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Screen } from '@/components/Screen';
import { Text } from '@munshi/ui';

export default function NotFoundScreen() {
  const { t } = useTranslation();

  return (
    <Screen title={t('notFound.title')}>
      <Link href="/">
        <Text color="accent-text">{t('notFound.home')}</Text>
      </Link>
    </Screen>
  );
}
