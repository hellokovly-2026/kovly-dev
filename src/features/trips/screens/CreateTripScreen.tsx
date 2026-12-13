import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { Camera, CalendarDays, ChevronLeft, X } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { createTrip, joinTrip } from '../../../repositories/tripRepository';
import { uploadAvatar } from '../../../services/firebase/storageService';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type MemberColor, type TripDestination } from '../../../types/trip';
import ColorSwatchPicker from '../components/ColorSwatchPicker';
import DateField from '../components/DateField';
import DestinationPicker from '../components/DestinationPicker';
import MemberAvatar from '../components/MemberAvatar';
import { formatDateRange, getInitials, getUserDisplayName } from '../utils';

type CreateTripNavigationProp = NativeStackNavigationProp<AppStackParamList, 'CreateTrip'>;

type Step = 'details' | 'profile';

export default function CreateTripScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<CreateTripNavigationProp>();
  const { user } = useAuth();

  const [step, setStep] = useState<Step>('details');
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<Date | null>(null);
  const [endDate, setEndDate] = useState<Date | null>(null);
  const [destinations, setDestinations] = useState<TripDestination[]>([]);
  const [displayName, setDisplayName] = useState(getUserDisplayName(user));
  const [color, setColor] = useState<MemberColor>(MEMBER_COLORS[0]);
  const [photoURL, setPhotoURL] = useState<string | null>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [createdTripId, setCreatedTripId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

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

  const handlePickPhoto = useCallback(async () => {
    if (!user) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorKey('photoPermissionDenied');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled) return;

    setErrorKey(null);
    setIsUploadingPhoto(true);
    try {
      const uploadedUrl = await uploadAvatar(user.uid, result.assets[0].uri);
      setPhotoURL(uploadedUrl);
    } catch {
      setErrorKey('photoUploadFailed');
    } finally {
      setIsUploadingPhoto(false);
    }
  }, [user]);

  const handleSubmit = useCallback(async () => {
    if (!user || !startDate || !endDate) return;
    if (!displayName.trim()) {
      setErrorKey('missingDisplayName');
      return;
    }
    setErrorKey(null);
    setIsSubmitting(true);
    try {
      // Si joinTrip a échoué lors d'une tentative précédente, on ne recrée pas
      // le voyage : on retente uniquement l'étape qui a échoué.
      let tripId = createdTripId;
      if (!tripId) {
        tripId = await createTrip(user.uid, { name: name.trim(), startDate, endDate, destinations });
        setCreatedTripId(tripId);
      }
      await joinTrip(tripId, user.uid, {
        displayName: displayName.trim(),
        color,
        photoURL,
        initials: getInitials(displayName),
      });
      // navigate (pas replace) : garde CreateTripScreen (étape profil) dans la
      // pile, pour que le bouton retour d'InviteScreen y ramène correctement.
      navigation.navigate('Invite', { tripId });
    } catch {
      setErrorKey('unknown');
    } finally {
      setIsSubmitting(false);
    }
  }, [user, displayName, startDate, endDate, destinations, createdTripId, name, color, photoURL, navigation]);

  const handleBack = useCallback(() => {
    if (step === 'profile') {
      setErrorKey(null);
      setStep('details');
      return;
    }
    navigation.goBack();
  }, [step, navigation]);

  const previewMember = {
    displayName: displayName || t('createTrip.displayNamePlaceholder'),
    color,
    photoURL,
    initials: getInitials(displayName),
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <Pressable
            onPress={handleBack}
            style={styles.backButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <ChevronLeft size={20} color={colors.textPrimary} />
            <Text style={styles.backLabel}>{t('common.back')}</Text>
          </Pressable>

          {step === 'details' ? (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>{t('createTrip.detailsTitle')}</Text>
                <Text style={styles.subtitle}>{t('createTrip.detailsSubtitle')}</Text>
              </View>

              {errorKey && <FormErrorBanner message={t(`createTrip.errors.${errorKey}`)} />}

              <TextField
                label={t('createTrip.nameLabel')}
                placeholder={t('createTrip.namePlaceholder')}
                value={name}
                onChangeText={setName}
                returnKeyType="next"
              />
              <DateField
                label={t('createTrip.startDateLabel')}
                value={startDate}
                onChange={(date) => {
                  setStartDate(date);
                  if (endDate && date > endDate) setEndDate(date);
                }}
                placeholder={t('createTrip.datePlaceholder')}
              />
              <DateField
                label={t('createTrip.endDateLabel')}
                value={endDate}
                onChange={setEndDate}
                placeholder={t('createTrip.datePlaceholder')}
                minimumDate={startDate ?? undefined}
              />
              {daysCount !== null && (
                <Text style={styles.hint}>{t('createTrip.daysCount', { count: daysCount })}</Text>
              )}

              <View style={styles.destinationsSection}>
                <Text style={styles.destinationsSectionTitle}>
                  {t('createTrip.destinationsSectionTitle')}{' '}
                  <Text style={styles.destinationsOptional}>{t('createTrip.destinationsOptional')}</Text>
                </Text>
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
          ) : (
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

              <View style={styles.avatarPreview}>
                <View style={styles.avatarWrapper}>
                  <MemberAvatar member={previewMember} size={72} />
                  {isUploadingPhoto && (
                    <View style={styles.avatarLoadingOverlay}>
                      <ActivityIndicator color={colors.surface} size="small" />
                    </View>
                  )}
                </View>
                <Text style={styles.previewName}>{displayName || t('createTrip.displayNamePlaceholder')}</Text>
              </View>

              {errorKey && <FormErrorBanner message={t(`createTrip.errors.${errorKey}`)} />}

              <TextField
                label={t('createTrip.displayNameLabel')}
                placeholder={t('createTrip.displayNamePlaceholder')}
                value={displayName}
                onChangeText={setDisplayName}
                returnKeyType="done"
              />

              <ColorSwatchPicker label={t('createTrip.colorLabel')} value={color} onChange={setColor} />

              <View style={styles.photoRow}>
                <Pressable
                  onPress={() => void handlePickPhoto()}
                  disabled={isUploadingPhoto}
                  style={styles.photoButton}
                  accessibilityRole="button"
                  accessibilityLabel={photoURL ? t('createTrip.changePhoto') : t('createTrip.addPhoto')}
                >
                  <Camera size={15} color={colors.textPrimary} />
                  <Text style={styles.photoButtonText}>
                    {photoURL ? t('createTrip.changePhoto') : t('createTrip.addPhoto')}
                  </Text>
                </Pressable>
                {photoURL && (
                  <Pressable
                    onPress={() => setPhotoURL(null)}
                    style={styles.photoClearButton}
                    accessibilityRole="button"
                    accessibilityLabel={t('createTrip.removePhoto')}
                  >
                    <X size={13} color={colors.danger} />
                    <Text style={styles.photoClearText}>{t('createTrip.removePhoto')}</Text>
                  </Pressable>
                )}
              </View>

              <Text style={styles.profileHint}>{t('createTrip.profileSubtitle')}</Text>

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
  destinationsSectionTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.sm },
  destinationsOptional: { ...typography.body, color: colors.textSecondary },
  welcomeHeader: { alignItems: 'center', marginBottom: spacing.md },
  eyebrow: { ...typography.caption, color: colors.textSecondary },
  tripName: { ...typography.h1, color: colors.textPrimary, textAlign: 'center', marginTop: 2 },
  datesRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
  datesText: { ...typography.caption, color: colors.textSecondary },
  avatarPreview: { alignItems: 'center', marginBottom: spacing.md },
  avatarWrapper: { position: 'relative' },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radii.full,
    backgroundColor: 'rgba(34, 48, 74, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: spacing.xs },
  photoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoButtonText: { ...typography.caption, color: colors.textPrimary },
  photoClearButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: spacing.xs },
  photoClearText: { ...typography.caption, color: colors.danger },
  profileHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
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
