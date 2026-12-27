import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useIsFocused, useRoute, type RouteProp } from '@react-navigation/native';
import { CalendarDays, Compass, UtensilsCrossed, Wallet } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import ActivitiesScreen from '../features/trips/screens/ActivitiesScreen';
import ExpensesScreen from '../features/trips/screens/ExpensesScreen';
import MealsScreen from '../features/trips/screens/MealsScreen';
import PlanningScreen from '../features/trips/screens/PlanningScreen';
import { TripProvider } from '../features/trips/TripContext';
import FloatingTabBar from './FloatingTabBar';
import { CreateActionContext, useCreateActionRegistry } from './createAction';
import { HideTabBarContext, TabBarSpaceContext } from './tabBarSpace';
import type { AppStackParamList, TripTabsParamList } from './types';

type TripDetailRouteProp = RouteProp<AppStackParamList, 'TripDetail'>;

const Tab = createBottomTabNavigator<TripTabsParamList>();

// Icônes plus petites et trait plus fin que le défaut (souvent ~24px/2) pour
// une barre moins épaisse et plus proche des standards actuels (Airbnb,
// Tricount) que des icônes pleines et lourdes.
const ICON_SIZE = 22;
const ICON_STROKE_WIDTH = 1.75;

// Les onglets inactifs restent montés (on garde leur défilement et leurs
// données) mais sont seulement empilés sous l'onglet affiché : sur le web,
// la touche Tab et les lecteurs d'écran y entraient encore (tests par
// agents, 2026-12-14). Un onglet inactif est donc rendu invisible pour le
// clavier et l'accessibilité : `visibility: hidden` sur le web (garde la
// position de défilement, contrairement à `display: none`), attributs
// d'accessibilité sur iOS / Android.
const HIDDEN_ON_WEB = { visibility: 'hidden' } as unknown as ViewStyle;

function TabScreenLayout({ children }: { children: ReactNode }) {
  const isFocused = useIsFocused();
  return (
    <View
      style={[styles.tabScreen, !isFocused && Platform.OS === 'web' && HIDDEN_ON_WEB]}
      aria-hidden={!isFocused}
      accessibilityElementsHidden={!isFocused}
      importantForAccessibility={isFocused ? 'auto' : 'no-hide-descendants'}
    >
      {children}
    </View>
  );
}

// Remplace l'ancien TripDetailScreen (hub à boutons empilant les écrans) :
// une fois "dans" un voyage, on navigue entre ses sections via une barre
// d'onglets fixe — le pattern standard pour des sections sœurs d'un même
// objet (cf. Airbnb/Tricount), plutôt que pousser un écran par section avec
// bouton retour. "Courses" rejoindra l'onglet Repas plus tard, pas un onglet
// séparé.
export default function TripTabsNavigator() {
  const { t } = useTranslation();
  const route = useRoute<TripDetailRouteProp>();
  const { tripId } = route.params;
  // Hauteur de la barre flottante, mesurée ; 80 en attendant la mesure.
  const [tabBarSpace, setTabBarSpace] = useState(100);
  const [isTabBarHidden, setIsTabBarHidden] = useState(false);
  const createActions = useCreateActionRegistry();

  return (
    <TripProvider tripId={tripId}>
      <TabBarSpaceContext.Provider value={tabBarSpace}>
      <HideTabBarContext.Provider value={setIsTabBarHidden}>
      <CreateActionContext.Provider value={createActions}>
      <Tab.Navigator
        tabBar={(props) => (isTabBarHidden ? null : <FloatingTabBar {...props} onHeightChange={setTabBarSpace} />)}
        screenOptions={{ headerShown: false }}
        // « Retour » (et le retour Android) quitte le Moment au lieu de
        // repasser par l'onglet Activités (tests par agents).
        backBehavior="none"
        screenLayout={({ children }) => <TabScreenLayout>{children}</TabScreenLayout>}
      >
        <Tab.Screen
          name="Activities"
          component={ActivitiesScreen}
          initialParams={{ tripId }}
          options={{
            tabBarLabel: t('activities.title'),
            tabBarIcon: ({ color }) => <Compass color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />,
          }}
        />
        <Tab.Screen
          name="Meals"
          component={MealsScreen}
          initialParams={{ tripId }}
          options={{
            tabBarLabel: t('screens.meals'),
            tabBarIcon: ({ color }) => (
              <UtensilsCrossed color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />
            ),
          }}
        />
        <Tab.Screen
          name="Planning"
          component={PlanningScreen}
          initialParams={{ tripId }}
          options={{
            tabBarLabel: t('screens.planning'),
            tabBarIcon: ({ color }) => <CalendarDays color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />,
          }}
        />
        <Tab.Screen
          name="Expenses"
          component={ExpensesScreen}
          initialParams={{ tripId }}
          options={{
            tabBarLabel: t('screens.expenses'),
            tabBarIcon: ({ color }) => <Wallet color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />,
          }}
        />
      </Tab.Navigator>
      </CreateActionContext.Provider>
      </HideTabBarContext.Provider>
      </TabBarSpaceContext.Provider>
    </TripProvider>
  );
}

const styles = StyleSheet.create({
  tabScreen: { flex: 1 },
});
