import { Check, ChevronDown } from 'lucide-react-native';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, Modal, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import Tappable from './Tappable';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../theme';

export interface SelectOption<T> {
  value: T;
  label: string;
}

interface SelectFieldProps<T> {
  label: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
}

interface Anchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

const ITEM_HEIGHT = 44;
const MENU_PADDING = 8;

// Champ « liste déroulante » : même habillage que TextField (fond blanc,
// bord arrondi, libellé de section), la liste s'ouvre sous le champ (ou
// au-dessus s'il manque la place), la valeur actuelle cochée.
export default function SelectField<T extends string | null>({ label, value, options, onChange }: SelectFieldProps<T>) {
  const { t } = useTranslation();
  const window = useWindowDimensions();
  const fieldRef = useRef<View>(null);
  const [anchor, setAnchor] = useState<Anchor | null>(null);
  const current = options.find((option) => option.value === value);

  function measure() {
    fieldRef.current?.measureInWindow((x, y, width, height) => setAnchor({ x, y, width, height }));
  }

  function open() {
    if (!Keyboard.isVisible()) {
      measure();
      return;
    }
    const subscription = Keyboard.addListener('keyboardDidHide', () => {
      subscription.remove();
      setTimeout(measure, 120);
    });
    Keyboard.dismiss();
  }

  const menuHeight = options.length * ITEM_HEIGHT + MENU_PADDING * 2;
  const menuWidth = anchor ? Math.max(anchor.width, 170) : 0;
  const below = anchor ? anchor.y + anchor.height + 6 : 0;
  const top = anchor
    ? below + menuHeight < window.height - 24
      ? below
      : Math.max(24, anchor.y - menuHeight - 6)
    : 0;
  const left = anchor ? Math.min(Math.max(spacing.md, anchor.x), window.width - menuWidth - spacing.md) : 0;

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View ref={fieldRef} collapsable={false}>
        <Tappable
          onPress={open}
          style={styles.field}
          accessibilityRole="button"
          accessibilityLabel={`${label} : ${current?.label ?? ''}`}
          accessibilityHint={t('common.selectHint')}
        >
          <Text style={styles.value} numberOfLines={1}>
            {current?.label ?? ''}
          </Text>
          <ChevronDown size={18} color={colors.textSecondary} />
        </Tappable>
      </View>

      {/* statusBarTranslucent : sur Android, mêmes repères que measureInWindow. */}
      <Modal
        visible={anchor !== null}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setAnchor(null)}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => setAnchor(null)}
          accessibilityRole="button"
          accessibilityLabel={t('common.close')}
        >
          <View style={[styles.menu, { top, left, width: menuWidth }]} accessibilityRole="menu" accessibilityLabel={label}>
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <Tappable
                  key={option.value ?? 'none'}
                  onPress={() => {
                    setAnchor(null);
                    if (!isSelected) onChange(option.value);
                  }}
                  style={[styles.item, isSelected && styles.itemSelected]}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.itemText, isSelected && styles.itemTextSelected]}>{option.label}</Text>
                  {isSelected && <Check size={16} color={colors.primary} />}
                </Tappable>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, minWidth: 0 },
  label: { ...sectionLabelStyle, marginBottom: spacing.xs },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    gap: spacing.xs,
  },
  value: { ...typography.body, color: colors.textPrimary, flexShrink: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(34, 48, 74, 0.12)' },
  menu: {
    position: 'absolute',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: MENU_PADDING,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: ITEM_HEIGHT,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
  },
  itemSelected: { backgroundColor: colors.primarySoft },
  itemText: { ...typography.body, color: colors.textPrimary },
  itemTextSelected: { color: colors.primary, fontWeight: '700' },
});
