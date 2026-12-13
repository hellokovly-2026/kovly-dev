import { Check } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import { MEMBER_COLORS, type MemberColor } from '../../../types/trip';

interface ColorSwatchPickerProps {
  label: string;
  value: MemberColor;
  onChange: (color: MemberColor) => void;
}

function chunk<T>(items: readonly T[], size: number): T[][] {
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    rows.push(items.slice(i, i + size));
  }
  return rows;
}

// Rangées fixées en code (5 par ligne) plutôt qu'un flexWrap qui casse de
// façon imprévisible selon la largeur d'écran réelle (retour terrain : soit
// une seule pastille isolée sur la 2ème ligne, soit un rendu cassé avec des
// largeurs en %). Ainsi c'est toujours exactement 2 rangées pleines de 5,
// quel que soit l'appareil.
const COLOR_ROWS = chunk(MEMBER_COLORS, 5);
const SWATCH_SIZE = 46;

export default function ColorSwatchPicker({ label, value, onChange }: ColorSwatchPickerProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      {COLOR_ROWS.map((rowColors, rowIndex) => (
        <View
          key={rowIndex}
          style={[styles.row, rowIndex === COLOR_ROWS.length - 1 && styles.lastRow]}
        >
          {rowColors.map((color) => {
            const isSelected = color === value;
            return (
              <Tappable
                key={color}
                onPress={() => onChange(color)}
                style={[styles.swatch, { backgroundColor: color }]}
                accessibilityRole="button"
                accessibilityLabel={color}
                accessibilityState={{ selected: isSelected }}
              >
                {isSelected && <Check size={18} color={colors.surface} strokeWidth={3} />}
              </Tappable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.sm },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  lastRow: { marginBottom: 0 },
  swatch: {
    width: SWATCH_SIZE,
    height: SWATCH_SIZE,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
