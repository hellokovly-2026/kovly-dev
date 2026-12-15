import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft, MailCheck } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import type { AuthStackParamList } from '../../../navigation/types';
import { getAuthErrorKey, resetPassword } from '../../../services/firebase/authService';
import { colors, radii, spacing, typography } from '../../../theme';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';

type ForgotPasswordNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'ForgotPassword'>;

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ForgotPasswordNavigationProp>();

  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isSent, setIsSent] = useState(false);

  const handleSendLink = useCallback(async () => {
    if (!email.trim()) {
      setErrorKey('missingFields');
      return;
    }
    setErrorKey(null);
    setIsSubmitting(true);
    try {
      await resetPassword(email.trim());
      setIsSent(true);
    } catch (e) {
      setErrorKey(getAuthErrorKey(e));
    } finally {
      setIsSubmitting(false);
    }
  }, [email]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <Tappable
            onPress={() => navigation.navigate('Login')}
            style={styles.backButton}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
          >
            <ChevronLeft size={20} color={colors.textPrimary} />
            <Text style={styles.backLabel}>{t('common.back')}</Text>
          </Tappable>

          {isSent ? (
            <View style={styles.confirmation}>
              <MailCheck size={40} color={colors.primary} />
              <Text style={styles.confirmationText}>{t('auth.resetLinkSent')}</Text>
              <Pressable
                onPress={() => navigation.navigate('Login')}
                style={({ pressed }) => [styles.primaryButton, pressed && styles.primaryButtonPressed]}
                accessibilityRole="button"
                accessibilityLabel={t('auth.backToLogin')}
              >
                <Text style={styles.primaryButtonText}>{t('auth.backToLogin')}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.header}>
                <Text style={styles.title}>{t('auth.forgotPasswordTitle')}</Text>
                <Text style={styles.subtitle}>{t('auth.forgotPasswordSubtitle')}</Text>
              </View>

              {errorKey && <FormErrorBanner message={t(`auth.errors.${errorKey}`)} />}

              <TextField
                label={t('auth.emailLabel')}
                placeholder={t('auth.emailPlaceholder')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="done"
                onSubmitEditing={() => void handleSendLink()}
              />

              <Pressable
                onPress={() => void handleSendLink()}
                disabled={isSubmitting}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || isSubmitting) && styles.primaryButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={isSubmitting ? t('auth.sendResetLinkLoading') : t('auth.sendResetLink')}
              >
                <Text style={styles.primaryButtonText}>
                  {isSubmitting ? t('auth.sendResetLinkLoading') : t('auth.sendResetLink')}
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
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm,
  },
  primaryButtonPressed: { opacity: 0.85 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  confirmation: { alignItems: 'center', gap: spacing.md, marginTop: spacing.xl, width: '100%' },
  confirmationText: { ...typography.body, color: colors.textPrimary, textAlign: 'center' },
});
