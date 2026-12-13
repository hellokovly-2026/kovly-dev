import { Check, Pencil, Trash2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../../theme';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId } from '../../../types/shopping';
import type { Member } from '../../../types/trip';
import type { ShoppingUnit } from '../../../types/meal';
import MemberAvatar from './MemberAvatar';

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
// (emoji), assignation (avatar), tags des plats contributeurs.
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
  const { t } = useTranslation();
  const categoryEmoji = SHOPPING_CATEGORIES.find((c) => c.id === category)?.emoji ?? '❔';
  const formattedQty = Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');

  return (
    <View style={[styles.card, done && styles.cardDone]}>
      <View style={styles.mainRow}>
        <Pressable
          onPress={onToggleDone}
          style={[styles.checkbox, done && styles.checkboxDone]}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
        >
          {done && <Check size={13} color={colors.surface} />}
        </Pressable>

        <View style={styles.qtyBadge}>
          <Text style={styles.qtyText}>
            {formattedQty} {t(`meals.units.${unit}`)}
          </Text>
        </View>

        <Text style={[styles.name, done && styles.nameDone]} numberOfLines={2}>
          {name}
        </Text>

        <Pressable onPress={onCategoryPress} style={styles.iconButton} accessibilityRole="button">
          <Text style={styles.categoryEmoji}>{categoryEmoji}</Text>
        </Pressable>

        <Pressable
          onPress={onAssignPress}
          style={[styles.assignButton, assignedMember && styles.assignButtonFilled]}
          accessibilityRole="button"
        >
          {assignedMember ? (
            <MemberAvatar member={assignedMember} size={26} />
          ) : (
            <Text style={styles.assignPlaceholder}>?</Text>
          )}
        </Pressable>

        {isManual && (
          <>
            <Pressable onPress={onEdit} style={styles.iconButton} hitSlop={4} accessibilityRole="button">
              <Pencil size={14} color={colors.textSecondary} />
            </Pressable>
            <Pressable onPress={onDelete} style={styles.iconButton} hitSlop={4} accessibilityRole="button">
              <Trash2 size={14} color={colors.danger} />
            </Pressable>
          </>
        )}
      </View>

      {dishes.length > 0 && (
        <View style={styles.dishesRow}>
          {dishes.map((dish) => (
            <Pressable
              key={dish.mealId}
              onPress={() => onOpenDish?.(dish.mealId)}
              style={styles.dishTag}
              accessibilityRole="button"
            >
              <Text style={styles.dishTagText} numberOfLines={1}>
                {dish.title}
              </Text>
            </Pressable>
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
  qtyText: { ...typography.caption, fontSize: 11, color: colors.textPrimary, fontWeight: '700' },
  name: { ...typography.body, color: colors.textPrimary, flex: 1 },
  nameDone: { textDecorationLine: 'line-through', color: colors.textSecondary },
  iconButton: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  categoryEmoji: { fontSize: 17 },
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
  dishTagText: { ...typography.caption, fontSize: 10, color: colors.primary, fontWeight: '600' },
});
