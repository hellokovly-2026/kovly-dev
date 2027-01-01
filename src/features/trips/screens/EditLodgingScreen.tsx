import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ChevronLeft } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useFeedback } from '../../../components/FeedbackProvider';
import FormErrorBanner from '../../../components/FormErrorBanner';
import FormScrollView from '../../../components/FormScrollView';
import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { useAuth } from '../../../hooks/useAuth';
import { useLodging } from '../../../hooks/useLodging';
import { useUnsavedChangesGuard } from '../../../hooks/useUnsavedChangesGuard';
import type { AppStackParamList } from '../../../navigation/types';
import { saveLodging } from '../../../repositories/lodgingRepository';
import { uploadLodgingPhoto, type LocalPhoto } from '../../../services/firebase/storageService';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../../theme';
import { EMPTY_LODGING, type Lodging } from '../../../types/lodging';
import { lodgingChanges, normalizeListingUrl } from '../lodging';

type TextKey = Exclude<keyof Lodging, 'photoUrl'>;
type Fields = Record<TextKey, string>;
type ErrorKey = 'saveFailed' | 'photoPermission' | null;

function toFields({ photoUrl: _photoUrl, ...texts }: Lodging): Fields {
  return Object.fromEntries(Object.entries(texts).map(([key, value]) => [key, value ?? ''])) as Fields;
}

