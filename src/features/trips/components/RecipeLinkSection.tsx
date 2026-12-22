import * as WebBrowser from 'expo-web-browser';
import { Check, ChefHat, ClipboardPaste, Download, ExternalLink, Pencil, Sparkles } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import ServingsStepper from '../../../components/ServingsStepper';
import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import type { MealCourseId } from '../../../types/meal';
import { formatQty, normalizeName } from '../recipeImport';
import QuantityChoiceSheet from './QuantityChoiceSheet';
import {
  clampServings,
  looksLikeUrl,
  MAX_RECIPE_SERVINGS,
  normalizeRecipeUrl,
  useRecipeReader,
  type ProposalStatus,
  type RecipeImportSelection,
} from './useRecipeReader';

export { normalizeRecipeUrl };
export type { RecipeImportSelection };

interface RecipeLinkSectionProps {
  url: string;
  onChangeUrl: (url: string) => void;
  // Lien déjà enregistré : affiché en carte (lecture), le champ ne revient
  // qu'avec « Modifier ».
  startInReadMode: boolean;
  currentTitle: string;
  currentCourse: MealCourseId;
  // Noms des ingrédients déjà saisis dans ce repas / ailleurs dans le Moment.
  mealIngredientNames: string[];
  existingIngredientNames: string[];
  // Nom normalisé → titre d'un plat du Moment qui l'utilise déjà.
  existingIngredientDishes: Record<string, string>;
  defaultServings: number;
  // Personnes attendues au repas (présents au créneau, sinon tout le groupe).
  groupPeople: number;
  onApply: (selection: RecipeImportSelection) => void;
}

