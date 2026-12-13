import { useTranslation } from 'react-i18next';

import PlaceholderScreen from '../../../components/PlaceholderScreen';

export default function JoinTripScreen() {
  const { t } = useTranslation();
  return <PlaceholderScreen title={t('screens.joinTrip')} />;
}
