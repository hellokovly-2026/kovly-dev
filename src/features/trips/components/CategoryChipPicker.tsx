import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, readableTextOn, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type ActivityCategoryId } from '../../../types/activity';

interface CategoryChipPickerProps {
  label: string;
  value: ActivityCategoryId;
  onChange: (category: ActivityCategoryId) => void;
}

// Chips colorés façon references/vacances-copains/App.jsx (const TYPES) :
// contour + texte de la couleur de la catégorie, rempli de cette même
// couleur une fois sélectionné.
export default function CategoryChipPicker({ label, value, onChange }: CategoryChipPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        {ACTIVITY_CATEGORIES.map((category) => {
          const isSelected = category.id === value;
          return (
            <Tappable
              key={category.id}
              onPress={() => onChange(category.id)}
              style={[styles.chip, { borderColor: category.color }, isSelected && { backgroundColor: category.color }]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={[styles.chipText, { color: isSelected ? readableTextOn(category.color) : colors.textPrimary }]}>
                {t(`activities.categories.${category.id}`)}
              </Text>
            </Tappable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    backgroundColor: colors.surface,
  },
  chipText: { ...typography.caption, fontWeight: '600' },
});
