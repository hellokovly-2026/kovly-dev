import { useTranslation } from 'react-i18next';
import { StyleSheet, Text } from 'react-native';

import { colors, spacing, typography } from '../theme';

// Légende "* champ obligatoire" sous le titre d'un formulaire : les champs
// obligatoires portent un astérisque corail, les autres sont facultatifs
// sans mention (plus de "(optionnel)" au cas par cas).
export default function RequiredLegend() {
  const { t } = useTranslation();
  return (
    <Text style={styles.legend}>
      <Text style={styles.mark}>* </Text>
      {t('common.requiredLegend')}
    </Text>
  );
}

const styles = StyleSheet.create({
  legend: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.lg },
  mark: { color: colors.primary, fontWeight: '700' },
});
