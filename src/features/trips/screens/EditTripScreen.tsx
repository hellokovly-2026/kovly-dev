import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import RequiredLegend from '../../../components/RequiredLegend';
import FormErrorBanner from '../../../components/FormErrorBanner';
import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { useUnsavedChangesGuard } from '../../../hooks/useUnsavedChangesGuard';
import type { AppStackParamList } from '../../../navigation/types';
import { getTrip, updateTripDetails } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { TripMealBound } from '../../../types/meal';
import type { Trip, TripDestination } from '../../../types/trip';
import DateField from '../components/DateField';
import DestinationPicker from '../components/DestinationPicker';
import MealBoundsPicker from '../components/MealBoundsPicker';
import { sanitizeMealBounds } from '../presence';
import { getTripDays } from '../utils';

type EditTripRouteProp = RouteProp<AppStackParamList, 'EditTrip'>;
type EditTripNavigationProp = NativeStackNavigationProp<AppStackParamList, 'EditTrip'>;

type MealBounds = { firstMealPeriod: TripMealBound; lastMealPeriod: TripMealBound };

function sameDestinations(a: TripDestination[], b: TripDestination[]): boolean {
  return a.length === b.length && a.every((d, i) => d.name === b[i].name && d.lat === b[i].lat && d.lng === b[i].lng);
}

// Fiche du voyage, ouverte en touchant son nom en haut des onglets : corriger
// le nom, les dates, les destinations ou les repas d'arrivée et de départ
// après la création. Tout membre peut la modifier (pas de rôle admin).
// Présences après un changement de dates : les jours retirés sont ignorés ;
// les jours ajoutés ne comptent que les participants présents "tout le
// séjour" (ceux qui ont coché certains jours devront les cocher).
export default function EditTripScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<EditTripNavigationProp>();
  const route = useRoute<EditTripRouteProp>();
  const { tripId } = route.params;
  const { showToast } = useFeedback();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [destinations, setDestinations] = useState<TripDestination[]>([]);
  const [mealBounds, setMealBounds] = useState<MealBounds>({ firstMealPeriod: 'midi', lastMealPeriod: 'soir' });
  const [isSaving, setIsSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    void getTrip(tripId).then((found) => {
      if (!isMounted || !found) return;
      setTrip(found);
      setName(found.name);
      setStartDate(found.startDate);
      setEndDate(found.endDate);
      setDestinations(found.destinations);
      setMealBounds({ firstMealPeriod: found.firstMealPeriod, lastMealPeriod: found.lastMealPeriod });
    });
    return () => {
      isMounted = false;
    };
  }, [tripId]);

  // Si les dates changent au point de ne plus laisser aucun repas, on repart
  // sur tous les repas (voir sanitizeMealBounds).
  const effectiveMealBounds: MealBounds =
    startDate && endDate ? sanitizeMealBounds({ startDate, endDate, ...mealBounds }) : mealBounds;

  const isDirty =
    !!trip &&
    (name.trim() !== trip.name ||
      startDate?.getTime() !== trip.startDate.getTime() ||
      endDate?.getTime() !== trip.endDate.getTime() ||
      !sameDestinations(destinations, trip.destinations) ||
      effectiveMealBounds.firstMealPeriod !== trip.firstMealPeriod ||
      effectiveMealBounds.lastMealPeriod !== trip.lastMealPeriod);

  const { allowLeave } = useUnsavedChangesGuard({ isDirty, onSave: () => handleSave() });

  async function handleSave() {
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
    setIsSaving(true);
    try {
      await updateTripDetails(tripId, { name: name.trim(), startDate, endDate, destinations, ...effectiveMealBounds });
      allowLeave();
      navigation.goBack();
      showToast(t('toast.tripSaved'));
    } catch {
      setErrorKey('saveFailed');
      setIsSaving(false);
    }
  }

  const daysCount = startDate && endDate && endDate >= startDate ? getTripDays(startDate, endDate).length : null;
  const errorMessage = errorKey
    ? t(errorKey === 'saveFailed' ? 'editTrip.saveFailed' : `createTrip.errors.${errorKey}`)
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
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t('editTrip.title')}
        </Text>
        <View style={styles.backButton} />
      </View>

      {!trip ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            <RequiredLegend />
            {errorMessage && <FormErrorBanner message={errorMessage} />}

            <TextField
              label={t('createTrip.nameLabel')}
              labelTone="section"
              required
              requiredLabel={t('common.required')}
              placeholder={t('createTrip.namePlaceholder')}
              value={name}
              onChangeText={setName}
              returnKeyType="done"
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
            {daysCount !== null && <Text style={styles.hint}>{t('createTrip.daysCount', { count: daysCount })}</Text>}

            {startDate && endDate && (
              <MealBoundsPicker
                startDate={startDate}
                endDate={endDate}
                firstMealPeriod={effectiveMealBounds.firstMealPeriod}
                lastMealPeriod={effectiveMealBounds.lastMealPeriod}
                onChange={setMealBounds}
              />
            )}

            <DestinationPicker label={t('createTrip.destinationsLabel')} value={destinations} onChange={setDestinations} />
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
              accessibilityState={{ disabled: !isDirty || isSaving }}
            >
              <Text style={styles.primaryButtonText}>{isSaving ? t('editTrip.saving') : t('common.save')}</Text>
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
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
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
