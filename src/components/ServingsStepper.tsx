import { Minus, Plus } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import Tappable from './Tappable';
import { colors, radii, spacing, typography } from '../theme';

interface ServingsStepperProps {
  value: number;
  onChange: (value: number) => void;
  // Mot affiché après le nombre (« couverts », « personnes »).
  unitLabel: string;
  lessLabel: string;
  moreLabel: string;
  // Nom du champ pour les lecteurs d'écran.
  accessibilityLabel: string;
  min?: number;
  max?: number;
}

// Compteur de personnes : − [nombre] + dans une pastille, le nombre restant
// modifiable au clavier pour les grands groupes.
export default function ServingsStepper({
  value,
  onChange,
  unitLabel,
  lessLabel,
  moreLabel,
  accessibilityLabel,
  min = 1,
  max = 99,
}: ServingsStepperProps) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);

  function commit(next: number) {
    const clamped = Math.min(max, Math.max(min, Math.round(next) || min));
    setDraft(String(clamped));
    if (clamped !== value) onChange(clamped);
  }

  const canLess = value > min;
  const canMore = value < max;

  return (
    <View style={styles.pill}>
      <Tappable
        onPress={() => commit(value - 1)}
        disabled={!canLess}
        style={[styles.button, styles.buttonLess, !canLess && styles.buttonDisabled]}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={lessLabel}
      >
        <Minus size={15} color={colors.primary} strokeWidth={2.5} />
      </Tappable>
      <View style={styles.center}>
        <TextInput
          value={draft}
          onChangeText={(text) => {
            const digits = text.replace(/[^0-9]/g, '').slice(0, 2);
            setDraft(digits);
            if (digits) {
              const next = Number(digits);
              if (next >= min && next <= max && next !== value) onChange(next);
            }
          }}
          onBlur={() => commit(Number(draft))}
          keyboardType="number-pad"
          maxLength={2}
          selectTextOnFocus
          style={styles.input}
          accessibilityLabel={accessibilityLabel}
        />
        <Text style={styles.unit} numberOfLines={1}>
          {unitLabel}
        </Text>
      </View>
      <Tappable
        onPress={() => commit(value + 1)}
        disabled={!canMore}
        style={[styles.button, styles.buttonMore, !canMore && styles.buttonDisabled]}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={moreLabel}
      >
        <Plus size={15} color={colors.surface} strokeWidth={2.5} />
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: colors.surface,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 3,
    gap: 2,
  },
  button: {
    width: 32,
    height: 32,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 32 px à l'œil, 44 px au toucher (hitSlop).
  buttonLess: { backgroundColor: colors.surfaceMuted },
  buttonMore: { backgroundColor: colors.primary },
  buttonDisabled: { opacity: 0.35 },
  center: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
    gap: 3,
  },
  input: {
    ...typography.bodyMedium,
    fontSize: 17,
    fontWeight: '700',
    color: colors.textPrimary,
    width: 26,
    textAlign: 'center',
    padding: 0,
    borderWidth: 0,
  },
  unit: { ...typography.caption, color: colors.textSecondary },
});
