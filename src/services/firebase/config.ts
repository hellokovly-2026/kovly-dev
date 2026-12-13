import * as SecureStore from 'expo-secure-store';
import { type FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { type Auth, getAuth, initializeAuth, signOut as firebaseSignOut } from 'firebase/auth';
// getReactNativePersistence existe à l'exécution (résolu via la condition d'export
// "react-native" de @firebase/auth) mais n'est pas déclaré dans les types que TS résout
// pour "firebase/auth" — lacune connue du SDK, pas une erreur de notre côté.
// @ts-expect-error — voir commentaire ci-dessus
import { getReactNativePersistence } from 'firebase/auth';
import { type Firestore, getFirestore } from 'firebase/firestore';
import { type FirebaseStorage, getStorage } from 'firebase/storage';

// Valeurs injectées via .env (voir .env.example) — variables EXPO_PUBLIC_*
// exposées par Expo au build. Ne pas mettre de clés sensibles ici : seule la
// config publique du SDK Firebase transite par ce fichier.
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
  measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID,
};

export const firebaseApp: FirebaseApp = getApps().length ? getApp() : initializeApp(firebaseConfig);

// Adapte expo-secure-store (getItemAsync/setItemAsync/deleteItemAsync) à l'interface
// getItem/setItem/removeItem attendue par getReactNativePersistence, pour respecter la
// règle CLAUDE.md : tokens sensibles via expo-secure-store, jamais AsyncStorage brut.
// Note : le Keychain iOS limite chaque valeur à ~2048 octets ; si un token Firebase venait
// à dépasser cette taille (claims custom volumineux), il faudrait revoir ce stockage.
//
// SecureStore n'accepte que des clés [A-Za-z0-9._-] ; Firebase utilise en interne des clés
// du type "firebase:authUser:<apiKey>:[DEFAULT]" (":", "[", "]") qui violent ce format et
// font échouer la lecture dès le démarrage — sans que l'erreur remonte, ce qui bloque
// indéfiniment onAuthStateChanged (l'app reste sur son indicateur de chargement). On
// normalise donc la clé avant de la transmettre à SecureStore.
function toSecureStoreKey(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_');
}

const secureStorePersistenceAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(toSecureStoreKey(key)),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(toSecureStoreKey(key), value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(toSecureStoreKey(key)),
};

let auth: Auth;
try {
  auth = initializeAuth(firebaseApp, {
    persistence: getReactNativePersistence(secureStorePersistenceAdapter),
  });
} catch {
  // initializeAuth ne peut être appelé qu'une fois par app — en Fast Refresh ce module
  // peut se réexécuter sur la même instance Firebase déjà initialisée.
  auth = getAuth(firebaseApp);
}
export { auth };

export const db: Firestore = getFirestore(firebaseApp);
export const storage: FirebaseStorage = getStorage(firebaseApp);

export function signOut(): Promise<void> {
  return firebaseSignOut(auth);
}
