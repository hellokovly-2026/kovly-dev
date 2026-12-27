import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { CalendarDays, ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import Tappable from '../../../components/Tappable';
import RequiredLegend from '../../../components/RequiredLegend';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import { useAuth } from '../../../hooks/useAuth';
import { useOfferNotifications } from '../../notifications/useOfferNotifications';
import { useUnsavedChangesGuard } from '../../../hooks/useUnsavedChangesGuard';
import type { AppStackParamList } from '../../../navigation/types';
import { createTrip, getLastMemberProfile, joinTrip } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type MemberColor, type TripDestination } from '../../../types/trip';
import DateField from '../components/DateField';
import DestinationPicker from '../components/DestinationPicker';
import MemberProfileFields from '../components/MemberProfileFields';
import MealBoundsPicker from '../components/MealBoundsPicker';
import PresencePicker from '../components/PresencePicker';
import { normalizePresence, sanitizeMealBounds } from '../presence';
import type { TripMealBound } from '../../../types/meal';
import { formatDateRange, getInitials, getTripDays, getUserDisplayName } from '../utils';

type CreateTripNavigationProp = NativeStackNavigationProp<AppStackParamList, 'CreateTrip'>;

type Step = 'details' | 'profile' | 'presence';
type MealBounds = { firstMealPeriod: TripMealBound; lastMealPeriod: TripMealBound };

