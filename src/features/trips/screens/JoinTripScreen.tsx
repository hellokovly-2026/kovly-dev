import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { CalendarDays, ChevronLeft, ClipboardPaste, Users } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import Tappable from '../../../components/Tappable';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import { useAuth } from '../../../hooks/useAuth';
import { useOfferNotifications } from '../../notifications/useOfferNotifications';
import type { AppStackParamList } from '../../../navigation/types';
import { getLastMemberProfile, getTrip, getTripMembers, joinTrip } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type Member, type MemberColor, type Trip } from '../../../types/trip';
import MemberAvatar from '../components/MemberAvatar';
import MemberProfileFields from '../components/MemberProfileFields';
import PresencePicker from '../components/PresencePicker';
import { normalizePresence } from '../presence';
import { formatDateRange, getInitials, getUserDisplayName } from '../utils';

type JoinTripRouteProp = RouteProp<AppStackParamList, 'JoinTrip'>;
type JoinTripNavigationProp = NativeStackNavigationProp<AppStackParamList, 'JoinTrip'>;

type Step = 'link' | 'profile' | 'presence';

const MAX_AVATARS_SHOWN = 5;

// Extrait l'ID du voyage d'un lien d'invitation (…/join/<id>, voir
// InviteScreen) ou accepte l'ID seul. Les IDs Firestore auto-générés font 20
// caractères alphanumériques.
export function parseTripId(input: string): string | null {
  const trimmed = input.trim();
  const fromLink = trimmed.match(/\/join\/([A-Za-z0-9]+)/);
  if (fromLink) return fromLink[1];
  return /^[A-Za-z0-9]{15,40}$/.test(trimmed) ? trimmed : null;
}

