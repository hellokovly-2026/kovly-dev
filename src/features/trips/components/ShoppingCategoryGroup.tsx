import { ChevronDown, ChevronUp, UserPlus } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { ShoppingCategoryId } from '../../../types/shopping';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';

interface ShoppingCategoryGroupProps {
  category: ShoppingCategoryId | null;
  label: string;
  doneCount: number;
  totalCount: number;
  isExpanded: boolean;
  onToggleExpanded: () => void;
  onBulkAssignPress: () => void;
  children: React.ReactNode;
}

// Groupe collapsible par rayon — reprend le principe de "vc-catgroup" de la
// référence (icône+libellé, badge restant, chevron, bouton "assigner tout le
// rayon"). L'état ouvert/fermé est contrôlé par l'écran parent pour
// permettre un "Tout déplier/replier" global.
export default function ShoppingCategoryGroup({
  category,
  label,
  doneCount,
  totalCount,
  isExpanded,
  onToggleExpanded,
  onBulkAssignPress,
  children,
}: ShoppingCategoryGroupProps) {
  const { t } = useTranslation();
  const isComplete = totalCount > 0 && doneCount === totalCount;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Tappable onPress={onToggleExpanded} style={styles.headerMain} accessibilityRole="button">
          <ShoppingCategoryIcon category={category} size={30} />
          <Text style={styles.headerLabel}>{label}</Text>
          <View style={[styles.countBadge, isComplete && styles.countBadgeDone]}>
            <Text style={[styles.countText, isComplete && styles.countTextDone]}>
              {doneCount}/{totalCount}
            </Text>
          </View>
          {isExpanded ? (
            <ChevronUp size={16} color={colors.textSecondary} />
          ) : (
            <ChevronDown size={16} color={colors.textSecondary} />
          )}
        </Tappable>
        <Tappable
          onPress={onBulkAssignPress}
          style={styles.bulkAssignButton}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={t('shopping.assignCategoryButton')}
        >
          <UserPlus size={15} color={colors.textSecondary} />
        </Tappable>
      </View>
      {isExpanded && <View style={styles.content}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  headerMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
  },
  headerLabel: { ...typography.bodyMedium, color: colors.textPrimary, flex: 1 },
  countBadge: { paddingHorizontal: spacing.xs, paddingVertical: 2, borderRadius: radii.full, backgroundColor: colors.warningSoft },
  countBadgeDone: { backgroundColor: colors.successSoft },
  countText: { ...typography.caption, fontSize: 12, color: colors.warning, fontWeight: '700' },
  countTextDone: { color: colors.success },
  bulkAssignButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  content: { paddingTop: spacing.sm },
});
