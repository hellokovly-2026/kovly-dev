import { deleteObject, getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { storage } from './config';

// Photo encore sur le téléphone.
export interface LocalPhoto {
  uri: string;
  contentType: string;
}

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

// Sans réseau, Firebase réessaie pendant dix minutes : on n'attend pas autant
// pour enregistrer le repas ou le logement.
const PHOTO_TIMEOUT_MS = 30_000;

// Photo d'une recette, gardée pour relire les étapes (voir storage.rules).
export function uploadRecipePhoto(uid: string, photo: LocalPhoto): Promise<string> {
  return uploadPhoto('recipePhotos', uid, photo);
}

// Les règles ne laissent supprimer que ses propres photos.
export async function deleteUploadedPhoto(url: string): Promise<void> {
  await deleteObject(ref(storage, url));
}

export function uploadLodgingPhoto(uid: string, photo: LocalPhoto): Promise<string> {
  return uploadPhoto('lodgingPhotos', uid, photo);
}

async function uploadPhoto(folder: 'recipePhotos' | 'lodgingPhotos', uid: string, photo: LocalPhoto): Promise<string> {
  const upload = async () => {
    const response = await fetch(photo.uri);
    const blob = await response.blob();
    const photoRef = ref(storage, `${folder}/${uid}/${Date.now()}`);
    await uploadBytes(photoRef, blob, { contentType: photo.contentType });
    return getDownloadURL(photoRef);
  };
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('photo-timeout')), PHOTO_TIMEOUT_MS);
  });
  try {
    return await Promise.race([upload(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}
