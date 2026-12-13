import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import { ACTIVITY_MOMENTS, type ActivityMomentId } from '../../../types/activity';

interface MomentChipPickerProps {
  label: string;
  value: ActivityMomentId;
  onChange: (moment: ActivityMomentId) => void;
  // Courte précision en italique à côté du titre (ex : à quoi sert le champ).
  hint?: string;
}

// Sélecteur segmenté sur une seule ligne : Journée / Matin / Après-midi /
// Soir. "Peu importe" n'est plus un bouton : c'est l'absence de choix
// (valeur 'any') — toucher le choix actif le retire.
const CHOICES = ACTIVITY_MOMENTS.filter((moment) => moment !== 'any');

export default function MomentChipPicker({ label, value, onChange, hint }: MomentChipPickerProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.label}>
        {label}
        {hint && <Text style={styles.hint}> · {hint}</Text>}
      </Text>
      <View style={styles.segment}>
        {CHOICES.map((moment) => {
          const isSelected = moment === value;
          return (
            <Tappable
              key={moment}
              onPress={() => onChange(isSelected ? 'any' : moment)}
              style={[styles.option, isSelected && styles.optionSelected]}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={t(`activities.moments.${moment}`)}
            >
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]} numberOfLines={1}>
                {t(`activities.momentsShort.${moment}`)}
              </Text>
            </Tappable>
          );
        })}
      </View>
      <Text style={styles.noneHint}>{t('activities.momentNoneHint')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...sectionLabelStyle, marginBottom: spacing.xs },
  hint: { fontStyle: 'italic', fontWeight: '400', color: colors.textSecondary },
  segment: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  option: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 2,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
  },
  optionSelected: { backgroundColor: colors.primary },
  optionText: { ...typography.caption, color: colors.textSecondary, fontWeight: '600' },
  optionTextSelected: { color: colors.surface },
  noneHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs },
});