// Remplir ou corriger le logement : tout participant, aucun champ obligatoire.
export default function EditLodgingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList, 'EditLodging'>>();
  const { tripId, openAfterSave } = useRoute<RouteProp<AppStackParamList, 'EditLodging'>>().params;
  const { user } = useAuth();
  const { showToast } = useFeedback();
  const { status, lodging } = useLodging(tripId);

  // Fiche telle qu'elle était à l'ouverture : ce qu'un autre participant
  // change pendant la saisie ne remplace pas ce qu'on est en train d'écrire.
  const [initial, setInitial] = useState<Lodging | null>(null);
  const [fields, setFields] = useState<Fields>(toFields(EMPTY_LODGING));
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [newPhoto, setNewPhoto] = useState<LocalPhoto | null>(null);
  const [isLinkInvalid, setIsLinkInvalid] = useState(false);
  const [errorKey, setErrorKey] = useState<ErrorKey>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (initial || status !== 'ready') return;
    const start = lodging ?? EMPTY_LODGING;
    setInitial(start);
    setFields(toFields(start));
    setPhotoUrl(start.photoUrl);
  }, [initial, status, lodging]);

  const isDirty =
    !!initial &&
    (!!newPhoto ||
      photoUrl !== initial.photoUrl ||
      (Object.keys(fields) as TextKey[]).some((key) => fields[key].trim() !== (initial[key] ?? '')));

  const { allowLeave } = useUnsavedChangesGuard({ isDirty, onSave: () => handleSave() });

  function setField(key: TextKey) {
    return (value: string) => {
      setFields((current) => ({ ...current, [key]: value }));
      if (key === 'listingUrl') setIsLinkInvalid(false);
    };
  }

  async function pickPhoto() {
    setErrorKey(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setErrorKey('photoPermission');
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    const asset = picked.canceled ? null : picked.assets[0];
    if (asset) setNewPhoto({ uri: asset.uri, contentType: asset.mimeType ?? 'image/jpeg' });
  }

  function removePhoto() {
    setNewPhoto(null);
    setPhotoUrl(null);
  }

  async function handleSave() {
    if (!initial || !user || isSaving) return;
    const link = fields.listingUrl.trim();
    const listingUrl = link ? normalizeListingUrl(link) : null;
    if (link && !listingUrl) {
      setIsLinkInvalid(true);
      return;
    }
    setErrorKey(null);
    setIsSaving(true);

    let savedPhotoUrl = photoUrl;
    let isPhotoLost = false;
    if (newPhoto) {
      try {
        savedPhotoUrl = await uploadLodgingPhoto(user.uid, newPhoto);
      } catch {
        // L'adresse et le code comptent plus que la photo : on garde le reste.
        isPhotoLost = true;
      }
    }

    const next: Lodging = {
      photoUrl: savedPhotoUrl,
      listingUrl,
      address: fields.address.trim() || null,
      checkIn: fields.checkIn.trim() || null,
      checkOut: fields.checkOut.trim() || null,
      wifiName: fields.wifiName.trim() || null,
      wifiCode: fields.wifiCode.trim() || null,
      arrivalNotes: fields.arrivalNotes.trim() || null,
    };
    const changes = lodgingChanges(initial, next);
    try {
      if (Object.keys(changes).length > 0) await saveLodging(tripId, user.uid, changes);
    } catch {
      setErrorKey('saveFailed');
      setIsSaving(false);
      return;
    }
    if (isPhotoLost && Object.keys(changes).length === 0) {
      setErrorKey('saveFailed');
      setIsSaving(false);
      return;
    }
    allowLeave();
    if (openAfterSave) navigation.replace('Lodging', { tripId });
    else navigation.goBack();
    showToast(t(isPhotoLost ? 'toast.lodgingSavedWithoutPhoto' : 'toast.lodgingSaved'));
  }

  const shownPhoto = newPhoto?.uri ?? photoUrl;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <Tappable
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <ChevronLeft size={22} color={colors.textPrimary} />
        </Tappable>
        <Text style={styles.headerTitle} accessibilityRole="header">
          {t(openAfterSave ? 'lodging.add' : 'lodging.editTitle')}
        </Text>
        <View style={styles.backButton} />
      </View>

      {status === 'error' && !initial ? (
        <Text style={styles.message}>{t('lodging.loadError')}</Text>
      ) : !initial ? (
        <ActivityIndicator style={styles.loader} color={colors.primary} />
      ) : (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FormScrollView contentContainerStyle={styles.scrollContent}>
            {errorKey && <FormErrorBanner message={t(`lodging.errors.${errorKey}`)} />}

            {shownPhoto && (
              <Image source={{ uri: shownPhoto }} style={styles.photo} resizeMode="cover" accessibilityLabel={t('lodging.photo')} />
            )}
            <View style={styles.photoActions}>
              <Tappable onPress={() => void pickPhoto()} style={styles.photoButton} accessibilityRole="button">
                <Camera size={18} color={colors.primary} />
                <Text style={styles.photoButtonText}>{t(shownPhoto ? 'lodging.changePhoto' : 'lodging.addPhoto')}</Text>
              </Tappable>
              {shownPhoto && (
                <Tappable onPress={removePhoto} style={styles.photoButton} accessibilityRole="button">
                  <Text style={styles.photoButtonText}>{t('lodging.removePhoto')}</Text>
                </Tappable>
              )}
            </View>

            <TextField
              label={t('lodging.listingUrl')}
              labelTone="section"
              placeholder={t('lodging.placeholders.listingUrl')}
              value={fields.listingUrl}
              onChangeText={setField('listingUrl')}
              keyboardType="url"
              autoCapitalize="none"
              autoCorrect={false}
              errorText={isLinkInvalid ? t('lodging.errors.invalidLink') : undefined}
            />
            <TextField
              label={t('lodging.address')}
              labelTone="section"
              placeholder={t('lodging.placeholders.address')}
              value={fields.address}
              onChangeText={setField('address')}
              maxLength={300}
            />
            <View style={styles.columns}>
              <View style={styles.flex}>
                <TextField
                  label={t('lodging.checkIn')}
                  labelTone="section"
                  placeholder={t('lodging.placeholders.checkIn')}
                  value={fields.checkIn}
                  onChangeText={setField('checkIn')}
                  maxLength={100}
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label={t('lodging.checkOut')}
                  labelTone="section"
                  placeholder={t('lodging.placeholders.checkOut')}
                  value={fields.checkOut}
                  onChangeText={setField('checkOut')}
                  maxLength={100}
                />
              </View>
            </View>
            <View style={styles.columns}>
              <View style={styles.flex}>
                <TextField
                  label={t('lodging.wifiName')}
                  labelTone="section"
                  placeholder={t('lodging.placeholders.wifiName')}
                  value={fields.wifiName}
                  onChangeText={setField('wifiName')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={100}
                />
              </View>
              <View style={styles.flex}>
                <TextField
                  label={t('lodging.wifiCode')}
                  labelTone="section"
                  placeholder={t('lodging.placeholders.wifiCode')}
                  value={fields.wifiCode}
                  onChangeText={setField('wifiCode')}
                  autoCapitalize="none"
                  autoCorrect={false}
                  maxLength={100}
                />
              </View>
            </View>
            <TextField
              label={t('lodging.arrivalNotes')}
              labelTone="section"
              placeholder={t('lodging.placeholders.arrivalNotes')}
              value={fields.arrivalNotes}
              onChangeText={setField('arrivalNotes')}
              multiline
              minInputHeight={110}
              maxLength={4000}
            />
          </FormScrollView>

          <View style={styles.footer}>
            <Pressable
              onPress={() => void handleSave()}
              disabled={!isDirty || isSaving}
              style={({ pressed }) => [
                styles.primaryButton,
                (pressed || isSaving) && styles.pressed,
                !isDirty && styles.disabled,
              ]}
              accessibilityRole="button"
              accessibilityState={{ disabled: !isDirty || isSaving }}
            >
              <Text style={styles.primaryButtonText}>{isSaving ? t('editTrip.saving') : t('common.save')}</Text>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.sm },
  backButton: { width: TOUCH_TARGET, height: TOUCH_TARGET, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { ...typography.h2, color: colors.textPrimary },
  loader: { marginTop: spacing.xl },
  message: { ...typography.body, color: colors.textSecondary, textAlign: 'center', padding: spacing.lg },
  scrollContent: { padding: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xl },
  photo: { width: '100%', aspectRatio: 16 / 9, borderRadius: radii.md, backgroundColor: colors.surfaceMuted },
  photoActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs, marginBottom: spacing.md },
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
  columns: { flexDirection: 'row', gap: spacing.sm },
  footer: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  primaryButton: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderRadius: radii.full,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  primaryButtonText: { ...typography.bodyMedium, color: colors.surface, fontSize: 16 },
});
