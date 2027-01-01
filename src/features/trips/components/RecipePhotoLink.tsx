import { ImageIcon, X, ZoomIn, ZoomOut } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Tappable from '../../../components/Tappable';
import { colors, spacing, typography } from '../../../theme';

interface RecipePhotoLinkProps {
  // Photo enregistrée, ou encore sur le téléphone (repas en cours de création).
  uri: string;
}

const ZOOMED = 2.5;

// « Photo de la recette » : ouvre la photo en plein écran, pour relire les
// étapes en cuisinant. Agrandie, elle se fait défiler dans les deux sens.
export default function RecipePhotoLink({ uri }: RecipePhotoLinkProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [isOpen, setIsOpen] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  // Hauteur / largeur de la photo, connue une fois chargée.
  const [ratio, setRatio] = useState(4 / 3);
  const photoWidth = isZoomed ? width * ZOOMED : width;

  function open() {
    setIsZoomed(false);
    setHasFailed(false);
    Image.getSize(
      uri,
      (w, h) => {
        if (w > 0 && h > 0) setRatio(h / w);
      },
      // Dimensions inconnues : la photo s'affiche quand même, au format 4/3.
      () => undefined
    );
    setIsOpen(true);
  }

  return (
    <>
      <Tappable onPress={open} style={styles.link} accessibilityRole="button" hitSlop={6}>
        <ImageIcon size={14} color={colors.primary} />
        <Text style={styles.linkText}>{t('meals.recipePhoto.open')}</Text>
      </Tappable>
      <Modal visible={isOpen} animationType="fade" onRequestClose={() => setIsOpen(false)}>
        <View style={[styles.viewer, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
          <View style={styles.header}>
            <Tappable
              onPress={() => setIsZoomed((current) => !current)}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel={isZoomed ? t('meals.recipePhoto.zoomOut') : t('meals.recipePhoto.zoomIn')}
            >
              {isZoomed ? <ZoomOut size={24} color={colors.textPrimary} /> : <ZoomIn size={24} color={colors.textPrimary} />}
            </Tappable>
            <Tappable
              onPress={() => setIsOpen(false)}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel={t('common.close')}
            >
              <X size={24} color={colors.textPrimary} />
            </Tappable>
          </View>
          {hasFailed ? (
            <Text style={styles.error}>{t('meals.recipePhoto.loadError')}</Text>
          ) : (
            <ScrollView contentContainerStyle={{ minHeight: height - insets.top - insets.bottom - 56, justifyContent: 'center' }}>
              <ScrollView horizontal>
                <Image
                  source={{ uri }}
                  style={{ width: photoWidth, height: photoWidth * ratio }}
                  resizeMode="contain"
                  onError={() => setHasFailed(true)}
                  accessibilityLabel={t('meals.recipePhoto.open')}
                />
              </ScrollView>
            </ScrollView>
          )}
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  linkText: { ...typography.caption, color: colors.primary, fontWeight: '700' },
  viewer: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xs, height: 56, paddingHorizontal: spacing.sm },
  headerButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  error: { ...typography.body, color: colors.textSecondary, textAlign: 'center', padding: spacing.lg },
});
