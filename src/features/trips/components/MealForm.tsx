import { ChevronLeft, Plus, Trash2, Users } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import RequiredLegend from '../../../components/RequiredLegend';
import SelectField from '../../../components/SelectField';
import ServingsStepper from '../../../components/ServingsStepper';
import Tappable from '../../../components/Tappable';
import FormErrorBanner from '../../../components/FormErrorBanner';
import FormScrollView from '../../../components/FormScrollView';
import TextField from '../../../components/TextField';
import { useHideTabBar } from '../../../navigation/tabBarSpace';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import {
  MEAL_COURSES,
  MEAL_PERIODS,
  type CreateMealInput,
  type LocalRecipePhoto,
  type Meal,
  type MealCourseId,
  type MealIngredient,
  type MealPeriodId,
  type MealVoteValue,
} from '../../../types/meal';
import type { Member } from '../../../types/trip';
import { hasQuantities, roundQty, scaleIngredients, toStoredQuantities } from '../mealQuantities';
import { isMealInTrip, presentMembers, type TripMealBounds } from '../presence';
import { getTripDays } from '../utils';
import IngredientRow from './IngredientRow';
import MealVotes from './MealVotes';
import RecipeLinkSection, { type RecipeImportSelection } from './RecipeLinkSection';
import RecipePhotoLink from './RecipePhotoLink';
import RecipeStartStep from './RecipeStartStep';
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
  useHideTabBar();
  const membersByUid = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m])), [members]);
  // Par défaut, un repas non planifié est prévu pour tous les inscrits ; dès
  // qu'on choisit un créneau, le nombre de personnes suit les présents à ce repas
  // (jours de présence de chacun) tant qu'on ne les a pas saisis à la main.
  const defaultServings = members.length || 1;
  const [title, setTitle] = useState(initial?.title ?? '');
  const [course, setCourse] = useState<MealCourseId>(initial?.course ?? 'plat');
  const [servings, setServings] = useState(String(initial?.servings ?? defaultServings));
  // Nombre de personnes pour lequel les quantités sont écrites. L'écran n'en
  // montre qu'un à régler (servings) : le changer recalcule les quantités.
  const [recipeServings, setRecipeServings] = useState(String(initial?.recipeServings || initial?.servings || defaultServings));
  // La base vient d'une recette : on la garde, et on la rappelle à l'écran.
  const [fromRecipe, setFromRecipe] = useState(
    !!initial && (!!initial.recipeUrl || (initial.recipeServings || initial.servings) !== initial.servings)
  );
  const [recipeImported, setRecipeImported] = useState(false);
  // « Garder la recette pour N » choisi à l'import : pas d'alerte sur l'écart
  // avec les présents, juste le rappel et de quoi changer d'avis.
  const [keptRecipe, setKeptRecipe] = useState(false);
  // Dernier recalcul, pour l'expliquer et pouvoir garder les quantités d'avant.
  const [rescale, setRescale] = useState<{ previous: number; reason: 'user' | 'slot' } | null>(null);
  // Nouveau repas : étape 1 (recette) puis étape 2 (ce formulaire).
  const [step, setStep] = useState<'recipe' | 'form'>(initial ? 'form' : 'recipe');
  const [recipeUrl, setRecipeUrl] = useState(initial?.recipeUrl ?? '');
  const [recipePhoto, setRecipePhoto] = useState<LocalRecipePhoto | null>(null);
  const recipePhotoUri = recipePhoto?.uri ?? initial?.recipePhotoUrl ?? null;
  // Repas déjà rempli, sans lien : pas de partie recette, elle semblait à
  // refaire (retours d'Anaïs, 2026-12-23 et 2026-12-27).
  const showRecipeLink = initial ? !!initial.recipeUrl || initial.ingredients.length === 0 : recipeUrl.trim().length > 0;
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

  // Tant qu'on n'y a pas touché, le nombre de personnes suit les présents.
  const expectedPeople = slotPresent ? Math.max(1, slotPresent.length) : defaultServings;
  useEffect(() => {
    if (!servingsTouched) changePeople(expectedPeople, 'slot');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expectedPeople]);

  const servingsNum = Number(servings) || 1;
  const recipeServingsNum = Number(recipeServings) || servingsNum;
  // Facteur entre la quantité stockée (pour la base) et celle affichée.
  const scaleRatio = servingsNum / recipeServingsNum;

  function changePeople(next: number, reason: 'user' | 'slot') {
    if (next === servingsNum) return;
    setServings(String(next));
    if (!hasQuantities(ingredients)) {
      if (!fromRecipe) setRecipeServings(String(next));
      setRescale(null);
      return;
    }
    const previous = rescale?.previous ?? servingsNum;
    setRescale(previous === next ? null : { previous, reason });
  }

  // Présents au créneau choisi, sinon tout le groupe.
  const headcount = slotPresent ? slotPresent.length : defaultServings;
  const isHeadcountMismatch = headcount > 0 && headcount !== servingsNum;
  const isRecipeKept = keptRecipe && servingsNum === recipeServingsNum;

  function matchHeadcount() {
    setServingsTouched(false);
    setKeptRecipe(false);
    changePeople(headcount, 'user');
  }

  // « Garder les quantités pour N » : on revient au nombre d'avant, pour que
  // « Quantités pour N personnes » dise toujours vrai. Le rappel de la recette
  // et l'écart avec les présents restent affichés.
  function keepPreviousQuantities() {
    if (!rescale) return;
    setServingsTouched(true);
    setServings(String(rescale.previous));
    setRescale(null);
  }

  function buildInput(): CreateMealInput {
    const stored = toStoredQuantities(ingredients, servingsNum, recipeServingsNum, fromRecipe);
    return {
      title: title.trim(),
      course,
      servings: stored.servings,
      recipeServings: stored.recipeServings,
      recipeUrl: recipeUrl.trim() || null,
      recipePhoto,
      cooks,
      ingredients: stored.ingredients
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
      servingsNum !== (initial?.servings ?? defaultServings) ||
      recipeServingsNum !== (initial?.recipeServings || initial?.servings || defaultServings) ||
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
    if (updated.qty !== ingredients[index]?.qty) setRescale(null);
    setIngredients((current) => current.map((ingredient, i) => (i === index ? updated : ingredient)));
  }

  // Import depuis le lien recette : ce que l'utilisateur a coché remplace
  // les lignes vides et s'ajoute aux ingrédients déjà saisis.
  function applyRecipeImport(selection: RecipeImportSelection) {
    if (selection.title) setTitle(selection.title);
    if (selection.course) setCourse(selection.course);
    // Nouvelle base : les ingrédients déjà saisis sont reconvertis pour garder
    // la même quantité affichée ; les importés sont écrits pour la recette.
    const newBase = selection.servings && selection.servings > 0 ? selection.servings : servingsNum;
    setRecipeServings(String(newBase));
    setFromRecipe(true);
    setRecipeImported(true);
    setRescale(null);
    if (selection.quantityChoice === 'keep') {
      setServings(String(newBase));
      setServingsTouched(true);
      setKeptRecipe(true);
    } else if (selection.quantityChoice === 'adapt' || keptRecipe) {
      setServings(String(expectedPeople));
      setServingsTouched(false);
      setKeptRecipe(false);
    }
    setIngredients((current) => [
      ...scaleIngredients(
        current.filter((ingredient) => ingredient.name.trim().length > 0),
        newBase / recipeServingsNum
      ),
      ...selection.ingredients,
    ]);
  }

  // Ingrédients du formulaire : il en faut toujours au moins une ligne.
  useEffect(() => {
    if (ingredients.length === 0) setIngredients([createEmptyIngredient()]);
  }, [ingredients.length]);

  function removeIngredient(index: number) {
    setIngredients((current) => (current.length > 1 ? current.filter((_, i) => i !== index) : current));
  }

  const isRecipeStep = step === 'recipe';
  const isNewMeal = !initial;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Tappable
        onPress={isNewMeal && !isRecipeStep ? () => setStep('recipe') : onCancel}
        style={styles.backButton}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft size={20} color={colors.textPrimary} />
        <Text style={styles.backLabel}>
          {isNewMeal && !isRecipeStep ? t('meals.start.backToStep1') : t('common.back')}
        </Text>
      </Tappable>

      <FormScrollView contentContainerStyle={styles.scrollContent} followFieldOnIos>
          <Text style={styles.title}>{initial ? t('meals.editModalTitle') : t('meals.createModalTitle')}</Text>
          {isNewMeal && (
            <Text style={styles.stepText}>{t('meals.start.stepOf', { step: isRecipeStep ? 1 : 2 })}</Text>
          )}

          {isRecipeStep ? (
            <RecipeStartStep
              currentTitle={title}
              currentCourse={course}
              mealIngredientNames={ingredients.map((ingredient) => ingredient.name).filter((name) => name.trim())}
              existingIngredientNames={existingIngredientNames}
              existingIngredientDishes={existingIngredientDishes}
              defaultServings={servingsNum}
              groupPeople={expectedPeople}
              onApply={(selection, url, photo) => {
                applyRecipeImport(selection);
                if (url) setRecipeUrl(url);
                if (photo) setRecipePhoto(photo);
                setStep('form');
              }}
              onSkip={() => setStep('form')}
            />
          ) : (
          <>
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

          {/* Type de plat et moment souhaité côte à côte, en listes
              déroulantes. Le moment n'est demandé que tant que le repas n'est
              pas planifié : une fois un jour choisi, c'est Déjeuner/Dîner du
              créneau qui compte. */}
          <View style={styles.selectRow}>
            <SelectField
              label={t('meals.courseLabel')}
              value={course}
              options={MEAL_COURSES.map((id) => ({ value: id, label: t(`meals.courses.${id}`) }))}
              onChange={setCourse}
            />
            {!slotDay ? (
              <SelectField<MealPeriodId | null>
                label={t('meals.preferredLabel')}
                value={preferredPeriod}
                options={([...MEAL_PERIODS, null] as (MealPeriodId | null)[]).map((period) => ({
                  value: period,
                  label: period ? t(`meals.periods.${period}`) : t('meals.noPreference'),
                }))}
                onChange={setPreferredPeriod}
              />
            ) : (
              <View style={styles.selectSpacer} />
            )}
          </View>

          <View style={styles.headcount}>
            <Users size={18} color={colors.textPrimary} />
            <View style={styles.headcountTexts}>
              <Text style={styles.headcountText}>
                {t('meals.headcount', { count: headcount })}
              </Text>
              <Text style={styles.headcountSource}>
                {slotPresent
                  ? t('meals.headcountPresence')
                  : slotDay
                    ? t('meals.headcountPeriod')
                    : t('meals.headcountGroup')}
              </Text>
            </View>
          </View>

          {showRecipeLink && (
          <RecipeLinkSection
            url={recipeUrl}
            onChangeUrl={setRecipeUrl}
            startInReadMode={!!(initial?.recipeUrl || recipeUrl.trim())}
            currentTitle={title}
            currentCourse={course}
            mealIngredientNames={ingredients.map((ingredient) => ingredient.name).filter((name) => name.trim())}
            existingIngredientNames={existingIngredientNames}
            existingIngredientDishes={existingIngredientDishes}
            defaultServings={servingsNum}
            groupPeople={expectedPeople}
            onApply={applyRecipeImport}
          />
          )}

          {recipePhotoUri && (
            <View style={styles.recipePhoto}>
              <RecipePhotoLink uri={recipePhotoUri} />
            </View>
          )}

          <View style={styles.ingredientsSection}>
            <Text style={styles.sectionLabel}>{t('meals.ingredientsLabel')}</Text>
            <View style={styles.quantitiesRow}>
              <Text style={styles.quantitiesLabel}>{t('meals.quantitiesFor')}</Text>
              <ServingsStepper
                value={servingsNum}
                onChange={(value) => {
                  setServingsTouched(true);
                  changePeople(value, 'user');
                }}
                unitLabel={t('meals.recipe.servingsPeople', { count: servingsNum })}
                lessLabel={t('meals.servingsLess')}
                moreLabel={t('meals.servingsMore')}
                accessibilityLabel={t('meals.quantitiesFor')}
              />
            </View>
            {isRecipeKept && (
              <View style={styles.keptRecipe}>
                <Text style={[styles.quantitiesHint, styles.quantitiesHintStrong, styles.keptRecipeText]}>
                  {t('meals.keptRecipe', { count: servingsNum })}
                </Text>
                {isHeadcountMismatch && (
                  <Tappable onPress={matchHeadcount} style={styles.noticeButton} accessibilityRole="button">
                    <Text style={styles.adjustText}>{t('meals.adaptFor', { count: headcount })}</Text>
                  </Tappable>
                )}
              </View>
            )}
            {!isRecipeKept && fromRecipe && (recipeImported || recipeServingsNum !== servingsNum) && (
              <Text style={styles.quantitiesHint}>
                {recipeImported || recipeUrl.trim()
                  ? t('meals.fromRecipe', { count: recipeServingsNum })
                  : t('meals.originalQuantities', { count: recipeServingsNum })}
                {recipeServingsNum !== servingsNum && (
                  <Text style={styles.quantitiesHintStrong}> {t('meals.adjustedFor', { count: servingsNum })}</Text>
                )}
              </Text>
            )}
            {rescale ? (
              <View style={styles.quantitiesNotice} accessibilityLiveRegion="polite">
                <Text style={styles.quantitiesNoticeText}>
                  {rescale.reason === 'slot'
                    ? t('meals.rescaledSlot', { count: servingsNum })
                    : t(slotDay && slotPeriod ? 'meals.rescaled' : 'meals.rescaledUnplanned', { count: servingsNum })}
                </Text>
                <Tappable onPress={keepPreviousQuantities} style={styles.noticeButton} accessibilityRole="button">
                  <Text style={styles.adjustText}>{t('meals.keepQuantities', { count: rescale.previous })}</Text>
                </Tappable>
              </View>
            ) : (
              isHeadcountMismatch && !isRecipeKept && (
                <View style={[styles.quantitiesNotice, styles.quantitiesNoticeWarning]}>
                  <Text style={styles.quantitiesNoticeText}>
                    {t('meals.headcountMismatch', { count: headcount, planned: servingsNum })}{' '}
                    {headcount > servingsNum ? t('meals.mismatchShort') : t('meals.mismatchLeftovers')}
                  </Text>
                  <Tappable onPress={matchHeadcount} style={styles.noticeButton} accessibilityRole="button">
                    <Text style={styles.adjustText}>{t('meals.recalculateFor', { count: headcount })}</Text>
                  </Tappable>
                </View>
              )
            )}
            {ingredients.map((ingredient, index) => (
              <IngredientRow
                key={ingredient.id}
                ingredient={scaleRatio === 1 ? ingredient : { ...ingredient, qty: roundQty(ingredient.qty * scaleRatio, 2) }}
                existingNames={existingIngredientNames}
                onChange={(updated) => {
                  if (scaleRatio === 1) {
                    updateIngredient(index, updated);
                    return;
                  }
                  // Quantité inchangée (nom, unité ou rayon modifié) : on garde
                  // la valeur stockée telle quelle, sans arrondi.
                  const shownQty = roundQty(ingredient.qty * scaleRatio, 2);
                  updateIngredient(
                    index,
                    updated.qty === shownQty
                      ? { ...updated, qty: ingredient.qty }
                      : { ...updated, qty: roundQty(updated.qty / scaleRatio, 4) }
                  );
                }}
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

          <View style={styles.cookSection}>
            <Text style={styles.sectionLabel}>
              {t('meals.cooksLabel')}
              {cooks.length === 0 && <Text style={styles.sectionHint}> · {t('meals.cooksUndecided')}</Text>}
            </Text>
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
                {isHeadcountMismatch && !isRecipeKept && (
                  <Tappable onPress={matchHeadcount} style={styles.adjustButton} hitSlop={6} accessibilityRole="button">
                    <Text style={styles.adjustText}>{t('meals.recalculateFor', { count: headcount })}</Text>
                  </Tappable>
                )}
              </View>
            )}
            {rescale?.reason === 'slot' && (
              <Text style={styles.slotNotice}>{t('meals.rescaledSlot', { count: servingsNum })}</Text>
            )}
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
          </>
          )}
      </FormScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  recipePhoto: { marginBottom: spacing.md },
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
  headcount: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    marginBottom: spacing.md,
  },
  headcountTexts: { flex: 1 },
  headcountText: { ...typography.body, color: colors.textPrimary, fontWeight: '700' },
  headcountSource: { ...typography.caption, color: colors.textSecondary },
  quantitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  quantitiesLabel: { ...typography.body, color: colors.textPrimary },
  quantitiesHint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.sm },
  keptRecipe: { marginBottom: spacing.xs },
  keptRecipeText: { marginBottom: 0 },
  quantitiesHintStrong: { color: colors.textPrimary, fontWeight: '700' },
  quantitiesNotice: {
    backgroundColor: colors.successSoft,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm + 2,
    marginBottom: spacing.sm,
  },
  quantitiesNoticeWarning: { backgroundColor: colors.warningSoft },
  quantitiesNoticeText: { ...typography.body, color: colors.textPrimary },
  noticeButton: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  slotNotice: { ...typography.caption, color: colors.textPrimary, marginTop: spacing.sm },
  stepText: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.md },
  sectionHint: { ...typography.caption, color: colors.textSecondary, fontWeight: '400', textTransform: 'none' },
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
  selectRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  selectSpacer: { flex: 1 },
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
