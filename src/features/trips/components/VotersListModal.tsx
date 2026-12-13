import { X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import { colors, radii, spacing, typography } from '../../../theme';
import type { Member } from '../../../types/trip';
import MemberAvatar from './MemberAvatar';

interface VoterTab {
  value: string;
  label: string;
  voters: Member[];
}

interface VotersListModalProps {
  visible: boolean;
  tabs: VoterTab[];
  // Onglet ouvert au premier affichage — celui sur lequel l'appui long a eu
  // lieu (voir ActivityVotes). L'utilisateur peut ensuite basculer entre les
  // onglets sans refermer la fenêtre, façon Facebook (qui a réagi ? -> Vu
  // par -> onglets J'aime/Grr/...).
  initialTab: string;
  onClose: () => void;
}

export default function VotersListModal({ visible, tabs, initialTab, onClose }: VotersListModalProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState(initialTab);

  useEffect(() => {
    if (visible) setActiveTab(initialTab);
  }, [visible, initialTab]);

  const current = tabs.find((tab) => tab.value === activeTab) ?? tabs[0];

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>{t('activities.votersModalTitle')}</Text>
            <Tappable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel={t('common.cancel')}>
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <View style={styles.tabRow}>
            {tabs.map((tab) => {
              const isSelected = tab.value === current?.value;
              return (
                <Tappable
                  key={tab.value}
                  onPress={() => setActiveTab(tab.value)}
                  style={[styles.tabButton, isSelected && styles.tabButtonSelected]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.tabText, isSelected && styles.tabTextSelected]}>
                    {tab.label} · {tab.voters.length}
                  </Text>
                </Tappable>
              );
            })}
          </View>

          {current && current.voters.length === 0 && (
            <Text style={styles.emptyText}>{t('activities.votersEmptyState')}</Text>
          )}

          {current?.voters.map((voter) => (
            <View key={voter.uid} style={styles.row}>
              <MemberAvatar member={voter} size={28} />
              <Text style={styles.rowText}>{voter.displayName}</Text>
            </View>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    padding: spacing.lg,
    paddingBottom: spacing.xl,
    maxHeight: '70%',
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.md },
  title: { ...typography.h2, color: colors.textPrimary },
  tabRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm },
  tabButton: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabButtonSelected: { backgroundColor: colors.textPrimary, borderColor: colors.textPrimary },
  tabText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  tabTextSelected: { color: colors.surface },
  emptyText: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.sm,
  },
  rowText: { ...typography.body, color: colors.textPrimary },
});
