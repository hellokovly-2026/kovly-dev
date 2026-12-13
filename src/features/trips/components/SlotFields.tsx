import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { ACTIVITY_PLAN_PARTS } from '../../../types/activity';
import { minutesToTimeDate, timeDateToMinutes } from '../utils';
import TimeField from './TimeField';

interface SlotFieldsProps {
  startMinutes: number;
  endMinutes: number;
  onStartChange: (minutes: number) => void;
  onEndChange: (minutes: number) => void;
  // Optionnel : appelé une seule fois avec début ET fin quand on touche un
  // créneau rapide (évite deux mises à jour successives incohérentes).
  onPartChange?: (startMinutes: number, endMinutes: number) => void;
}

// Partagé entre ActivityForm (édition complète) et PlanActivityModal
// (planification rapide depuis la carte) : les chips Matin/Midi/Après-midi/
// Soir/Journée entière préremplissent Début/Fin avec une plage par défaut,
// que l'utilisateur peut ensuite affiner via les deux sélecteurs d'heure.
export default function SlotFields({ startMinutes, endMinutes, onStartChange, onEndChange, onPartChange }: SlotFieldsProps) {
  const { t } = useTranslation();

  return (
    <View>
      <Text style={styles.sectionLabel}>{t('activities.slotPartLabel')}</Text>
      <View style={styles.chipRow}>
        {ACTIVITY_PLAN_PARTS.map((part) => (
          <Tappable
            key={part.id}
            onPress={() => {
              if (onPartChange) {
                onPartChange(part.startMinutes, part.endMinutes);
                return;
              }
              onStartChange(part.startMinutes);
              onEndChange(part.endMinutes);
            }}
            style={[
              styles.chip,
              startMinutes === part.startMinutes && endMinutes === part.endMinutes && styles.chipSelected,
            ]}
            accessibilityRole="button"
          >
            <Text
              style={[
                styles.chipText,
                startMinutes === part.startMinutes && endMinutes === part.endMinutes && styles.chipTextSelected,
              ]}
            >
              {t(`activities.slotParts.${part.id}`)}
            </Text>
          </Tappable>
        ))}
      </View>

      <View style={styles.timeRow}>
        <TimeField
          label={t('activities.slotStartLabel')}
          value={minutesToTimeDate(startMinutes)}
          onChange={(date) => onStartChange(timeDateToMinutes(date))}
        />
        <TimeField
          label={t('activities.slotEndLabel')}
          value={minutesToTimeDate(endMinutes)}
          onChange={(date) => onEndChange(timeDateToMinutes(date))}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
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
  timeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
