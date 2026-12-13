import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Petites préférences propres à cet appareil (tutoriel vu, astuces vues,
// dernière version des nouveautés vue). Rien de sensible : on réutilise
// expo-secure-store, déjà présent, plutôt que d'ajouter une dépendance ; sur
// le web (aperçu), SecureStore n'existe pas et on passe par localStorage.
// Une préférence illisible vaut "jamais vu" : au pire, une astuce se
// réaffiche, jamais de plantage.
const PREFIX = 'moments.';

export async function getPref(key: string): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return globalThis.localStorage?.getItem(PREFIX + key) ?? null;
    return await SecureStore.getItemAsync(PREFIX + key);
  } catch {
    return null;
  }
}

export async function setPref(key: string, value: string): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      globalThis.localStorage?.setItem(PREFIX + key, value);
      return;
    }
    await SecureStore.setItemAsync(PREFIX + key, value);
  } catch {
    // Préférence non enregistrée : sans conséquence (voir plus haut).
  }
}
