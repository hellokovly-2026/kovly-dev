import { useTranslation } from 'react-i18next';

import PlaceholderScreen from '../../../components/PlaceholderScreen';

export default function ExpensesScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t('screens.expenses')} />;
}
