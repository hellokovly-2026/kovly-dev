import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import Tappable from '../../../components/Tappable';
import FormErrorBanner from '../../../components/FormErrorBanner';
import { useAuth } from '../../../hooks/useAuth';
import { useUnsavedChangesGuard } from '../../../hooks/useUnsavedChangesGuard';
import type { AppStackParamList } from '../../../navigation/types';
import { getTrip, getTripMembers, updateMemberProfile } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Member, MemberColor, Trip } from '../../../types/trip';
import MemberProfileFields from '../components/MemberProfileFields';
import PresencePicker from '../components/PresencePicker';
import { normalizePresence } from '../presence';
import { getInitials, getTripDays } from '../utils';

type TripProfileRouteProp = RouteProp<AppStackParamList, 'TripProfile'>;
type TripProfileNavigationProp = NativeStackNavigationProp<AppStackParamList, 'TripProfile'>;

function samePresence(a: string[] | null, b: string[] | null): boolean {
  if (a === null || b === null) return a === b;
  return a.length === b.length && a.every((key, index) => key === b[index]);
}

// "Mon profil" pour un voyage : surnom, couleur, photo et jours de présence.
// Propre à ce voyage (comme à l'inscription) — accueillera plus tard les
// allergies (voir BACKLOG.md).
export default function TripProfileScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<TripProfileNavigationProp>();
  const route = useRoute<TripProfileRouteProp>();
  const { tripId } = route.params;
  const { user } = useAuth();
  const { showToast } = useFeedback();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [member, setMember] = useState<Member | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [color, setColor] = useState<MemberColor | null>(null);
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [presence, setPresence] = useState<string[] | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let isMounted = true;
    void Promise.all([getTrip(tripId), getTripMembers(tripId)]).then(([foundTrip, members]) => {
      if (!isMounted) return;
      const me = members.find((m) => m.uid === user.uid) ?? null;
      setTrip(foundTrip);
      setMember(me);
      if (me) {
        setDisplayName(me.displayName);
        setColor(me.color);
        setPhotoURL(me.photoURL);
        setPresence(me.presence);
      }
    });
    return () => {
      isMounted = false;
    };
  }, [tripId, user]);

  const tripDays = useMemo(() => (trip ? getTripDays(trip.startDate, trip.endDate) : []), [trip]);
  const normalizedPresence = useMemo(() => normalizePresence(presence, tripDays), [presence, tripDays]);

  const isDirty =
    !!member &&
    (displayName.trim() !== member.displayName ||
      color !== member.color ||
      photoURL !== member.photoURL ||
      !samePresence(normalizedPresence, member.presence));

  const { allowLeave } = useUnsavedChangesGuard({ isDirty, onSave: () => handleSave() });

  async function handleSave() {
    if (!user || !member || !color) return;
    if (!displayName.trim()) {
      setErrorKey('missingDisplayName');
      return;
    }
    setErrorKey(null);
    setIsSaving(true);
    try {
      await updateMemberProfile(tripId, user.uid, {
        displayName: displayName.trim(),
        color,
        photoURL,
        initials: getInitials(displayName),
        presence: normalizedPresence,
      });
      allowLeave();
      navigation.goBack();
      showToast(t('toast.profileSaved'));
    } catch {
      setErrorKey('saveFailed');
      setIsSaving(false);
    }
  }

  const errorMessage = errorKey
    ? t(errorKey === 'saveFailed' ? 'tripProfile.saveFailed' : `createTrip.errors.${errorKey}`)
    : null;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Tappable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </Tappable>
        <Text style={styles.headerTitle}>{t('tripProfile.title')}</Text>
        <View style={styles.backButton} />
      </View>

      {!trip || !member || !color || !user ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
            {errorMessage && <FormErrorBanner message={errorMessage} />}

            <MemberProfileFields
              uid={user.uid}
              displayName={displayName}
              onDisplayNameChange={setDisplayName}
              color={color}
              onColorChange={setColor}
              photoURL={photoURL}
              onPhotoURLChange={setPhotoURL}
              onError={setErrorKey}
            />

            <Text style={styles.sectionTitle}>{t('presence.stepTitle')}</Text>
            <Text style={styles.sectionHint}>{t('presence.stepSubtitle')}</Text>
            <PresencePicker
              tripStartDate={trip.startDate}
              tripEndDate={trip.endDate}
              value={presence}
              onChange={setPresence}
            />
          </ScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => void handleSave()}
              disabled={!isDirty || isSaving}
              style={({ pressed }) => [
                styles.primaryButton,
                (pressed || isSaving) && styles.pressed,
                !isDirty && styles.disabled,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryButtonText}>
                {isSaving ? t('tripProfile.saving') : t('tripProfile.saveButton')}
              </Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary },
  loader: { marginTop: spacing.xl },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  sectionTitle: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.xl },
  sectionHint: { ...typography.caption, color: colors.textSecondary, marginTop: 2, marginBottom: spacing.md },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
