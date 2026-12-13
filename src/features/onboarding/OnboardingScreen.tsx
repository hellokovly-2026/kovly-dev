import { useNavigation } from '@react-navigation/native';
import { Gift, Link2, MountainSnow, Share2, ThumbsDown, ThumbsUp, TreePalm, type LucideIcon } from 'lucide-react-native';
import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Tappable from '../../components/Tappable';
import { setPref } from '../../services/localPrefs';
import { colors, radii, spacing, TOUCH_TARGET, typography } from '../../theme';
import type { ShoppingCategoryId } from '../../types/shopping';
import type { MemberColor } from '../../types/trip';
import MemberAvatar from '../trips/components/MemberAvatar';
import ShoppingCategoryIcon from '../trips/components/ShoppingCategoryIcon';

export const ONBOARDING_DONE_KEY = 'onboardingDone';

const PAGES = ['trips', 'votes', 'shopping', 'invite'] as const;
type PageId = (typeof PAGES)[number];

// Tutoriel façon "story" (choix validé le 2026-12-13) : une barre de
// progression, un titre, et en dessous un aperçu de l'interface réelle
// plutôt qu'une illustration. Affiché avant la première connexion, et
// revisible depuis le menu d'aide de l'accueil.
export default function OnboardingScreen() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { width } = useWindowDimensions();
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const isLast = index === PAGES.length - 1;

  const finish = () => {
    void setPref(ONBOARDING_DONE_KEY, '1');
    // Revu depuis l'accueil : on y retourne. Premier lancement : connexion.
    if (navigation.canGoBack()) navigation.goBack();
    else (navigation as unknown as { replace: (name: string) => void }).replace('Login');
  };

  const goTo = (next: number) => {
    setIndex(next);
    scrollRef.current?.scrollTo({ x: next * width, animated: true });
  };

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.top}>
        <View style={styles.bars} accessibilityRole="progressbar" accessibilityLabel={t('onboarding.progress', { current: index + 1, total: PAGES.length })}>
          {PAGES.map((page, i) => (
            <View key={page} style={[styles.bar, i <= index && styles.barOn]} />
          ))}
        </View>
        <View style={styles.skipRow}>
          {!isLast && (
            <Tappable onPress={finish} style={styles.skip} accessibilityRole="button" hitSlop={8}>
              <Text style={styles.skipText}>{t('onboarding.skip')}</Text>
            </Tappable>
          )}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScrollEnd}
        style={styles.pager}
      >
        {PAGES.map((page) => (
          <View key={page} style={[styles.page, { width }]}>
            <Text style={styles.title} accessibilityRole="header">
              {t(`onboarding.pages.${page}.title`)}
            </Text>
            <Text style={styles.text}>{t(`onboarding.pages.${page}.text`)}</Text>
            <View style={styles.preview} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
              <Preview page={page} />
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.footer}>
        <Tappable
          onPress={() => (isLast ? finish() : goTo(index + 1))}
          style={styles.button}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{isLast ? t('onboarding.start') : t('onboarding.next')}</Text>
        </Tappable>
      </View>
    </SafeAreaView>
  );
}