// Rejoindre un voyage à partir du lien d'invitation (modèle Tricount : accès
// par lien, pas de mot de passe ni de rôle organisateur). Deux étapes :
// 1) coller le lien → on retrouve le voyage et on le montre (nom, dates,
//    membres) pour confirmer que c'est le bon ;
// 2) choisir son profil pour ce voyage, comme à la création.
// Si l'utilisateur en fait déjà partie, on l'y emmène directement.
// `tripId` en paramètre servira quand le lien ouvrira l'app directement
// (Universal Links / App Links, voir CLAUDE.md > Points en attente).
export default function JoinTripScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<JoinTripNavigationProp>();
  const route = useRoute<JoinTripRouteProp>();
  const { user } = useAuth();
  const { showToast } = useFeedback();
  const offerNotifications = useOfferNotifications();

  const [step, setStep] = useState<Step>('link');
  const [linkInput, setLinkInput] = useState('');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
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
  const [isLoading, setIsLoading] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const lookUpTrip = useCallback(
    async (tripId: string) => {
      if (!user) return;
      setErrorKey(null);
      setIsLoading(true);
      try {
        const foundTrip = await getTrip(tripId);
        if (!foundTrip) {
          setErrorKey('notFound');
          return;
        }
        const tripMembers = await getTripMembers(tripId);
        if (tripMembers.some((member) => member.uid === user.uid)) {
          navigation.replace('TripDetail', { tripId });
          return;
        }
        setTrip(foundTrip);
        setMembers(tripMembers);
        // Propose une couleur que personne n'a encore prise dans ce voyage.
        const takenColors = new Set(tripMembers.map((member) => member.color));
        setColor(MEMBER_COLORS.find((c) => !takenColors.has(c)) ?? MEMBER_COLORS[0]);
        setStep('profile');
      } catch {
        setErrorKey('notFound');
      } finally {
        setIsLoading(false);
      }
    },
    [user, navigation]
  );

  useEffect(() => {
    const tripIdParam = route.params?.tripId;
    if (tripIdParam) void lookUpTrip(tripIdParam);
  }, [route.params?.tripId, lookUpTrip]);

  async function handlePaste() {
    const text = await Clipboard.getStringAsync();
    if (text) setLinkInput(text);
  }

  function handleContinue() {
    const tripId = parseTripId(linkInput);
    if (!tripId) {
      setErrorKey('invalidLink');
      return;
    }
    void lookUpTrip(tripId);
  }

  function handleProfileContinue() {
    if (!displayName.trim()) {
      setErrorKey('missingDisplayName');
      return;
    }
    setErrorKey(null);
    setStep('presence');
  }

  async function handleJoin() {
    if (!user || !trip) return;
    setErrorKey(null);
    setIsLoading(true);
    try {
      await joinTrip(trip.id, user.uid, {
        displayName: displayName.trim(),
        color,
        photoURL,
        initials: getInitials(displayName),
        presence: normalizePresence(presence, trip),
      });
      await offerNotifications(user.uid);
      navigation.replace('TripDetail', { tripId: trip.id });
      showToast(t('toast.tripJoined', { name: trip.name }));
    } catch {
      setErrorKey('joinFailed');
      setIsLoading(false);
    }
  }

  function handleBack() {
    if (step !== 'link') {
      setErrorKey(null);
      setStep(step === 'presence' ? 'profile' : 'link');
      return;
    }
    navigation.goBack();
  }

  // Les erreurs de photo viennent du formulaire de profil partagé
  // (clés createTrip.errors.*), les autres sont propres à cet écran.
  const errorMessage = errorKey
    ? t(errorKey.startsWith('photo') || errorKey === 'missingDisplayName' ? `createTrip.errors.${errorKey}` : `joinTrip.errors.${errorKey}`)
    : null;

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

          {step === 'link' || !trip ? (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>{t('joinTrip.title')}</Text>
                <Text style={styles.subtitle}>{t('joinTrip.subtitle')}</Text>
              </View>

              {errorMessage && <FormErrorBanner message={errorMessage} />}

              <TextField
                label={t('joinTrip.linkLabel')}
                placeholder={t('joinTrip.linkPlaceholder')}
                value={linkInput}
                onChangeText={setLinkInput}
                autoCapitalize="none"
                autoComplete="off"
                returnKeyType="go"
                onSubmitEditing={handleContinue}
              />

              <Tappable
                onPress={() => void handlePaste()}
                style={styles.pasteButton}
                accessibilityRole="button"
                accessibilityLabel={t('joinTrip.pasteButton')}
              >
                <ClipboardPaste size={15} color={colors.textPrimary} />
                <Text style={styles.pasteButtonText}>{t('joinTrip.pasteButton')}</Text>
              </Tappable>

              <Pressable
                onPress={handleContinue}
                disabled={isLoading || !linkInput.trim()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || isLoading) && styles.primaryButtonPressed,
                  !linkInput.trim() && styles.primaryButtonDisabled,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>
                  {isLoading ? t('joinTrip.searching') : t('common.continue')}
                </Text>
              </Pressable>
            </>
          ) : step === 'profile' ? (
            <>
              <View style={styles.tripCard}>
                <Text style={styles.eyebrow}>{t('joinTrip.youAreJoining')}</Text>
                <Text style={styles.tripName}>{trip.name}</Text>
                <View style={styles.metaRow}>
                  <CalendarDays size={13} color={colors.textSecondary} />
                  <Text style={styles.metaText}>{formatDateRange(trip.startDate, trip.endDate, i18n.language)}</Text>
                </View>
                <View style={styles.membersRow}>
                  <View style={styles.avatarStack}>
                    {members.slice(0, MAX_AVATARS_SHOWN).map((member, index) => (
                      <View key={member.uid} style={[styles.stackedAvatar, index > 0 && styles.stackedAvatarOverlap]}>
                        <MemberAvatar member={member} size={28} />
                      </View>
                    ))}
                  </View>
                  <Users size={13} color={colors.textSecondary} />
                  <Text style={styles.metaText}>{t('joinTrip.membersCount', { count: members.length })}</Text>
                </View>
              </View>

              <Text style={styles.sectionTitle}>{t('joinTrip.profileTitle')}</Text>

              {errorMessage && <FormErrorBanner message={errorMessage} />}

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

              {errorMessage && <FormErrorBanner message={errorMessage} />}

              <PresencePicker
                trip={trip}
                value={presence}
                onChange={setPresence}
              />

              <Pressable
                onPress={() => void handleJoin()}
                disabled={isLoading}
                style={({ pressed }) => [styles.primaryButton, (pressed || isLoading) && styles.primaryButtonPressed]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>
                  {isLoading ? t('joinTrip.joining') : t('joinTrip.joinButton')}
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
  pasteButton: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.md,
    marginTop: -spacing.xs,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  pasteButtonText: { ...typography.caption, fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  tripCard: {
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  eyebrow: { ...typography.caption, color: colors.textSecondary },
  tripName: { ...typography.h1, color: colors.textPrimary, textAlign: 'center', marginTop: 2 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.xs },
  metaText: { ...typography.caption, color: colors.textSecondary },
  membersRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm },
  avatarStack: { flexDirection: 'row', marginRight: spacing.xs },
  stackedAvatar: { borderRadius: radii.full, borderWidth: 2, borderColor: colors.surface },
  stackedAvatarOverlap: { marginLeft: -10 },
  sectionTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.md },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.lg,
  },
  primaryButtonPressed: { opacity: 0.85 },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
