import { Send, X } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import { useKeyboardSpace } from '../../../hooks/useKeyboardSpace';
import { addMealComment, deleteMealComment, updateMealComment } from '../../../repositories/mealCommentRepository';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../../theme';
import type { Meal } from '../../../types/meal';
import { MAX_COMMENT_LENGTH, type MealComment } from '../../../types/mealComment';
import type { Member } from '../../../types/trip';
import { commentAge } from '../mealComments';
import MemberAvatar from './MemberAvatar';

interface MealCommentsSheetProps {
  tripId: string;
  // null : fenêtre fermée.
  meal: Meal | null;
  comments: MealComment[];
  members: Record<string, Member>;
  currentUid: string;
  currentName: string;
  onClose: () => void;
}

type ErrorKey = 'empty' | 'sendFailed' | 'deleteFailed' | null;

// Discussion sur un plat (maquette validée le 2027-01-01) : chacun écrit en
// son nom, et ne modifie ou supprime que ses propres commentaires.
export default function MealCommentsSheet({
  tripId,
  meal,
  comments,
  members,
  currentUid,
  currentName,
  onClose,
}: MealCommentsSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const frameRef = useRef<View>(null);
  const listRef = useRef<ScrollView>(null);
  const keyboardSpace = useKeyboardSpace(frameRef, !!meal);

  const [text, setText] = useState('');
  const [editing, setEditing] = useState<MealComment | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorKey, setErrorKey] = useState<ErrorKey>(null);
  const mealId = meal?.id ?? null;

  useEffect(() => {
    setText('');
    setEditing(null);
    setDeletingId(null);
    setErrorKey(null);
  }, [mealId]);

  function startEditing(comment: MealComment) {
    setEditing(comment);
    setText(comment.text);
    setDeletingId(null);
    setErrorKey(null);
  }

  function stopEditing() {
    setEditing(null);
    setText('');
    setErrorKey(null);
  }

  async function send() {
    if (!mealId) return;
    const value = text.trim();
    if (!value) {
      setErrorKey('empty');
      return;
    }
    const edited = editing;
    // Le champ se vide tout de suite : sans réseau, Firestore affiche déjà le
    // commentaire et l'envoie au retour de la connexion.
    stopEditing();
    try {
      if (!edited) await addMealComment(tripId, { mealId, text: value, authorUid: currentUid, authorName: currentName });
      else if (edited.text !== value) await updateMealComment(tripId, edited.id, value);
    } catch {
      // Refusé : on rend le texte, et la modification reste une modification.
      setText(value);
      setEditing(edited);
      setErrorKey('sendFailed');
    }
  }

  async function remove(comment: MealComment) {
    setDeletingId(null);
    if (editing?.id === comment.id) stopEditing();
    try {
      await deleteMealComment(tripId, comment.id);
    } catch {
      setErrorKey('deleteFailed');
    }
  }

  return (
    <Modal visible={!!meal} animationType="slide" transparent onRequestClose={onClose}>
      <View ref={frameRef} collapsable={false} style={[styles.overlay, { paddingBottom: keyboardSpace }]}>
        <View style={[styles.sheet, { paddingBottom: spacing.sm + (keyboardSpace > 0 ? 0 : insets.bottom) }]}>
          <View style={styles.header}>
            <View style={styles.flex}>
              <Text style={styles.title} accessibilityRole="header">
                {t('meals.comments.title')}
              </Text>
              <Text style={styles.caption} numberOfLines={1}>
                {meal?.title}
              </Text>
            </View>
            <Tappable
              onPress={onClose}
              style={styles.closeButton}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <X size={20} color={colors.textPrimary} />
            </Tappable>
          </View>

          <ScrollView
            ref={listRef}
            style={styles.list}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (!editing && !deletingId) listRef.current?.scrollToEnd({ animated: false });
            }}
          >
            {comments.length === 0 && <Text style={styles.empty}>{t('meals.comments.empty')}</Text>}
            {comments.map((comment) => (
              <CommentRow
                key={comment.id}
                comment={comment}
                author={members[comment.authorUid]}
                isMine={comment.authorUid === currentUid}
                isDeleting={deletingId === comment.id}
                onEdit={() => startEditing(comment)}
                onAskDelete={() => setDeletingId(comment.id)}
                onCancelDelete={() => setDeletingId(null)}
                onDelete={() => void remove(comment)}
              />
            ))}
          </ScrollView>

          {editing && (
            <View style={styles.editingRow}>
              <Text style={styles.caption}>{t('meals.comments.editing')}</Text>
              <TextAction label={t('common.cancel')} onPress={stopEditing} />
            </View>
          )}
          <View style={styles.inputRow}>
            <TextInput
              style={styles.input}
              value={text}
              onChangeText={(value) => {
                setText(value);
                setErrorKey(null);
              }}
              placeholder={t('meals.comments.placeholder')}
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel={t('meals.comments.inputLabel')}
              multiline
              maxLength={MAX_COMMENT_LENGTH}
              textAlignVertical="top"
            />
            <Tappable
              onPress={() => void send()}
              keepKeyboard
              style={styles.sendButton}
              accessibilityRole="button"
              accessibilityLabel={t('meals.comments.send')}
            >
              <Send size={18} color={colors.surface} />
            </Tappable>
          </View>
          {errorKey && (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {t(`meals.comments.errors.${errorKey}`)}
            </Text>
          )}
        </View>
      </View>
    </Modal>
  );
}

