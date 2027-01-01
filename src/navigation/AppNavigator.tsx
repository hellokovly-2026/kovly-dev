import { createNativeStackNavigator } from '@react-navigation/native-stack';

import ActivityDetailScreen from '../features/trips/screens/ActivityDetailScreen';
import CreateTripScreen from '../features/trips/screens/CreateTripScreen';
import HomeScreen from '../features/trips/screens/HomeScreen';
import InviteScreen from '../features/trips/screens/InviteScreen';
import JoinTripScreen from '../features/trips/screens/JoinTripScreen';
import MealDetailScreen from '../features/trips/screens/MealDetailScreen';
import LodgingScreen from '../features/trips/screens/LodgingScreen';
import EditLodgingScreen from '../features/trips/screens/EditLodgingScreen';
import EditTripScreen from '../features/trips/screens/EditTripScreen';
import NotificationSettingsScreen from '../features/notifications/NotificationSettingsScreen';
import OnboardingScreen from '../features/onboarding/OnboardingScreen';
import TripProfileScreen from '../features/trips/screens/TripProfileScreen';
import { colors } from '../theme';
import TripTabsNavigator from './TripTabsNavigator';
import type { AppStackParamList } from './types';

const Stack = createNativeStackNavigator<AppStackParamList>();

export default function AppNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen name="CreateTrip" component={CreateTripScreen} />
      <Stack.Screen name="JoinTrip" component={JoinTripScreen} />
      <Stack.Screen name="TripDetail" component={TripTabsNavigator} />
      <Stack.Screen name="Invite" component={InviteScreen} />
      <Stack.Screen name="ActivityDetail" component={ActivityDetailScreen} />
      <Stack.Screen name="MealDetail" component={MealDetailScreen} />
      <Stack.Screen name="TripProfile" component={TripProfileScreen} />
      <Stack.Screen name="EditTrip" component={EditTripScreen} />
      <Stack.Screen name="Lodging" component={LodgingScreen} />
      <Stack.Screen name="EditLodging" component={EditLodgingScreen} />
      <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      <Stack.Screen name="NotificationSettings" component={NotificationSettingsScreen} />
    </Stack.Navigator>
  );
}
