import { Plus } from 'lucide-react-native';
import { StyleSheet, Text } from 'react-native';

import { colors, radii, spacing, typography } from '../theme';
import { useTabBarSpace } from '../navigation/tabBarSpace';
import { useToastClearance } from './FeedbackProvider';
import Tappable from './Tappable';

interface FloatingAddButtonProps {
  label: string;
  onPress: () => void;
}

// Bouton flottant "+ Proposer" en bas à droite (revue UX 2026-12-13,
// point 5) : remplace le gros bouton pleine largeur en haut de liste, qui
// repoussait le contenu à chaque visite alors qu'on consulte plus souvent
// qu'on ne propose. Les listes doivent réserver FLOATING_ADD_BUTTON_SPACE en
// bas pour que le dernier élément ne passe pas dessous.
export const FLOATING_ADD_BUTTON_SPACE = 88;

export default function FloatingAddButton({ label, onPress }: FloatingAddButtonProps) {
  // Les messages (toasts) s'affichent au-dessus du bouton, pas dessus.
  useToastClearance(FLOATING_ADD_BUTTON_SPACE - spacing.md);
  // Au-dessus de la barre d'onglets, qui flotte sur le contenu.
  const tabBarSpace = useTabBarSpace();
  return (
    <Tappable onPress={onPress} style={[styles.button, { bottom: spacing.md + tabBarSpace }]} accessibilityRole="button" accessibilityLabel={label}>
      <Plus size={20} color={colors.surface} strokeWidth={2.25} />
      <Text style={styles.label}>{label}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  button: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    shadowColor: colors.shadow,
    shadowOpacity: 0.22,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  label: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
