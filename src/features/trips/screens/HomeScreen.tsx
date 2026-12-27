import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Bell, CircleQuestionMark, LogOut, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import Tappable from '../../../components/Tappable';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { getTripMembers, getUserTrips, setTripStatus } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type Member, type Trip, type TripStatus } from '../../../types/trip';
import MemberAvatar from '../components/MemberAvatar';
import TripCard from '../components/TripCard';
import { getInitials, getTripTiming, getUserDisplayName } from '../utils';
import { signOutFromDevice } from '../../notifications/pushDevice';
import { useNotifications } from '../../notifications/useNotifications';
import { useOfferNotifications } from '../../notifications/useOfferNotifications';
import WhatsNewSheet from '../../whatsNew/WhatsNewSheet';

type HomeNavigationProp = NativeStackNavigationProp<AppStackParamList, 'Home'>;

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<HomeNavigationProp>();
  const { user, isLoading: isAuthLoading } = useAuth();
  const { ask, showToast } = useFeedback();
  const offerNotifications = useOfferNotifications();
  useNotifications(user?.uid);
  const [showAllNews, setShowAllNews] = useState(false);

  const [trips, setTrips] = useState<Trip[]>([]);
  const [membersByTrip, setMembersByTrip] = useState<Record<string, Member[]>>({});
  const [isLoadingTrips, setIsLoadingTrips] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const loadTrips = useCallback(async (uid: string) => {
    setLoadError(false);
    try {
      const userTrips = await getUserTrips(uid);
      const membersEntries = await Promise.all(
        userTrips.map(async (trip) => [trip.id, await getTripMembers(trip.id)] as const)
      );
      setTrips(userTrips);
      setMembersByTrip(Object.fromEntries(membersEntries));
    } catch (error) {
      // Visible dans les logs Metro / la console distante Expo Go — utile
      // pour distinguer un index Firestore manquant d'un problème de règles,
      // que l'écran ne peut pas différencier pour l'utilisateur.
      console.error('getUserTrips failed:', error);
      setLoadError(true);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    setIsLoadingTrips(true);
    void loadTrips(user.uid).finally(() => setIsLoadingTrips(false));
  }, [user, loadTrips]);

  // L'accueil reste monté sous les autres écrans : au retour (voyage créé,
  // rejoint, quitté…), on recharge la liste sans indicateur, pour qu'un
  // nouveau voyage apparaisse tout de suite.
  useEffect(() => {
    if (!user) return;
    return navigation.addListener('focus', () => {
      void loadTrips(user.uid);
    });
  }, [navigation, user, loadTrips]);

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    setIsRefreshing(true);
    await loadTrips(user.uid);
    setIsRefreshing(false);
  }, [user, loadTrips]);

  const handleToggleArchive = useCallback(
    async (trip: Trip) => {
      const nextStatus: TripStatus = trip.status === 'archived' ? 'active' : 'archived';
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? { ...t, status: nextStatus } : t)));
      try {
        await setTripStatus(trip.id, nextStatus);
        showToast(nextStatus === 'archived' ? t('toast.tripArchived') : t('toast.tripRestored'));
      } catch {
        setTrips((prev) => prev.map((t) => (t.id === trip.id ? { ...t, status: trip.status } : t)));
        showToast(t('toast.error'), 'error');
      }
    },
    [showToast, t]
  );

  // Actions secondaires d'une carte voyage, regroupées derrière "…".
  const handleTripMore = useCallback(
    async (trip: Trip) => {
      const isArchived = trip.status === 'archived';
      const choice = await ask<'share' | 'archive'>({
        title: trip.name,
        actions: [
          ...(isArchived ? [] : [{ label: t('home.share'), value: 'share' as const, style: 'option' as const }]),
          { label: isArchived ? t('home.unarchive') : t('home.archive'), value: 'archive' as const, style: 'option' as const },
          { label: t('common.cancel'), value: null as never, style: 'cancel' as const },
        ],
      });
      if (choice === 'share') navigation.navigate('Invite', { tripId: trip.id });
      if (choice === 'archive') void handleToggleArchive(trip);
    },
    [ask, t, navigation, handleToggleArchive]
  );

  // Se déconnecter est réversible (rien n'est perdu) : action neutre en
  // marine, pas en rouge "danger".
  const handleSignOutPress = useCallback(async () => {
    const choice = await ask<'signOut'>({
      title: t('home.signOutConfirmTitle'),
      message: t('home.signOutConfirmMessage'),
      actions: [
        { label: t('home.signOut'), value: 'signOut', style: 'neutral' },
        { label: t('common.cancel'), value: null as never, style: 'cancel' },
      ],
    });
    if (choice === 'signOut') void signOutFromDevice();
  }, [ask, t]);

  // Aide de l'accueil : revoir le tutoriel ou l'historique des nouveautés.
  const handleHelpPress = useCallback(async () => {
    const choice = await ask<'tutorial' | 'news'>({
      title: t('help.menuTitle'),
      actions: [
        { label: t('help.replayTutorial'), value: 'tutorial', style: 'option' },
        { label: t('whatsNew.menuItem'), value: 'news', style: 'option' },
        { label: t('common.cancel'), value: null as never, style: 'cancel' },
      ],
    });
    if (choice === 'tutorial') navigation.navigate('Onboarding');
    if (choice === 'news') setShowAllNews(true);
  }, [ask, t, navigation]);

  if (isAuthLoading) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <ActivityIndicator color={colors.primary} />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.centeredContainer}>
        <Text style={styles.emptyText}>{t('home.signedOut')}</Text>
      </SafeAreaView>
    );
  }

  // Salutation : le surnom choisi dans le voyage le plus récent, sinon le
  // prénom du compte (Google/Apple), jamais un morceau d'adresse e-mail.
  const ownMember = trips
    .map((trip) => membersByTrip[trip.id]?.find((member) => member.uid === user.uid))
    .find((member): member is Member => !!member);
  const firstName = ownMember?.displayName ?? user.displayName?.split(' ')[0] ?? '';
  const headerAvatarMember = {
    displayName: firstName,
    color: ownMember?.color ?? MEMBER_COLORS[0],
    photoURL: ownMember?.photoURL ?? user.photoURL,
    initials: ownMember?.initials ?? getInitials(firstName || getUserDisplayName(user)),
  };

  // Ordre de l'accueil (tests par agents, B-2) : les Moments en cours et à
  // venir d'abord, du plus proche au plus lointain, puis les Moments
  // terminés, du plus récent au plus ancien. Les archivés : plus récent
  // d'abord.
  const activeTrips = trips
    .filter((trip) => trip.status === 'active')
    .sort((a, b) => {
      const aPast = getTripTiming(a.startDate, a.endDate).kind === 'past';
      const bPast = getTripTiming(b.startDate, b.endDate).kind === 'past';
      if (aPast !== bPast) return aPast ? 1 : -1;
      return aPast ? b.endDate.getTime() - a.endDate.getTime() : a.startDate.getTime() - b.startDate.getTime();
    });
  const archivedTrips = trips
    .filter((trip) => trip.status === 'archived')
    .sort((a, b) => b.startDate.getTime() - a.startDate.getTime());

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} tintColor={colors.primary} />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerUser}>
            <MemberAvatar member={headerAvatarMember} size={44} />
            <Text style={styles.greeting} numberOfLines={1}>
              {/* Rien tant que les voyages chargent : évite "Bonjour !" puis "Bonjour Ananas". */}
              {isLoadingTrips ? ' ' : firstName ? t('home.greeting', { name: firstName }) : t('home.greetingNoName')}
            </Text>
          </View>
          <View style={styles.headerActions}>
          <Tappable
            onPress={() => navigation.navigate('NotificationSettings')}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('notifications.title')}
            hitSlop={6}
          >
            <Bell size={19} color={colors.textPrimary} />
          </Tappable>
          <Tappable
            onPress={() => void handleHelpPress()}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('help.open')}
            hitSlop={6}
          >
            <CircleQuestionMark size={19} color={colors.textPrimary} />
          </Tappable>
          <Tappable
            onPress={() => void handleSignOutPress()}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('home.signOut')}
            hitSlop={6}
          >
            <LogOut size={19} color={colors.textPrimary} />
          </Tappable>
          </View>
        </View>

        <Tappable
          onPress={() => navigation.navigate('CreateTrip')}
          style={styles.createButton}
          accessibilityRole="button"
        >
          <Plus size={18} color={colors.surface} />
          <Text style={styles.createButtonText}>{t('home.createTrip')}</Text>
        </Tappable>

        <Tappable
          onPress={() => navigation.navigate('JoinTrip')}
          style={styles.joinButton}
          accessibilityRole="button"
        >
          <Text style={styles.joinButtonText}>{t('home.joinTrip')}</Text>
        </Tappable>

        <Text style={styles.sectionTitle}>{t('home.myTrips')}</Text>

        {isLoadingTrips && (
          <ActivityIndicator style={styles.loadingIndicator} color={colors.primary} />
        )}

        {!isLoadingTrips && loadError && <Text style={styles.emptyText}>{t('home.loadError')}</Text>}

        {!isLoadingTrips && !loadError && activeTrips.length === 0 && (
          <Text style={styles.emptyText}>{t('home.emptyTrips')}</Text>
        )}

        {!isLoadingTrips &&
          activeTrips.map((trip) => (
            <TripCard
              key={trip.id}
              trip={trip}
              members={membersByTrip[trip.id] ?? []}
              locale={i18n.language}
              onOpen={() => navigation.navigate('TripDetail', { tripId: trip.id })}
              onMore={() => void handleTripMore(trip)}
            />
          ))}

        {!isLoadingTrips && archivedTrips.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, styles.archivedSectionTitle]}>
              {t('home.myArchivedTrips')}
            </Text>
            {archivedTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                members={membersByTrip[trip.id] ?? []}
                locale={i18n.language}
                onOpen={() => navigation.navigate('TripDetail', { tripId: trip.id })}
                onMore={() => void handleTripMore(trip)}
              />
            ))}
          </>
        )}
      </ScrollView>
      {/* Nouveautés non vues (une fois par version), ou tout l'historique
          quand on le demande depuis le menu d'aide. */}
      {showAllNews ? <WhatsNewSheet showAll onClosed={() => setShowAllNews(false)} /> : (
        // Déjà un Moment avant cette version : les notifications sont
        // proposées ici, juste après les nouveautés.
        <WhatsNewSheet
          onClosed={() => {
            if (trips.length > 0) setTimeout(() => void offerNotifications(user.uid), 400);
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  centeredContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerUser: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexShrink: 1 },
  greeting: { ...typography.h2, color: colors.textPrimary, flexShrink: 1 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 52,
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginBottom: spacing.sm,
  },
  createButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  joinButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginBottom: spacing.xl,
  },
  joinButtonText: { ...typography.bodyMedium, color: colors.primary },
  sectionTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.md },
  archivedSectionTitle: { marginTop: spacing.md },
  loadingIndicator: { marginVertical: spacing.lg },
  emptyText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
});
