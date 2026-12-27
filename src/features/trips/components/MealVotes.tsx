import { ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { subscribeToMealVotes } from '../../../repositories/mealRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Meal, MealVote, MealVoteValue } from '../../../types/meal';
import type { Member } from '../../../types/trip';
import VotersListModal from './VotersListModal';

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

// Même principe que ActivityVotes, mais à deux sens seulement (Oui/Non) —
// "Pourquoi pas" n'a pas de sens pour un repas. Le bouton montre seulement
// le nombre ; un appui long ouvre la liste de qui a voté quoi.
export default function MealVotes({ tripId, meal, members, currentUid, onVote }: MealVotesProps) {
  const { t } = useTranslation();
  const [votes, setVotes] = useState<MealVote[]>([]);
  const [votersModalValue, setVotersModalValue] = useState<MealVoteValue | null>(null);
  // Évite qu'un appui long ouvre la liste ET enregistre un vote au relâchement.
  const longPressFiredRef = useRef(false);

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
        const label = t(`meals.vote${value === 'yes' ? 'Yes' : 'No'}`);

        return (
          <Tappable
            key={value}
            // Chaque toucher repart de zéro : iOS et Android n'appellent pas
            // onPress après un appui long, et le drapeau resté levé avalait le
            // vote suivant.
            onPressIn={() => {
              longPressFiredRef.current = false;
            }}
            onPress={() => {
              if (longPressFiredRef.current) return;
              onVote(meal.id, value);
            }}
            onLongPress={() => {
              longPressFiredRef.current = true;
              setVotersModalValue(value);
            }}
            delayLongPress={400}
            style={[styles.button, isSelected && { backgroundColor: selectedColor, borderColor: selectedColor }]}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected }}
            accessibilityLabel={`${label} (${countByValue[value]})`}
          >
            <Icon size={14} color={isSelected ? colors.surface : colors.textSecondary} />
            <Text style={[styles.count, isSelected && styles.countSelected]}>{countByValue[value]}</Text>
          </Tappable>
        );
      })}

      <VotersListModal
        visible={votersModalValue !== null}
        initialTab={votersModalValue ?? 'yes'}
        tabs={options.map(({ value }) => ({
          value,
          label: t(`meals.vote${value === 'yes' ? 'Yes' : 'No'}`),
          voters: votes
            .filter((vote) => vote.value === value)
            .map((vote) => members[vote.uid])
            .filter((member): member is Member => Boolean(member)),
        }))}
        onClose={() => setVotersModalValue(null)}
      />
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
});
