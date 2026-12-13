import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import TextField from '../../../components/TextField';
import { colors, radii, spacing, typography } from '../../../theme';
import { SHOPPING_UNITS, type ShoppingUnit } from '../../../types/meal';

interface ManualItemFormModalProps {
  visible: boolean;
  initial?: { name: string; qty: number; unit: ShoppingUnit };
  onClose: () => void;
  onSubmit: (input: { name: string; qty: number; unit: ShoppingUnit }) => Promise<void>;
}

// Bottom-sheet pour ajouter ou modifier un article manuel (pas lié à un
// repas) — nom, quantité, unité.
export default function ManualItemFormModal({ visible, initial, onClose, onSubmit }: ManualItemFormModalProps) {
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState<ShoppingUnit>('pieces');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? '');
    setQty(initial ? String(initial.qty) : '1');
    setUnit(initial?.unit ?? 'pieces');
  }, [visible, initial]);

  async function handleSubmit() {
    if (!name.trim()) return;
    setIsSubmitting(true);
    try {
      await onSubmit({ name: name.trim(), qty: Number(qty.replace(',', '.')) || 1, unit });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>
              {initial ? t('shopping.editManualItemTitle') : t('shopping.addManualItemTitle')}
            </Text>
            <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Pressable>
          </View>

          <TextField
            label={t('shopping.manualItemNameLabel')}
            placeholder={t('shopping.manualItemNamePlaceholder')}
            value={name}
            onChangeText={setName}
          />

          <View style={styles.qtyRow}>
            <View style={styles.qtyField}>
              <TextField label={t('meals.ingredientQtyPlaceholder')} value={qty} onChangeText={setQty} keyboardType="numeric" />
            </View>
          </View>

          <Text style={styles.sectionLabel}>{t('shopping.unitLabel')}</Text>
          <View style={styles.unitRow}>
            {SHOPPING_UNITS.map((option) => {
              const isSelected = unit === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => setUnit(option)}
                  style={[styles.unitChip, isSelected && styles.unitChipSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.unitChipText, isSelected && styles.unitChipTextSelected]}>
                    {t(`meals.units.${option}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isSubmitting || !name.trim()}
            style={({ pressed }) => [styles.submitButton, (pressed || isSubmitting) && styles.submitButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.submitButtonText}>{t('meals.saveButton')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(34, 48, 74, 0.45)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary },
  qtyRow: { flexDirection: 'row', gap: spacing.sm },
  qtyField: { width: 120 },
  sectionLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  unitRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  unitChip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  unitChipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  unitChipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  unitChipTextSelected: { color: colors.surface },
  submitButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
