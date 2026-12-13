import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import InfoSheet from '../../components/InfoSheet';
import { getPref, setPref } from '../../services/localPrefs';
import { LATEST_RELEASE_ID, RELEASES, type Release } from './releases';

const LAST_SEEN_KEY = 'whatsNew.lastSeen';

interface WhatsNewSheetProps {
  // Ouverture à la demande (menu d'aide de l'accueil) : montre toutes les
  // versions, pas seulement les non vues.
  showAll?: boolean;
  onClosed?: () => void;
}

// Nouveautés : s'ouvre une seule fois par version, à l'accueil, pour les
// personnes qui avaient déjà l'app avant cette version. Une première
// installation enregistre la version courante comme vue sans rien afficher
// (le tutoriel présente déjà l'app).
export default function WhatsNewSheet({ showAll = false, onClosed }: WhatsNewSheetProps) {
  const { t } = useTranslation();
  const [releases, setReleases] = useState<Release[]>(showAll ? RELEASES : []);

  useEffect(() => {
    if (showAll || !LATEST_RELEASE_ID) return;
    let active = true;
    void getPref(LAST_SEEN_KEY).then((lastSeen) => {
      if (!active) return;
      if (!lastSeen) {
        void setPref(LAST_SEEN_KEY, LATEST_RELEASE_ID!);
        return;
      }
      const seenIndex = RELEASES.findIndex((r) => r.id === lastSeen);
      const unseen = seenIndex === -1 ? RELEASES.slice(0, 1) : RELEASES.slice(0, seenIndex);
      setReleases(unseen);
    });
    return () => {
      active = false;
    };
  }, [showAll]);

  const close = () => {
    setReleases([]);
    if (LATEST_RELEASE_ID) void setPref(LAST_SEEN_KEY, LATEST_RELEASE_ID);
    onClosed?.();
  };

  const items = releases.flatMap((release) =>
    release.items.map(({ key, Icon, color, background }) => ({
      key: `${release.id}.${key}`,
      badge: (
        <View style={[styles.icon, { backgroundColor: background }]}>
          <Icon size={18} color={color} strokeWidth={1.9} />
        </View>
      ),
      title: t(`whatsNew.releases.${release.id.replace(/\./g, '_')}.${key}.title`),
      text: t(`whatsNew.releases.${release.id.replace(/\./g, '_')}.${key}.text`),
    })),
  );

  return (
    <InfoSheet
      visible={items.length > 0}
      eyebrow={releases.length === 1 ? t('whatsNew.version', { version: releases[0].id }) : undefined}
      title={t('whatsNew.title')}
      items={items}
      buttonLabel={t('whatsNew.ok')}
      onClose={close}
    />
  );
}

const styles = StyleSheet.create({
  icon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
});
