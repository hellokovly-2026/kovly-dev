import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronDown, ChevronLeft, ChevronsDownUp, ChevronsUpDown, ChevronUp, Plus } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import EmptyState from '../../../components/EmptyState';
import Tappable from '../../../components/Tappable';
import TripHeader from '../components/TripHeader';

import { useAuth } from '../../../hooks/useAuth';
import { useStableOrder } from '../../../hooks/useStableOrder';
import type { AppStackParamList, TripTabsParamList } from '../../../navigation/types';
import {
  castMealVote,
  createMeal,
  subscribeToMeals,
  updateMealSlot,
} from '../../../repositories/mealRepository';
import {
  addManualShoppingItem,
  assignShoppingItem,
  deleteManualShoppingItem,
  setShoppingItemCategory,
  subscribeToShoppingItems,
  toggleShoppingItemDone,
  updateManualShoppingItem,
} from '../../../repositories/shoppingRepository';
import { getTrip, subscribeToTripMembers } from '../../../repositories/tripRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import {
  MEAL_PERIODS,
  type CreateMealInput,
  type Meal,
  type MealPeriodId,
  type MealSlot,
  type MealVoteValue,
  type ShoppingUnit,
} from '../../../types/meal';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId, type ShoppingItem } from '../../../types/shopping';
import type { Member, Trip } from '../../../types/trip';
import ManualItemFormModal, { type ManualItemInput } from '../components/ManualItemFormModal';
import MealCard from '../components/MealCard';
import MealForm from '../components/MealForm';
import ProposeMealMenu from '../components/ProposeMealMenu';
import MemberAvatar from '../components/MemberAvatar';
import ShoppingAssignModal from '../components/ShoppingAssignModal';
import ShoppingCategoryGroup from '../components/ShoppingCategoryGroup';
import ShoppingCategoryModal from '../components/ShoppingCategoryModal';
import ShoppingLineRow from '../components/ShoppingLineRow';
import type { TripMealBounds } from '../presence';
import { buildIngredientDishes } from '../recipeImport';
import { computeShoppingLines } from '../shoppingUtils';
import { getUserDisplayName } from '../utils';
import FadeInItem from '../../../components/FadeInItem';
import { animateNextLayout } from '../../../components/animateLayout';
import { useCreateAction } from '../../../navigation/createAction';
import { useTabBarSpace } from '../../../navigation/tabBarSpace';

type MealsRouteProp = RouteProp<TripTabsParamList, 'Meals'>;
// Typée contre la pile racine (pas la liste des onglets) car cet écran doit
// pouvoir naviguer vers MealDetail, qui vit dans la pile parente.
type MealsNavigationProp = NativeStackNavigationProp<AppStackParamList>;

type MealsView = 'repas' | 'courses';
type RepasMode = 'list' | 'create';
type MealSectionId = 'proposed' | 'planned';

interface DisplayRow {
  id: string;
  name: string;
  qty: number;
  unit: ShoppingUnit;
  done: boolean;
  assignedTo: string | null;
  category: ShoppingCategoryId | null;
  isManual: boolean;
  dishes: { mealId: string; title: string }[];
}

function mealVoteScore(meal: Meal): number {
  return meal.yesCount - meal.noCount;
}

function compareMealVotes(a: Meal, b: Meal): number {
  return mealVoteScore(b) - mealVoteScore(a);
}

