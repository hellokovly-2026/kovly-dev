import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Plus, X } from 'lucide-react-native';
import { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import Tappable from '../components/Tappable';
import { colors, radii, spacing, typography } from '../theme';
import { CreateActionContext, type CreateTabName } from './createAction';

// Largeur réservée au + : les onglets se partagent le reste à parts
// égales, 2 de chaque côté, donc le + est exactement au centre.
const CREATE_SLOT = 72;
const CREATE_SIZE = 56;

// Barre d'onglets sur toute la largeur, coins droits, bouton +
// central en bulle, et une pastille colorée derrière l'onglet actif plutôt
// qu'un simple changement de couleur. Elle est en position absolue : le contenu
// défile derrière elle au lieu de s'arrêter sur une bande opaque (choix
// d'Anaïs, 2026-12-15). Sa hauteur est remontée via onHeightChange pour que
// les listes la réservent en bas (useTabBarSpace).
export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
  onHeightChange,
}: BottomTabBarProps & { onHeightChange?: (height: number) => void }) {
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const registry = useContext(CreateActionContext);
  const [isChoiceOpen, setIsChoiceOpen] = useState(false);
  const currentRoute = state.routes[state.index]?.name ?? '';
  const middle = Math.ceil(state.routes.length / 2);

  useEffect(() => setIsChoiceOpen(false), [state.index]);

  function goCreate(tab: CreateTabName) {
    setIsChoiceOpen(false);
    if (currentRoute !== tab) navigation.navigate(tab);
    registry?.trigger(tab);
  }

  function handleCreatePress() {
    if (registry?.hasAction(currentRoute)) {
      registry.trigger(currentRoute as CreateTabName);
    } else {
      setIsChoiceOpen((open) => !open);
    }
  }

  const createLabel =
    (registry?.hasAction(currentRoute) && registry.labels[currentRoute as CreateTabName]) || t('tabs.create');

  const createButton = (
    <View key="create" style={styles.createSlot}>
      <Tappable
        onPress={handleCreatePress}
        style={styles.createButton}
        accessibilityRole="button"
        accessibilityLabel={createLabel}
        accessibilityState={isChoiceOpen ? { expanded: true } : undefined}
      >
        {isChoiceOpen ? (
          <X size={26} color={colors.surface} strokeWidth={2.5} />
        ) : (
          <Plus size={28} color={colors.surface} strokeWidth={2.5} />
        )}
      </Tappable>
    </View>
  );

  return (
    // Barre sur toute la largeur (choix d'Anaïs, 2026-12-15) : son fond
    // blanc couvre la zone de l'indicateur d'accueil (padding bas de .bar).
    <View
      style={styles.wrapper}
      onLayout={(event) => onHeightChange?.(Math.ceil(event.nativeEvent.layout.height))}
      pointerEvents="box-none"
    >
      {/* Planning, Dépenses : le + demande quoi proposer. */}
      {isChoiceOpen && (
        <View style={styles.choiceMenu} pointerEvents="box-none">
          {(['Activities', 'Meals'] as CreateTabName[]).map((tab) => (
            <Tappable key={tab} onPress={() => goCreate(tab)} style={styles.choiceItem} accessibilityRole="button">
              <Text style={styles.choiceText}>
                {tab === 'Activities' ? t('activities.proposeButton') : t('meals.proposeButton')}
              </Text>
            </Tappable>
          ))}
        </View>
      )}
      <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom - 8, spacing.xs) }]} accessibilityRole="tablist">
        {state.routes.flatMap((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : route.name;

          function onPress() {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          }

          const item = (
            <TabItem
              key={route.key}
              label={label}
              isFocused={isFocused}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              renderIcon={(color) => options.tabBarIcon?.({ focused: isFocused, color, size: 22 })}
            />
          );
          return index === middle - 1 ? [item, createButton] : [item];
        })}
      </View>
    </View>
  );
}

interface TabItemProps {
  label: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
  renderIcon: (color: string) => React.ReactNode;
}

function TabItem({ label, isFocused, onPress, onLongPress, renderIcon }: TabItemProps) {
  // La pastille s'étire et apparaît en douceur quand l'onglet devient actif.
  const progress = useRef(new Animated.Value(isFocused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(progress, {
      toValue: isFocused ? 1 : 0,
      useNativeDriver: Platform.OS !== 'web',
      speed: 20,
      bounciness: 6,
    }).start();
  }, [isFocused, progress]);

  const color = isFocused ? colors.primaryPressed : colors.textSecondary;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.item, pressed && styles.itemPressed]}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      accessibilityLabel={label}
    >
      <View style={styles.iconSlot}>
        <Animated.View
          style={[styles.indicator, { opacity: progress, transform: [{ scaleX: progress }] }]}
          pointerEvents="none"
        />
        {/* Au-dessus de la pastille : sa transformation animée crée un
            nouveau plan d'empilement (notamment sur le web). */}
        <View style={styles.icon}>{renderIcon(color)}</View>
      </View>
      <Text style={[styles.label, { color }, isFocused && styles.labelFocused]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    // Le + dépasse de la barre : la zone de la barre l'inclut, sinon sa
    // moitié haute ne recevrait pas le toucher sur Android.
    paddingTop: CREATE_SIZE / 2,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    // Choix d'Anaïs du 2026-12-15 : barre sur toute la largeur,
    // collée au bas de l'écran (zone de l'indicateur d'accueil comprise),
    // coins droits, bord à bord ; le contenu défile toujours dessous.
    backgroundColor: colors.surface,
    paddingTop: 4,
    paddingHorizontal: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    gap: 2,
    borderRadius: radii.md,
  },
  itemPressed: { opacity: 0.7 },
  iconSlot: { width: 56, height: 28, alignItems: 'center', justifyContent: 'center' },
  indicator: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: radii.full,
    backgroundColor: colors.primarySoft,
  },
  icon: { zIndex: 1 },
  label: { ...typography.caption, fontSize: 11, fontWeight: '500' },
  labelFocused: { fontWeight: '700' },
  createSlot: { width: CREATE_SLOT, alignItems: 'center' },
  // Le + dépasse au-dessus de la barre, comme une bulle.
  createButton: {
    width: CREATE_SIZE,
    height: CREATE_SIZE,
    borderRadius: CREATE_SIZE / 2,
    marginTop: -CREATE_SIZE / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    // Pas d'anneau couleur de fond : le contenu qui défile reste visible
    // tout autour du + (retour d'Anaïs, 2026-12-15).
    shadowColor: colors.primary,
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 8,
  },
  choiceMenu: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: '100%',
    marginBottom: spacing.md,
    alignItems: 'center',
    gap: spacing.sm,
  },
  choiceItem: {
    minHeight: 48,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  choiceText: { ...typography.bodyMedium, color: colors.textPrimary },
});
