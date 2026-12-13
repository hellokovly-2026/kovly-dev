import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { storage } from './config';

// Un avatar par compte (écrasé à chaque nouvel upload), réutilisable sur
// plusieurs voyages — seule la référence photoURL est dupliquée par voyage,
// dans trips/{tripId}/members/{uid}. Voir storage.rules.
export async function uploadAvatar(uid: string, localUri: string): Promise<string> {
  const response = await fetch(localUri);
  const blob = await response.blob();
  const avatarRef = ref(storage, `avatars/${uid}/photo.jpg`);
  await uploadBytes(avatarRef, blob, { contentType: 'image/jpeg' });
  return getDownloadURL(avatarRef);
}
