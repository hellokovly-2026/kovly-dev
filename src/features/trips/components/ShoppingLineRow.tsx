import { Check, Pencil, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { ShoppingCategoryId } from '../../../types/shopping';
import type { Member } from '../../../types/trip';
import type { ShoppingUnit } from '../../../types/meal';
import MemberAvatar from './MemberAvatar';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';
import { formatShoppingQty, roundShoppingQty } from '../shoppingUtils';

interface ShoppingLineRowProps {
  name: string;
  qty: number;
  unit: ShoppingUnit;
  done: boolean;
  assignedMember: Member | null;
  category: ShoppingCategoryId | null;
  isManual: boolean;
  dishes: { mealId: string; title: string }[];
  onToggleDone: () => void;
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
  assignedMember,
  category,
  isManual,
  dishes,
  onToggleDone,
  onAssignPress,
  onCategoryPress,
  onOpenDish,
  onEdit,
  onDelete,
}: ShoppingLineRowProps) {
  const { t, i18n } = useTranslation();
  const formattedQty = formatShoppingQty(qty, unit, i18n.language);

  return (
    <View style={[styles.card, done && styles.cardDone]}>
      <View style={styles.mainRow}>
        <Tappable
          onPress={onToggleDone}
          style={[styles.checkbox, done && styles.checkboxDone]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={name}
        >
          {done && <Check size={13} color={colors.surface} />}
        </Tappable>

        <View style={styles.qtyBadge}>
          <Text style={styles.qtyText}>
            {formattedQty} {t(`meals.unitsCount.${unit}`, { count: roundShoppingQty(qty, unit) })}
          </Text>
        </View>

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
    paddingHorizontal: spacing.xs,
    paddingVertical: 3,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
  },
  qtyText: { ...typography.caption, fontSize: 12, color: colors.textPrimary, fontWeight: '700' },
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
