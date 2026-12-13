import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import Tappable from '../../../components/Tappable';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { subscribeToMember } from '../../../repositories/tripRepository';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';

interface TripProfileButtonProps {
  tripId: string;
}

// Avatar du participant en haut à droite des onglets du voyage : ouvre son
// profil pour ce voyage (surnom, couleur, photo, jours de présence).
export default function TripProfileButton({ tripId }: TripProfileButtonProps) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();
  const [member, setMember] = useState<Member | null>(null);

  useEffect(() => {
    if (!user) return undefined;
    return subscribeToMember(tripId, user.uid, setMember);
  }, [tripId, user]);

  return (
    <Tappable
      onPress={() => navigation.navigate('TripProfile', { tripId })}
      style={styles.button}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={t('tripProfile.open')}
    >
      {member && <MemberAvatar member={member} size={32} />}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
