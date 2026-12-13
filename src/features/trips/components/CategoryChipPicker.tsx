import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, readableTextOn, sectionLabelStyle, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type ActivityCategoryId } from '../../../types/activity';

interface CategoryChipPickerProps {
  label: string;
  value: ActivityCategoryId;
  onChange: (category: ActivityCategoryId) => void;
}

// Chips neutres (fond blanc, contour beige) : seule la catégorie choisie
// prend sa couleur, la même que sur les cartes d'activité — les couleurs
// ne crient plus toutes en même temps. Grille de 3 colonnes égales (2 lignes
// pleines) plutôt qu'un retour à la ligne qui laissait un chip isolé.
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
              style={[styles.chip, isSelected && { backgroundColor: category.color, borderColor: category.color }]}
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
  label: { ...sectionLabelStyle, marginBottom: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexGrow: 1,
    flexBasis: '30%',
    minHeight: 36,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { ...typography.caption, fontWeight: '600' },
});
