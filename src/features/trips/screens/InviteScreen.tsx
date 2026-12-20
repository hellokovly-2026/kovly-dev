import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { CalendarDays, Check, ChevronLeft, Copy, Share2, TriangleAlert } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Animated, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import type { AppStackParamList } from '../../../navigation/types';
import { getTrip, getTripMembers } from '../../../repositories/tripRepository';
import { formatDateRange } from '../utils';
import { colors, radii, spacing, typography } from '../../../theme';

type InviteRouteProp = RouteProp<AppStackParamList, 'Invite'>;
type InviteNavigationProp = NativeStackNavigationProp<AppStackParamList, 'Invite'>;

// ⚠️ Lien PLACEHOLDER, pas encore un vrai lien profond fonctionnel : il n'y a
// pour l'instant aucune page web derrière (pas d'Universal Link iOS via
// apple-app-site-association, pas d'App Link Android via assetlinks.json).
// L'ouvrir depuis un navigateur ne fera rien tant que cette config n'est pas
// faite — voir CLAUDE.md > "Points en attente" pour ne pas l'oublier avant
// publication. Le domaine est dérivé du projet Firebase configuré plutôt que
// codé en dur, pour rester correct si le projet change de nom plus tard.
function buildInviteLink(tripId: string): string {
  return `https://${process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID}.web.app/join/${tripId}`;
}

const TOAST_VISIBLE_MS = 1600;

