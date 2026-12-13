import * as ImagePicker from 'expo-image-picker';
import { Camera, X } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import RequiredLegend from '../../../components/RequiredLegend';
import Tappable from '../../../components/Tappable';
import TextField from '../../../components/TextField';
import { uploadAvatar } from '../../../services/firebase/storageService';
import { colors, radii, spacing, typography } from '../../../theme';
import type { MemberColor } from '../../../types/trip';
import { getInitials } from '../utils';
import ColorSwatchPicker from './ColorSwatchPicker';
import MemberAvatar from './MemberAvatar';

interface MemberProfileFieldsProps {
  uid: string;
  displayName: string;
  onDisplayNameChange: (value: string) => void;
  color: MemberColor;
  onColorChange: (value: MemberColor) => void;
  photoURL: string | null;
  onPhotoURLChange: (value: string | null) => void;
  // Clé d'erreur (createTrip.errors.<clé>) à afficher par l'écran parent.
  onError: (errorKey: string | null) => void;
}

// Profil du membre pour un voyage (surnom, couleur, photo) avec aperçu de
// l'avatar — partagé entre la création d'un voyage et le fait d'en
// rejoindre un. Le profil est propre à chaque voyage (décision produit).
export default function MemberProfileFields({
  uid,
  displayName,
  onDisplayNameChange,
  color,
  onColorChange,
  photoURL,
  onPhotoURLChange,
  onError,
}: MemberProfileFieldsProps) {
  const { t } = useTranslation();
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);

  async function handlePickPhoto() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      onError('photoPermissionDenied');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (result.canceled) return;

    onError(null);
    setIsUploadingPhoto(true);
    try {
      onPhotoURLChange(await uploadAvatar(uid, result.assets[0].uri));
    } catch {
      onError('photoUploadFailed');
    } finally {
      setIsUploadingPhoto(false);
    }
  }

  const previewMember = {
    displayName: displayName || t('createTrip.displayNamePlaceholder'),
    color,
    photoURL,
    initials: getInitials(displayName),
  };

  return (
    <View>
      <View style={styles.avatarPreview}>
        <View style={styles.avatarWrapper}>
          <MemberAvatar member={previewMember} size={72} />
          {isUploadingPhoto && (
            <View style={styles.avatarLoadingOverlay}>
              <ActivityIndicator color={colors.surface} size="small" />
            </View>
          )}
        </View>
        <Text style={styles.previewName}>{displayName || t('createTrip.displayNamePlaceholder')}</Text>
      </View>

      <RequiredLegend />
      <TextField
        label={t('createTrip.displayNameLabel')}
        labelTone="section"
        required
        requiredLabel={t('common.required')}
        placeholder={t('createTrip.displayNamePlaceholder')}
        value={displayName}
        onChangeText={onDisplayNameChange}
        returnKeyType="done"
      />

      <ColorSwatchPicker label={t('createTrip.colorLabel')} value={color} onChange={onColorChange} />

      <View style={styles.photoRow}>
        <Tappable
          onPress={() => void handlePickPhoto()}
          disabled={isUploadingPhoto}
          style={styles.photoButton}
          accessibilityRole="button"
          accessibilityLabel={photoURL ? t('createTrip.changePhoto') : t('createTrip.addPhoto')}
        >
          <Camera size={15} color={colors.textPrimary} />
          <Text style={styles.photoButtonText}>
            {photoURL ? t('createTrip.changePhoto') : t('createTrip.addPhoto')}
          </Text>
        </Tappable>
        {photoURL && (
          <Tappable
            onPress={() => onPhotoURLChange(null)}
            style={styles.photoClearButton}
            accessibilityRole="button"
            accessibilityLabel={t('createTrip.removePhoto')}
          >
            <X size={13} color={colors.danger} />
            <Text style={styles.photoClearText}>{t('createTrip.removePhoto')}</Text>
          </Tappable>
        )}
      </View>

      <Text style={styles.profileHint}>{t('createTrip.profileSubtitle')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatarPreview: { alignItems: 'center', marginBottom: spacing.md },
  avatarWrapper: { position: 'relative' },
  avatarLoadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radii.full,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewName: { ...typography.bodyMedium, color: colors.textPrimary, marginTop: spacing.xs },
  photoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  photoButtonText: { ...typography.caption, color: colors.textPrimary },
  photoClearButton: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, paddingHorizontal: spacing.xs },
  photoClearText: { ...typography.caption, color: colors.danger },
  profileHint: { ...typography.caption, color: colors.textSecondary, marginTop: spacing.sm },
});
