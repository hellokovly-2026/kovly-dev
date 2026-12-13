import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { storage } from './config';

// Un fichier par photo choisie (nom unique), jamais écrasé : le profil est
// propre à chaque voyage, donc changer de photo dans un voyage ne doit pas
// remplacer celle affichée dans les autres (un fichier écrasé invaliderait
// leur photoURL). Voir storage.rules (tout nom de fichier sous avatars/{uid}).
export async function uploadAvatar(uid: string, localUri: string): Promise<string> {
  const response = await fetch(localUri);
  const blob = await response.blob();
  const avatarRef = ref(storage, `avatars/${uid}/${Date.now()}.jpg`);
  await uploadBytes(avatarRef, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(avatarRef);
}
