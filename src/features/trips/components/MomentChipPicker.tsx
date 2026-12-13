import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_MOMENTS, type ActivityMomentId } from '../../../types/activity';

interface MomentChipPickerProps {
  label: string;
  value: ActivityMomentId;
  onChange: (moment: ActivityMomentId) => void;
  // Courte précision en italique à côté du titre (ex : à quoi sert le champ).
  hint?: string;
}

// Chips neutres (contrairement à CategoryChipPicker, pas de couleur par
// option) — reprend le style "vc-tag" de references/vacances-copains/App.jsx.
export default function MomentChipPicker({ label, value, onChange, hint }: MomentChipPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {hint && <Text style={styles.hint}> · {hint}</Text>}
      </Text>
      <View style={styles.row}>
        {ACTIVITY_MOMENTS.map((moment) => {
          const isSelected = moment === value;
          return (
            <Tappable
              key={moment}
              onPress={() => onChange(moment)}
              style={[styles.chip, isSelected && styles.chipSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                {t(`activities.moments.${moment}`)}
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
  hint: { fontStyle: 'italic', fontWeight: '400' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
});
