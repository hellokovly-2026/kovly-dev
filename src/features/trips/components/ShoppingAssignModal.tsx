import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';

interface ShoppingAssignModalProps {
  visible: boolean;
  members: Member[];
  currentAssignedTo: string | null;
  onClose: () => void;
  onSelect: (uid: string | null) => void;
  title?: string;
  // Le mode "assigner tout le rayon" (voir MealsScreen) n'assigne jamais en
  // masse à "non assigné" — cette option n'a de sens que pour un article
  // précis.
  hideUnassignedOption?: boolean;
}

// Bottom-sheet "à mettre dans le chariot de…" — reprend le principe des
// autres petites feuilles de sélection de l'app (PlanMealModal, etc.).
export default function ShoppingAssignModal({
  visible,
  members,
  currentAssignedTo,
  onClose,
  onSelect,
  title,
  hideUnassignedOption = false,
}: ShoppingAssignModalProps) {
  const { t } = useTranslation();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{title ?? t('shopping.assignModalTitle')}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          {!hideUnassignedOption && (
            <Tappable
              onPress={() => {
                onSelect(null);
                onClose();
              }}
              style={[styles.row, currentAssignedTo === null && styles.rowSelected]}
              accessibilityRole="button"
            >
              <Text style={styles.rowText}>{t('shopping.unassigned')}</Text>
            </Tappable>
          )}

          {members.map((member) => (
            <Tappable
              key={member.uid}
              onPress={() => {
                onSelect(member.uid);
                onClose();
              }}
              style={[styles.row, currentAssignedTo === member.uid && styles.rowSelected]}
              accessibilityRole="button"
            >
              <MemberAvatar member={member} size={26} />
              <Text style={styles.rowText}>{member.displayName}</Text>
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
    maxHeight: '70%',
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
