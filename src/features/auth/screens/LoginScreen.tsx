import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as AppleAuthentication from 'expo-apple-authentication';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import type { AuthStackParamList } from '../../../navigation/types';
import { getAuthErrorKey, signInWithEmail } from '../../../services/firebase/authService';
import { colors, radii, spacing, typography } from '../../../theme';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import GoogleGIcon from '../components/GoogleGIcon';
import SocialButton from '../components/SocialButton';
import { useAppleSignIn } from '../hooks/useAppleSignIn';
import { useGoogleSignIn } from '../hooks/useGoogleSignIn';

type LoginNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

export default function LoginScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<LoginNavigationProp>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isAppleAvailable, setIsAppleAvailable] = useState(false);

  const google = useGoogleSignIn();
  const apple = useAppleSignIn();

  useEffect(() => {
    if (Platform.OS !== 'ios') return;
    void AppleAuthentication.isAvailableAsync().then(setIsAppleAvailable);
  }, []);

  useEffect(() => {
    if (google.error) setErrorKey(getAuthErrorKey(google.error));
  }, [google.error]);

  useEffect(() => {
    if (apple.error) setErrorKey(getAuthErrorKey(apple.error));
  }, [apple.error]);

  const handleEmailSignIn = useCallback(async () => {
    if (!email.trim() || !password) {
      setErrorKey('missingFields');
      return;
    }
    setErrorKey(null);
    setIsSubmitting(true);
    try {
      await signInWithEmail(email.trim(), password);
      // Pas de navigation manuelle : RootNavigator bascule automatiquement sur
      // AppNavigator dès que useAuth() détecte la session (onAuthStateChanged).
    } catch (e) {
      setErrorKey(getAuthErrorKey(e));
    } finally {
      setIsSubmitting(false);
    }
  }, [email, password]);

  const isBusy = isSubmitting || google.isLoading || apple.isLoading;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
          <View style={styles.header}>
            <Text style={styles.appName}>{t('auth.appName')}</Text>
            <Text style={styles.tagline}>{t('auth.tagline')}</Text>
          </View>

          {errorKey && <FormErrorBanner message={t(`auth.errors.${errorKey}`)} />}

          <View style={styles.socialGroup}>
            <SocialButton
              label={t('auth.continueWithGoogle')}
              icon={<GoogleGIcon size={18} />}
              onPress={google.promptAsync}
              disabled={!google.isReady || isBusy}
            />
            {isAppleAvailable && (
              <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE_OUTLINE}
                cornerRadius={radii.full}
                style={styles.appleButton}
                onPress={apple.signIn}
              />
            )}
          </View>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>{t('auth.orDivider')}</Text>
            <View style={styles.dividerLine} />
          </View>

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
            autoComplete="password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={() => void handleEmailSignIn()}
          />

          <Tappable
            onPress={() => navigation.navigate('ForgotPassword')}
            style={styles.forgotPasswordLink}
            accessibilityRole="button"
            accessibilityLabel={t('auth.forgotPassword')}
          >
            <Text style={styles.linkText}>{t('auth.forgotPassword')}</Text>
          </Tappable>

          <Pressable
            onPress={() => void handleEmailSignIn()}
            disabled={isBusy}
            style={({ pressed }) => [
              styles.primaryButton,
              (pressed || isBusy) && styles.primaryButtonPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={isSubmitting ? t('auth.signInLoading') : t('auth.signIn')}
          >
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? t('auth.signInLoading') : t('auth.signIn')}
            </Text>
          </Pressable>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>{t('auth.noAccount')} </Text>
            <Tappable
              onPress={() => navigation.navigate('SignUp')}
              accessibilityRole="button"
              accessibilityLabel={t('auth.createAccount')}
            >
              <Text style={styles.linkText}>{t('auth.createAccount')}</Text>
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
  header: { alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.xl },
  appName: { ...typography.h1, fontSize: 34, color: colors.primary },
  tagline: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs },
  socialGroup: { gap: spacing.sm, marginBottom: spacing.lg },
  appleButton: { height: 52, width: '100%' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.lg },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { ...typography.caption, color: colors.textSecondary },
  forgotPasswordLink: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', marginBottom: spacing.sm },
  linkText: { ...typography.bodyMedium, color: colors.primary },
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
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.xl,
    flexWrap: 'wrap',
  },
  footerText: { ...typography.body, color: colors.textSecondary },
});
