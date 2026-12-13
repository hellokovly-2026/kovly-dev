import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { subscribeToMealVotes } from '../../../repositories/mealRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Meal, MealVote, MealVoteValue } from '../../../types/meal';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';

interface MealVotesProps {
  tripId: string;
  meal: Meal;
  members: Record<string, Member>;
  currentUid: string;
  onVote: (mealId: string, value: MealVoteValue) => void;
}

interface VoteOption {
  value: MealVoteValue;
  Icon: typeof ThumbsUp;
  selectedColor: string;
}

const MAX_VISIBLE_VOTERS = 2;

// Même principe que ActivityVotes, mais à deux sens seulement (Oui/Non) —
// "Pourquoi pas" n'a pas de sens pour un repas.
export default function MealVotes({ tripId, meal, members, currentUid, onVote }: MealVotesProps) {
  const { t } = useTranslation();
  const [votes, setVotes] = useState<MealVote[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToMealVotes(tripId, meal.id, setVotes);
    return unsubscribe;
  }, [tripId, meal.id]);

  const myVote = votes.find((vote) => vote.uid === currentUid)?.value ?? null;

  const options: VoteOption[] = [
    { value: 'yes', Icon: ThumbsUp, selectedColor: colors.primary },
    { value: 'no', Icon: ThumbsDown, selectedColor: colors.danger },
  ];

  const countByValue: Record<MealVoteValue, number> = {
    yes: meal.yesCount,
    no: meal.noCount,
  };

  return (
    <View style={styles.row}>
      {options.map(({ value, Icon, selectedColor }) => {
        const isSelected = myVote === value;
        const voters = votes.filter((vote) => vote.value === value);
        const visibleVoters = voters.slice(0, MAX_VISIBLE_VOTERS);
        const overflow = voters.length - visibleVoters.length;
        const label = t(`meals.vote${value === 'yes' ? 'Yes' : 'No'}`);

        return (
          <Tappable
            key={value}
            onPress={() => onVote(meal.id, value)}
            style={[styles.button, isSelected && { backgroundColor: selectedColor, borderColor: selectedColor }]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${label} (${countByValue[value]})`}
          >
            <Icon size={14} color={isSelected ? colors.surface : colors.textSecondary} />
            <Text style={[styles.count, isSelected && styles.countSelected]}>{countByValue[value]}</Text>
            {visibleVoters.length > 0 && (
              <View style={styles.avatarsRow}>
                {visibleVoters.map((vote, index) => {
                  const member = members[vote.uid];
                  if (!member) return null;
                  return <MemberAvatar key={vote.uid} member={member} size={13} overlap={index > 0} />;
                })}
                {overflow > 0 && <Text style={[styles.overflowText, isSelected && styles.countSelected]}>+{overflow}</Text>}
              </View>
            )}
          </Tappable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingVertical: 5,
    paddingHorizontal: 8,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  count: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  countSelected: { color: colors.surface },
  avatarsRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 2 },
  overflowText: { ...typography.caption, fontSize: 12, color: colors.textSecondary, marginLeft: 3 },
});
