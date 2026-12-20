import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { ChevronRight, X } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { useAuth } from '../../../hooks/useAuth';
import type { AppStackParamList } from '../../../navigation/types';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../../theme';
import type { Member } from '../../../types/trip';
import { useCurrentTrip, useTripMembers } from '../TripContext';
import MemberAvatar from './MemberAvatar';

// Avatars montrés dans la rangée avant le compteur ; la liste complète est
// dans la feuille du bas.
const MAX_AVATARS = 4;

// Rangée « N participants » sous l'en-tête d'un Moment (demande d'Anaïs,
// maquette A validée le 2026-12-20) : on voit qui est inscrit depuis chacun
// des quatre onglets ; la toucher ouvre la liste complète.
export default function TripMembersRow({ tripId }: { tripId: string }) {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const { user } = useAuth();
  const trip = useCurrentTrip();
  const members = useTripMembers();
  const [isOpen, setIsOpen] = useState(false);

  // L'organisateur en tête, puis les autres par ordre d'arrivée.
  const sortedMembers = useMemo(() => {
    const organizerUid = trip?.createdBy;
    return [...members].sort((a, b) => {
      if (a.uid === organizerUid) return -1;
      if (b.uid === organizerUid) return 1;
      return a.joinedAt.getTime() - b.joinedAt.getTime();
    });
  }, [members, trip?.createdBy]);

  if (members.length === 0) return null;

  const countLabel = t('tripMembers.count', { count: members.length });

  function openInvite() {
    setIsOpen(false);
    navigation.navigate('Invite', { tripId });
  }

  return (
    <>
      <Tappable
        onPress={() => setIsOpen(true)}
        style={styles.row}
        accessibilityRole="button"
        accessibilityLabel={countLabel}
        accessibilityHint={t('tripMembers.openHint')}
      >
        <View style={styles.avatars}>
          {sortedMembers.slice(0, MAX_AVATARS).map((member, index) => (
            <MemberAvatar key={member.uid} member={member} size={24} overlap={index > 0} />
          ))}
        </View>
        <Text style={styles.count}>{countLabel}</Text>
        <ChevronRight size={14} color={colors.textSecondary} />
      </Tappable>

      <Modal visible={isOpen} animationType="slide" transparent onRequestClose={() => setIsOpen(false)}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.sheetHeader}>
              <Text style={styles.title} accessibilityRole="header">
                {t('tripMembers.title')} · {members.length}
              </Text>
              <Tappable
                onPress={() => setIsOpen(false)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('tripMembers.close')}
              >
                <X size={20} color={colors.textPrimary} />
              </Tappable>
            </View>

            <ScrollView style={styles.list}>
              {sortedMembers.map((member) => (
                <MemberLine
                  key={member.uid}
                  member={member}
                  isMe={member.uid === user?.uid}
                  isOrganizer={member.uid === trip?.createdBy}
                />
              ))}
            </ScrollView>

            <Tappable onPress={openInvite} style={styles.inviteButton} accessibilityRole="button">
              <Text style={styles.inviteText}>{t('tripMembers.invite')}</Text>
            </Tappable>
          </View>
        </View>
      </Modal>
    </>
  );
}

function MemberLine({ member, isMe, isOrganizer }: { member: Member; isMe: boolean; isOrganizer: boolean }) {
  const { t } = useTranslation();
  return (
    <View style={styles.memberRow}>
      <MemberAvatar member={member} size={36} />
      <View style={styles.memberText}>
        <Text style={styles.memberName} numberOfLines={1}>
          {isMe ? t('tripMembers.me', { name: member.displayName }) : member.displayName}
        </Text>
        {isOrganizer && <Text style={styles.memberRole}>{t('tripMembers.organizer')}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: spacing.sm,
  },
  avatars: { flexDirection: 'row', alignItems: 'center' },
  count: { ...typography.caption, color: colors.textSecondary },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '75%',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm },
  title: { ...typography.h2, color: colors.textPrimary },
  list: { flexGrow: 0, flexShrink: 1 },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  memberText: { flex: 1 },
  memberName: { ...typography.body, color: colors.textPrimary },
  memberRole: { ...typography.caption, color: colors.textSecondary },
  inviteButton: {
    marginTop: spacing.md,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  inviteText: { ...typography.body, color: colors.primary, fontWeight: '600' },
});
