import { Trash2 } from 'lucide-react-native';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { SHOPPING_UNITS, type MealIngredient, type ShoppingUnit } from '../../../types/meal';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId } from '../../../types/shopping';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';
import { findSimilarIngredientName } from '../shoppingUtils';

interface IngredientRowProps {
  ingredient: MealIngredient;
  existingNames: string[];
  onChange: (ingredient: MealIngredient) => void;
  onRemove: () => void;
}

// Une ligne d'ingrédient (nom / quantité / unité) avec suggestion de nom
// proche pour éviter de doubler une ligne de courses existante par une
// simple faute de frappe ou variation ("Mozza" vs "Mozzarella") — jamais
// automatique, un tap explicite pour l'accepter.
export default function IngredientRow({ ingredient, existingNames, onChange, onRemove }: IngredientRowProps) {
  const { t } = useTranslation();

  const suggestion = useMemo(
    () => findSimilarIngredientName(ingredient.name, existingNames),
    [ingredient.name, existingNames]
  );

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <TextInput
          style={styles.nameInput}
          value={ingredient.name}
          onChangeText={(name) => onChange({ ...ingredient, name })}
          placeholder={t('meals.ingredientNamePlaceholder')}
          placeholderTextColor={colors.textSecondary}
        />
        <Tappable
          onPress={onRemove}
          hitSlop={8}
          style={styles.removeButton}
          accessibilityRole="button"
          accessibilityLabel={t('meals.removeIngredient')}
        >
          <Trash2 size={16} color={colors.danger} />
        </Tappable>
      </View>

      {suggestion && (
        <Tappable
          onPress={() => onChange({ ...ingredient, name: suggestion })}
          style={styles.suggestionRow}
          accessibilityRole="button"
        >
          <Text style={styles.suggestionText}>
            {t('meals.similarNameSuggestion', { name: suggestion })}
          </Text>
        </Tappable>
      )}

      <View style={styles.bottomRow}>
        <TextInput
          style={styles.qtyInput}
          value={ingredient.qty ? String(ingredient.qty) : ''}
          onChangeText={(text) => onChange({ ...ingredient, qty: Number(text.replace(',', '.')) || 0 })}
          placeholder={t('meals.ingredientQtyPlaceholder')}
          placeholderTextColor={colors.textSecondary}
          keyboardType="numeric"
        />
        <View style={styles.unitRow}>
          {SHOPPING_UNITS.map((unit) => (
            <UnitChip key={unit} unit={unit} isSelected={ingredient.unit === unit} onPress={onChange} ingredient={ingredient} />
          ))}
        </View>
      </View>

      <View style={styles.categoryRow}>
        {/* Le libellé ouvre la première ligne d'icônes : "Quel rayon ?" tant
            que rien n'est choisi, sinon le nom du rayon choisi. */}
        <Text style={[styles.categoryHint, ingredient.category && styles.categoryHintChosen]}>
          {ingredient.category
            ? t('shopping.categoryChosen', { name: t(`shopping.categories.${ingredient.category}`) })
            : t('shopping.categoryHint')}
        </Text>
        {SHOPPING_CATEGORIES.map((category) => (
          <CategoryChip
            key={category.id}
            category={category.id}
            isSelected={ingredient.category === category.id}
            isDimmed={!!ingredient.category && ingredient.category !== category.id}
            ingredient={ingredient}
            onPress={onChange}
          />
        ))}
      </View>
    </View>
  );
}

interface UnitChipProps {
  unit: ShoppingUnit;
  isSelected: boolean;
  ingredient: MealIngredient;
  onPress: (ingredient: MealIngredient) => void;
}

function UnitChip({ unit, isSelected, ingredient, onPress }: UnitChipProps) {
  const { t } = useTranslation();
  return (
    <Tappable
      onPress={() => onPress({ ...ingredient, unit })}
      style={[styles.unitChip, isSelected && styles.unitChipSelected]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
    >
      <Text style={[styles.unitChipText, isSelected && styles.unitChipTextSelected]}>
        {t(`meals.units.${unit}`)}
      </Text>
    </Tappable>
  );
}

interface CategoryChipProps {
  category: ShoppingCategoryId;
  isSelected: boolean;
  isDimmed: boolean;
  ingredient: MealIngredient;
  onPress: (ingredient: MealIngredient) => void;
}

// Un tap sur la catégorie déjà sélectionnée la retire (redevient "à
// catégoriser") — pas de choix par défaut imposé. Le nom du rayon choisi
// s'affiche au-dessus des icônes, qui gardent toutes la même taille.
function CategoryChip({ category, isSelected, isDimmed, ingredient, onPress }: CategoryChipProps) {
  const { t } = useTranslation();
  return (
    <Tappable
      onPress={() => onPress({ ...ingredient, category: isSelected ? null : category })}
      style={[styles.categoryChip, isSelected && styles.categoryChipSelected, isDimmed && styles.categoryChipDimmed]}
      accessibilityRole="button"
      accessibilityState={{ selected: isSelected }}
      accessibilityLabel={t(`shopping.categories.${category}`)}
    >
      <ShoppingCategoryIcon category={category} size={32} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
    gap: spacing.xs,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  nameInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  removeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  suggestionRow: { paddingHorizontal: spacing.xs },
  suggestionText: { ...typography.caption, color: colors.primary, fontWeight: '600' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  qtyInput: {
    width: 72,
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, flexShrink: 1 },
  unitChip: {
    minHeight: 32,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  unitChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  unitChipText: { ...typography.caption, fontSize: 12, color: colors.textPrimary, fontWeight: '600' },
  unitChipTextSelected: { color: colors.surface },
  categoryRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  // La pastille colorée du rayon est le bouton lui-même (pas de rond blanc
  // autour). Choisie, elle s'entoure d'un liseré corail et affiche son nom.
  categoryChip: {
    flexDirection: 'row',
    gap: 6,
    height: 36,
    padding: 2,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  // Rayon choisi bien visible (tests par agents, U-7) : liseré épais et
  // fond teinté, les autres rayons s'estompent.
  categoryChipSelected: { borderColor: colors.primary, borderWidth: 3, backgroundColor: colors.primarySoft },
  categoryChipDimmed: { opacity: 0.4 },
  categoryHint: { ...typography.caption, color: colors.textSecondary, marginLeft: 2, marginRight: spacing.xs },
  categoryHintChosen: { color: colors.primary, fontWeight: '700' },
});
