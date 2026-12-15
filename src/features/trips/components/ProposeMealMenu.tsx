import { Moon, Sun } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { useTabBarSpace } from '../../../navigation/tabBarSpace';
import { colors, radii, spacing, typography } from '../../../theme';
import type { MealPeriodId } from '../../../types/meal';

interface ProposeMealMenuProps {
  visible: boolean;
  onClose: () => void;
  onChoose: (period: MealPeriodId | null) => void;
}

// Menu du bouton « Proposer un repas » (2026-12-15, inspiré de l'ancienne
// app d'Anaïs) : on dit d'emblée si c'est plutôt un déjeuner, un dîner, ou
// pas d'avis. Le choix préremplit « Plutôt pour » dans le formulaire, puis
// présélectionne Déjeuner/Dîner quand on planifie le repas.
export default function ProposeMealMenu({ visible, onClose, onChoose }: ProposeMealMenuProps) {
  const { t } = useTranslation();
  const tabBarSpace = useTabBarSpace();
  if (!visible) return null;

  const options: { period: MealPeriodId | null; label: string; icon?: typeof Sun }[] = [
    { period: 'midi', label: t('meals.periods.midi'), icon: Sun },
    { period: 'soir', label: t('meals.periods.soir'), icon: Moon },
    { period: null, label: t('meals.noPreference') },
  ];

  return (
    <View style={StyleSheet.absoluteFill}>
      <Pressable
        style={[StyleSheet.absoluteFill, styles.veil]}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('common.close')}
      />
      <View style={[styles.menu, { bottom: tabBarSpace + spacing.sm }]} accessibilityRole="menu">
        <Text style={styles.title}>{t('meals.proposeMenuTitle')}</Text>
        {options.map(({ period, label, icon: Icon }) => (
          <Tappable
            key={period ?? 'none'}
            onPress={() => onChoose(period)}
            style={styles.item}
            accessibilityRole="menuitem"
            accessibilityLabel={label}
          >
            {Icon && <Icon size={18} color={colors.textPrimary} />}
            <Text style={styles.itemText}>{label}</Text>
          </Tappable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  veil: { backgroundColor: 'rgba(34, 48, 74, 0.25)' },
  menu: {
    // Centré au-dessus du + de la barre du bas.
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: { ...typography.caption, color: colors.surface, fontWeight: '600', marginBottom: 2 },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  itemText: { ...typography.bodyMedium, color: colors.textPrimary },
});