export default function CreateTripScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<CreateTripNavigationProp>();
  const { user } = useAuth();
  const { showToast } = useFeedback();
  const offerNotifications = useOfferNotifications();

  const [step, setStep] = useState<Step>('details');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [destinations, setDestinations] = useState<TripDestination[]>([]);
  const [displayName, setDisplayName] = useState(getUserDisplayName(user));

  // Surnom par défaut : celui du dernier Moment, s'il existe et tant qu'on
  // n'a rien tapé (tests par agents, U-1).
  useEffect(() => {
    if (!user) return;
    const fallback = getUserDisplayName(user);
    let cancelled = false;
    getLastMemberProfile(user.uid)
      .then((member) => {
        if (cancelled || !member?.displayName) return;
        setDisplayName((current) => (current === fallback ? member.displayName : current));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user]);
  const [color, setColor] = useState<MemberColor>(MEMBER_COLORS[0]);
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [presence, setPresence] = useState<string[] | null>(null);
  // Par défaut : arrivée pour le dîner, départ après le déjeuner — le cas le
  // plus courant d'un séjour entre amis.
  const [mealBounds, setMealBounds] = useState<MealBounds>({
    firstMealPeriod: 'soir',
    lastMealPeriod: 'midi',
  });
  // Si les dates changent au point de ne plus laisser aucun repas, on repart
  // sur tous les repas (voir sanitizeMealBounds).
  const effectiveMealBounds: MealBounds =
    startDate && endDate ? sanitizeMealBounds({ startDate, endDate, ...mealBounds }) : mealBounds;
  const [createdTripId, setCreatedTripId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  // Tant que le voyage n'est pas créé, quitter l'écran perdrait la saisie.
  const { allowLeave } = useUnsavedChangesGuard({
    isDirty: !createdTripId && (!!name.trim() || !!startDate || !!endDate || destinations.length > 0),
  });

  const daysCount =
    startDate && endDate
      ? Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1)
      : null;

  const handleContinue = useCallback(() => {
    if (!name.trim()) {
      setErrorKey('missingName');
      return;
    }
    if (!startDate || !endDate) {
      setErrorKey('missingDates');
      return;
    }
    if (endDate < startDate) {
      setErrorKey('invalidDates');
      return;
    }
    setErrorKey(null);
    setStep('profile');
  }, [name, startDate, endDate]);

  const handleProfileContinue = useCallback(() => {
    if (!displayName.trim()) {
      setErrorKey('missingDisplayName');
      return;
    }
    setErrorKey(null);
    setStep('presence');
  }, [displayName]);

  const handleSubmit = useCallback(async () => {
    if (!user || !startDate || !endDate) return;
    setErrorKey(null);
    setIsSubmitting(true);
    try {
      // Si joinTrip a échoué lors d'une tentative précédente, on ne recrée pas
      // le voyage : on retente uniquement l'étape qui a échoué.
      let tripId = createdTripId;
      if (!tripId) {
        tripId = await createTrip(user.uid, { name: name.trim(), startDate, endDate, destinations, ...effectiveMealBounds });
        setCreatedTripId(tripId);
      }
      await joinTrip(tripId, user.uid, {
        displayName: displayName.trim(),
        color,
        photoURL,
        initials: getInitials(displayName),
        presence: normalizePresence(presence, { startDate, endDate, ...effectiveMealBounds }),
      });
      // replace : une fois le voyage créé, l'écran de création n'a plus lieu
      // d'être. Le retour depuis l'invitation ramène à l'accueil, où le voyage
      // apparaît, au lieu de l'étape "Tu es là…" dont le bouton Créer
      // réinscrirait le membre (refusé par les règles).
      allowLeave();
      await offerNotifications(user.uid);
      navigation.replace('Invite', { tripId });
      showToast(t('toast.tripCreated'));
    } catch {
      setErrorKey('unknown');
    } finally {
      setIsSubmitting(false);
    }
  }, [user, displayName, startDate, endDate, destinations, createdTripId, name, color, photoURL, presence, effectiveMealBounds, navigation, showToast, t, allowLeave]);

  const handleBack = useCallback(() => {
    if (step !== 'details') {
      setErrorKey(null);
      setStep(step === 'presence' ? 'profile' : 'details');
      return;
    }
    navigation.goBack();
  }, [step, navigation]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Tappable
            onPress={handleBack}
            style={styles.backButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <ChevronLeft size={20} color={colors.textPrimary} />
            <Text style={styles.backLabel}>{t('common.back')}</Text>
          </Tappable>

          {step === 'details' ? (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>{t('createTrip.detailsTitle')}</Text>
                <Text style={styles.subtitle}>{t('createTrip.detailsSubtitle')}</Text>
              </View>
              <RequiredLegend />

              {errorKey && <FormErrorBanner message={t(`createTrip.errors.${errorKey}`)} />}

              <TextField
                label={t('createTrip.nameLabel')}
                labelTone="section"
                required
                requiredLabel={t('common.required')}
                placeholder={t('createTrip.namePlaceholder')}
                value={name}
                onChangeText={setName}
                returnKeyType="next"
              />
              <DateField
                label={t('createTrip.startDateLabel')}
                required
                requiredLabel={t('common.required')}
                value={startDate}
                onChange={(date) => {
                  setStartDate(date);
                  if (endDate && date > endDate) setEndDate(date);
                }}
                placeholder={t('createTrip.datePlaceholder')}
              />
              <DateField
                label={t('createTrip.endDateLabel')}
                required
                requiredLabel={t('common.required')}
                value={endDate}
                onChange={setEndDate}
                placeholder={t('createTrip.datePlaceholder')}
                minimumDate={startDate ?? undefined}
              />
              {daysCount !== null && (
                <Text style={styles.hint}>{t('createTrip.daysCount', { count: daysCount })}</Text>
              )}
              {startDate && endDate && (
                <MealBoundsPicker
                  startDate={startDate}
                  endDate={endDate}
                  firstMealPeriod={effectiveMealBounds.firstMealPeriod}
                  lastMealPeriod={effectiveMealBounds.lastMealPeriod}
                  onChange={setMealBounds}
                />
              )}

              <View style={styles.destinationsSection}>
                <DestinationPicker
                  label={t('createTrip.destinationsLabel')}
                  value={destinations}
                  onChange={setDestinations}
                />
              </View>

              <Pressable
                onPress={handleContinue}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
                accessibilityRole="button"
                accessibilityLabel={t('common.continue')}
              >
                <Text style={styles.primaryButtonText}>{t('common.continue')}</Text>
              </Pressable>
            </>
          ) : step === 'profile' ? (
            <>
              <View style={styles.welcomeHeader}>
                <Text style={styles.eyebrow}>{t('createTrip.welcomeEyebrow')}</Text>
                <Text style={styles.tripName}>{name}</Text>
                {startDate && endDate && (
                  <View style={styles.datesRow}>
                    <CalendarDays size={13} color={colors.textSecondary} />
                    <Text style={styles.datesText}>{formatDateRange(startDate, endDate, i18n.language)}</Text>
                  </View>
                )}
              </View>

              {errorKey && <FormErrorBanner message={t(`createTrip.errors.${errorKey}`)} />}

              {user && (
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
              )}

              <Pressable
                onPress={handleProfileContinue}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
                accessibilityRole="button"
                accessibilityLabel={t('common.continue')}
              >
                <Text style={styles.primaryButtonText}>{t('common.continue')}</Text>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>{t('presence.stepTitle')}</Text>
                <Text style={styles.subtitle}>{t('presence.stepSubtitle')}</Text>
              </View>

              {errorKey && <FormErrorBanner message={t(`createTrip.errors.${errorKey}`)} />}

              {startDate && endDate && (
                <PresencePicker
                  trip={{ startDate, endDate, ...effectiveMealBounds }}
                  value={presence}
                  onChange={setPresence}
                />
              )}

              <Pressable
                onPress={() => void handleSubmit()}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || isSubmitting) && styles.primaryButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={isSubmitting ? t('createTrip.submitLoading') : t('createTrip.submitButton')}
              >
                <Text style={styles.primaryButtonText}>
                  {isSubmitting ? t('createTrip.submitLoading') : t('createTrip.submitButton')}
                </Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginBottom: spacing.sm },
  backLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  header: { marginBottom: spacing.lg },
  title: { ...typography.h1, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: -spacing.xs, marginBottom: spacing.md },
  destinationsSection: { marginBottom: spacing.lg },
  welcomeHeader: { alignItems: 'center', marginBottom: spacing.md },
  eyebrow: { ...typography.caption, color: colors.textSecondary },
  tripName: { ...typography.h1, color: colors.textPrimary, textAlign: 'center', marginTop: 2 },
  datesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
  datesText: { ...typography.caption, color: colors.textSecondary },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.md,
  },
  primaryButtonPressed: { opacity: 0.85 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
