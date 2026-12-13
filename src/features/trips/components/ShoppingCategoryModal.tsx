import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId } from '../../../types/shopping';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';

interface ShoppingCategoryModalProps {
  visible: boolean;
  currentCategory: ShoppingCategoryId | null;
  onClose: () => void;
  onSelect: (category: ShoppingCategoryId | null) => void;
}

export default function ShoppingCategoryModal({
  visible,
  currentCategory,
  onClose,
  onSelect,
}: ShoppingCategoryModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('shopping.categoryModalTitle')}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <Tappable
            onPress={() => {
              onSelect(null);
              onClose();
            }}
            style={[styles.row, currentCategory === null && styles.rowSelected]}
            accessibilityRole="button"
          >
            <ShoppingCategoryIcon category={null} />
            <Text style={styles.rowText}>{t('shopping.categories.uncategorized')}</Text>
          </Tappable>

          {SHOPPING_CATEGORIES.map((category) => (
            <Tappable
              key={category.id}
              onPress={() => {
                onSelect(category.id);
                onClose();
              }}
              style={[styles.row, currentCategory === category.id && styles.rowSelected]}
              accessibilityRole="button"
            >
              <ShoppingCategoryIcon category={category.id} />
              <Text style={styles.rowText}>{t(`shopping.categories.${category.id}`)}</Text>
            </Tappable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '75%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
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
  rowText: { ...typography.body, color: colors.textPrimary },
});
