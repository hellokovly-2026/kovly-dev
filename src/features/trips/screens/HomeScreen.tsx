import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { LogOut, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { getTripMembers, getUserTrips, setTripStatus } from '../../../repositories/tripRepository';
import { signOut } from '../../../services/firebase/config';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type Member, type Trip, type TripStatus } from '../../../types/trip';
import MemberAvatar from '../components/MemberAvatar';
import TripCard from '../components/TripCard';
import { getInitials, getUserDisplayName } from '../utils';

type HomeNavigationProp = NativeStackNavigationProp<AppStackParamList, 'Home'>;

export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useNavigation<HomeNavigationProp>();
  const { user, isLoading: isAuthLoading } = useAuth();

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

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    setIsRefreshing(true);
    await loadTrips(user.uid);
    setIsRefreshing(false);
  }, [user, loadTrips]);

  const handleToggleArchive = useCallback(async (trip: Trip) => {
    const nextStatus: TripStatus = trip.status === 'archived' ? 'active' : 'archived';
    setTrips((prev) => prev.map((t) => (t.id === trip.id ? { ...t, status: nextStatus } : t)));
    try {
      await setTripStatus(trip.id, nextStatus);
    } catch {
      setTrips((prev) => prev.map((t) => (t.id === trip.id ? { ...t, status: trip.status } : t)));
    }
  }, []);

  const handleSignOutPress = useCallback(() => {
    Alert.alert(t('home.signOutConfirmTitle'), t('home.signOutConfirmMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('home.signOut'),
        style: 'destructive',
        onPress: () => {
          void signOut();
        },
      },
    ]);
  }, [t]);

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

  const firstName = getUserDisplayName(user);
  const headerAvatarMember = {
    displayName: firstName,
    color: MEMBER_COLORS[0],
    photoURL: user.photoURL,
    initials: getInitials(firstName),
  };

  const activeTrips = trips.filter((trip) => trip.status === 'active');
  const archivedTrips = trips.filter((trip) => trip.status === 'archived');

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
              {t('home.greeting', { name: firstName })}
            </Text>
          </View>
          <Tappable
            onPress={handleSignOutPress}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel={t('home.signOut')}
            hitSlop={6}
          >
            <LogOut size={19} color={colors.textPrimary} />
          </Tappable>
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
              onShare={() => navigation.navigate('Invite', { tripId: trip.id })}
              onToggleArchive={() => void handleToggleArchive(trip)}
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
                onShare={() => navigation.navigate('Invite', { tripId: trip.id })}
                onToggleArchive={() => void handleToggleArchive(trip)}
              />
            ))}
          </>
        )}
      </ScrollView>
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
