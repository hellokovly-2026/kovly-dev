import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { subscribeToVotes } from '../../../repositories/activityRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Activity, Vote } from '../../../types/activity';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';

interface ActivityParticipantsProps {
  tripId: string;
  activity: Activity;
  members: Member[];
  onChange: (participants: string[]) => void;
}

// Distinct du vote (voir ActivityVotes) : les participants sont la liste
// réelle de qui fait l'activité. Tant qu'elle n'a jamais été forcée
// (activity.participants === null), elle suit en direct les votants "Oui" ;
// dès qu'on force un ajout/retrait, elle devient une liste explicite
// persistée qui ne suit plus les votes — cocher quelqu'un ici ne change pas
// son vote.
export default function ActivityParticipants({ tripId, activity, members, onChange }: ActivityParticipantsProps) {
  const { t } = useTranslation();
  const [votes, setVotes] = useState<Vote[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToVotes(tripId, activity.id, setVotes);
    return unsubscribe;
  }, [tripId, activity.id]);

  const yesVoterUids = useMemo(
    () => votes.filter((vote) => vote.value === 'yes').map((vote) => vote.uid),
    [votes]
  );

  const isForced = activity.participants !== null;
  const selectedUids = activity.participants ?? yesVoterUids;
  const selectedSet = new Set(selectedUids);

  function toggle(uid: string) {
    const next = selectedSet.has(uid) ? selectedUids.filter((id) => id !== uid) : [...selectedUids, uid];
    onChange(next);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{t('activities.participantsLabel')}</Text>
      <Text style={styles.hint}>
        {isForced ? t('activities.participantsHintForced') : t('activities.participantsHintDefault')}
      </Text>
      <View style={styles.row}>
        {members.map((member) => {
          const isSelected = selectedSet.has(member.uid);
          return (
            <Tappable
              key={member.uid}
              onPress={() => toggle(member.uid)}
              style={[styles.chip, isSelected && styles.chipSelected]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
            >
              <MemberAvatar member={member} size={22} />
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>{member.displayName}</Text>
            </Tappable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.lg },
  label: { ...typography.caption, color: colors.textSecondary, marginBottom: 2 },
  hint: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs, fontStyle: 'italic' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
});