function siteOf(url: string): string {
  try {
    return new URL(normalizeRecipeUrl(url)).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

export default function RecipeLinkSection({
  url,
  onChangeUrl,
  startInReadMode,
  currentTitle,
  currentCourse,
  mealIngredientNames,
  existingIngredientNames,
  existingIngredientDishes,
  defaultServings,
  groupPeople,
  onApply,
}: RecipeLinkSectionProps) {
  const { t, i18n } = useTranslation();
  const [editing, setEditing] = useState(!startInReadMode);
  // Texte collé (légende Instagram, message, cahier de famille…).
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState('');
  const { status, setStatus, readUrl, readText, updateProposal, apply, selectedCount, pendingChoice, cancelChoice } =
    useRecipeReader({
    currentTitle,
    currentCourse,
    mealIngredientNames,
    existingIngredientNames,
    defaultServings,
    groupPeople,
    onApply: (selection, fromText) => {
      onApply(selection);
      if (fromText) {
        setPastedText('');
        setPasteOpen(false);
      } else {
        setEditing(false);
      }
    },
  });

  const trimmedUrl = url.trim();
  const showCard = !editing && trimmedUrl.length > 0;

  async function openRecipe() {
    const target = normalizeRecipeUrl(trimmedUrl);
    if (Platform.OS === 'web') {
      await Linking.openURL(target);
      return;
    }
    await WebBrowser.openBrowserAsync(target);
  }

  async function readRecipe() {
    setPasteOpen(false);
    await readUrl(trimmedUrl);
  }

  async function readPastedText() {
    await readText(pastedText);
  }

  return (
    <View style={styles.section}>
      <QuantityChoiceSheet
        pending={pendingChoice}
        groupPeople={groupPeople}
        onChoose={apply}
        onCancel={cancelChoice}
      />
      {showCard ? (
        <>
          <Text style={styles.sectionLabel}>{t('meals.recipeUrlLabel')}</Text>
          <View style={styles.card}>
            <View style={styles.linkRow}>
              <View style={styles.linkIcon}>
                <ChefHat size={20} color={colors.primary} />
              </View>
              <View style={styles.linkTexts}>
                <Text style={styles.linkSite} numberOfLines={1}>
                  {siteOf(trimmedUrl)}
                </Text>
                <Text style={styles.linkUrl} numberOfLines={1}>
                  {trimmedUrl.replace(/^https?:\/\/(www\.)?/i, '')}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={() => void openRecipe()}
              // Bouton secondaire (contour) : « Proposer » reste le bouton le
              // plus visible du formulaire (tests par agents, U-5).
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
              accessibilityRole="link"
            >
              <ExternalLink size={16} color={colors.primary} />
              <Text style={styles.secondaryButtonText}>{t('meals.recipe.open')}</Text>
            </Pressable>
            <View style={styles.cardActions}>
              <Tappable
                onPress={() => void readRecipe()}
                style={styles.linkButton}
                accessibilityRole="button"
                disabled={status.kind === 'loading'}
              >
                <Download size={15} color={colors.primary} />
                <Text style={styles.linkButtonText}>{t('meals.recipe.importIngredients')}</Text>
              </Tappable>
              <Tappable onPress={() => setEditing(true)} style={styles.linkButton} accessibilityRole="button">
                <Pencil size={15} color={colors.primary} />
                <Text style={styles.linkButtonText}>{t('meals.recipe.edit')}</Text>
              </Tappable>
            </View>
          </View>
        </>
      ) : (
        <>
          <TextField
            label={t('meals.recipeUrlLabel')}
            labelTone="section"
            placeholder={t('meals.recipeUrlPlaceholder')}
            value={url}
            onChangeText={(value) => {
              onChangeUrl(value);
              if (status.kind === 'error') setStatus({ kind: 'idle' });
            }}
            autoCapitalize="none"
            keyboardType="url"
          />
          {looksLikeUrl(trimmedUrl) && status.kind !== 'proposal' && (
            <>
              <Tappable
                onPress={() => void readRecipe()}
                style={styles.outlineButton}
                accessibilityRole="button"
                disabled={status.kind === 'loading'}
              >
                <Sparkles size={16} color={colors.primary} />
                <Text style={styles.outlineButtonText}>{t('meals.recipe.read')}</Text>
              </Tappable>
              {status.kind === 'idle' && <Text style={styles.hint}>{t('meals.recipe.readHint')}</Text>}
            </>
          )}
        </>
      )}

      {!pasteOpen && status.kind !== 'proposal' && status.kind !== 'loading' && (
        <Tappable onPress={() => setPasteOpen(true)} style={styles.linkButton} accessibilityRole="button">
          <ClipboardPaste size={15} color={colors.primary} />
          <Text style={styles.linkButtonText}>{t('meals.recipe.pasteOpen')}</Text>
        </Tappable>
      )}

      {pasteOpen && status.kind !== 'proposal' && (
        <View style={styles.pasteArea}>
          <TextField
            label={t('meals.recipe.pasteLabel')}
            labelTone="section"
            placeholder={t('meals.recipe.pastePlaceholder')}
            value={pastedText}
            onChangeText={setPastedText}
            multiline
            numberOfLines={6}
          />
          <Text style={[styles.hint, styles.pasteHint]}>{t('meals.recipe.pasteHint')}</Text>
          {pastedText.trim().length > 0 && (
            <Tappable onPress={() => void readPastedText()} style={styles.outlineButton} accessibilityRole="button">
              <Sparkles size={16} color={colors.primary} />
              <Text style={styles.outlineButtonText}>{t('meals.recipe.pasteRead')}</Text>
            </Tappable>
          )}
          <Tappable
            onPress={() => {
              setPasteOpen(false);
              setPastedText('');
            }}
            style={styles.ignoreButton}
            accessibilityRole="button"
          >
            <Text style={styles.linkButtonText}>{t('common.cancel')}</Text>
          </Tappable>
        </View>
      )}

      {status.kind === 'loading' && (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={colors.primary} />
          <Text style={styles.hint}>{t('meals.recipe.reading')}</Text>
        </View>
      )}

      {status.kind === 'error' && (
        <View style={[styles.notice, styles.noticeDanger]}>
          <Text style={styles.noticeTextDanger}>{t('meals.recipe.error')}</Text>
        </View>
      )}

      {status.kind === 'proposal' && (
        <ProposalPanel
          status={status}
          locale={i18n.language}
          selectedCount={selectedCount}
          existingIngredientDishes={existingIngredientDishes}
          onToggleTitle={() => updateProposal((s) => ({ ...s, useTitle: !s.useTitle }))}
          onChangeServings={(value) => updateProposal((s) => ({ ...s, servingsValue: clampServings(value) }))}
          onToggleCourse={() => updateProposal((s) => ({ ...s, useCourse: !s.useCourse }))}
          onToggleLine={(index) =>
            updateProposal((s) => ({
              ...s,
              lines: s.lines.map((line, i) => (i === index ? { ...line, selected: !line.selected } : line)),
            }))
          }
          onToggleLinked={(index) =>
            updateProposal((s) => ({
              ...s,
              lines: s.lines.map((line, i) => (i === index ? { ...line, linked: !line.linked } : line)),
            }))
          }
          onApply={() => apply()}
          onIgnore={() => setStatus({ kind: 'idle' })}
        />
      )}
    </View>
  );
}

interface ProposalPanelProps {
  status: ProposalStatus;
  locale: string;
  selectedCount: number;
  existingIngredientDishes: Record<string, string>;
  onToggleTitle: () => void;
  onChangeServings: (value: number) => void;
  onToggleCourse: () => void;
  onToggleLine: (index: number) => void;
  onToggleLinked: (index: number) => void;
  onApply: () => void;
  onIgnore: () => void;
  // Page « Recette trouvée » de l'étape 1 : libellés propres et bouton
  // « Continuer » toujours présent (même sans rien à reprendre).
  applyLabel?: string;
  ignoreLabel?: string;
  alwaysShowApply?: boolean;
}

export function ProposalPanel({
  status,
  locale,
  selectedCount,
  existingIngredientDishes,
  onToggleTitle,
  onChangeServings,
  onToggleCourse,
  onToggleLine,
  onToggleLinked,
  onApply,
  onIgnore,
  applyLabel: applyLabelOverride,
  ignoreLabel,
  alwaysShowApply = false,
}: ProposalPanelProps) {
  const { t } = useTranslation();
  const { result, lines, useTitle, servingsValue, servingsFound } = status;
  // Nombre lu dans la recette : simple rappel, « Corriger » ouvre le compteur
  // si la lecture s'est trompée. Adapter les quantités se décide juste après.
  const [isFixingServings, setIsFixingServings] = useState(false);
  const hasIngredients = lines.length > 0;

  const applyLabel = useMemo(() => {
    if (applyLabelOverride) return applyLabelOverride;
    if (selectedCount > 0) return t('meals.recipe.addIngredients', { count: selectedCount });
    return t('meals.recipe.apply');
  }, [applyLabelOverride, selectedCount, t]);

  return (
    <View style={[styles.card, hasIngredients ? styles.proposalCard : styles.noDataCard]}>
      {hasIngredients ? (
        <>
          <Text style={styles.proposalTitle}>
            {status.fromPhoto
              ? t('meals.recipe.foundInPhoto')
              : status.fromText
                ? t('meals.recipe.foundInText')
                : t('meals.recipe.foundOn', { site: result.site })}
          </Text>
          {result.readBy === 'ai' && <Text style={styles.aiNote}>{t('meals.recipe.readByAi')}</Text>}
          <Text style={styles.hint}>{t('meals.recipe.pickHint')}</Text>
        </>
      ) : (
        <>
          <Text style={styles.proposalTitle}>
            {status.fromPhoto
              ? t('meals.recipe.noDataPhotoTitle')
              : status.fromText
                ? t('meals.recipe.noDataTextTitle')
                : t('meals.recipe.noDataTitle')}
          </Text>
          <Text style={styles.hint}>
            {status.fromPhoto
              ? t('meals.recipe.noDataPhotoBody')
              : status.fromText
                ? t('meals.recipe.noDataTextBody')
                : t('meals.recipe.noDataBody')}
          </Text>
        </>
      )}

      {result.title && (
        <CheckRow checked={useTitle} onPress={onToggleTitle}>
          <Text style={styles.rowText}>
            {t('meals.recipe.titleOption')}
            <Text style={styles.rowStrong}>{result.title}</Text>
          </Text>
        </CheckRow>
      )}
      {status.course && (
        <CheckRow checked={status.useCourse} onPress={onToggleCourse}>
          <Text style={styles.rowText}>
            {t('meals.recipe.courseOption')}
            <Text style={styles.rowStrong}>{t(`meals.courses.${status.course}`)}</Text>
          </Text>
        </CheckRow>
      )}
      {hasIngredients && servingsFound && !isFixingServings && (
        <View style={[styles.servingsRow, styles.servingsRead]}>
          <Text style={[styles.rowText, styles.servingsReadText]}>
            {t('meals.recipe.servingsRead')}
            <Text style={styles.rowStrong}>
              {servingsValue}
              {'\u00a0'}
              {t('meals.recipe.servingsPeople', { count: servingsValue })}
            </Text>
          </Text>
          <Tappable
            onPress={() => setIsFixingServings(true)}
            style={styles.servingsFix}
            accessibilityRole="button"
            accessibilityLabel={t('meals.recipe.servingsFixLabel')}
          >
            <Text style={styles.linkButtonText}>{t('meals.recipe.servingsFix')}</Text>
          </Tappable>
        </View>
      )}
      {hasIngredients && (!servingsFound || isFixingServings) && (
        <View style={styles.servingsRow}>
          <Text style={[styles.rowText, styles.servingsLabel]}>
            {servingsFound ? t('meals.recipe.servingsFor') : t('meals.recipe.servingsMissing')}
          </Text>
          <ServingsStepper
            value={servingsValue}
            onChange={onChangeServings}
            max={MAX_RECIPE_SERVINGS}
            unitLabel={t('meals.recipe.servingsPeople', { count: servingsValue })}
            lessLabel={t('meals.servingsLess')}
            moreLabel={t('meals.servingsMore')}
            accessibilityLabel={t('meals.recipe.servingsFor')}
          />
        </View>
      )}

      {hasIngredients && (
        <Text style={styles.ingredientsTitle}>{t('meals.recipe.ingredientsTitle', { count: lines.length })}</Text>
      )}
      {lines.map((line, index) => {
        const { parsed, match } = line;
        const qtyText = parsed.qty > 0 ? `${formatQty(parsed.qty, locale)} ${t(`meals.unitsCount.${parsed.unit}`, { count: parsed.qty })} · ` : '';
        const dish = existingIngredientDishes[normalizeName(match.kind === 'none' ? parsed.name : match.name)];
        return (
          <CheckRow key={`${index}-${parsed.raw}`} checked={line.selected} onPress={() => onToggleLine(index)}>
            <View style={styles.lineTexts}>
              <Text style={styles.rowText}>
                {qtyText}
                {match.kind === 'similar' && line.linked ? match.name : match.kind === 'none' ? parsed.name : match.name}
              </Text>
              {match.kind === 'inMeal' && <Text style={styles.badgeMuted}>{t('meals.recipe.inMeal')}</Text>}
              {match.kind === 'existing' && (
                <Text style={styles.badgeMatch}>
                  {dish ? t('meals.recipe.sameAsDish', { dish }) : t('meals.recipe.inMoment')}
                </Text>
              )}
              {match.kind === 'similar' && (
                <Tappable
                  onPress={() => onToggleLinked(index)}
                  style={styles.badgeMatchButton}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: line.linked }}
                >
                  <Text style={styles.badgeMatchText}>
                    {t('meals.recipe.similarInMoment', { name: match.name })} · {t('meals.recipe.link')}
                    {line.linked ? ' ✓' : ''}
                  </Text>
                </Tappable>
              )}
              {parsed.needsCheck && (
                <Text style={styles.badgeWarning}>
                  {parsed.qty > 0 ? t('meals.recipe.qtyToCheck') : t('meals.recipe.qtyMissing')}
                </Text>
              )}
              {(parsed.needsCheck || match.kind === 'similar') && (
                <Text style={styles.rawText}>« {parsed.raw} »</Text>
              )}
            </View>
          </CheckRow>
        );
      })}

      {(alwaysShowApply || hasIngredients || result.title || result.servings || status.course) && (
        <Pressable
          onPress={onApply}
          style={({ pressed }) => [styles.primaryButton, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <Text style={styles.primaryButtonText}>{applyLabel}</Text>
        </Pressable>
      )}
      <Tappable onPress={onIgnore} style={styles.ignoreButton} accessibilityRole="button">
        <Text style={styles.linkButtonText}>{ignoreLabel ?? t('meals.recipe.ignore')}</Text>
      </Tappable>
    </View>
  );
}

function CheckRow({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Tappable
      onPress={onPress}
      style={styles.checkRow}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
    >
      <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
        {checked && <Check size={14} color={colors.surface} strokeWidth={3} />}
      </View>
      <View style={styles.checkContent}>{children}</View>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: spacing.md },
  sectionLabel: { ...sectionLabelStyle, marginBottom: spacing.xs },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 4,
  },
  proposalCard: { borderColor: colors.primary, marginTop: spacing.sm },
  noDataCard: { backgroundColor: colors.warningSoft, borderColor: colors.warningSoft, marginTop: spacing.sm },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  linkIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkTexts: { flex: 1, minWidth: 0 },
  linkSite: { ...typography.bodyMedium, color: colors.textPrimary },
  linkUrl: { ...typography.caption, color: colors.textSecondary },
  primaryButton: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm + 2,
  },
  pressed: { opacity: 0.85 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    marginTop: spacing.sm + 2,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  secondaryButtonText: { ...typography.bodyMedium, color: colors.primary },
  cardActions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  linkButton: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40 },
  linkButtonText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  outlineButton: {
    flexDirection: 'row',
    gap: 6,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    marginTop: -spacing.xs,
  },
  outlineButtonText: { ...typography.bodyMedium, color: colors.primary },
  hint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
  aiNote: { ...typography.caption, color: colors.warning, marginTop: spacing.xs },
  loadingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  notice: { borderRadius: radii.sm, padding: spacing.sm, marginTop: spacing.sm },
  noticeDanger: { backgroundColor: colors.dangerSoft },
  noticeTextDanger: { ...typography.caption, color: colors.danger },
  proposalTitle: { ...typography.title, color: colors.textPrimary },
  ingredientsTitle: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: spacing.sm },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceMuted,
    minHeight: 44,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: colors.textSecondary,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: colors.primary, borderColor: colors.primary },
  checkContent: { flex: 1, minWidth: 0 },
  lineTexts: { gap: 4, alignItems: 'flex-start' },
  rowText: { ...typography.body, color: colors.textPrimary },
  servingsRow: { paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.surfaceMuted },
  servingsLabel: { fontWeight: '600', marginBottom: spacing.xs },
  servingsRead: { flexDirection: 'row', alignItems: 'center', paddingVertical: 0, minHeight: 44, gap: spacing.sm },
  servingsReadText: { flex: 1 },
  servingsFix: { minHeight: 44, justifyContent: 'center' },
  rowStrong: { fontWeight: '700' },
  badgeMuted: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    backgroundColor: colors.surfaceMuted,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  badgeMatch: {
    ...typography.caption,
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  badgeMatchButton: {
    backgroundColor: colors.primarySoft,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  badgeMatchText: { ...typography.caption, fontSize: 12, color: colors.primary, fontWeight: '700' },
  badgeWarning: {
    ...typography.caption,
    fontSize: 12,
    color: colors.warning,
    fontWeight: '700',
    backgroundColor: colors.warningSoft,
    borderRadius: 8,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    overflow: 'hidden',
  },
  rawText: { ...typography.caption, fontSize: 12, color: colors.textSecondary },
  pasteArea: { marginTop: spacing.sm },
  pasteHint: { marginTop: -spacing.sm, marginBottom: spacing.sm },
  ignoreButton: { alignItems: 'center', justifyContent: 'center', minHeight: 40, marginTop: spacing.xs },
});
