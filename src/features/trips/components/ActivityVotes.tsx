import { Meh, ThumbsDown, ThumbsUp } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { subscribeToVotes } from '../../../repositories/activityRepository';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Activity, Vote, VoteValue } from '../../../types/activity';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';
import VotersListModal from './VotersListModal';

interface ActivityVotesProps {
  tripId: string;
  activity: Activity;
  members: Record<string, Member>;
  currentUid: string;
  onVote: (activityId: string, value: VoteValue) => void;
}

interface VoteOption {
  value: VoteValue;
  Icon: typeof ThumbsUp;
  // Chaque option a sa propre couleur "sélectionné" (positif/neutre/négatif)
  // plutôt qu'une seule couleur d'accent — ça encode le sens du vote dans la
  // couleur, pas seulement dans le texte.
  selectedColor: string;
}

const MAX_VISIBLE_VOTERS = 2;

// Icônes compactes plutôt que 3 pills texte pleine largeur : un seul rang
// icône+compteur+avatars par option, groupées à gauche du pied de carte
// (le bouton Planifier et la suppression occupent la droite, voir
// ActivityCard) — beaucoup plus discret que la version précédente.
export default function ActivityVotes({ tripId, activity, members, currentUid, onVote }: ActivityVotesProps) {
  const { t } = useTranslation();
  const [votes, setVotes] = useState<Vote[]>([]);
  const [votersModalValue, setVotersModalValue] = useState<VoteValue | null>(null);
  // Pressable déclenche onPress ET onLongPress au relâchement d'un appui
  // long — ce flag évite qu'un appui long ouvre la liste des votants ET
  // enregistre un vote au même geste.
  const longPressFiredRef = useRef(false);

  useEffect(() => {
    const unsubscribe = subscribeToVotes(tripId, activity.id, setVotes);
    return unsubscribe;
  }, [tripId, activity.id]);

  const myVote = votes.find((vote) => vote.uid === currentUid)?.value ?? null;

  const options: VoteOption[] = [
    { value: 'yes', Icon: ThumbsUp, selectedColor: colors.primary },
    // Visage neutre plutôt qu'un « ? », confondu avec le bouton d'aide
    // de l'en-tête (tests par agents, U-9).
    { value: 'maybe', Icon: Meh, selectedColor: colors.textPrimary },
    { value: 'no', Icon: ThumbsDown, selectedColor: colors.danger },
  ];

  const countByValue: Record<VoteValue, number> = {
    yes: activity.yesCount,
    no: activity.noCount,
    maybe: activity.maybeCount,
  };

  return (
    <View style={styles.row}>
      {options.map(({ value, Icon, selectedColor }) => {
        const isSelected = myVote === value;
        const voters = votes.filter((vote) => vote.value === value);
        const visibleVoters = voters.slice(0, MAX_VISIBLE_VOTERS);
        const overflow = voters.length - visibleVoters.length;
        const label = t(`activities.vote${value === 'yes' ? 'Yes' : value === 'no' ? 'No' : 'Maybe'}`);

        return (
          <Tappable
            key={value}
            onPress={() => {
              if (longPressFiredRef.current) {
                longPressFiredRef.current = false;
                return;
              }
              onVote(activity.id, value);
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

      <VotersListModal
        visible={votersModalValue !== null}
        initialTab={votersModalValue ?? 'yes'}
        tabs={options.map(({ value }) => ({
          value,
          label: t(`activities.vote${value === 'yes' ? 'Yes' : value === 'no' ? 'No' : 'Maybe'}`),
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
  avatarsRow: { flexDirection: 'row', alignItems: 'center', marginLeft: 2 },
  overflowText: { ...typography.caption, fontSize: 12, color: colors.textSecondary, marginLeft: 3 },
});
