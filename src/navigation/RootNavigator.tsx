import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { useAuth } from '../hooks/useAuth';
import { colors } from '../theme';
import AppNavigator from './AppNavigator';
import AuthNavigator from './AuthNavigator';

// Bascule Auth <-> App selon la session Firebase persistée (expo-secure-store) :
// un utilisateur déjà connecté atterrit directement sur Home au relancement de
// l'app, sans repasser par Login.
export default function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return <NavigationContainer>{user ? <AppNavigator /> : <AuthNavigator />}</NavigationContainer>;
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
