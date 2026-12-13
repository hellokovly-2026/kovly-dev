import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, ACTIVITY_MOMENTS, type ActivityCategoryId, type ActivityMomentId } from '../../../types/activity';

interface ActivityFiltersProps {
  categoryFilter: ActivityCategoryId | null;
  onCategoryFilterChange: (value: ActivityCategoryId | null) => void;
  momentFilter: ActivityMomentId | null;
  onMomentFilterChange: (value: ActivityMomentId | null) => void;
}

// Filtres optionnels au-dessus des listes Propositions/Planifiées —
// contrairement à CategoryChipPicker/MomentChipPicker (formulaire, une
// valeur toujours sélectionnée), ici "Tous" est l'état par défaut et
// re-appuyer sur le chip actif le désélectionne.
export default function ActivityFilters({
  categoryFilter,
  onCategoryFilterChange,
  momentFilter,
  onMomentFilterChange,
}: ActivityFiltersProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Pressable
          onPress={() => onCategoryFilterChange(null)}
          style={[styles.allChip, categoryFilter === null && styles.allChipSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: categoryFilter === null }}
        >
          <Text style={[styles.allChipText, categoryFilter === null && styles.allChipTextSelected]}>
            {t('activities.filterAll')}
          </Text>
        </Pressable>
        {ACTIVITY_CATEGORIES.map((category) => {
          const isSelected = categoryFilter === category.id;
          return (
            <Pressable
              key={category.id}
              onPress={() => onCategoryFilterChange(isSelected ? null : category.id)}
              style={[styles.chip, { borderColor: category.color }, isSelected && { backgroundColor: category.color }]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={[styles.chipText, { color: isSelected ? colors.surface : category.color }]}>
                {t(`activities.categories.${category.id}`)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.row, styles.momentRow]}>
        <Pressable
          onPress={() => onMomentFilterChange(null)}
          style={[styles.allChip, momentFilter === null && styles.allChipSelected]}
          accessibilityRole="button"
          accessibilityState={{ selected: momentFilter === null }}
        >
          <Text style={[styles.allChipText, momentFilter === null && styles.allChipTextSelected]}>
            {t('activities.filterAll')}
          </Text>
        </Pressable>
        {ACTIVITY_MOMENTS.map((moment) => {
          const isSelected = momentFilter === moment;
          return (
            <Pressable
              key={moment}
              onPress={() => onMomentFilterChange(isSelected ? null : moment)}
              style={[styles.neutralChip, isSelected && styles.neutralChipSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={[styles.neutralChipText, isSelected && styles.neutralChipTextSelected]}>
                {t(`activities.moments.${moment}`)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  row: { flexDirection: 'row', gap: spacing.xs },
  momentRow: { marginTop: spacing.xs },
  allChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  allChipSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  allChipText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  allChipTextSelected: { color: colors.surface },
  chip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  chipText: { ...typography.caption, fontWeight: '600' },
  neutralChip: {
    minHeight: 32,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  neutralChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  neutralChipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  neutralChipTextSelected: { color: colors.surface },
});
