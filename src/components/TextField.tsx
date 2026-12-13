import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import Tappable from './Tappable';
import { colors, radii, spacing, typography } from '../theme';

interface TextFieldProps
  extends Pick<
    TextInputProps,
    | 'value'
    | 'onChangeText'
    | 'placeholder'
    | 'keyboardType'
    | 'autoCapitalize'
    | 'autoComplete'
    | 'textContentType'
    | 'returnKeyType'
    | 'onSubmitEditing'
    | 'maxLength'
    | 'multiline'
    | 'numberOfLines'
  > {
  label: string;
  isPassword?: boolean;
  showPasswordLabel?: string;
  hidePasswordLabel?: string;
  errorText?: string;
}

export default function TextField({
  label,
  isPassword = false,
  showPasswordLabel = 'Show password',
  hidePasswordLabel = 'Hide password',
  errorText,
  multiline,
  ...inputProps
}: TextFieldProps) {
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputRow, multiline && styles.inputRowMultiline, errorText ? styles.inputRowError : null]}>
        <TextInput
          style={styles.input}
          placeholderTextColor={colors.textSecondary}
          secureTextEntry={isPassword && !isPasswordVisible}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : undefined}
          {...inputProps}
        />
        {isPassword && (
          <Tappable
            onPress={() => setIsPasswordVisible((visible) => !visible)}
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
