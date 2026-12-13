import { Clock, TriangleAlert } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, readableTextOn, spacing, typography } from '../../../theme';
import { ACTIVITY_CATEGORIES, type Activity } from '../../../types/activity';
import { formatTimeOfDay } from '../utils';

interface PlanningActivityCardProps {
  activity: Activity & { slot: NonNullable<Activity['slot']> };
  onPress: (activity: Activity) => void;
  // Noms des activités / repas qui chevauchent celle-ci.
  conflictNames?: string[];
}

// Carte de la vue "Jour" du planning — l'horaire est mis en avant (contexte
// différent de la carte de l'onglet Activités, où c'est le vote qui prime).
// Le tap ouvre le même écran d'édition que depuis Activités, pour ne pas
// dupliquer la logique de modification/déplanification.
export default function PlanningActivityCard({ activity, onPress, conflictNames = [] }: PlanningActivityCardProps) {
  const { t, i18n } = useTranslation();
  const category = ACTIVITY_CATEGORIES.find((c) => c.id === activity.category) ?? ACTIVITY_CATEGORIES[0];

  return (
    <Tappable
      onPress={() => onPress(activity)}
      style={[styles.card, { borderLeftColor: category.color }]}
      accessibilityRole="button"
      accessibilityLabel={activity.name}
    >
      <View style={styles.timeRow}>
        <Clock size={13} color={colors.textSecondary} />
        <Text style={styles.time}>
          {formatTimeOfDay(activity.slot.startMinutes, i18n.language)} – {formatTimeOfDay(activity.slot.endMinutes, i18n.language)}
        </Text>
      </View>

      <Text style={styles.name}>{activity.name}</Text>

      <View style={[styles.categoryTag, { backgroundColor: category.color }]}>
        <Text style={[styles.categoryText, { color: readableTextOn(category.color) }]}>{t(`activities.categories.${category.id}`)}</Text>
      </View>

      {conflictNames.length > 0 && (
        <View style={styles.conflictTag}>
          <TriangleAlert size={12} color={colors.danger} />
          <Text style={styles.conflictTagText}>{t('activities.conflictBadge', { names: conflictNames.join(', ') })}</Text>
        </View>
      )}

      {!!activity.description && (
        <Text style={styles.description} numberOfLines={2}>
          {activity.description}
        </Text>
      )}
    </Tappable>
  );
}

const styles = StyleSheet.create({
  conflictTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginTop: spacing.xs,
    borderRadius: radii.full,
    backgroundColor: `${colors.danger}1A`,
  },
  conflictTagText: { ...typography.caption, color: colors.danger, fontWeight: '700', flexShrink: 1 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderLeftWidth: 4,
    padding: spacing.md,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  timeRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  time: { ...typography.bodyMedium, color: colors.textSecondary },
  name: { ...typography.h2, color: colors.textPrimary, marginTop: spacing.xs },
  categoryTag: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  categoryText: { ...typography.caption, color: colors.surface, fontWeight: '600' },
  description: { ...typography.body, color: colors.textPrimary, marginTop: spacing.sm },
});
