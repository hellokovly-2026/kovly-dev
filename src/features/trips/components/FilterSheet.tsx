import { Check, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';

export interface FilterSheetOption<T extends string> {
  value: T;
  label: string;
  color?: string;
}

interface FilterSheetProps<T extends string> {
  visible: boolean;
  title: string;
  allLabel: string;
  options: FilterSheetOption<T>[];
  selected: T | null;
  onSelect: (value: T | null) => void;
  onClose: () => void;
}

// Feuille en bas d'écran pour choisir la valeur d'un filtre à choix unique.
// Un tap applique et ferme (comme les filtres rapides d'Airbnb / Google
// Maps) : pas de bouton "Valider" pour un seul choix. Toucher le fond ferme.
export default function FilterSheet<T extends string>({
  visible,
  title,
  allLabel,
  options,
  selected,
  onSelect,
  onClose,
}: FilterSheetProps<T>) {
  const { t } = useTranslation();

  function choose(value: T | null) {
    onSelect(value);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Tappable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.cancel')} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <ScrollView>
            <OptionRow label={allLabel} isSelected={selected === null} onPress={() => choose(null)} />
            {options.map((option) => (
              <OptionRow
                key={option.value}
                label={option.label}
                color={option.color}
                isSelected={selected === option.value}
                onPress={() => choose(option.value)}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

interface OptionRowProps {
  label: string;
  color?: string;
  isSelected: boolean;
  onPress: () => void;
}

function OptionRow({ label, color, isSelected, onPress }: OptionRowProps) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, (isSelected || pressed) && styles.rowSelected]}
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
    >
      {color && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[styles.rowText, isSelected && styles.rowTextSelected]}>{label}</Text>
      {isSelected && <Check size={18} color={colors.primary} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    maxHeight: '75%',
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.md,
  },
  rowSelected: { backgroundColor: colors.surfaceMuted },
  dot: { width: 12, height: 12, borderRadius: 6 },
  rowText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  rowTextSelected: { fontWeight: '700' },
});
