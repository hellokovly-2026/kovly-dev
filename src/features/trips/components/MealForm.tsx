import { ChevronLeft, Plus, Trash2, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';

import RequiredLegend from '../../../components/RequiredLegend';
import Tappable from '../../../components/Tappable';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import {
  MEAL_PERIODS,
  type CreateMealInput,
  type Meal,
  type MealCourseId,
  type MealIngredient,
  type MealPeriodId,
  type MealVoteValue,
} from '../../../types/meal';
import type { Member } from '../../../types/trip';
import { isMealInTrip, presentMembers, type TripMealBounds } from '../presence';
import { getTripDays } from '../utils';
import IngredientRow from './IngredientRow';
import MealCourseChipPicker from './MealCourseChipPicker';
import MealVotes from './MealVotes';
import RecipeLinkSection, { type RecipeImportSelection } from './RecipeLinkSection';
import MemberAvatar from './MemberAvatar';
import DayPicker from './DayPicker';

interface MealFormProps {
  // Dates et premier/dernier repas du voyage.
  trip: TripMealBounds;
  members: Member[];
  // Noms d'ingrédients déjà utilisés ailleurs dans le voyage — sert à la
  // suggestion de nom proche (voir IngredientRow).
  existingIngredientNames: string[];
  // Nom d'ingrédient normalisé → plat du Moment qui l'utilise déjà (import
  // depuis un lien recette : « Même ingrédient que dans … »).
  existingIngredientDishes?: Record<string, string>;
  // Présent = édition d'un repas existant (préremplit le formulaire) ;
  // absent = proposition d'un nouveau repas.
  initial?: Meal;
  // Nouveau repas : moment choisi dans le menu du bouton « Proposer un
  // repas » (Déjeuner / Dîner / Pas d'avis = null).
  initialPreferredPeriod?: MealPeriodId | null;
  onCancel: () => void;
  onSubmit: (input: CreateMealInput) => Promise<void>;
  onDirtyChange?: (isDirty: boolean, values: CreateMealInput) => void;
  // Optionnels : présents seulement en édition (via MealDetailScreen), pour
  // afficher qui a voté quoi directement sur la fiche.
  tripId?: string;
  currentUid?: string;
  onVote?: (mealId: string, value: MealVoteValue) => void;
  // Présent seulement en édition : suppression depuis la fiche plutôt que
  // depuis une poubelle sur chaque carte (revue UX, point 3).
  onDelete?: () => void;
}

function createEmptyIngredient(): MealIngredient {
  return {
    id: `ing-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: '',
    qty: 0,
    unit: 'pieces',
    category: null,
  };
}

// Compare le contenu des ingrédients (pas leur `id`, généré localement et
// donc jamais stable entre deux rendus).
function ingredientsEqual(a: MealIngredient[], b: MealIngredient[]): boolean {
  if (a.length !== b.length) return false;
  return a.every(
    (ing, index) =>
      ing.name === b[index].name &&
      ing.qty === b[index].qty &&
      ing.unit === b[index].unit &&
      ing.category === b[index].category
  );
}

function sameMembers(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  const setB = new Set(b);
  return a.every((uid) => setB.has(uid));
}

// Remplace tout l'écran le temps de la saisie, comme ActivityForm — reprend
// le même principe (proposer/éditer via `initial`, dirty-check pour
// MealDetailScreen).
export default function MealForm({
  trip,
  members,
  existingIngredientNames,
  existingIngredientDishes = {},
  initial,
  initialPreferredPeriod = null,
  onCancel,
  onSubmit,
  onDirtyChange,
  tripId,
  currentUid,
  onVote,
  onDelete,
}: MealFormProps) {
  const { t, i18n } = useTranslation();
  const membersByUid = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m])), [members]);
  // Par défaut, un repas non planifié est prévu pour tous les inscrits ; dès
  // qu'on choisit un créneau, les couverts suivent les présents à ce repas
  // (jours de présence de chacun) tant qu'on ne les a pas saisis à la main.
  const defaultServings = members.length || 1;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [course, setCourse] = useState<MealCourseId>(initial?.course ?? 'plat');
  const [servings, setServings] = useState(String(initial?.servings ?? defaultServings));
  const [recipeServings, setRecipeServings] = useState(String(initial?.recipeServings ?? defaultServings));
  const [recipeUrl, setRecipeUrl] = useState(initial?.recipeUrl ?? '');
  const [cooks, setCooks] = useState<string[]>(initial?.cooks ?? []);
  const [ingredients, setIngredients] = useState<MealIngredient[]>(
    initial?.ingredients && initial.ingredients.length > 0 ? initial.ingredients : [createEmptyIngredient()]
  );
  const [slotDay, setSlotDay] = useState(initial?.slot?.day ?? '');
  const [preferredPeriod, setPreferredPeriod] = useState<MealPeriodId | null>(
    initial ? initial.preferredPeriod : initialPreferredPeriod
  );
  // null tant que ni le repas ni le moment souhaité ne disent déjeuner ou
  // dîner : planifier un jour demande alors de choisir (2026-12-15).
  const [slotPeriod, setSlotPeriod] = useState<MealPeriodId | null>(initial?.slot?.period ?? null);
  // En édition, les couverts déjà enregistrés font foi : on ne les écrase pas.
  const [servingsTouched, setServingsTouched] = useState(!!initial);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tripDays = useMemo(() => getTripDays(trip.startDate, trip.endDate), [trip.startDate, trip.endDate]);

  // Jour d'arrivée / de départ : le créneau hors voyage n'est pas proposé ;
  // si le jour choisi l'exclut, on bascule sur l'autre créneau.
  const slotPeriods = slotDay ? MEAL_PERIODS.filter((period) => isMealInTrip(trip, slotDay, period)) : MEAL_PERIODS;
  useEffect(() => {
    if (!slotDay) return;
    if (slotPeriod && slotPeriods.length > 0 && !slotPeriods.includes(slotPeriod)) setSlotPeriod(slotPeriods[0]);
    else if (!slotPeriod && slotPeriods.length === 1) setSlotPeriod(slotPeriods[0]);
  }, [slotDay, slotPeriods, slotPeriod]);

  const slotPresent = useMemo(
    () => (slotDay && slotPeriod ? presentMembers(members, slotDay, slotPeriod) : null),
    [members, slotDay, slotPeriod]
  );

  useEffect(() => {
    if (slotPresent && !servingsTouched) setServings(String(Math.max(1, slotPresent.length)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slotPresent]);

  const servingsNum = Number(servings) || 0;
  const recipeServingsNum = Number(recipeServings) || 0;
  const scaleRatio = recipeServingsNum > 0 ? servingsNum / recipeServingsNum : 1;

  function buildInput(): CreateMealInput {
    return {
      title: title.trim(),
      course,
      servings: servingsNum || 1,
      recipeServings: recipeServingsNum || 1,
      recipeUrl: recipeUrl.trim() || null,
      cooks,
      ingredients: ingredients
        .filter((ingredient) => ingredient.name.trim().length > 0)
        .map((ingredient) => ({ ...ingredient, name: ingredient.name.trim() })),
      slot: slotDay && slotPeriod ? { day: slotDay, period: slotPeriod } : null,
      preferredPeriod,
    };
  }

  useEffect(() => {
    if (!onDirtyChange) return;
    const initialIngredients = initial?.ingredients ?? [];
    const isDirty =
      title.trim() !== (initial?.title ?? '') ||
      course !== (initial?.course ?? 'plat') ||
      (servingsNum || 1) !== (initial?.servings ?? defaultServings) ||
      (recipeServingsNum || 1) !== (initial?.recipeServings ?? defaultServings) ||
      (recipeUrl.trim() || null) !== (initial?.recipeUrl ?? null) ||
      !sameMembers(cooks, initial?.cooks ?? []) ||
      !ingredientsEqual(
        ingredients.filter((ingredient) => ingredient.name.trim().length > 0),
        initialIngredients
      ) ||
      slotDay !== (initial?.slot?.day ?? '') ||
      (slotDay !== '' && slotPeriod !== (initial?.slot?.period ?? null)) ||
      preferredPeriod !== (initial ? initial.preferredPeriod : initialPreferredPeriod);
    onDirtyChange(isDirty, buildInput());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [title, course, servings, recipeServings, recipeUrl, cooks, ingredients, slotDay, slotPeriod, preferredPeriod]);

  async function handleSubmit() {
    if (!title.trim()) {
      setErrorMessage(t('meals.errors.missingTitle'));
      return;
    }
    if (slotDay && !slotPeriod) {
      setErrorMessage(t('meals.errors.missingPeriod'));
      return;
    }
    // Une ligne d'ingrédient sans nom est juste une ligne vide non utilisée
    // (ignorée silencieusement par buildInput) ; en revanche un nom renseigné
    // sans quantité valide doit bloquer l'enregistrement, sinon il finit en
    // ligne "0 [unité]" dans Courses.
    const incompleteIngredient = ingredients.find(
      (ingredient) => ingredient.name.trim().length > 0 && !(ingredient.qty > 0)
    );
    if (incompleteIngredient) {
      setErrorMessage(t('meals.errors.incompleteIngredient', { name: incompleteIngredient.name.trim() }));
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSubmit(buildInput());
    } catch {
      setErrorMessage(t('common.errorGeneric'));
      setIsSubmitting(false);
    }
  }

  function updateIngredient(index: number, updated: MealIngredient) {
    setIngredients((current) => current.map((ingredient, i) => (i === index ? updated : ingredient)));
  }

  // Import depuis le lien recette : ce que l'utilisateur a coché remplace
  // les lignes vides et s'ajoute aux ingrédients déjà saisis.
  function applyRecipeImport(selection: RecipeImportSelection) {
    if (selection.title) setTitle(selection.title);
    if (selection.course) setCourse(selection.course);
    if (selection.servings) setRecipeServings(String(selection.servings));
    if (selection.ingredients.length > 0) {
      setIngredients((current) => [
        ...current.filter((ingredient) => ingredient.name.trim().length > 0),
        ...selection.ingredients,
      ]);
    }
  }

  function removeIngredient(index: number) {
    setIngredients((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Tappable
        onPress={onCancel}
        style={styles.backButton}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft size={20} color={colors.textPrimary} />
        <Text style={styles.backLabel}>{t('common.back')}</Text>
      </Tappable>

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        enableOnAndroid
        extraScrollHeight={24}
        keyboardOpeningTime={0}>
          <Text style={styles.title}>{initial ? t('meals.editModalTitle') : t('meals.createModalTitle')}</Text>
          <RequiredLegend />

          {initial && tripId && currentUid && onVote && (
            <View style={styles.votesSection}>
              <Text style={styles.votesSectionLabel}>{t('activities.votesSectionLabel')}</Text>
              <MealVotes tripId={tripId} meal={initial} members={membersByUid} currentUid={currentUid} onVote={onVote} />
            </View>
          )}

          {errorMessage && <FormErrorBanner message={errorMessage} />}

          <TextField
            label={t('meals.titleLabel')}
            labelTone="section"
            required
            requiredLabel={t('common.required')}
            placeholder={t('meals.titlePlaceholder')}
            value={title}
            onChangeText={setTitle}
          />

          <MealCourseChipPicker label={t('meals.courseLabel')} value={course} onChange={setCourse} />

          {/* Moment souhaité, tant que le repas n'est pas planifié : une
              fois un jour choisi, c'est Déjeuner/Dîner du créneau qui compte. */}
          {!slotDay && (
            <View style={styles.preferredSection}>
              <Text style={styles.sectionLabel}>{t('meals.preferredLabel')}</Text>
              <View style={styles.chipRow}>
                {([...MEAL_PERIODS, null] as (MealPeriodId | null)[]).map((period) => {
                  const isSelected = preferredPeriod === period;
                  return (
                    <Tappable
                      key={period ?? 'none'}
                      onPress={() => setPreferredPeriod(period)}
                      style={[styles.periodChip, isSelected && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {period ? t(`meals.periods.${period}`) : t('meals.noPreference')}
                      </Text>
                    </Tappable>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.servingsRow}>
            <View style={styles.servingsField}>
              <TextField
                label={t('meals.servingsLabel')}
                labelTone="section"
                placeholder="4"
                value={servings}
                onChangeText={(value) => {
                  setServings(value);
                  setServingsTouched(true);
                }}
                keyboardType="numeric"
              />
            </View>
            <View style={styles.servingsField}>
              <TextField
                label={t('meals.recipeServingsLabel')}
                labelTone="section"
                placeholder="4"
                value={recipeServings}
                onChangeText={setRecipeServings}
                keyboardType="numeric"
              />
            </View>
          </View>
          {recipeServingsNum > 0 && servingsNum > 0 && scaleRatio !== 1 && (
            <Text style={styles.scaleHint}>{t('meals.scaleHint', { count: servingsNum, base: recipeServingsNum })}</Text>
          )}

          <RecipeLinkSection
            url={recipeUrl}
            onChangeUrl={setRecipeUrl}
            startInReadMode={!!initial?.recipeUrl}
            currentTitle={title}
            currentCourse={course}
            mealIngredientNames={ingredients.map((ingredient) => ingredient.name).filter((name) => name.trim())}
            existingIngredientNames={existingIngredientNames}
            existingIngredientDishes={existingIngredientDishes}
            onApply={applyRecipeImport}
          />

          <View style={styles.cookSection}>
            <Text style={styles.sectionLabel}>{t('meals.cooksLabel')}</Text>
            <View style={styles.cookRow}>
              {members.map((member) => {
                const isSelected = cooks.includes(member.uid);
                return (
                  <Tappable
                    key={member.uid}
                    onPress={() =>
                      setCooks((current) =>
                        isSelected ? current.filter((uid) => uid !== member.uid) : [...current, member.uid]
                      )
                    }
                    style={[styles.cookChip, isSelected && styles.cookChipSelected]}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                  >
                    <MemberAvatar member={member} size={24} />
                    <Text style={[styles.cookChipText, isSelected && styles.cookChipTextSelected]}>
                      {member.displayName}
                    </Text>
                  </Tappable>
                );
              })}
            </View>
          </View>

          <View style={styles.slotSection}>
            <Text style={styles.sectionLabel}>{t('activities.slotLabel')}</Text>
            <DayPicker
              days={tripDays}
              selectedDay={slotDay}
              onSelectDay={(day) => {
                setSlotDay(day);
                // Le moment souhaité présélectionne Déjeuner ou Dîner.
                if (day && !slotPeriod && preferredPeriod) setSlotPeriod(preferredPeriod);
              }}
              locale={i18n.language}
              unplannedLabel={t('activities.slotUnplanned')}
            />

            {slotDay && (
              <View style={[styles.chipRow, styles.periodRow]}>
                {slotPeriods.map((period) => {
                  const isSelected = slotPeriod === period;
                  return (
                    <Tappable
                      key={period}
                      onPress={() => setSlotPeriod(period)}
                      style={[styles.periodChip, isSelected && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {t(`meals.periods.${period}`)}
                      </Text>
                    </Tappable>
                  );
                })}
              </View>
            )}

            {slotPresent && (
              <View style={styles.presentRow}>
                <Users size={15} color={colors.textSecondary} />
                <View style={styles.presentAvatars}>
                  {slotPresent.slice(0, 6).map((member, index) => (
                    <View key={member.uid} style={[styles.presentAvatar, index > 0 && styles.presentAvatarOverlap]}>
                      <MemberAvatar member={member} size={22} />
                    </View>
                  ))}
                </View>
                <Text style={styles.presentText}>{t('presence.presentAtMeal', { count: slotPresent.length })}</Text>
                {slotPresent.length > 0 && servingsNum !== slotPresent.length && (
                  <Tappable
                    onPress={() => {
                      setServings(String(slotPresent.length));
                      setServingsTouched(false);
                    }}
                    style={styles.adjustButton}
                    hitSlop={6}
                    accessibilityRole="button"
                  >
                    <Text style={styles.adjustText}>{t('presence.adjustServings')}</Text>
                  </Tappable>
                )}
              </View>
            )}
          </View>

          <View style={styles.ingredientsSection}>
            <Text style={styles.sectionLabel}>{t('meals.ingredientsLabel')}</Text>
            {ingredients.map((ingredient, index) => (
              <IngredientRow
                key={ingredient.id}
                ingredient={ingredient}
                existingNames={existingIngredientNames}
                onChange={(updated) => updateIngredient(index, updated)}
                onRemove={() => removeIngredient(index)}
              />
            ))}
            <Tappable
              onPress={() => setIngredients((current) => [...current, createEmptyIngredient()])}
              style={styles.addIngredientButton}
              accessibilityRole="button"
            >
              <Plus size={16} color={colors.primary} />
              <Text style={styles.addIngredientText}>{t('meals.addIngredient')}</Text>
            </Tappable>
          </View>

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
            style={({ pressed }) => [styles.submitButton, (pressed || isSubmitting) && styles.submitButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.submitButtonText}>
              {isSubmitting
                ? initial
                  ? t('meals.saveLoading')
                  : t('meals.submitLoading')
                : initial
                  ? t('meals.saveButton')
                  : t('meals.submitButton')}
            </Text>
          </Pressable>

          {onDelete && (
            <Tappable onPress={onDelete} style={styles.deleteButton} accessibilityRole="button">
              <Trash2 size={16} color={colors.danger} />
              <Text style={styles.deleteButtonText}>{t('meals.deleteMeal')}</Text>
            </Tappable>
          )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: spacing.sm },
  backLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.h1, color: colors.textPrimary, marginBottom: spacing.xs },
  votesSection: {
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  votesSectionLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  servingsRow: { flexDirection: 'row', gap: spacing.sm },
  servingsField: { flex: 1 },
  scaleHint: { ...typography.caption, color: colors.primary, marginTop: -spacing.sm, marginBottom: spacing.md },
  sectionLabel: { ...sectionLabelStyle, marginBottom: spacing.xs },
  cookSection: { marginBottom: spacing.md },
  cookRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  cookChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cookChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  cookChipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  cookChipTextSelected: { color: colors.surface },
  slotSection: { marginBottom: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  periodRow: { marginTop: spacing.sm },
  preferredSection: { marginBottom: spacing.md },
  presentRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: spacing.sm },
  presentAvatars: { flexDirection: 'row' },
  presentAvatar: { borderRadius: radii.full, borderWidth: 1.5, borderColor: colors.background },
  presentAvatarOverlap: { marginLeft: -8 },
  presentText: { ...typography.caption, color: colors.textSecondary },
  adjustButton: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.xs },
  adjustText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  periodChip: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
  ingredientsSection: { marginBottom: spacing.md },
  addIngredientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 44,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    marginTop: spacing.xs,
  },
  addIngredientText: { ...typography.bodyMedium, color: colors.primary },
  submitButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 44,
    marginTop: spacing.sm,
  },
  deleteButtonText: { ...typography.bodyMedium, color: colors.danger },
});
