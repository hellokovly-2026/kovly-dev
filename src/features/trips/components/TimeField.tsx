import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Clock } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import WebPickerInput, { applyInputTime, toInputTime } from '../../../components/WebPickerInput';
import { colors, radii, spacing, typography } from '../../../theme';

interface TimeFieldProps {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
}

// Même principe que DateField, mais mode="time" — utilisé pour le début/fin
// du créneau planifié d'une activité (voir CreateActivityForm). Sur iOS, le
// spinner s'ouvre dans une feuille pleine largeur (plutôt qu'inline sous le
// champ) : ça évite qu'il soit écrasé/décalé quand deux TimeField se
// partagent la largeur de l'écran (Début/Fin côte à côte, voir SlotFields),
// et un tap en dehors de la feuille referme/valide — pas de bouton
// "Terminer" à comprendre, la valeur est déjà appliquée au fil du défilement.
export default function TimeField({ label, value, onChange }: TimeFieldProps) {
  const { i18n } = useTranslation();
  const [isPickerVisible, setPickerVisible] = useState(false);

  const formatted = new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(value);

  function handleChange(event: DateTimePickerEvent, selectedDate?: Date) {
    if (Platform.OS === 'android') {
      setPickerVisible(false);
    }
    if (event.type === 'set' && selectedDate) {
      onChange(selectedDate);
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <Tappable
        onPress={() => setPickerVisible(true)}
        style={styles.inputRow}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Clock size={18} color={colors.textSecondary} />
        <Text style={styles.value}>{formatted}</Text>
        {Platform.OS === 'web' && (
          <WebPickerInput
            type="time"
            label={label}
            value={toInputTime(value)}
            onChange={(text) => onChange(applyInputTime(value, text))}
          />
        )}
      </Tappable>

      {Platform.OS === 'ios' ? (
        <Modal visible={isPickerVisible} transparent animationType="fade" onRequestClose={() => setPickerVisible(false)}>
          <Tappable style={styles.overlay} onPress={() => setPickerVisible(false)}>
            <Tappable style={styles.sheet} onPress={() => {}}>
              <Text style={styles.sheetLabel}>{label}</Text>
              <DateTimePicker
                value={value}
                mode="time"
                display="spinner"
                onChange={handleChange}
                locale={i18n.language}
                minuteInterval={5}
              />
            </Tappable>
          </Tappable>
        </Modal>
      ) : (
        isPickerVisible && Platform.OS !== 'web' && (
          <DateTimePicker value={value} mode="time" display="default" onChange={handleChange} minuteInterval={5} />
        )
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  value: { ...typography.body, color: colors.textPrimary },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    alignItems: 'center',
  },
  sheetLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
});
