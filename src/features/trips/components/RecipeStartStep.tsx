import * as ImagePicker from 'expo-image-picker';
import { Camera, ChevronRight, ImageIcon, Sparkles } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { colors, radii, spacing, typography } from '../../../theme';
import type { LocalRecipePhoto, MealCourseId } from '../../../types/meal';
import QuantityChoiceSheet from './QuantityChoiceSheet';
import { ProposalPanel } from './RecipeLinkSection';
import type { RecipeImageType } from '../../../services/firebase/functionsService';
import { clampServings, isSingleUrl, normalizeRecipeUrl, useRecipeReader, type RecipeImportSelection } from './useRecipeReader';

// Limite de la fonction (5 Mo d'image une fois décodée).
const MAX_PHOTO_BASE64 = 6_900_000;
const PHOTO_TYPES: RecipeImageType[] = ['image/jpeg', 'image/png', 'image/webp'];

type PhotoProblem = 'permission' | 'tooBig' | 'unreadable' | null;

interface RecipeStartStepProps {
  currentTitle: string;
  currentCourse: MealCourseId;
  // Ingrédients déjà saisis à l'étape 2 (retour à l'étape 1) : signalés
  // « Déjà dans ce repas » et décochés.
  mealIngredientNames: string[];
  existingIngredientNames: string[];
  existingIngredientDishes: Record<string, string>;
  // Couverts du repas : nombre de personnes proposé si la recette n'en dit rien.
  defaultServings: number;
  // Personnes attendues au repas (présents au créneau, sinon tout le groupe).
  groupPeople: number;
  // Recette validée (url = lien lu, photo = photo lue, sinon null) → étape 2.
  onApply: (selection: RecipeImportSelection, url: string | null, photo: LocalRecipePhoto | null) => void;
  // « Pas de recette ? » → étape 2 directement.
  onSkip: () => void;
}