// Aperçus : de vrais morceaux d'interface (pastilles, icônes de rayon,
// avatars) avec des données d'exemple traduites.
function Preview({ page }: { page: PageId }) {
  const { t } = useTranslation();

  if (page === 'trips') {
    const icons: [LucideIcon, string, string][] = [
      [TreePalm, '#9A6410', '#FBEEDB'],
      [Gift, '#3B6EA5', '#E6F1FB'],
      [MountainSnow, '#1E8A73', '#E4F5EE'],
    ];
    return (
      <>
        {icons.map(([Icon, color, background], i) => (
          <Row key={i} icon={<Tile Icon={Icon} color={color} background={background} />} label={t(`onboarding.preview.trips.${i}.name`)}>
            <Pill color={color} background={background} text={t(`onboarding.preview.trips.${i}.dates`)} />
          </Row>
        ))}
      </>
    );
  }

  if (page === 'votes') {
    const votes: [number, boolean][] = [
      [5, true],
      [4, true],
      [2, false],
    ];
    return (
      <>
        {votes.map(([count, up], i) => (
          <Row key={i} label={t(`onboarding.preview.votes.${i}`)}>
            <View style={[styles.pill, { backgroundColor: up ? '#E4F5EE' : colors.dangerSoft }]}>
              {up ? <ThumbsUp size={13} color="#1E8A73" /> : <ThumbsDown size={13} color={colors.danger} />}
              <Text style={[styles.pillText, { color: up ? '#1E8A73' : colors.danger }]}>{count}</Text>
            </View>
          </Row>
        ))}
      </>
    );
  }

  if (page === 'shopping') {
    const aisles: [ShoppingCategoryId, string | null, MemberColor][] = [
      ['fruits_legumes', 'AN', '#C9A227'],
      ['poisson', 'LÉ', '#2FA69A'],
      ['epicerie', null, '#C9A227'],
    ];
    return (
      <>
        {aisles.map(([category, initials, color]) => (
          <Row key={category} icon={<ShoppingCategoryIcon category={category} size={30} />} label={t(`shopping.categories.${category}`)}>
            {initials ? (
              <MemberAvatar member={{ displayName: initials, initials, color, photoURL: null }} size={24} />
            ) : (
              <Pill color={colors.textSecondary} background={colors.surfaceMuted} text="0/3" />
            )}
          </Row>
        ))}
      </>
    );
  }

  return (
    <View style={styles.invite}>
      <Tile Icon={Link2} color={colors.primary} background={colors.primarySoft} />
      <Text style={styles.rowLabel}>{t('onboarding.preview.inviteLink')}</Text>
      <View style={styles.shareButton}>
        <Share2 size={15} color={colors.surface} />
        <Text style={styles.shareText}>{t('onboarding.preview.share')}</Text>
      </View>
    </View>
  );
}

function Row({ icon, label, children }: { icon?: ReactNode; label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      {icon}
      <Text style={styles.rowLabel} numberOfLines={1}>
        {label}
      </Text>
      {children}
    </View>
  );
}

function Tile({ Icon, color, background }: { Icon: LucideIcon; color: string; background: string }) {
  return (
    <View style={[styles.tile, { backgroundColor: background }]}>
      <Icon size={17} color={color} strokeWidth={1.9} />
    </View>
  );
}

function Pill({ text, color, background }: { text: string; color: string; background: string }) {
  return (
    <View style={[styles.pill, { backgroundColor: background }]}>
      <Text style={[styles.pillText, { color }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  bars: { flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.border },
  barOn: { backgroundColor: colors.primary },
  skipRow: { height: TOUCH_TARGET, alignItems: 'flex-end', justifyContent: 'center' },
  skip: { minHeight: TOUCH_TARGET, justifyContent: 'center', paddingHorizontal: spacing.xs },
  skipText: { ...typography.bodyMedium, color: colors.textSecondary },
  pager: { flex: 1 },
  page: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  title: { ...typography.h1, fontSize: 28, lineHeight: 33, color: colors.textPrimary, marginBottom: spacing.sm },
  text: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.lg },
  preview: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm + 4,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radii.sm,
    padding: spacing.sm,
    minHeight: 48,
  },
  rowLabel: { ...typography.bodyMedium, fontSize: 14, color: colors.textPrimary, flex: 1 },
  tile: { width: 30, height: 30, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radii.full, paddingHorizontal: 9, paddingVertical: 3 },
  pillText: { ...typography.label, fontWeight: '700' },
  invite: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg },
  shareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  shareText: { ...typography.label, fontSize: 13, color: colors.surface },
  footer: { paddingHorizontal: spacing.lg, paddingBottom: spacing.md, paddingTop: spacing.sm },
  button: {
    minHeight: TOUCH_TARGET + 4,
    borderRadius: radii.full,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { ...typography.bodyMedium, color: colors.surface },
});
