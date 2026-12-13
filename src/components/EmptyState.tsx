import { Plus } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import { colors, radii, spacing, TOUCH_TARGET, typography } from '../theme';
import Tappable from './Tappable';

interface EmptyStateProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

// État vide compact (revue UX 2026-12-13, point 18) : un encadré discret
// avec l'action qui permet d'en sortir, plutôt qu'un titre de section
// "· 0" suivi d'une phrase qui prend de la place sans rien proposer.
export default function EmptyState({ message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction && (
        <Tappable onPress={onAction} style={styles.action} accessibilityRole="button">
          <Plus size={16} color={colors.primary} />
          <Text style={styles.actionText}>{actionLabel}</Text>
        </Tappable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: TOUCH_TARGET },
  actionText: { ...typography.bodyMedium, color: colors.primary },
});
