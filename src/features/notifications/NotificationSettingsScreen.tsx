import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, AppState, Linking, Platform, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../components/FeedbackProvider';
import Tappable from '../../components/Tappable';
import { useAuth } from '../../hooks/useAuth';
import type { AppStackParamList } from '../../navigation/types';
import { getNotificationSettings, saveNotificationSettings } from '../../repositories/notificationRepository';
import { getPushStatus, requestPush } from '../../services/notifications';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../theme';
import {
  NOTIFICATION_CHANNELS,
  type NotificationChannel,
  type NotificationSettings,
  type PushStatus,
} from '../../types/notifications';
import { syncPushDevice } from './pushDevice';

export default function NotificationSettingsScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'NotificationSettings'>>();
  const { user } = useAuth();
  const { showToast } = useFeedback();
  const uid = user?.uid;
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [status, setStatus] = useState<PushStatus | null>(null);

  useEffect(() => {
    if (!uid) return;
    let isMounted = true;
    getNotificationSettings(uid)
      .then((found) => isMounted && setSettings(found))
      .catch(() => isMounted && setLoadError(true));
    return () => {
      isMounted = false;
    };
  }, [uid]);

  // Relu au retour des réglages du téléphone.
  const refreshStatus = useCallback(async () => {
    const next = await getPushStatus();
    setStatus(next);
    if (uid && next === 'granted') void syncPushDevice(uid);
  }, [uid]);

  useEffect(() => {
    void refreshStatus();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refreshStatus();
    });
    return () => subscription.remove();
  }, [refreshStatus]);

  async function handleEnable() {
    if (status === 'denied') {
      await Linking.openSettings();
      return;
    }
    await requestPush();
    await refreshStatus();
  }

  async function handleToggle(channel: NotificationChannel, value: boolean) {
    if (!uid || !settings) return;
    const next = { ...settings, [channel]: value };
    setSettings(next);
    try {
      await saveNotificationSettings(uid, next);
    } catch {
      setSettings(settings);
      showToast(t('toast.error'), 'error');
    }
  }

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
        <Text style={styles.headerTitle}>{t('notifications.title')}</Text>
        <View style={styles.backButton} />
      </View>

      {loadError ? (
        <Text style={styles.error}>{t('notifications.loadError')}</Text>
      ) : !settings || !status ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {status !== 'granted' && (
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{t(`notifications.status.${status}`)}</Text>
              {status !== 'unsupported' && (
                <Tappable onPress={() => void handleEnable()} style={styles.button} accessibilityRole="button">
                  <Text style={styles.buttonText}>
                    {t(status === 'denied' ? 'notifications.openSettings' : 'notifications.offer.accept')}
                  </Text>
                </Tappable>
              )}
            </View>
          )}
          <Text style={styles.intro}>{t('notifications.intro')}</Text>
          {NOTIFICATION_CHANNELS.map((channel) => (
            <View key={channel} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{t(`notifications.channels.${channel}.title`)}</Text>
                <Text style={styles.rowHint}>{t(`notifications.channels.${channel}.hint`)}</Text>
              </View>
              <Switch
                value={settings[channel]}
                onValueChange={(value) => void handleToggle(channel, value)}
                trackColor={{ true: colors.primary, false: colors.border }}
                thumbColor={colors.surface}
                // Web : sans elle, le bouton allumé garde un vert par défaut.
                {...(Platform.OS === 'web' ? { activeThumbColor: colors.surface } : {})}
                accessibilityLabel={t(`notifications.channels.${channel}.title`)}
              />
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  backButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary },
  loader: { marginTop: spacing.xl },
  error: { ...typography.body, color: colors.textSecondary, padding: spacing.lg },
  content: { padding: spacing.lg },
  notice: { backgroundColor: colors.primarySoft, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.lg, gap: spacing.md },
  noticeText: { ...typography.body, color: colors.textPrimary },
  button: {
    minHeight: TOUCH_TARGET,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { ...typography.bodyMedium, color: colors.surface },
  intro: { ...typography.caption, color: colors.textSecondary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  rowHint: { ...typography.caption, fontWeight: '400', color: colors.textSecondary },
});
