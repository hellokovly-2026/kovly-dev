import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, spacing, TOUCH_TARGET, typography } from '../theme';
import Tappable from './Tappable';

export interface InfoSheetItem {
  key: string;
  // Pastille à gauche : un numéro d'étape (astuces) ou une icône (nouveautés).
  badge: ReactNode;
  title?: string;
  text: string;
}

interface InfoSheetProps {
  visible: boolean;
  // Petite ligne au-dessus du titre (ex. "Version 1.1").
  eyebrow?: string;
  title: string;
  items: InfoSheetItem[];
  buttonLabel?: string;
  onClose: () => void;
}

// Fenêtre du bas partagée par les astuces des onglets et les nouveautés
// (choix validé le 2026-12-13) : un seul composant à maintenir, dans le
// même style que les fenêtres de confirmation de l'app.
export default function InfoSheet({ visible, eyebrow, title, items, buttonLabel, onClose }: InfoSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.overlay} onPress={onClose} accessibilityRole="none">
        <Pressable
          style={[styles.sheet, { paddingBottom: spacing.lg + insets.bottom }]}
          onPress={() => {}}
          accessibilityViewIsModal
        >
          <View style={styles.grabber} />
          <ScrollView bounces={false} contentContainerStyle={styles.content}>
            {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
            <Text style={styles.title} accessibilityRole="header">
              {title}
            </Text>
            {items.map((item) => (
              <View key={item.key} style={styles.item}>
                {item.badge}
                <View style={styles.itemText}>
                  {!!item.title && <Text style={styles.itemTitle}>{item.title}</Text>}
                  <Text style={item.title ? styles.itemBody : styles.itemBodyAlone}>{item.text}</Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <Tappable onPress={onClose} style={styles.button} accessibilityRole="button">
            <Text style={styles.buttonText}>{buttonLabel ?? t('help.gotIt')}</Text>
          </Tappable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

// Pastille numérotée des étapes d'une astuce.
export function StepBadge({ n }: { n: number }) {
  return (
    <View style={styles.step} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      <Text style={styles.stepText}>{n}</Text>
    </View>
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
    width: '100%',
    maxWidth: 560,
    maxHeight: '85%',
    alignSelf: 'center',
  },
  grabber: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: 'center', marginBottom: spacing.md },
  content: { paddingBottom: spacing.sm },
  eyebrow: { ...typography.label, color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.4 },
  title: { ...typography.h2, color: colors.textPrimary, marginTop: 2, marginBottom: spacing.md },
  item: { flexDirection: 'row', gap: spacing.sm + 4, marginBottom: spacing.md, alignItems: 'flex-start' },
  itemText: { flex: 1, gap: 2 },
  itemTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  itemBody: { ...typography.caption, fontWeight: '400', lineHeight: 18, color: colors.textSecondary },
  itemBodyAlone: { ...typography.body, color: colors.textPrimary },
  step: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -1,
  },
  stepText: { ...typography.label, fontWeight: '800', color: colors.primary },
  button: {
    minHeight: TOUCH_TARGET + 4,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.sm,
  },
  buttonText: { ...typography.bodyMedium, color: colors.surface },
});
