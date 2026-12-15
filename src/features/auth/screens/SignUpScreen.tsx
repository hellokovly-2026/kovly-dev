import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronLeft } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import type { AuthStackParamList } from '../../../navigation/types';
import { getAuthErrorKey, signUpWithEmail } from '../../../services/firebase/authService';
import { colors, radii, spacing, typography } from '../../../theme';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';

type SignUpNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'SignUp'>;

export default function SignUpScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<SignUpNavigationProp>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);

  const handleSignUp = useCallback(async () => {
    if (!email.trim() || !password || !confirmPassword) {
      setErrorKey('missingFields');
      return;
    }
    if (password !== confirmPassword) {
      setErrorKey('passwordsDontMatch');
      return;
    }
    setErrorKey(null);
    setIsSubmitting(true);
    try {
      await signUpWithEmail(email.trim(), password);
      // Pas de navigation manuelle : RootNavigator bascule automatiquement sur
      // AppNavigator dès que useAuth() détecte la nouvelle session.
    } catch (e) {
      setErrorKey(getAuthErrorKey(e));
    } finally {
      setIsSubmitting(false);
    }
  }, [email, password, confirmPassword]);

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

          <View style={styles.header}>
            <Text style={styles.title}>{t('auth.signUpTitle')}</Text>
            <Text style={styles.subtitle}>{t('auth.signUpSubtitle')}</Text>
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
            returnKeyType="next"
          />
          <TextField
            label={t('auth.passwordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            value={password}
            onChangeText={setPassword}
            isPassword
            showPasswordLabel={t('auth.showPassword')}
            hidePasswordLabel={t('auth.hidePassword')}
            autoCapitalize="none"
            autoComplete="password-new"
            textContentType="newPassword"
            returnKeyType="next"
          />
          <TextField
            label={t('auth.confirmPasswordLabel')}
            placeholder={t('auth.passwordPlaceholder')}
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            showPasswordLabel={t('auth.showPassword')}
            hidePasswordLabel={t('auth.hidePassword')}
            autoCapitalize="none"
            autoComplete="password-new"
            textContentType="newPassword"
            returnKeyType="done"
            onSubmitEditing={() => void handleSignUp()}
          />

          <Pressable
            onPress={() => void handleSignUp()}
            disabled={isSubmitting}
            style={({ pressed }) => [
              styles.primaryButton,
              (pressed || isSubmitting) && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? t('auth.signUpLoading') : t('auth.signUpButton')}
          >
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? t('auth.signUpLoading') : t('auth.signUpButton')}
            </Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t('auth.alreadyHaveAccount')} </Text>
            <Tappable
              onPress={() => navigation.navigate('Login')}
              accessibilityRole="button"
              accessibilityLabel={t('auth.backToLogin')}
            >
              <Text style={styles.linkText}>{t('auth.backToLogin')}</Text>
            </Tappable>
          </View>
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
  footerRow: { flexDirection: 'row', justifyContent: 'center', marginTop: spacing.xl, flexWrap: 'wrap' },
  footerText: { ...typography.body, color: colors.textSecondary },
  linkText: { ...typography.bodyMedium, color: colors.primary },
});
