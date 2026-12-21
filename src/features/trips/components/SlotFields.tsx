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
// Même barre segmentée que « Quand ? » (MomentChipPicker), Journée en
// premier comme là-bas.
const DISPLAY_PARTS = [
  ...ACTIVITY_PLAN_PARTS.filter((part) => part.id === 'journee'),
  ...ACTIVITY_PLAN_PARTS.filter((part) => part.id !== 'journee'),
];

export default function SlotFields({ startMinutes, endMinutes, onStartChange, onEndChange, onPartChange }: SlotFieldsProps) {
  const { t } = useTranslation();

  return (
    <View>
      <Text style={styles.sectionLabel}>{t('activities.slotPartLabel')}</Text>
      <View style={styles.segment}>
        {DISPLAY_PARTS.map((part) => {
          const isSelected = startMinutes === part.startMinutes && endMinutes === part.endMinutes;
          return (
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
              style={[styles.option, isSelected && styles.optionSelected]}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={t(`activities.slotParts.${part.id}`)}
            >
              {/* « Journée » (court) pour tenir sur une ligne ; le nom complet
                  reste lu par les lecteurs d'écran. */}
              <Text style={[styles.optionText, isSelected && styles.optionTextSelected]} numberOfLines={1}>
                {part.id === 'journee' ? t('activities.momentsShort.journee') : t(`activities.slotParts.${part.id}`)}
              </Text>
            </Tappable>
          );
        })}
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
  // Mêmes styles que MomentChipPicker (« Quand ? ») : garder les deux pareils.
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
  timeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
});
