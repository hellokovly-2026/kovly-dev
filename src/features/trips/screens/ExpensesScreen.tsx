import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import * as Clipboard from 'expo-clipboard';
import { Check, ChevronLeft, ClipboardPaste, Copy, ExternalLink, Pencil, Wallet, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import TripProfileButton from '../components/TripProfileButton';

import FormErrorBanner from '../../../components/FormErrorBanner';
import { useAuth } from '../../../hooks/useAuth';
import TextField from '../../../components/TextField';
import type { TripTabsParamList } from '../../../navigation/types';
import { setTripExpensesLink, subscribeToTrip } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Trip } from '../../../types/trip';

type ExpensesRouteProp = RouteProp<TripTabsParamList, 'Expenses'>;
type ExpensesNavigationProp = BottomTabNavigationProp<TripTabsParamList, 'Expenses'>;

const TRICOUNT_URL = 'https://tricount.com';

// Accepte un lien collé avec ou sans "https://" ; refuse le reste (texte
// libre, http non chiffré, espaces). Même contrôle que firestore.rules.
export function normalizeExpensesLink(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const withScheme = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  if (!/^https:\/\/[^\s]+\.[^\s]+$/.test(withScheme) || withScheme.length > 500) return null;
  return withScheme;
}

function displayHost(link: string): string {
  return link.replace(/^https:\/\//, '').replace(/\/$/, '');
}

// Kovly ne gère pas les dépenses : le groupe utilise Tricount. Cet onglet
// garde simplement le lien du Tricount du voyage à portée de main — on
// l'ajoute une fois, tout le monde le retrouve ici. N'importe quel
// participant peut ajouter le lien ; seul le créateur du voyage peut ensuite
// le modifier ou le retirer (voir firestore.rules).
export default function ExpensesScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<ExpensesNavigationProp>();
  const route = useRoute<ExpensesRouteProp>();
  const { tripId } = route.params;
  const { user } = useAuth();

  const [trip, setTrip] = useState<Trip | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [linkInput, setLinkInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorKey, setErrorKey] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToTrip(tripId, (nextTrip) => {
      setTrip(nextTrip);
      setIsLoaded(true);
    });
    return unsubscribe;
  }, [tripId]);

  const link = trip?.expensesLink ?? null;
  const showForm = !link || isEditing;
  const isTripCreator = !!user && trip?.createdBy === user.uid;

  function startEditing() {
    setLinkInput(link ?? '');
    setErrorKey(null);
    setIsEditing(true);
  }

  async function handlePaste() {
    const text = await Clipboard.getStringAsync();
    if (text) setLinkInput(text);
  }

  async function saveLink(value: string | null) {
    setIsSaving(true);
    try {
      await setTripExpensesLink(tripId, value);
      setIsEditing(false);
      setLinkInput('');
    } catch {
      setErrorKey('saveFailed');
    } finally {
      setIsSaving(false);
    }
  }

  function handleSave() {
    const normalized = normalizeExpensesLink(linkInput);
    if (!normalized) {
      setErrorKey('invalidLink');
      return;
    }
    setErrorKey(null);
    void saveLink(normalized);
  }

  async function handleCopy() {
    if (!link) return;
    await Clipboard.setStringAsync(link);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1600);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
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
        <Text style={styles.headerTitle}>{t('screens.expenses')}</Text>
        <TripProfileButton tripId={tripId} />
      </View>

      {!isLoaded ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.heroIcon}>
            <Wallet size={28} color={colors.primary} />
          </View>
          <Text style={styles.title}>{link && !isEditing ? t('expenses.linkedTitle') : t('expenses.emptyTitle')}</Text>
          <Text style={styles.subtitle}>
            {link && !isEditing ? t('expenses.linkedSubtitle') : t('expenses.emptySubtitle')}
          </Text>

          {showForm ? (
            <View style={styles.formCard}>
              {errorKey && <FormErrorBanner message={t(`expenses.errors.${errorKey}`)} />}
              <TextField
                label={t('expenses.linkLabel')}
                placeholder={t('expenses.linkPlaceholder')}
                value={linkInput}
                onChangeText={setLinkInput}
                autoCapitalize="none"
                autoComplete="off"
                keyboardType="url"
                returnKeyType="done"
                onSubmitEditing={handleSave}
              />
              <View style={styles.formActions}>
                <Tappable
                  onPress={() => void handlePaste()}
                  style={styles.secondaryChip}
                  accessibilityRole="button"
                  accessibilityLabel={t('expenses.pasteButton')}
                >
                  <ClipboardPaste size={15} color={colors.textPrimary} />
                  <Text style={styles.secondaryChipText}>{t('expenses.pasteButton')}</Text>
                </Tappable>
                {isEditing && (
                  <Tappable
                    onPress={() => setIsEditing(false)}
                    style={styles.secondaryChip}
                    accessibilityRole="button"
                  >
                    <Text style={styles.secondaryChipText}>{t('common.cancel')}</Text>
                  </Tappable>
                )}
              </View>
              <Pressable
                onPress={handleSave}
                disabled={isSaving || !linkInput.trim()}
                style={({ pressed }) => [
                  styles.primaryButton,
                  (pressed || isSaving) && styles.pressed,
                  !linkInput.trim() && styles.disabled,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.primaryButtonText}>
                  {isSaving ? t('expenses.saving') : t('expenses.saveButton')}
                </Text>
              </Pressable>

              {!link && (
                <Tappable
                  onPress={() => void Linking.openURL(TRICOUNT_URL)}
                  style={styles.createLink}
                  accessibilityRole="link"
                >
                  <Text style={styles.createLinkText}>{t('expenses.createTricount')}</Text>
                  <ExternalLink size={14} color={colors.primary} />
                </Tappable>
              )}
            </View>
          ) : (
            <View style={styles.formCard}>
              <Pressable
                onPress={() => void Linking.openURL(link)}
                style={({ pressed }) => [styles.primaryButton, styles.openButton, pressed && styles.pressed]}
                accessibilityRole="link"
              >
                <Text style={styles.primaryButtonText}>{t('expenses.openButton')}</Text>
                <ExternalLink size={18} color={colors.surface} />
              </Pressable>
              <Text style={styles.linkText} numberOfLines={1}>
                {displayHost(link)}
              </Text>

              <View style={styles.linkActions}>
                <Tappable onPress={() => void handleCopy()} style={styles.secondaryChip} accessibilityRole="button">
                  {isCopied ? <Check size={15} color={colors.primary} /> : <Copy size={15} color={colors.textPrimary} />}
                  <Text style={styles.secondaryChipText}>
                    {isCopied ? t('expenses.copied') : t('expenses.copyButton')}
                  </Text>
                </Tappable>
                {isTripCreator && (
                  <>
                    <Tappable onPress={startEditing} style={styles.secondaryChip} accessibilityRole="button">
                      <Pencil size={15} color={colors.textPrimary} />
                      <Text style={styles.secondaryChipText}>{t('expenses.editButton')}</Text>
                    </Tappable>
                    <Tappable
                      onPress={() => void saveLink(null)}
                      disabled={isSaving}
                      style={styles.secondaryChip}
                      accessibilityRole="button"
                    >
                      <X size={15} color={colors.danger} />
                      <Text style={[styles.secondaryChipText, styles.dangerText]}>{t('expenses.removeButton')}</Text>
                    </Tappable>
                  </>
                )}
              </View>
              {!isTripCreator && <Text style={styles.creatorHint}>{t('expenses.creatorOnlyHint')}</Text>}
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.sm,
  },
  backButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary },
  loader: { marginTop: spacing.xl },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl * 2, alignItems: 'stretch' },
  heroIcon: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.md,
  },
  title: { ...typography.h1, color: colors.textPrimary, textAlign: 'center' },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.lg,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  formActions: { flexDirection: 'row', gap: spacing.xs, marginTop: -spacing.xs },
  linkActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: spacing.md },
  secondaryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  secondaryChipText: { ...typography.caption, fontSize: 14, color: colors.textPrimary, fontWeight: '600' },
  dangerText: { color: colors.danger },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.md,
  },
  openButton: { flexDirection: 'row', gap: spacing.xs, marginTop: 0 },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  linkText: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  creatorHint: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  createLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: spacing.sm,
  },
  createLinkText: { ...typography.bodyMedium, color: colors.primary },
});