export default function InviteScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<InviteNavigationProp>();
  const route = useRoute<InviteRouteProp>();
  const { tripId } = route.params;

  const [tripName, setTripName] = useState<string | null>(null);
  const [tripDates, setTripDates] = useState<{ start: Date; end: Date } | null>(null);
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [isToastVisible, setIsToastVisible] = useState(false);
  const toastOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;
    void getTrip(tripId).then((trip) => {
      if (!isMounted || !trip) return;
      setTripName(trip.name);
      setTripDates({ start: trip.startDate, end: trip.endDate });
    });
    void getTripMembers(tripId)
      .then((members) => {
        if (isMounted) setMemberCount(members.length);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, [tripId]);

  const link = buildInviteLink(tripId);

  async function handleCopy() {
    await Clipboard.setStringAsync(link);
    setIsToastVisible(true);
    Animated.sequence([
      Animated.timing(toastOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(TOAST_VISIBLE_MS),
      Animated.timing(toastOpacity, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start(() => setIsToastVisible(false));
  }

  // Feuille de partage du téléphone (WhatsApp, Messages…), comme le montre
  // le tutoriel (tests par agents, U-2), avec un petit message qui dit d'où
  // vient le lien et quoi en faire : le toucher n'ouvre pas encore l'app
  // (texte validé par Anaïs, 2026-12-14). Le lien est dans le message, pas
  // en `url` à part, sinon il apparaît deux fois sur iOS. Là où le partage
  // n'existe pas (web sans navigator.share), on copie le lien à la place.
  async function handleShare() {
    const message = tripName ? t('invite.shareMessage', { tripName, link }) : link;
    try {
      await Share.share({ message });
    } catch {
      await handleCopy();
    }
  }

  function handleEnterTrip() {
    // Ouvert depuis la liste des participants du Moment : on y revient
    // plutôt que d'empiler le même Moment une deuxième fois.
    const { routes, index } = navigation.getState();
    const previous = routes[index - 1];
    if (previous?.name === 'TripDetail' && (previous.params as { tripId?: string } | undefined)?.tripId === tripId) {
      navigation.goBack();
      return;
    }
    navigation.replace('TripDetail', { tripId });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Tappable
        onPress={() => navigation.goBack()}
        style={styles.backButton}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft size={22} color={colors.textPrimary} />
      </Tappable>

      <View style={styles.content}>
        <View style={styles.iconBadge}>
          <Share2 size={24} color={colors.primary} />
        </View>

        <Text style={styles.title}>{t('invite.title')}</Text>

        <Text style={styles.message}>{t('invite.howToJoin')}</Text>

        <Text style={styles.linkLabel}>{t('invite.linkLabel')}</Text>
        <View style={styles.linkBox}>
          <Text style={styles.linkText} selectable numberOfLines={2}>
            {link}
          </Text>
        </View>

        <View style={styles.linkActions}>
          <Pressable
            onPress={() => void handleShare()}
            style={({ pressed }) => [styles.copyButton, styles.linkAction, pressed && styles.copyButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel={t('invite.shareButton')}
          >
            <Share2 size={16} color={colors.textPrimary} />
            <Text style={styles.copyButtonText}>{t('invite.shareButton')}</Text>
          </Pressable>
          <Pressable
            onPress={() => void handleCopy()}
            style={({ pressed }) => [styles.copyButton, styles.linkAction, pressed && styles.copyButtonPressed]}
            accessibilityRole="button"
            accessibilityLabel={t('invite.copyButton')}
          >
            <Copy size={16} color={colors.textPrimary} />
            <Text style={styles.copyButtonText}>{t('invite.copyButton')}</Text>
          </Pressable>
        </View>

        {/* Le lien n'ouvre pas encore l'app tout seul (pas de lien
            universel) : on le dit ici, comme dans le message partagé
            (textes validés par Anaïs, 2026-12-15). */}
        <View style={styles.notice}>
          <TriangleAlert size={16} color={colors.warning} />
          <Text style={styles.noticeText}>{t('invite.pasteNotice')}</Text>
        </View>

        {tripDates ? (
          <View style={styles.summaryRow}>
            <CalendarDays size={15} color={colors.textSecondary} />
            <Text style={styles.summaryText}>
              {formatDateRange(tripDates.start, tripDates.end, i18n.language)}
              {memberCount !== null ? ` · ${t('joinTrip.membersCount', { count: memberCount })}` : ''}
            </Text>
          </View>
        ) : (
          <ActivityIndicator color={colors.primary} style={styles.messageLoading} />
        )}

        <Pressable
          onPress={handleEnterTrip}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
          accessibilityRole="button"
          accessibilityLabel={t('invite.enterTrip')}
        >
          <Text style={styles.primaryButtonText}>{t('invite.enterTrip')}</Text>
        </Pressable>
      </View>

      {isToastVisible && (
        <Animated.View style={[styles.toast, { opacity: toastOpacity }]} pointerEvents="none">
          <Check size={15} color={colors.surface} />
          <Text style={styles.toastText}>{t('invite.copiedToast')}</Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  backButton: {
    width: 44,
    height: 44,
    marginLeft: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: { ...typography.h1, color: colors.textPrimary, textAlign: 'center', marginBottom: spacing.sm },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.lg },
  messageLoading: { marginBottom: spacing.lg },
  linkLabel: { ...typography.caption, color: colors.textSecondary, alignSelf: 'flex-start', marginBottom: spacing.xs },
  linkBox: {
    width: '100%',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  linkText: { ...typography.body, color: colors.textPrimary },
  copyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.xl,
    alignSelf: 'stretch',
  },
  linkActions: { flexDirection: 'row', gap: spacing.sm, alignSelf: 'stretch', marginBottom: spacing.md },
  linkAction: { flex: 1, alignSelf: 'auto', marginBottom: 0 },
  notice: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'flex-start',
    alignSelf: 'stretch',
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  noticeText: { ...typography.caption, color: colors.warning, flex: 1 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: spacing.lg },
  summaryText: { ...typography.caption, color: colors.textSecondary },
  copyButtonPressed: { opacity: 0.85 },
  copyButtonText: { ...typography.bodyMedium, color: colors.textPrimary },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    alignSelf: 'stretch',
  },
  primaryButtonPressed: { opacity: 0.85 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  toast: {
    position: 'absolute',
    bottom: spacing.xl,
    left: spacing.lg,
    right: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radii.full,
    backgroundColor: colors.textPrimary,
    paddingHorizontal: spacing.md,
  },
  toastText: { ...typography.bodyMedium, color: colors.surface },
});
