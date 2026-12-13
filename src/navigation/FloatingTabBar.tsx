import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useEffect, useRef } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radii, spacing, typography } from '../theme';

// Barre d'onglets flottante, sur les standards actuels (iOS 26, Material 3
// Expressive, Airbnb) : une pilule détachée des bords avec une ombre douce,
// et une pastille colorée derrière l'onglet actif plutôt qu'un simple
// changement de couleur. Elle reste dans le flux de la mise en page (pas en
// position absolue) : le contenu des écrans s'arrête au-dessus, rien n'est
// masqué et aucun écran n'a besoin d'un padding bas supplémentaire.
export default function FloatingTabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    // Sur iPhone, la barre flottante descend dans la zone de l'indicateur
    // d'accueil (comme les barres iOS 26) au lieu de s'arrêter au-dessus :
    // on ne garde qu'une partie de la marge de sécurité.
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom - 18, spacing.xs) }]}>
      <View style={styles.bar} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const label = typeof options.tabBarLabel === 'string' ? options.tabBarLabel : route.name;

          function onPress() {
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          }

          return (
            <TabItem
              key={route.key}
              label={label}
              isFocused={isFocused}
              onPress={onPress}
              onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
              renderIcon={(color) => options.tabBarIcon?.({ focused: isFocused, color, size: 22 })}
            />
          );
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
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xs,
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    paddingVertical: 2,
    paddingHorizontal: spacing.xs,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    shadowColor: colors.textPrimary,
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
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
});
