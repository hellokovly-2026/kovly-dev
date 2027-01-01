import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as Clipboard from 'expo-clipboard';
import { ChevronLeft, House, Link2, MapPin, Wifi } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, Linking, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import Tappable from '../../../components/Tappable';
import { useLodging } from '../../../hooks/useLodging';
import type { AppStackParamList } from '../../../navigation/types';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../../theme';
import type { Lodging } from '../../../types/lodging';
import { isLodgingEmpty, listingHost, mapsUrl } from '../lodging';

// Page « Logement » : tout ce qu'on cherche en arrivant, réservé aux
// participants. Une information non remplie n'apparaît pas.
export default function LodgingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'Lodging'>>();
  const { tripId } = useRoute<RouteProp<AppStackParamList, 'Lodging'>>().params;
  const { status, lodging } = useLodging(tripId);
  const isEmpty = isLodgingEmpty(lodging);

  function edit() {
    navigation.navigate('EditLodging', { tripId });
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={styles.headerSide}>
          <Tappable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <ChevronLeft size={22} color={colors.textPrimary} />
          </Tappable>
        </View>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t('lodging.title')}
        </Text>
        <View style={[styles.headerSide, styles.headerRight]}>
          {status === 'ready' && !isEmpty && (
            <Tappable onPress={edit} style={styles.action} accessibilityRole="button">
              <Text style={styles.actionText}>{t('lodging.edit')}</Text>
            </Tappable>
          )}
        </View>
      </View>

      {status === 'loading' && <ActivityIndicator style={styles.loader} color={colors.primary} />}
      {status === 'error' && <Text style={styles.message}>{t('lodging.loadError')}</Text>}
      {status === 'ready' &&
        (lodging && !isEmpty ? (
          <LodgingDetails lodging={lodging} />
        ) : (
          <View style={styles.empty}>
            <House size={28} color={colors.textSecondary} />
            <Text style={styles.message}>{t('lodging.empty')}</Text>
            <Tappable onPress={edit} style={styles.action} accessibilityRole="button">
              <Text style={styles.actionText}>{t('lodging.add')}</Text>
            </Tappable>
          </View>
        ))}
    </SafeAreaView>
  );
}

function LodgingDetails({ lodging }: { lodging: Lodging }) {
  const { t } = useTranslation();
  const { showToast } = useFeedback();
  const { photoUrl, listingUrl, address, checkIn, checkOut, wifiName, wifiCode, arrivalNotes } = lodging;

  async function openUrl(url: string, fallback?: string) {
    try {
      await Linking.openURL(url);
    } catch {
      if (fallback) void openUrl(fallback);
      else showToast(t('toast.error'), 'error');
    }
  }

  async function copy(text: string, message: string) {
    await Clipboard.setStringAsync(text);
    showToast(message);
  }

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {photoUrl && (
        <Image source={{ uri: photoUrl }} style={styles.photo} resizeMode="cover" accessibilityLabel={t('lodging.photo')} />
      )}

      {listingUrl && (
        <View style={styles.card}>
          <Link2 size={20} color={colors.textPrimary} />
          <View style={styles.cardBody}>
            <Text style={styles.value}>{t('lodging.listing')}</Text>
            <Text style={styles.caption} numberOfLines={1}>
              {listingHost(listingUrl)}
            </Text>
          </View>
          <CardAction label={t('lodging.openListing')} onPress={() => void openUrl(listingUrl)} />
        </View>
      )}

      {address && (
        <View style={styles.card}>
          <MapPin size={20} color={colors.textPrimary} />
          <View style={styles.cardBody}>
            <Info label={t('lodging.address')}>{address}</Info>
          </View>
          <CardAction
            label={t('lodging.directions')}
            onPress={() => void openUrl(mapsUrl(address, Platform.OS), mapsUrl(address, 'web'))}
          />
        </View>
      )}

      {(checkIn || checkOut) && (
        <View style={[styles.card, styles.cardTop]}>
          {checkIn && (
            <View style={styles.cardBody}>
              <Info label={t('lodging.checkIn')}>{checkIn}</Info>
            </View>
          )}
          {checkOut && (
            <View style={styles.cardBody}>
              <Info label={t('lodging.checkOut')}>{checkOut}</Info>
            </View>
          )}
        </View>
      )}

      {(wifiName || wifiCode) && (
        <View style={styles.card}>
          <Wifi size={20} color={colors.textPrimary} />
          <View style={[styles.cardBody, styles.wifi]}>
            {wifiName && <Info label={t('lodging.wifiName')}>{wifiName}</Info>}
            {wifiCode && (
              <Info label={t('lodging.wifiCode')} strong>
                {wifiCode}
              </Info>
            )}
          </View>
          {wifiCode && (
            <CardAction label={t('lodging.copyWifi')} onPress={() => void copy(wifiCode, t('toast.wifiCopied'))} />
          )}
        </View>
      )}

      {arrivalNotes && (
        <View style={[styles.card, styles.cardColumn]}>
          <View style={styles.notesHeader}>
            <Text style={[styles.caption, styles.cardBody]}>{t('lodging.arrivalNotes')}</Text>
            <CardAction
              label={t('lodging.copy')}
              accessibilityLabel={t('lodging.copyNotes')}
              onPress={() => void copy(arrivalNotes, t('toast.notesCopied'))}
            />
          </View>
          <Text style={styles.value} selectable>
            {arrivalNotes}
          </Text>
        </View>
      )}
    </ScrollView>
  );
}

function Info({ label, strong = false, children }: { label: string; strong?: boolean; children: ReactNode }) {
  return (
    <View>
      <Text style={styles.caption}>{label}</Text>
      <Text style={[styles.value, strong && styles.valueStrong]} selectable>
        {children}
      </Text>
    </View>
  );
}

function CardAction({
  label,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Tappable
      onPress={onPress}
      style={styles.action}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      <Text style={styles.actionText}>{label}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm },
  headerSide: { width: 84 },
  headerRight: { alignItems: 'flex-end', paddingRight: spacing.sm },
  backButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary, flex: 1, textAlign: 'center' },
  loader: { marginTop: spacing.xl },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', padding: spacing.md },
  empty: { alignItems: 'center', paddingHorizontal: spacing.lg, paddingTop: spacing.xl * 2 },
  content: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl, gap: spacing.sm },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 60,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardTop: { alignItems: 'flex-start' },
  cardColumn: { flexDirection: 'column', alignItems: 'stretch', gap: 0, paddingBottom: spacing.md },
  cardBody: { flex: 1 },
  wifi: { gap: spacing.xs },
  notesHeader: { flexDirection: 'row', alignItems: 'center' },
  caption: { ...typography.caption, color: colors.textSecondary },
  value: { ...typography.body, color: colors.textPrimary },
  valueStrong: { ...typography.title },
  action: { minHeight: TOUCH_TARGET, justifyContent: 'center' },
  actionText: { ...typography.bodyMedium, color: colors.primary },
});
