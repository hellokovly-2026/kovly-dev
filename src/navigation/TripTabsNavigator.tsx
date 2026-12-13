import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { CalendarDays, Compass, UtensilsCrossed, Wallet } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

import ActivitiesScreen from '../features/trips/screens/ActivitiesScreen';
import ExpensesScreen from '../features/trips/screens/ExpensesScreen';
import MealsScreen from '../features/trips/screens/MealsScreen';
import PlanningScreen from '../features/trips/screens/PlanningScreen';
import { colors, typography } from '../theme';
import type { AppStackParamList, TripTabsParamList } from './types';

type TripDetailRouteProp = RouteProp<AppStackParamList, 'TripDetail'>;

const Tab = createBottomTabNavigator<TripTabsParamList>();

// Icônes plus petites et trait plus fin que le défaut (souvent ~24px/2) pour
// une barre moins épaisse et plus proche des standards actuels (Airbnb,
// Tricount) que des icônes pleines et lourdes.
const ICON_SIZE = 21;
const ICON_STROKE_WIDTH = 1.75;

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

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarLabelStyle: { ...typography.caption, fontSize: 11, fontWeight: '600', marginTop: -2 },
        tabBarIconStyle: { marginBottom: -2 },
      }}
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
        name="Planning"
        component={PlanningScreen}
        initialParams={{ tripId }}
        options={{
          tabBarLabel: t('screens.planning'),
          tabBarIcon: ({ color }) => <CalendarDays color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />,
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
        name="Expenses"
        component={ExpensesScreen}
        initialParams={{ tripId }}
        options={{
          tabBarLabel: t('screens.expenses'),
          tabBarIcon: ({ color }) => <Wallet color={color} size={ICON_SIZE} strokeWidth={ICON_STROKE_WIDTH} />,
        }}
      />
    </Tab.Navigator>
  );
}
