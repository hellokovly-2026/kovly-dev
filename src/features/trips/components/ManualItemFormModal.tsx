import { Check, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import RequiredLegend from '../../../components/RequiredLegend';
import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { useKeyboardSpace } from '../../../hooks/useKeyboardSpace';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import { SHOPPING_UNITS, type ShoppingUnit } from '../../../types/meal';
import { SHOPPING_CATEGORIES, type ShoppingCategoryId } from '../../../types/shopping';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';
import ShoppingCategoryIcon from './ShoppingCategoryIcon';

export interface ManualItemInput {
  name: string;
  qty: number;
  unit: ShoppingUnit;
  category: ShoppingCategoryId | null;
  // Défini seulement si l'utilisateur a accepté de confier l'article à la
  // personne qui s'occupe déjà de ce rayon ; sinon l'assignation est inchangée.
  assignTo?: string;
}

interface ManualItemFormModalProps {
  visible: boolean;
  initial?: { name: string; qty: number; unit: ShoppingUnit; category: ShoppingCategoryId | null; assignedTo: string | null };
  // Pour chaque rayon, la personne à qui tous ses articles assignés sont
  // confiés (absent si personne, ou si plusieurs personnes se le partagent).
  categoryAssignees: Partial<Record<ShoppingCategoryId, Member>>;
  onClose: () => void;
  onSubmit: (input: ManualItemInput) => Promise<void>;
}

// Bottom-sheet pour ajouter ou modifier un article manuel (pas lié à un
// repas) — nom, quantité, unité et rayon, comme pour un ingrédient. Si le
// rayon choisi est déjà confié à quelqu'un, on propose (case cochée par
// défaut) de lui confier aussi cet article.
export default function ManualItemFormModal({
  visible,
  initial,
  categoryAssignees,
  onClose,
  onSubmit,
}: ManualItemFormModalProps) {
  const { t } = useTranslation();
  const frameRef = useRef<View>(null);
  const scrollRef = useRef<ScrollView>(null);
  const qtyTop = useRef(0);
  const isQtyFocused = useRef(false);
  const keyboardSpace = useKeyboardSpace(frameRef, visible);

  const [isConfirmingClose, setIsConfirmingClose] = useState(false);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('1');
  const [unit, setUnit] = useState<ShoppingUnit>('pieces');
  const [category, setCategory] = useState<ShoppingCategoryId | null>(null);
  const [assignToCategoryOwner, setAssignToCategoryOwner] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setName(initial?.name ?? '');
    setQty(initial ? String(initial.qty) : '1');
    setUnit(initial?.unit ?? 'pieces');
    setCategory(initial?.category ?? null);
    setAssignToCategoryOwner(true);
    setIsConfirmingClose(false);
  }, [visible, initial]);

  // Petit écran : une fois la fenêtre remontée, il ne reste la place que du
  // premier champ. On amène la quantité à l'écran quand on y écrit.
  function revealQty() {
    if (isQtyFocused.current) scrollRef.current?.scrollTo({ y: Math.max(0, qtyTop.current - spacing.sm), animated: true });
  }

  useEffect(() => {
    if (keyboardSpace === 0) return undefined;
    const timer = setTimeout(revealQty, 80);
    return () => clearTimeout(timer);
  }, [keyboardSpace]);

  // Ne propose rien si l'article est déjà assigné : on ne réassigne jamais
  // en silence (même principe que "assigner tout le rayon").
  const categoryOwner = category && !initial?.assignedTo ? categoryAssignees[category] : undefined;

  const isDirty =
    name.trim() !== (initial?.name ?? '') ||
    qty !== (initial ? String(initial.qty) : '1') ||
    unit !== (initial?.unit ?? 'pieces') ||
    category !== (initial?.category ?? null);

  // Fermer (croix, retour Android) sans perdre une saisie par erreur. La
  // question s'affiche dans la feuille elle-même : une seconde fenêtre
  // ouverte par-dessus celle-ci passerait derrière sur le web.
  function requestClose() {
    if (isDirty && !isConfirmingClose) {
      setIsConfirmingClose(true);
      return;
    }
    onClose();
  }

  async function handleSubmit() {
    if (!name.trim()) return;
    setIsSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        qty: Number(qty.replace(',', '.')) || 1,
        unit,
        category,
        assignTo: categoryOwner && assignToCategoryOwner ? categoryOwner.uid : undefined,
      });
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={requestClose}>
      <View ref={frameRef} collapsable={false} style={[styles.overlay, { paddingBottom: keyboardSpace }]}>
        <View style={[styles.sheet, keyboardSpace > 0 && styles.sheetAboveKeyboard]}>
          {isConfirmingClose ? (
            <View style={styles.confirmBlock} accessibilityLiveRegion="polite">
              <Text style={styles.title}>{t('common.unsavedTitle')}</Text>
              <Text style={styles.confirmMessage}>{t('common.unsavedMessage')}</Text>
              <Tappable onPress={() => setIsConfirmingClose(false)} style={styles.submitButton} accessibilityRole="button">
                <Text style={styles.submitButtonText}>{t('common.keepEditing')}</Text>
              </Tappable>
              <Tappable onPress={onClose} style={styles.discardButton} accessibilityRole="button">
                <Text style={styles.discardButtonText}>{t('common.discard')}</Text>
              </Tappable>
            </View>
          ) : (
            <>
            <View style={styles.header}>
              <Text style={styles.title}>
                {initial ? t('shopping.editManualItemTitle') : t('shopping.addManualItemTitle')}
              </Text>
              <Tappable onPress={requestClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
                <X size={20} color={colors.textPrimary} />
              </Tappable>
            </View>

            <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <RequiredLegend />
              <TextField
                label={t('shopping.manualItemNameLabel')}
                labelTone="section"
                required
                requiredLabel={t('common.required')}
                placeholder={t('shopping.manualItemNamePlaceholder')}
                value={name}
                onChangeText={setName}
              />

              <View
                style={styles.qtyField}
                onLayout={(event) => {
                  qtyTop.current = event.nativeEvent.layout.y;
                }}
                onFocus={() => {
                  isQtyFocused.current = true;
                  revealQty();
                }}
                onBlur={() => {
                  isQtyFocused.current = false;
                }}
              >
                <TextField label={t('meals.ingredientQtyPlaceholder')} labelTone="section" value={qty} onChangeText={setQty} keyboardType="numeric" />
              </View>

              <Text style={styles.sectionLabel}>{t('shopping.unitLabel')}</Text>
              <View style={styles.chipRow}>
                {SHOPPING_UNITS.map((option) => {
                  const isSelected = unit === option;
                  return (
                    <Tappable
                      key={option}
                      onPress={() => setUnit(option)}
                      style={[styles.chip, isSelected && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {t(`meals.units.${option}`)}
                      </Text>
                    </Tappable>
                  );
                })}
              </View>

              <Text style={styles.sectionLabel}>{t('shopping.categoryModalTitle')}</Text>
              <View style={styles.chipRow}>
                {SHOPPING_CATEGORIES.map((option) => {
                  const isSelected = category === option.id;
                  return (
                    <Tappable
                      key={option.id}
                      onPress={() => setCategory(isSelected ? null : option.id)}
                      style={[styles.chip, styles.categoryChip, isSelected && styles.chipSelected]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                    >
                      <ShoppingCategoryIcon category={option.id} size={24} />
                      <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                        {t(`shopping.categories.${option.id}`)}
                      </Text>
                    </Tappable>
                  );
                })}
              </View>

              {categoryOwner && category && (
                <Tappable
                  onPress={() => setAssignToCategoryOwner((value) => !value)}
                  style={[styles.assignRow, assignToCategoryOwner && styles.assignRowOn]}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: assignToCategoryOwner }}
                >
                  <View style={[styles.checkbox, assignToCategoryOwner && styles.checkboxOn]}>
                    {assignToCategoryOwner && <Check size={14} color={colors.surface} strokeWidth={3} />}
                  </View>
                  <Text style={styles.assignText}>
                    {t('shopping.assignToCategoryOwner', {
                      category: t(`shopping.categories.${category}`),
                      name: categoryOwner.displayName,
                    })}
                  </Text>
                  <MemberAvatar member={categoryOwner} size={28} />
                </Tappable>
              )}
            </ScrollView>

            <Pressable
              onPress={() => void handleSubmit()}
              disabled={isSubmitting || !name.trim()}
              style={({ pressed }) => [
                styles.submitButton,
                (pressed || isSubmitting) && styles.submitButtonPressed,
                !name.trim() && styles.submitButtonDisabled,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.submitButtonText}>{t('meals.saveButton')}</Text>
            </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  confirmBlock: { gap: spacing.sm },
  confirmMessage: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.sm },
  discardButton: {
    minHeight: 48,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardButtonText: { ...typography.bodyMedium, color: colors.danger, fontSize: 16 },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '90%',
  },
  sheetAboveKeyboard: { paddingTop: spacing.md, paddingBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary },
  qtyField: { width: 120 },
  sectionLabel: { ...sectionLabelStyle, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  categoryChip: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
  assignRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 52,
    padding: spacing.sm,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  assignRowOn: { borderColor: colors.primary },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  assignText: { ...typography.body, color: colors.textPrimary, flex: 1 },
  submitButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonDisabled: { opacity: 0.5 },
  submitButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