// Étape 1 de la création d'un repas : une seule zone où coller un lien ou
// le texte de la recette, puis la page « Recette trouvée » où l'on coche ce
// qu'on garde avant de passer à l'étape 2 (le formulaire).
export default function RecipeStartStep({
  currentTitle,
  currentCourse,
  mealIngredientNames,
  existingIngredientNames,
  existingIngredientDishes,
  defaultServings,
  groupPeople,
  onApply,
  onSkip,
}: RecipeStartStepProps) {
  const { t, i18n } = useTranslation();
  const [source, setSource] = useState('');
  // Lien effectivement lu (pour le garder comme « Lien recette » du repas).
  const [readSourceUrl, setReadSourceUrl] = useState<string | null>(null);
  // Photo effectivement lue, gardée avec le repas.
  const [readPhotoFile, setReadPhotoFile] = useState<LocalRecipePhoto | null>(null);
  // Dernière lecture lancée : le message d'erreur dépend de la source.
  const [lastKind, setLastKind] = useState<'link' | 'photo'>('link');
  const [photoProblem, setPhotoProblem] = useState<PhotoProblem>(null);
  const { status, setStatus, readUrl, readText, readPhoto, updateProposal, apply, selectedCount, pendingChoice, cancelChoice } =
    useRecipeReader({
    currentTitle,
    currentCourse,
    mealIngredientNames,
    existingIngredientNames,
    defaultServings,
    groupPeople,
    onApply: (selection) => onApply(selection, readSourceUrl, readPhotoFile),
  });

  const trimmed = source.trim();

  async function read() {
    if (!trimmed) return;
    setLastKind('link');
    setReadPhotoFile(null);
    setPhotoProblem(null);
    if (isSingleUrl(trimmed)) {
      setReadSourceUrl(normalizeRecipeUrl(trimmed));
      await readUrl(trimmed);
    } else {
      setReadSourceUrl(null);
      await readText(trimmed);
    }
  }

  async function pickPhoto(from: 'camera' | 'library') {
    setPhotoProblem(null);
    if (status.kind === 'error') setStatus({ kind: 'idle' });
    const permission =
      from === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoProblem('permission');
      return;
    }
    const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.5, base64: true };
    const picked =
      from === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    if (picked.canceled || !picked.assets?.[0]) return;
    const asset = picked.assets[0];
    // Sur le web, la photo peut arriver en « data:image/…;base64,… ».
    const dataUrl = /^data:([^;]+);base64,(.*)$/s.exec(asset.base64 ?? '');
    const data = dataUrl ? dataUrl[2] : asset.base64 ?? '';
    const type = (dataUrl ? dataUrl[1] : asset.mimeType) ?? '';
    if (!data) {
      setPhotoProblem('unreadable');
      return;
    }
    if (data.length > MAX_PHOTO_BASE64) {
      setPhotoProblem('tooBig');
      return;
    }
    setLastKind('photo');
    setReadSourceUrl(null);
    const contentType = PHOTO_TYPES.includes(type as RecipeImageType) ? (type as RecipeImageType) : 'image/jpeg';
    setReadPhotoFile({ uri: asset.uri, contentType });
    await readPhoto(data, contentType);
  }

  if (status.kind === 'proposal') {
    return (
      <View>
        <Text style={styles.foundTitle}>{t('meals.start.foundTitle')}</Text>
        <ProposalPanel
          status={status}
          locale={i18n.language}
          selectedCount={selectedCount}
          existingIngredientDishes={existingIngredientDishes}
          onToggleTitle={() => updateProposal((s) => ({ ...s, useTitle: !s.useTitle }))}
          onChangeServings={(value) => updateProposal((s) => ({ ...s, servingsValue: clampServings(value) }))}
          onToggleCourse={() => updateProposal((s) => ({ ...s, useCourse: !s.useCourse }))}
          onToggleLine={(index) =>
            updateProposal((s) => ({
              ...s,
              lines: s.lines.map((line, i) => (i === index ? { ...line, selected: !line.selected } : line)),
            }))
          }
          onToggleLinked={(index) =>
            updateProposal((s) => ({
              ...s,
              lines: s.lines.map((line, i) => (i === index ? { ...line, linked: !line.linked } : line)),
            }))
          }
          onApply={() => apply()}
          onIgnore={() => setStatus({ kind: 'idle' })}
          applyLabel={
            selectedCount > 0 ? t('meals.start.continueWith', { count: selectedCount }) : t('meals.start.continue')
          }
          ignoreLabel={status.fromPhoto ? t('meals.start.editPhoto') : t('meals.start.editSource')}
          alwaysShowApply
        />
        <QuantityChoiceSheet
          pending={pendingChoice}
          groupPeople={groupPeople}
          onChoose={apply}
          onCancel={cancelChoice}
        />
      </View>
    );
  }

  const isLoading = status.kind === 'loading';

  return (
    <View>
      <TextField
        label={t('meals.start.question')}
        labelTone="section"
        placeholder={t('meals.start.placeholder')}
        value={source}
        onChangeText={(value) => {
          setSource(value);
          if (status.kind === 'error') setStatus({ kind: 'idle' });
        }}
        multiline
        numberOfLines={7}
        minInputHeight={150}
        autoCapitalize="none"
      />

      <Pressable
        onPress={() => void read()}
        disabled={!trimmed || isLoading}
        style={({ pressed }) => [
          styles.readButton,
          (!trimmed || isLoading) && styles.readButtonDisabled,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityState={{ disabled: !trimmed || isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator size="small" color={colors.surface} />
        ) : (
          <Sparkles size={16} color={colors.surface} />
        )}
        <Text style={styles.readButtonText}>{isLoading ? t('meals.recipe.reading') : t('meals.start.read')}</Text>
      </Pressable>

      <View style={styles.photoRow}>
        <Tappable
          onPress={() => void pickPhoto('camera')}
          style={styles.photoButton}
          accessibilityRole="button"
          disabled={isLoading}
        >
          <Camera size={18} color={colors.primary} />
          <Text style={styles.photoButtonText}>{t('meals.start.takePhoto')}</Text>
        </Tappable>
        <Tappable
          onPress={() => void pickPhoto('library')}
          style={styles.photoButton}
          accessibilityRole="button"
          disabled={isLoading}
        >
          <ImageIcon size={18} color={colors.primary} />
          <Text style={styles.photoButtonText}>{t('meals.start.choosePhoto')}</Text>
        </Tappable>
      </View>
      <Text style={styles.photoHint}>{t('meals.start.photoHint')}</Text>

      {(status.kind === 'error' || photoProblem) && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>
            {photoProblem === 'permission'
              ? t('meals.start.photoPermission')
              : photoProblem === 'tooBig'
                ? t('meals.start.photoTooBig')
                : photoProblem === 'unreadable' || lastKind === 'photo'
                  ? t('meals.start.photoError')
                  : t('meals.recipe.error')}
          </Text>
        </View>
      )}

      <Tappable
        onPress={onSkip}
        style={styles.skipCard}
        accessibilityRole="button"
        disabled={isLoading}
        accessibilityLabel={`${t('meals.start.noRecipeTitle')} ${t('meals.start.noRecipeBody')}`}
      >
        <View style={styles.skipTexts}>
          <Text style={styles.skipTitle}>{t('meals.start.noRecipeTitle')}</Text>
          <Text style={styles.skipBody}>{t('meals.start.noRecipeBody')}</Text>
        </View>
        <ChevronRight size={22} color={colors.primary} />
      </Tappable>
    </View>
  );
}

const styles = StyleSheet.create({
  foundTitle: { ...typography.h2, color: colors.textPrimary, marginBottom: spacing.xs },
  readButton: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    marginTop: spacing.xs,
  },
  readButtonDisabled: { opacity: 0.45 },
  pressed: { opacity: 0.85 },
  readButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
  photoRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  photoButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: 48,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  photoButtonText: { ...typography.bodyMedium, color: colors.primary },
  photoHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.xs, textAlign: 'center' },
  errorBox: { borderRadius: radii.sm, padding: spacing.sm, marginTop: spacing.sm, backgroundColor: colors.dangerSoft },
  errorText: { ...typography.caption, color: colors.danger },
  skipCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.lg,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  skipTexts: { flex: 1 },
  skipTitle: { ...typography.bodyMedium, color: colors.textPrimary },
  skipBody: { ...typography.caption, color: colors.textSecondary, marginTop: 2 },
});
