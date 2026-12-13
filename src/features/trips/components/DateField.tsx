import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { CalendarDays } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import WebPickerInput, { fromInputDate, toInputDate } from '../../../components/WebPickerInput';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';

interface DateFieldProps {
  label: string;
  // Astérisque "obligatoire" (voir RequiredLegend) ; requiredLabel est lu
  // aux lecteurs d'écran.
  required?: boolean;
  requiredLabel?: string;
  value: Date | null;
  onChange: (date: Date) => void;
  placeholder: string;
  minimumDate?: Date;
}

export default function DateField({ label, value, onChange, placeholder, minimumDate, required = false, requiredLabel }: DateFieldProps) {
  const { t, i18n } = useTranslation();
  const [isPickerVisible, setPickerVisible] = useState(false);

  const formatted = value
    ? new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' }).format(value)
    : null;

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
      <Text style={styles.label} accessibilityLabel={required && requiredLabel ? `${label}, ${requiredLabel}` : undefined}>
        {label}
        {required && <Text style={styles.requiredMark}> *</Text>}
      </Text>
      <Tappable
        onPress={() => setPickerVisible(true)}
        style={styles.inputRow}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <CalendarDays size={18} color={colors.textSecondary} />
        <Text style={[styles.value, !formatted && styles.placeholder]}>{formatted ?? placeholder}</Text>
        {Platform.OS === 'web' && (
          <WebPickerInput
            type="date"
            label={label}
            value={value ? toInputDate(value) : ''}
            min={minimumDate ? toInputDate(minimumDate) : undefined}
            onChange={(text) => onChange(fromInputDate(text))}
          />
        )}
      </Tappable>

      {isPickerVisible && Platform.OS !== 'web' && (
        <View>
          {Platform.OS === 'ios' ? (
            // `locale` n'existe que côté iOS dans les types du package — le calendrier
            // suit sinon la langue système du téléphone, pas forcément celle de l'app
            // (i18next peut résoudre "fr" même si l'OS est en anglais, et inversement).
            <DateTimePicker
              value={value ?? minimumDate ?? new Date()}
              mode="date"
              display="spinner"
              minimumDate={minimumDate}
              onChange={handleChange}
              locale={i18n.language}
            />
          ) : (
            <DateTimePicker
              value={value ?? minimumDate ?? new Date()}
              mode="date"
              display="default"
              minimumDate={minimumDate}
              onChange={handleChange}
            />
          )}
          {Platform.OS === 'ios' && (
            <Tappable
              onPress={() => setPickerVisible(false)}
              style={styles.doneButton}
              accessibilityRole="button"
              accessibilityLabel={t('common.done')}
            >
              <Text style={styles.doneButtonText}>{t('common.done')}</Text>
            </Tappable>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...sectionLabelStyle, marginBottom: spacing.xs },
  requiredMark: { color: colors.primary },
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
  placeholder: { color: colors.textSecondary },
  doneButton: { alignSelf: 'flex-end', minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  doneButtonText: { ...typography.bodyMedium, color: colors.primary },
});
