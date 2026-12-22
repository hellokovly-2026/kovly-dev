import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { MealIngredient } from '../../../types/meal';
import { roundQty } from '../mealQuantities';
import { formatQty } from '../recipeImport';

export type QuantityChoice = 'adapt' | 'keep';

interface QuantityChoiceSheetProps {
  // null = fenêtre fermée.
  pending: { ingredients: MealIngredient[]; recipePeople: number } | null;
  groupPeople: number;
  onChoose: (choice: QuantityChoice) => void;
  // Fermer sans choisir : on reste sur la recette trouvée.
  onCancel: () => void;
}

const PREVIEW_COUNT = 3;

// La recette n'est pas prévue pour le nombre de personnes du repas : l'app ne
// peut pas deviner (un gâteau pour 6 se fait entier, même à 2), on demande.
export default function QuantityChoiceSheet({ pending, groupPeople, onChoose, onCancel }: QuantityChoiceSheetProps) {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  if (!pending) return null;
  const { recipePeople } = pending;
  const measured = pending.ingredients.filter((ingredient) => ingredient.qty > 0);

  function preview(people: number): string {
    const shown = measured.slice(0, PREVIEW_COUNT).map(({ name, qty, unit }) => {
      const amount = roundQty((qty * people) / recipePeople, 2);
      const unitText = unit === 'pieces' ? '' : `\u00a0${t(`meals.unitsShort.${unit}`)}`;
      return `${name} ${formatQty(amount, i18n.language)}${unitText}`;
    });
    return shown.join(', ') + (measured.length > PREVIEW_COUNT ? '…' : '');
  }

  const choices: { id: QuantityChoice; title: string; hint: string; people: number }[] = [
    {
      id: 'adapt',
      title: t('meals.quantityChoice.adapt', { count: groupPeople }),
      hint: t('meals.quantityChoice.adaptHint'),
      people: groupPeople,
    },
    {
      id: 'keep',
      title: t('meals.quantityChoice.keep', { count: recipePeople }),
      hint: recipePeople > groupPeople ? t('meals.quantityChoice.keepMoreHint') : t('meals.quantityChoice.keepLessHint'),
      people: recipePeople,
    },
  ];

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onCancel}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        />
        <View style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}>
          <ScrollView>
            <View style={styles.header}>
              <Text style={styles.title} accessibilityRole="header">
                {t('meals.quantityChoice.title', { count: groupPeople, recipe: recipePeople })}
              </Text>
              <Tappable onPress={onCancel} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.close')}>
                <X size={20} color={colors.textPrimary} />
              </Tappable>
            </View>
            <Text style={styles.question}>{t('meals.quantityChoice.question')}</Text>
            {choices.map((choice) => (
              <Pressable
                key={choice.id}
                onPress={() => onChoose(choice.id)}
                style={({ pressed }) => [styles.choice, pressed && styles.choicePressed]}
                accessibilityRole="button"
              >
                <Text style={styles.choiceTitle}>{choice.title}</Text>
                <Text style={styles.choiceHint}>{choice.hint}</Text>
                <Text style={styles.choicePreview}>{preview(choice.people)}</Text>
              </Pressable>
            ))}
            <Text style={styles.later}>{t('meals.quantityChoice.later')}</Text>
          </ScrollView>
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
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    maxHeight: '90%',
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary, flexShrink: 1 },
  question: { ...typography.body, color: colors.textSecondary, marginTop: spacing.xs, marginBottom: spacing.md },
  choice: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  choicePressed: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  choiceTitle: { ...typography.title, color: colors.primary },
  choiceHint: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
  choicePreview: { ...typography.body, color: colors.textPrimary, marginTop: spacing.xs + 2 },
  later: { ...typography.caption, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.xs },
});