// Onglet Repas : bascule Repas/Courses (segmented control façon Planning).
// La partie Repas reprend exactement le pattern d'Activités (Propositions +
// Planifiées, carte cliquable -> édition directe). La partie Courses est une
// agrégation en direct des ingrédients de tous les repas, reprise de
// references/vacances-copains/App.jsx.
export default function MealsScreen() {
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  const navigation = useNavigation<MealsNavigationProp>();
  const route = useRoute<MealsRouteProp>();
  const { tripId } = route.params;
  const { user } = useAuth();
  const { confirm, showToast } = useFeedback();

  const [view, setView] = useState<MealsView>(route.params.view ?? 'repas');
  const [repasMode, setRepasMode] = useState<RepasMode>('list');
  const [isProposeMenuOpen, setIsProposeMenuOpen] = useState(false);
  const [newMealPeriod, setNewMealPeriod] = useState<MealPeriodId | null>(null);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [meals, setMeals] = useState<Meal[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [shoppingItems, setShoppingItems] = useState<ShoppingItem[]>([]);
  const [personFilter, setPersonFilter] = useState<string | 'unassigned' | null>(null);

  const [assignTarget, setAssignTarget] = useState<DisplayRow | null>(null);
  const [categoryTarget, setCategoryTarget] = useState<DisplayRow | null>(null);
  const [manualItemTarget, setManualItemTarget] = useState<'add' | ShoppingItem | null>(null);
  // Bouton + de la barre du bas : un repas côté Repas (menu Déjeuner /
  // Dîner / Pas d'avis), un article côté Courses.
  useCreateAction(
    'Meals',
    view === 'repas' ? t('meals.proposeButton') : t('shopping.addManualItemTitle'),
    () => {
      if (view === 'repas') {
        setRepasMode('list');
        setIsProposeMenuOpen(true);
      } else {
        setManualItemTarget('add');
      }
    }
  );
  const [bulkAssignCategoryId, setBulkAssignCategoryId] = useState<string | null>(null);
  // Rayons dépliés : tout est replié en arrivant sur Courses, pour voir
  // d'un coup d'œil la liste des rayons et ce qui reste dans chacun.
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set());
  const [collapsedMealSections, setCollapsedMealSections] = useState<Set<MealSectionId>>(new Set());

  useEffect(() => {
    void getTrip(tripId).then(setTrip);
  }, [tripId]);

  useEffect(() => {
    const unsubscribe = subscribeToMeals(tripId, setMeals);
    return unsubscribe;
  }, [tripId]);

  useEffect(() => {
    // En direct : les jours de présence peuvent changer pendant que l'onglet
    // reste monté (barre d'onglets).
    return subscribeToTripMembers(tripId, setMembers);
  }, [tripId]);

  useEffect(() => {
    const unsubscribe = subscribeToShoppingItems(tripId, setShoppingItems);
    return unsubscribe;
  }, [tripId]);

  const membersByUid = useMemo(() => Object.fromEntries(members.map((m) => [m.uid, m])), [members]);

  // Tant que le voyage charge : un jour, tous les repas (rien n'est affiché).
  const mealTrip = useMemo<TripMealBounds>(
    () => trip ?? { startDate: new Date(), endDate: new Date(), firstMealPeriod: 'midi', lastMealPeriod: 'soir' },
    [trip]
  );

  // --- Repas ---

  const unplannedMeals = useMemo(() => meals.filter((meal) => !meal.slot), [meals]);
  const proposedMeals = useStableOrder(unplannedMeals, compareMealVotes);

  const plannedMeals = useMemo(() => {
    return meals
      .filter((meal): meal is Meal & { slot: MealSlot } => meal.slot !== null)
      .sort((a, b) => {
        if (a.slot.day !== b.slot.day) return a.slot.day < b.slot.day ? -1 : 1;
        return MEAL_PERIODS.indexOf(a.slot.period) - MEAL_PERIODS.indexOf(b.slot.period);
      });
  }, [meals]);

  const existingIngredientDishes = useMemo(() => buildIngredientDishes(meals), [meals]);
  const existingIngredientNames = useMemo(
    () => [...new Set(meals.flatMap((meal) => meal.ingredients.map((ingredient) => ingredient.name)))],
    [meals]
  );

  const handleVote = useCallback(
    (mealId: string, value: MealVoteValue) => {
      if (!user) return;
      void castMealVote(tripId, mealId, user.uid, value);
    },
    [tripId, user]
  );

  const handlePlan = useCallback(
    async (mealId: string, slot: MealSlot | null, servings?: number) => {
      await updateMealSlot(tripId, mealId, slot, servings);
      if (slot) showToast(t('toast.mealPlanned'));
    },
    [tripId, showToast, t]
  );

  const handleCreateMeal = useCallback(
    async (input: CreateMealInput) => {
      if (!user) return;
      const proposedByName = membersByUid[user.uid]?.displayName ?? getUserDisplayName(user);
      await createMeal(tripId, user.uid, proposedByName, input);
      setRepasMode('list');
      showToast(t('toast.mealProposed'));
    },
    [tripId, user, membersByUid, showToast, t]
  );

  const handleOpenMeal = useCallback(
    (meal: Meal) => {
      navigation.navigate('MealDetail', { tripId, mealId: meal.id });
    },
    [navigation, tripId]
  );

  function toggleMealSection(section: MealSectionId) {
    animateNextLayout();
    setCollapsedMealSections((current) => {
      const next = new Set(current);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  }

  // --- Courses ---

  const shoppingLines = useMemo(() => computeShoppingLines(meals, shoppingItems), [meals, shoppingItems]);
  const manualItems = useMemo(() => shoppingItems.filter((item) => item.manual), [shoppingItems]);

  // Progression "courses faites" par repas, pour l'afficher sur MealCard —
  // un ingrédient partagé avec un autre repas compte pour les deux (l'état
  // coché vit sur la ligne agrégée, pas par repas).
  const shoppingProgressByMealId = useMemo(() => {
    const progress = new Map<string, { done: number; total: number }>();
    shoppingLines.forEach((line) => {
      const isDone = line.state?.done ?? false;
      line.dishes.forEach((dish) => {
        const current = progress.get(dish.mealId) ?? { done: 0, total: 0 };
        current.total += 1;
        if (isDone) current.done += 1;
        progress.set(dish.mealId, current);
      });
    });
    return progress;
  }, [shoppingLines]);

  const allRows = useMemo<DisplayRow[]>(() => {
    const derivedRows: DisplayRow[] = shoppingLines.map((line) => ({
      id: line.key,
      name: line.name,
      qty: line.qty,
      unit: line.unit,
      done: line.state?.done ?? false,
      assignedTo: line.state?.assignedTo ?? null,
      category: line.state?.category ?? null,
      isManual: false,
      dishes: line.dishes.map((dish) => ({ mealId: dish.mealId, title: dish.title })),
    }));
    const manualRows: DisplayRow[] = manualItems.map((item) => ({
      id: item.id,
      name: item.name ?? '',
      qty: item.qty ?? 0,
      unit: item.unit ?? 'pieces',
      done: item.done,
      assignedTo: item.assignedTo,
      category: item.category,
      isManual: true,
      dishes: [],
    }));
    return [...derivedRows, ...manualRows];
  }, [shoppingLines, manualItems]);

  const filteredRows = useMemo(() => {
    if (!personFilter) return allRows;
    if (personFilter === 'unassigned') return allRows.filter((row) => !row.assignedTo);
    return allRows.filter((row) => row.assignedTo === personFilter);
  }, [allRows, personFilter]);

  const remainingCount = filteredRows.filter((row) => !row.done).length;

  // Rayon "confié" à quelqu'un : tous ses articles assignés le sont à la
  // même personne. Sert à proposer de lui confier aussi un nouvel article.
  const categoryAssignees = useMemo(() => {
    const assigneesByCategory = new Map<ShoppingCategoryId, Set<string>>();
    allRows.forEach((row) => {
      if (!row.category || !row.assignedTo) return;
      const set = assigneesByCategory.get(row.category) ?? new Set<string>();
      set.add(row.assignedTo);
      assigneesByCategory.set(row.category, set);
    });
    const result: Partial<Record<ShoppingCategoryId, Member>> = {};
    assigneesByCategory.forEach((uids, categoryId) => {
      const member = uids.size === 1 ? membersByUid[[...uids][0]] : undefined;
      if (member) result[categoryId] = member;
    });
    return result;
  }, [allRows, membersByUid]);

  const rowsByCategory = useMemo(() => {
    const groups = new Map<string, DisplayRow[]>();
    filteredRows.forEach((row) => {
      const key = row.category ?? 'uncategorized';
      const existing = groups.get(key);
      if (existing) existing.push(row);
      else groups.set(key, [row]);
    });
    return groups;
  }, [filteredRows]);

  function findManualItem(id: string): ShoppingItem | undefined {
    return manualItems.find((item) => item.id === id);
  }

  function findDerivedState(id: string): ShoppingItem | null {
    return shoppingLines.find((line) => line.key === id)?.state ?? null;
  }

  function handleToggleDone(row: DisplayRow) {
    animateNextLayout();
    if (row.isManual) {
      const item = findManualItem(row.id);
      if (!item) return;
      updateManualShoppingItem(tripId, row.id, { done: !item.done }).catch(() => showToast(t('toast.error'), 'error'));
    } else {
      toggleShoppingItemDone(tripId, row.id, findDerivedState(row.id)).catch(() =>
        showToast(t('toast.error'), 'error')
      );
    }
  }

  async function handleAssignSelect(uid: string | null) {
    const row = assignTarget;
    if (!row) return;
    if (row.isManual) {
      const item = findManualItem(row.id);
      if (item) await updateManualShoppingItem(tripId, row.id, { assignedTo: uid });
    } else {
      await assignShoppingItem(tripId, row.id, findDerivedState(row.id), uid);
    }
  }

  async function handleCategorySelect(category: ShoppingCategoryId | null) {
    const row = categoryTarget;
    if (!row) return;
    if (row.isManual) {
      const item = findManualItem(row.id);
      if (item) await updateManualShoppingItem(tripId, row.id, { category });
    } else {
      await setShoppingItemCategory(tripId, row.id, findDerivedState(row.id), category);
    }
  }

  async function handleBulkAssign(uid: string | null) {
    const categoryId = bulkAssignCategoryId;
    if (!categoryId || !uid) return;
    const rows = rowsByCategory.get(categoryId) ?? [];
    // Ne touche que les articles pas encore assignés — un article déjà
    // affecté à quelqu'un n'est jamais réassigné en masse.
    const unassignedRows = rows.filter((row) => !row.assignedTo);
    await Promise.all(
      unassignedRows.map((row) =>
        row.isManual
          ? (() => {
              const item = findManualItem(row.id);
              return item ? updateManualShoppingItem(tripId, row.id, { assignedTo: uid }) : undefined;
            })()
          : assignShoppingItem(tripId, row.id, findDerivedState(row.id), uid)
      )
    );
  }

  function openShopping() {
    setExpandedCategories(new Set());
    setView('courses');
  }

  function toggleCategoryExpanded(categoryId: string) {
    animateNextLayout();
    setExpandedCategories((current) => {
      const next = new Set(current);
      if (next.has(categoryId)) next.delete(categoryId);
      else next.add(categoryId);
      return next;
    });
  }

  const visibleCategoryIds = [...rowsByCategory.keys()];
  const allExpanded = visibleCategoryIds.every((id) => expandedCategories.has(id));

  function toggleAllCategories() {
    animateNextLayout();
    setExpandedCategories(allExpanded ? new Set() : new Set(visibleCategoryIds));
  }

  async function handleManualItemSubmit({ assignTo, ...fields }: ManualItemInput) {
    if (manualItemTarget === 'add') {
      await addManualShoppingItem(tripId, { ...fields, assignedTo: assignTo ?? null });
      showToast(t('toast.itemAdded'));
    } else if (manualItemTarget) {
      // Seulement les champs du formulaire réellement modifiés : un autre
      // membre a pu cocher ou s'attribuer l'article entre-temps.
      const patch: Partial<Omit<ShoppingItem, 'id' | 'manual'>> = {};
      if (fields.name !== manualItemTarget.name) patch.name = fields.name;
      if (fields.qty !== manualItemTarget.qty) patch.qty = fields.qty;
      if (fields.unit !== manualItemTarget.unit) patch.unit = fields.unit;
      if ((fields.category ?? null) !== manualItemTarget.category) patch.category = fields.category ?? null;
      if (assignTo !== undefined && assignTo !== manualItemTarget.assignedTo) patch.assignedTo = assignTo;
      if (Object.keys(patch).length > 0) await updateManualShoppingItem(tripId, manualItemTarget.id, patch);
      showToast(t('toast.itemSaved'));
    }
  }

  async function handleDeleteManualItem(id: string) {
    const ok = await confirm({
      title: t('shopping.deleteConfirmTitle'),
      message: t('shopping.deleteConfirmMessage'),
      confirmLabel: t('meals.deleteButton'),
      cancelLabel: t('common.cancel'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteManualShoppingItem(tripId, id);
      showToast(t('toast.itemDeleted'));
    } catch {
      showToast(t('toast.error'), 'error');
    }
  }

  const headerTitle = view === 'repas' ? t('screens.meals') : t('shopping.title');

  if (repasMode === 'create' && view === 'repas') {
    return (
      <MealForm
        trip={mealTrip}
        members={members}
        existingIngredientNames={existingIngredientNames}
        existingIngredientDishes={existingIngredientDishes}
        initialPreferredPeriod={newMealPeriod}
        onCancel={() => setRepasMode('list')}
        onSubmit={handleCreateMeal}
      />
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <TripHeader tripId={tripId} sectionTitle={headerTitle} tip={view === 'repas' ? 'meals' : 'shopping'} />

      <View style={styles.segmentRow}>
        <Tappable
          onPress={() => setView('repas')}
          style={[styles.segmentButton, view === 'repas' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: view === 'repas' }}
        >
          <Text style={[styles.segmentText, view === 'repas' && styles.segmentTextSelected]}>
            {t('shopping.mealsTab')}
          </Text>
        </Tappable>
        <Tappable
          onPress={() => openShopping()}
          style={[styles.segmentButton, view === 'courses' && styles.segmentButtonSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: view === 'courses' }}
        >
          <Text style={[styles.segmentText, view === 'courses' && styles.segmentTextSelected]}>
            {t('shopping.coursesTab')}
          </Text>
        </Tappable>
      </View>

      {view === 'repas' ? (
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.lg + tabBarSpace }]}>

          {/* État vide seulement s'il n'y a aucun repas du tout : avec des
              repas planifiés, il contredisait « Planifiés · N » et doublait
              le bouton flottant (tests par agents). */}
          {proposedMeals.length === 0 && plannedMeals.length === 0 && (
            <EmptyState
              message={t('meals.emptyState')}
              actionLabel={t('meals.proposeButton')}
              onAction={() => setIsProposeMenuOpen(true)}
            />
          )}

          {proposedMeals.length > 0 && (
            <Tappable
              onPress={() => toggleMealSection('proposed')}
              style={styles.sectionHeader}
              accessibilityRole="button"
              accessibilityState={{ expanded: !collapsedMealSections.has('proposed') }}
            >
              <Text style={styles.sectionTitle}>
                {t('meals.sectionTitle')} · {proposedMeals.length}
              </Text>
              {collapsedMealSections.has('proposed') ? (
                <ChevronDown size={20} color={colors.textSecondary} />
              ) : (
                <ChevronUp size={20} color={colors.textSecondary} />
              )}
            </Tappable>
          )}

          {proposedMeals.length > 0 && !collapsedMealSections.has('proposed') && (
            <>

              {user &&
                proposedMeals.map((meal, index) => (
                  <FadeInItem key={meal.id} index={index}>
                    <MealCard
                      tripId={tripId}
                      meal={meal}
                      members={membersByUid}
                      currentUid={user.uid}
                      isNew={false}
                      shoppingProgress={shoppingProgressByMealId.get(meal.id) ?? null}
                      trip={mealTrip}
                      onPress={handleOpenMeal}
                      onVote={handleVote}
                      onPlan={handlePlan}
                      onOpenShopping={() => openShopping()}
                    />
                  </FadeInItem>
                ))}
            </>
          )}

          {plannedMeals.length > 0 && (
            <>
              <Tappable
                onPress={() => toggleMealSection('planned')}
                style={[styles.sectionHeader, styles.plannedSectionHeader]}
                accessibilityRole="button"
                accessibilityState={{ expanded: !collapsedMealSections.has('planned') }}
              >
                <Text style={styles.sectionTitle}>
                  {t('meals.plannedSectionTitle')} · {plannedMeals.length}
                </Text>
                {collapsedMealSections.has('planned') ? (
                  <ChevronDown size={20} color={colors.textSecondary} />
                ) : (
                  <ChevronUp size={20} color={colors.textSecondary} />
                )}
              </Tappable>

              {!collapsedMealSections.has('planned') &&
                user &&
                plannedMeals.map((meal, index) => (
                  <FadeInItem key={meal.id} index={index}>
                    <MealCard
                      tripId={tripId}
                      meal={meal}
                      members={membersByUid}
                      currentUid={user.uid}
                      isNew={false}
                      shoppingProgress={shoppingProgressByMealId.get(meal.id) ?? null}
                      trip={mealTrip}
                      onPress={handleOpenMeal}
                      onVote={handleVote}
                      onPlan={handlePlan}
                      onOpenShopping={() => openShopping()}
                    />
                  </FadeInItem>
                ))}
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: spacing.lg + tabBarSpace }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.personFilterRow}>
            <Tappable
              onPress={() => setPersonFilter((current) => (current === 'unassigned' ? null : 'unassigned'))}
              style={[styles.personChip, personFilter === 'unassigned' && styles.personChipSelected]}
              accessibilityRole="button"
              accessibilityLabel={t('shopping.unassigned')}
              accessibilityState={{ selected: personFilter === 'unassigned' }}
            >
              <Text style={styles.personChipText}>?</Text>
            </Tappable>
            {members.map((member) => (
              <Tappable
                key={member.uid}
                onPress={() => setPersonFilter((current) => (current === member.uid ? null : member.uid))}
                style={[styles.personAvatarWrap, personFilter === member.uid && styles.personAvatarWrapSelected]}
                accessibilityRole="button"
                accessibilityLabel={member.displayName}
                accessibilityState={{ selected: personFilter === member.uid }}
              >
                <MemberAvatar member={member} size={34} />
              </Tappable>
            ))}
          </ScrollView>

          <View style={styles.countRow}>
            <Text style={styles.countLabel}>{t('shopping.itemsToBuy', { count: remainingCount })}</Text>
            <Tappable onPress={toggleAllCategories} style={styles.expandAllButton} accessibilityRole="button">
              {allExpanded ? (
                <ChevronsDownUp size={13} color={colors.textSecondary} />
              ) : (
                <ChevronsUpDown size={13} color={colors.textSecondary} />
              )}
              <Text style={styles.expandAllText}>
                {allExpanded ? t('shopping.collapseAll') : t('shopping.expandAll')}
              </Text>
            </Tappable>
          </View>

          {[...SHOPPING_CATEGORIES.map((c) => c.id), 'uncategorized']
            .filter((categoryId) => (rowsByCategory.get(categoryId)?.length ?? 0) > 0)
            .map((categoryId, index) => {
            const rows = rowsByCategory.get(categoryId);
            if (!rows || rows.length === 0) return null;
            const category = SHOPPING_CATEGORIES.find((c) => c.id === categoryId);
            const doneCount = rows.filter((row) => row.done).length;

            return (
              <FadeInItem key={categoryId} index={index}>
                <ShoppingCategoryGroup
                  category={category?.id ?? null}
                  label={category ? t(`shopping.categories.${category.id}`) : t('shopping.categories.uncategorized')}
                  doneCount={doneCount}
                  totalCount={rows.length}
                  isExpanded={expandedCategories.has(categoryId)}
                  onToggleExpanded={() => toggleCategoryExpanded(categoryId)}
                  onBulkAssignPress={() => setBulkAssignCategoryId(categoryId)}
                >
                  {rows.map((row) => (
                    <ShoppingLineRow
                      key={row.id}
                      name={row.name}
                      qty={row.qty}
                      unit={row.unit}
                      done={row.done}
                      assignedMember={row.assignedTo ? (membersByUid[row.assignedTo] ?? null) : null}
                      category={row.category}
                      isManual={row.isManual}
                      dishes={row.dishes}
                      onToggleDone={() => handleToggleDone(row)}
                      onAssignPress={() => setAssignTarget(row)}
                      onCategoryPress={() => setCategoryTarget(row)}
                      onOpenDish={(mealId) => navigation.navigate('MealDetail', { tripId, mealId })}
                      onEdit={
                        row.isManual
                          ? () => {
                              const item = findManualItem(row.id);
                              if (item) setManualItemTarget(item);
                            }
                          : undefined
                      }
                      onDelete={row.isManual ? () => void handleDeleteManualItem(row.id) : undefined}
                    />
                  ))}
                </ShoppingCategoryGroup>
              </FadeInItem>
            );
          })}

          {allRows.length === 0 && <Text style={styles.emptyText}>{t('shopping.emptyState')}</Text>}

          <Tappable onPress={() => setManualItemTarget('add')} style={styles.addManualButton} accessibilityRole="button">
            <Plus size={16} color={colors.primary} />
            <Text style={styles.addManualButtonText}>{t('shopping.addManualItemTitle')}</Text>
          </Tappable>
        </ScrollView>
      )}

      <ShoppingAssignModal
        visible={assignTarget !== null}
        members={members}
        currentAssignedTo={assignTarget?.assignedTo ?? null}
        onClose={() => setAssignTarget(null)}
        onSelect={(uid) => void handleAssignSelect(uid)}
      />
      <ShoppingAssignModal
        visible={bulkAssignCategoryId !== null}
        members={members}
        currentAssignedTo={null}
        title={t('shopping.bulkAssignModalTitle')}
        hideUnassignedOption
        onClose={() => setBulkAssignCategoryId(null)}
        onSelect={(uid) => void handleBulkAssign(uid)}
      />
      <ShoppingCategoryModal
        visible={categoryTarget !== null}
        currentCategory={categoryTarget?.category ?? null}
        onClose={() => setCategoryTarget(null)}
        onSelect={(category) => void handleCategorySelect(category)}
      />
      <ManualItemFormModal
        visible={manualItemTarget !== null}
        initial={
          manualItemTarget && manualItemTarget !== 'add'
            ? {
                name: manualItemTarget.name ?? '',
                qty: manualItemTarget.qty ?? 1,
                unit: manualItemTarget.unit ?? 'pieces',
                category: manualItemTarget.category,
                assignedTo: manualItemTarget.assignedTo,
              }
            : undefined
        }
        categoryAssignees={categoryAssignees}
        onClose={() => setManualItemTarget(null)}
        onSubmit={handleManualItemSubmit}
      />

      <ProposeMealMenu
        visible={view === 'repas' && isProposeMenuOpen}
        onClose={() => setIsProposeMenuOpen(false)}
        onChoose={(period) => {
          setNewMealPeriod(period);
          setIsProposeMenuOpen(false);
          setRepasMode('create');
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  segmentRow: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: 3,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  segmentButton: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: radii.full },
  segmentButtonSelected: { backgroundColor: colors.surface, shadowColor: colors.shadow, shadowOpacity: 0.1, shadowRadius: 6 },
  segmentText: { ...typography.bodyMedium, color: colors.textSecondary },
  segmentTextSelected: { color: colors.textPrimary },
  scrollContent: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.lg },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    marginBottom: spacing.xs,
  },
  plannedSectionHeader: { marginTop: spacing.sm },
  sectionTitle: { ...typography.h2, color: colors.textPrimary },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.lg },
  personFilterRow: { flexDirection: 'row', gap: spacing.xs, paddingBottom: spacing.sm },
  personChip: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  personChipSelected: { borderColor: colors.primary, backgroundColor: `${colors.primary}1A` },
  personChipText: { ...typography.bodyMedium, color: colors.textSecondary },
  personAvatarWrap: { borderRadius: 19, padding: 2 },
  personAvatarWrapSelected: { borderWidth: 2, borderColor: colors.primary },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  countLabel: { ...typography.caption, color: colors.textSecondary },
  expandAllButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: spacing.xs },
  expandAllText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  addManualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    marginTop: spacing.sm,
  },
  addManualButtonText: { ...typography.bodyMedium, color: colors.primary },
});
