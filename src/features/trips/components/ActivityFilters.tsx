import { ChevronDown, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, ACTIVITY_MOMENTS, type ActivityCategoryId, type ActivityMomentId } from '../../../types/activity';
import FilterSheet, { type FilterSheetOption } from './FilterSheet';

interface ActivityFiltersProps {
  categoryFilter: ActivityCategoryId | null;
  onCategoryFilterChange: (value: ActivityCategoryId | null) => void;
  momentFilter: ActivityMomentId | null;
  onMomentFilterChange: (value: ActivityMomentId | null) => void;
}

type OpenSheet = 'category' | 'moment' | null;

// Filtres au-dessus des listes Propositions/Planifiées, sur le modèle des
// apps grand public (Airbnb, Google Maps, Booking) : une seule ligne de
// puces déroulantes "Catégorie ▾" / "Moment ▾" au lieu de toutes les valeurs
// affichées en vrac. Une puce active se remplit, affiche la valeur choisie
// et porte une croix pour l'effacer ; le choix se fait dans une feuille en
// bas d'écran (FilterSheet). "Effacer" remet tout à zéro.
export default function ActivityFilters({
  categoryFilter,
  onCategoryFilterChange,
  momentFilter,
  onMomentFilterChange,
}: ActivityFiltersProps) {
  const { t } = useTranslation();
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);

  const selectedCategory = ACTIVITY_CATEGORIES.find((category) => category.id === categoryFilter);
  const hasActiveFilter = categoryFilter !== null || momentFilter !== null;

  const categoryOptions: FilterSheetOption<ActivityCategoryId>[] = ACTIVITY_CATEGORIES.map((category) => ({
    value: category.id,
    label: t(`activities.categories.${category.id}`),
    color: category.color,
  }));
  const momentOptions: FilterSheetOption<ActivityMomentId>[] = ACTIVITY_MOMENTS.map((moment) => ({
    value: moment,
    label: t(`activities.moments.${moment}`),
  }));

  return (
    <View style={styles.container}>
      <FilterChip
        label={t('activities.filterCategory')}
        activeLabel={categoryFilter ? t(`activities.categories.${categoryFilter}`) : null}
        dotColor={selectedCategory?.color}
        onPress={() => setOpenSheet('category')}
        onClear={() => onCategoryFilterChange(null)}
      />
      <FilterChip
        label={t('activities.filterMoment')}
        activeLabel={momentFilter ? t(`activities.moments.${momentFilter}`) : null}
        onPress={() => setOpenSheet('moment')}
        onClear={() => onMomentFilterChange(null)}
      />
      {hasActiveFilter && (
        <Tappable
          onPress={() => {
            onCategoryFilterChange(null);
            onMomentFilterChange(null);
          }}
          style={styles.clearAll}
          hitSlop={6}
          accessibilityRole="button"
        >
          <Text style={styles.clearAllText}>{t('activities.filterClear')}</Text>
        </Tappable>
      )}

      <FilterSheet
        visible={openSheet === 'category'}
        title={t('activities.filterCategory')}
        allLabel={t('activities.filterAllCategories')}
        options={categoryOptions}
        selected={categoryFilter}
        onSelect={onCategoryFilterChange}
        onClose={() => setOpenSheet(null)}
      />
      <FilterSheet
        visible={openSheet === 'moment'}
        title={t('activities.filterMoment')}
        allLabel={t('activities.filterAllMoments')}
        options={momentOptions}
        selected={momentFilter}
        onSelect={onMomentFilterChange}
        onClose={() => setOpenSheet(null)}
      />
    </View>
  );
}

interface FilterChipProps {
  label: string;
  activeLabel: string | null;
  dotColor?: string;
  onPress: () => void;
  onClear: () => void;
}

function FilterChip({ label, activeLabel, dotColor, onPress, onClear }: FilterChipProps) {
  const { t } = useTranslation();
  const isActive = activeLabel !== null;

  return (
    <View style={[styles.chip, isActive && styles.chipActive]}>
      <Tappable
        onPress={onPress}
        style={styles.chipMain}
        accessibilityRole="button"
        accessibilityLabel={isActive ? `${label} : ${activeLabel}` : label}
        accessibilityState={{ selected: isActive }}
      >
        {isActive && dotColor && <View style={[styles.dot, { backgroundColor: dotColor }]} />}
        <Text style={[styles.chipText, isActive && styles.chipTextActive]} numberOfLines={1}>
          {activeLabel ?? label}
        </Text>
        {!isActive && <ChevronDown size={14} color={colors.textPrimary} />}
      </Tappable>
      {isActive && (
        <Tappable
          onPress={onClear}
          style={styles.chipClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={t('activities.filterClearOne', { label })}
        >
          <X size={14} color={colors.surface} />
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    maxWidth: '100%',
  },
  chipActive: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  chipMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    flexShrink: 1,
  },
  chipText: { ...typography.caption, fontSize: 14, color: colors.textPrimary, fontWeight: '600', flexShrink: 1 },
  chipTextActive: { color: colors.surface },
  dot: { width: 8, height: 8, borderRadius: 4, borderWidth: 1, borderColor: colors.surface },
  chipClear: { minHeight: 36, justifyContent: 'center', paddingRight: spacing.sm, paddingLeft: 2 },
  clearAll: { minHeight: 36, justifyContent: 'center', paddingHorizontal: spacing.xs },
  clearAllText: { ...typography.caption, fontSize: 14, color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
});