interface CommentRowProps {
  comment: MealComment;
  author: Member | undefined;
  isMine: boolean;
  isDeleting: boolean;
  onEdit: () => void;
  onAskDelete: () => void;
  onCancelDelete: () => void;
  onDelete: () => void;
}

function CommentRow({ comment, author, isMine, isDeleting, onEdit, onAskDelete, onCancelDelete, onDelete }: CommentRowProps) {
  const { t, i18n } = useTranslation();
  const name = author?.displayName ?? comment.authorName;
  const age = commentAge(comment.createdAt, new Date());
  const when =
    age.kind === 'date'
      ? comment.createdAt.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' })
      : t(`meals.comments.age.${age.kind}`, 'count' in age ? { count: age.count } : undefined);

  return (
    <View style={styles.comment}>
      <MemberAvatar
        member={author ?? { displayName: name, color: '#3B6EA5', photoURL: null, initials: name.slice(0, 2).toUpperCase() }}
        size={32}
      />
      <View style={styles.flex}>
        <View style={styles.commentHeader}>
          <Text style={styles.author}>{isMine ? t('tripMembers.me', { name }) : name}</Text>
          <Text style={styles.caption}>{comment.editedAt ? `${when} · ${t('meals.comments.edited')}` : when}</Text>
        </View>
        <Text style={styles.text} selectable>
          {comment.text}
        </Text>
        {isMine && (
          <View style={styles.actions}>
            {isDeleting ? (
              <>
                <Text style={styles.caption}>{t('meals.comments.confirmDelete')}</Text>
                <TextAction label={t('meals.comments.yes')} onPress={onDelete} />
                <TextAction label={t('meals.comments.no')} onPress={onCancelDelete} />
              </>
            ) : (
              <>
                <TextAction label={t('meals.comments.edit')} onPress={onEdit} />
                <TextAction label={t('meals.comments.delete')} onPress={onAskDelete} />
              </>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

function TextAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tappable onPress={onPress} keepKeyboard style={styles.textAction} accessibilityRole="button">
      <Text style={styles.textActionText}>{label}</Text>
    </Tappable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    maxHeight: '85%',
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { ...typography.h2, color: colors.textPrimary },
  caption: { ...typography.caption, color: colors.textSecondary },
  closeButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'flex-end', justifyContent: 'center' },
  list: { flexGrow: 0, flexShrink: 1, marginTop: spacing.xs },
  empty: { ...typography.body, color: colors.textSecondary, textAlign: 'center', paddingVertical: spacing.lg },
  comment: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  commentHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 },
  author: { ...typography.bodyMedium, color: colors.textPrimary },
  text: { ...typography.body, color: colors.textPrimary },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  textAction: { minHeight: 32, justifyContent: 'center' },
  textActionText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  editingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.xs },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  input: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    minHeight: 46,
    maxHeight: 150,
    paddingHorizontal: spacing.md,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  error: { ...typography.caption, color: colors.danger, marginTop: spacing.xs },
});
