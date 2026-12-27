import { ChevronLeft, Trash2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-aware-scroll-view';
import { SafeAreaView } from 'react-native-safe-area-context';

import RequiredLegend from '../../../components/RequiredLegend';
import Tappable from '../../../components/Tappable';
import FormErrorBanner from '../../../components/FormErrorBanner';
import TextField from '../../../components/TextField';
import { useHideTabBar } from '../../../navigation/tabBarSpace';
import { colors, radii, sectionLabelStyle, spacing, typography } from '../../../theme';
import {
  ACTIVITY_CATEGORIES,
  type Activity,
  type ActivityCategoryId,
  type ActivityMomentId,
  type CreateActivityInput,
  type VoteValue,
  momentForSlot,
  planPartForMoment,
} from '../../../types/activity';
import type { Member } from '../../../types/trip';
import { getTripDays } from '../utils';
import ActivityParticipants from './ActivityParticipants';
import ActivityVotes from './ActivityVotes';
import CategoryChipPicker from './CategoryChipPicker';
import MomentChipPicker from './MomentChipPicker';
import SlotFields from './SlotFields';
import DayPicker from './DayPicker';

interface ActivityFormProps {
  tripStartDate: Date;
  tripEndDate: Date;
  // Présent = édition d'une activité existante (préremplit le formulaire) ;
  // absent = proposition d'une nouvelle activité.
  initial?: Activity;
  onCancel: () => void;
  onSubmit: (input: CreateActivityInput) => Promise<void>;
  // Appelé à chaque changement de champ avec l'état courant du formulaire et
  // s'il diffère de `initial` — permet au parent (ActivityDetailScreen)
  // d'intercepter une sortie d'écran sans enregistrement.
  onDirtyChange?: (isDirty: boolean, values: CreateActivityInput) => void;
  // Optionnels : présents seulement en édition (via ActivityDetailScreen),
  // pour afficher qui a voté quoi et forcer les participants directement sur
  // la fiche — jusqu'ici seule la carte dans la liste montrait les votes.
  tripId?: string;
  members?: Record<string, Member>;
  currentUid?: string;
  onVote?: (activityId: string, value: VoteValue) => void;
  onParticipantsChange?: (activityId: string, participants: string[]) => void;
  // Présent seulement en édition : suppression depuis la fiche plutôt que
  // depuis une poubelle sur chaque carte (revue UX, point 3).
  onDelete?: () => void;
}

// Créneau par défaut proposé dès qu'un jour est choisi sans qu'aucun
// créneau rapide n'ait encore été tapé (matches ACTIVITY_PLAN_PARTS "matin").
const DEFAULT_START_MINUTES = 9 * 60;
const DEFAULT_END_MINUTES = 12 * 60;

// Remplace tout l'écran le temps de la saisie (pas une modale en overlay) —
// reprend le principe de la référence vacances-copains, réutilisé aussi bien
// pour proposer une activité que pour en modifier une (via `initial`).
export default function ActivityForm({
  tripStartDate,
  tripEndDate,
  initial,
  onCancel,
  onSubmit,
  onDirtyChange,
  tripId,
  members,
  currentUid,
  onVote,
  onParticipantsChange,
  onDelete,
}: ActivityFormProps) {
  const { t, i18n } = useTranslation();
  useHideTabBar();
  const [name, setName] = useState(initial?.name ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [category, setCategory] = useState<ActivityCategoryId>(initial?.category ?? ACTIVITY_CATEGORIES[0].id);
  const [moment, setMoment] = useState<ActivityMomentId>(initial?.moment ?? 'any');
  const [slotDay, setSlotDay] = useState<string>(initial?.slot?.day ?? '');
  const [slotStartMinutes, setSlotStartMinutes] = useState(initial?.slot?.startMinutes ?? DEFAULT_START_MINUTES);
  const [slotEndMinutes, setSlotEndMinutes] = useState(initial?.slot?.endMinutes ?? DEFAULT_END_MINUTES);
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tripDays = useMemo(() => getTripDays(tripStartDate, tripEndDate), [tripStartDate, tripEndDate]);

  function buildInput(): CreateActivityInput {
    return {
      name: name.trim(),
      description: description.trim() || null,
      category,
      moment,
      slot: slotDay ? { day: slotDay, startMinutes: slotStartMinutes, endMinutes: slotEndMinutes } : null,
      comment: comment.trim() || null,
    };
  }

  useEffect(() => {
    if (!onDirtyChange) return;
    const isDirty =
      name.trim() !== (initial?.name ?? '') ||
      (description.trim() || null) !== (initial?.description ?? null) ||
      category !== (initial?.category ?? ACTIVITY_CATEGORIES[0].id) ||
      moment !== (initial?.moment ?? 'any') ||
      slotDay !== (initial?.slot?.day ?? '') ||
      (slotDay !== '' &&
        (slotStartMinutes !== (initial?.slot?.startMinutes ?? DEFAULT_START_MINUTES) ||
          slotEndMinutes !== (initial?.slot?.endMinutes ?? DEFAULT_END_MINUTES))) ||
      (comment.trim() || null) !== (initial?.comment ?? null);
    onDirtyChange(isDirty, buildInput());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, description, category, moment, slotDay, slotStartMinutes, slotEndMinutes, comment]);

  // Planifier directement reprend le créneau du moment privilégié déjà
  // choisi (Après-midi → 14h-17h) au lieu de le redemander.
  function handleSelectDay(dayKey: string) {
    if (dayKey && !slotDay) {
      const part = planPartForMoment(moment);
      if (part) {
        setSlotStartMinutes(part.startMinutes);
        setSlotEndMinutes(part.endMinutes);
      }
    }
    setSlotDay(dayKey);
  }

  // Et inversement : un créneau Matin/Après-midi/Soir/Journée entière met à
  // jour le moment privilégié, pour que la carte reste cohérente.
  function handleSlotChange(startMinutes: number, endMinutes: number) {
    setSlotStartMinutes(startMinutes);
    setSlotEndMinutes(endMinutes);
    const matchingMoment = momentForSlot(startMinutes, endMinutes);
    if (matchingMoment) setMoment(matchingMoment);
  }

  async function handleSubmit() {
    if (!name.trim()) {
      setErrorMessage(t('activities.errors.missingName'));
      return;
    }
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSubmit(buildInput());
    } catch {
      setErrorMessage(t('common.errorGeneric'));
      setIsSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <Tappable
        onPress={onCancel}
        style={styles.backButton}
        hitSlop={6}
        accessibilityRole="button"
        accessibilityLabel={t('common.back')}
      >
        <ChevronLeft size={20} color={colors.textPrimary} />
        <Text style={styles.backLabel}>{t('common.back')}</Text>
      </Tappable>

      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        enableOnAndroid
        extraScrollHeight={24}
        keyboardOpeningTime={0}>
          <Text style={styles.title}>
            {initial ? t('activities.editModalTitle') : t('activities.createModalTitle')}
          </Text>
          <RequiredLegend />

          {initial && tripId && members && currentUid && onVote && (
            <View style={styles.votesSection}>
              <Text style={styles.votesSectionLabel}>{t('activities.votesSectionLabel')}</Text>
              <ActivityVotes
                tripId={tripId}
                activity={initial}
                members={members}
                currentUid={currentUid}
                onVote={onVote}
              />
            </View>
          )}

          {initial && tripId && members && onParticipantsChange && (
            <ActivityParticipants
              tripId={tripId}
              activity={initial}
              members={Object.values(members)}
              onChange={(participants) => onParticipantsChange(initial.id, participants)}
            />
          )}

          {errorMessage && <FormErrorBanner message={errorMessage} />}

          <TextField
            label={t('activities.nameLabel')}
            labelTone="section"
            required
            requiredLabel={t('common.required')}
            placeholder={t('activities.namePlaceholder')}
            value={name}
            onChangeText={setName}
          />

          <CategoryChipPicker label={t('activities.categoryLabel')} value={category} onChange={setCategory} />

          <View style={styles.slotSection}>
            <Text style={styles.slotLabel}>{t('activities.slotLabel')}</Text>
            <DayPicker
              days={tripDays}
              selectedDay={slotDay}
              onSelectDay={handleSelectDay}
              locale={i18n.language}
              unplannedLabel={t('activities.slotUnplanned')}
            />

            {slotDay && (
              <SlotFields
                startMinutes={slotStartMinutes}
                endMinutes={slotEndMinutes}
                onStartChange={(start) => handleSlotChange(start, slotEndMinutes)}
                onEndChange={(end) => handleSlotChange(slotStartMinutes, end)}
                onPartChange={handleSlotChange}
              />
            )}
          </View>

          {/* « Quand ? » (le moment souhaité) ne sert qu'avant la
              planification : une fois un créneau choisi, il faisait doublon
              avec lui (tests par agents, U-8). Placé sous le créneau pour que
              l'écran ne saute pas ; la valeur reste enregistrée. */}
          {!slotDay && (
            <MomentChipPicker
              label={t('activities.momentLabel')}
              hint={t('activities.momentHint')}
              value={moment}
              onChange={setMoment}
            />
          )}

          <TextField
            label={t('activities.descriptionLabel')}
            labelTone="section"
            placeholder={t('activities.descriptionPlaceholder')}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={3}
          />

          <TextField
            label={t('activities.commentLabel')}
            labelTone="section"
            placeholder={t('activities.commentPlaceholder')}
            value={comment}
            onChangeText={setComment}
            multiline
            numberOfLines={2}
          />

          <Pressable
            onPress={() => void handleSubmit()}
            disabled={isSubmitting}
            style={({ pressed }) => [styles.submitButton, (pressed || isSubmitting) && styles.submitButtonPressed]}
            accessibilityRole="button"
          >
            <Text style={styles.submitButtonText}>
              {isSubmitting
                ? initial
                  ? t('activities.saveLoading')
                  : t('activities.submitLoading')
                : initial
                  ? t('activities.saveButton')
                  : t('activities.submitButton')}
            </Text>
          </Pressable>

          {onDelete && (
            <Tappable onPress={onDelete} style={styles.deleteButton} accessibilityRole="button">
              <Trash2 size={16} color={colors.danger} />
              <Text style={styles.deleteButtonText}>{t('activities.deleteActivity')}</Text>
            </Tappable>
          )}
      </KeyboardAwareScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  backButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, marginLeft: spacing.sm },
  backLabel: { ...typography.bodyMedium, color: colors.textPrimary },
  scrollContent: { padding: spacing.lg, paddingBottom: spacing.xl },
  title: { ...typography.h1, color: colors.textPrimary, marginBottom: spacing.xs },
  votesSection: {
    marginBottom: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  votesSectionLabel: { ...typography.caption, color: colors.textSecondary, marginBottom: spacing.xs },
  slotSection: { marginBottom: spacing.md },
  slotLabel: { ...sectionLabelStyle, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm },
  chip: {
    minHeight: 36,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { ...typography.caption, color: colors.textPrimary, fontWeight: '600' },
  chipTextSelected: { color: colors.surface },
  submitButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.sm,
  },
  submitButtonPressed: { opacity: 0.85 },
  submitButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 44,
    marginTop: spacing.sm,
  },
  deleteButtonText: { ...typography.bodyMedium, color: colors.danger },
});
