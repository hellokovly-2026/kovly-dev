import { Check, Minus, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { ShoppingCategoryId } from '../../../types/shopping';
import type { Member } from '../../../types/trip';
import type { IngredientUnit } from '../../../types/meal';
import MemberAvatar from './MemberAvatar';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';
import { formatShoppingQty, roundShoppingQty, shoppingStep } from '../shoppingUtils';

interface ShoppingLineRowProps {
  name: string;
  qty: number;
  unit: IngredientUnit;
  done: boolean;
  // Quantité déjà achetée, entre 0 et la quantité à acheter.
  bought: number;
  assignedMember: Member | null;
  category: ShoppingCategoryId | null;
  isManual: boolean;
  dishes: { mealId: string; title: string }[];
  onToggleDone: () => void;
  onChangeBought: (bought: number) => void;
  onAssignPress: () => void;
  onCategoryPress: () => void;
  onOpenDish?: (mealId: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

// Une ligne de courses (dérivée d'ingrédients ou manuelle) — reprend le
// visuel "vc-groc" de la référence : coche, quantité, nom, catégorie
// (icône), assignation (avatar), tags des plats contributeurs.
export default function ShoppingLineRow({
  name,
  qty,
  unit,
  done,
  bought,
  assignedMember,
  category,
  isManual,
  dishes,
  onToggleDone,
  onChangeBought,
  onAssignPress,
  onCategoryPress,
  onOpenDish,
  onEdit,
  onDelete,
}: ShoppingLineRowProps) {
  const { t, i18n } = useTranslation();
  const formattedQty = formatShoppingQty(qty, unit, i18n.language);
  const needed = roundShoppingQty(qty, unit);
  const step = shoppingStep(needed, unit);
  const isPartial = bought > 0 && !done;
  const partialQty = t('shopping.boughtOf', {
    bought: new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 2 }).format(bought),
    total: formattedQty,
  });
  const [isStepperOpen, setIsStepperOpen] = useState(false);

  return (
    <View style={[styles.card, done && styles.cardDone]}>
      <View style={styles.mainRow}>
        <Tappable
          onPress={onToggleDone}
          style={[styles.checkbox, done && styles.checkboxDone]}
          hitSlop={8}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: isPartial ? 'mixed' : done }}
          accessibilityLabel={name}
        >
          {done && <Check size={13} color={colors.surface} />}
          {isPartial && <Minus size={13} color={colors.primary} />}
        </Tappable>

        <Tappable
          onPress={() => setIsStepperOpen((current) => !current)}
          style={styles.qtyBadge}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityHint={t('shopping.boughtHint')}
          accessibilityState={{ expanded: isStepperOpen }}
        >
          <Text style={styles.qtyText}>
            {isPartial ? partialQty : formattedQty} {t(`meals.unitsCount.${unit}`, { count: needed })}
          </Text>
        </Tappable>

        <Text style={[styles.name, done && styles.nameDone]} numberOfLines={2}>
          {name}
        </Text>

        <Tappable
          onPress={onCategoryPress}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel={t(`shopping.categories.${category ?? 'uncategorized'}`)}
        >
          <ShoppingCategoryIcon category={category} size={28} />
        </Tappable>

        <Tappable
          onPress={onAssignPress}
          style={[styles.assignButton, assignedMember && styles.assignButtonFilled]}
          accessibilityRole="button"
        >
          {assignedMember ? (
            <MemberAvatar member={assignedMember} size={26} />
          ) : (
            <Text style={styles.assignPlaceholder}>?</Text>
          )}
        </Tappable>

        {isManual && (
          <>
            <Tappable onPress={onEdit} style={styles.iconButton} hitSlop={4} accessibilityRole="button">
              <Pencil size={14} color={colors.textSecondary} />
            </Tappable>
            <Tappable onPress={onDelete} style={styles.iconButton} hitSlop={4} accessibilityRole="button">
              <Trash2 size={14} color={colors.danger} />
            </Tappable>
          </>
        )}
      </View>

      {isStepperOpen && (
        <View style={styles.stepperRow}>
          <Text style={styles.stepperLabel}>{t('shopping.alreadyBought')}</Text>
          <Tappable
            onPress={() => onChangeBought(Math.max(0, bought - step))}
            style={[styles.stepperButton, bought <= 0 && styles.stepperButtonDisabled]}
            disabled={bought <= 0}
            accessibilityRole="button"
            accessibilityLabel={t('shopping.boughtLess', { name })}
          >
            <Minus size={16} color={colors.textPrimary} />
          </Tappable>
          <Text style={styles.stepperValue} accessibilityLiveRegion="polite">
            {partialQty}
          </Text>
          <Tappable
            onPress={() => onChangeBought(Math.min(needed, bought + step))}
            style={[styles.stepperButton, done && styles.stepperButtonDisabled]}
            disabled={done}
            accessibilityRole="button"
            accessibilityLabel={t('shopping.boughtMore', { name })}
          >
            <Plus size={16} color={colors.textPrimary} />
          </Tappable>
        </View>
      )}

      {dishes.length > 0 && (
        <View style={styles.dishesRow}>
          {dishes.map((dish) => (
            <Tappable
              key={dish.mealId}
              onPress={() => onOpenDish?.(dish.mealId)}
              style={styles.dishTag}
              accessibilityRole="button"
            >
              <Text style={styles.dishTagText} numberOfLines={1}>
                {dish.title}
              </Text>
            </Tappable>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  cardDone: { opacity: 0.65 },
  mainRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxDone: { backgroundColor: colors.primary },
  qtyBadge: {
    minWidth: 56,
    maxWidth: 104,
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  qtyText: { ...typography.caption, fontSize: 12, color: colors.textPrimary, fontWeight: '700' },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs, paddingLeft: 32 },
  stepperLabel: { ...typography.caption, color: colors.textSecondary, flex: 1 },
  stepperButton: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonDisabled: { opacity: 0.4 },
  stepperValue: { ...typography.bodyMedium, color: colors.textPrimary, minWidth: 72, textAlign: 'center' },
  name: { ...typography.body, color: colors.textPrimary, flex: 1 },
  nameDone: { textDecorationLine: 'line-through', color: colors.textSecondary },
  iconButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  assignButton: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  assignButtonFilled: { borderStyle: 'solid' },
  assignPlaceholder: { ...typography.caption, color: colors.textSecondary },
  dishesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: spacing.xs, paddingLeft: 32 },
  dishTag: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radii.full,
    backgroundColor: `${colors.primary}1A`,
  },
  dishTagText: { ...typography.caption, fontSize: 12, color: colors.primary, fontWeight: '600' },
});
