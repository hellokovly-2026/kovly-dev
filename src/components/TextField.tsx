import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import Tappable from './Tappable';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../theme';

interface TextFieldProps
  extends Pick<
    TextInputProps,
    | 'value'
    | 'onChangeText'
    | 'placeholder'
    | 'keyboardType'
    | 'autoCapitalize'
    | 'autoCorrect'
    | 'autoComplete'
    | 'textContentType'
    | 'returnKeyType'
    | 'onSubmitEditing'
    | 'maxLength'
    | 'multiline'
    | 'numberOfLines'
  > {
  label: string;
  // 'section' : titre en corail (formulaires structurés par sections).
  labelTone?: 'default' | 'section';
  // Champ obligatoire : astérisque après le libellé (voir la légende
  // "* obligatoire" du formulaire) ; requiredLabel est lu aux lecteurs
  // d'écran à la place du symbole.
  required?: boolean;
  requiredLabel?: string;
  isPassword?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  errorText?: string;
  // Hauteur minimale de la zone de saisie (champs multilignes) : elle
  // s'agrandit ensuite avec le texte. Ne pas donner numberOfLines, qui
  // bloque la hauteur et oblige à défiler dans le champ.
  minInputHeight?: number;
}

export default function TextField({
  label,
  labelTone = 'default',
  required = false,
  requiredLabel,
  isPassword = false,
  showPasswordLabel = 'Show password',
  hidePasswordLabel = 'Hide password',
  errorText,
  multiline,
  minInputHeight,
  ...inputProps
}: TextFieldProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Text
        style={[styles.label, labelTone === 'section' && styles.labelSection]}
        accessibilityLabel={required && requiredLabel ? `${label}, ${requiredLabel}` : undefined}
      >
        {label}
        {required && <Text style={styles.requiredMark}> *</Text>}
      </Text>
      <View style={[styles.inputRow, multiline && styles.inputRowMultiline, errorText ? styles.inputRowError : null]}>
        <TextInput
          style={[styles.input, minInputHeight ? { minHeight: minInputHeight } : null]}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={isPassword && !isPasswordVisible}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : undefined}
          // Le champ porte le nom de son intitulé, pas son texte d'exemple
          // (« Nom du Moment », pas « ex : Weekend à Cassis ») — tests par
          // agents, A-4. Un accessibilityLabel passé explicitement l'emporte.
          accessibilityLabel={required && requiredLabel ? `${label}, ${requiredLabel}` : label}
          {...inputProps}
        />
        {isPassword && (
          <Tappable
            onPress={() => setIsPasswordVisible((visible) => !visible)}
            keepKeyboard
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={isPasswordVisible ? hidePasswordLabel : showPasswordLabel}
          >
            {isPasswordVisible ? (
              <EyeOff size={19} color={colors.textSecondary} />
            ) : (
              <Eye size={19} color={colors.textSecondary} />
            )}
          </Tappable>
        )}
      </View>
      {errorText && <Text style={styles.errorText}>{errorText}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  labelSection: sectionLabelStyle,
  requiredMark: { color: colors.primary, fontWeight: '700' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  inputRowMultiline: { alignItems: 'flex-start', paddingVertical: spacing.sm },
  inputRowError: { borderColor: colors.danger },
  input: { flex: 1, ...typography.body, color: colors.textPrimary, paddingVertical: spacing.sm },
  errorText: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
});
