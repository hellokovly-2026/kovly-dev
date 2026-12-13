// Tests des règles Firebase Storage pour les avatars (avatars/{uid}/{fileName}),
// exécutés contre l'émulateur Storage (voir firebase.json).
//
// Lancer : npm run test:rules
// (démarre les émulateurs Firestore + Storage, exécute ce fichier avec le test
// runner natif de Node, puis les arrête — voir firebase emulators:exec dans package.json)

import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { getBytes, ref, uploadBytes } from 'firebase/storage';

const OWNER_UID = 'alice';
const OTHER_UID = 'bob';

const imageBytes = new Uint8Array([1, 2, 3, 4]);
const imageMetadata = { contentType: 'image/jpeg' };

let testEnv: RulesTestEnvironment;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'kovly-rules-test',
    storage: {
      rules: readFileSync('storage.rules', 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearStorage();
});

describe('avatars/{uid}/{fileName}', () => {
  it("un utilisateur non authentifié ne peut pas écrire d'avatar", async () => {
    const unauth = testEnv.unauthenticatedContext();
    await assertFails(
      uploadBytes(ref(unauth.storage(), `avatars/${OWNER_UID}/photo.jpg`), imageBytes, imageMetadata)
    );
  });

  it('un utilisateur peut écrire son propre avatar', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);
    await assertSucceeds(
      uploadBytes(ref(alice.storage(), `avatars/${OWNER_UID}/photo.jpg`), imageBytes, imageMetadata)
    );
  });

  it("un utilisateur ne peut pas écrire l'avatar d'un autre utilisateur", async () => {
    const bob = testEnv.authenticatedContext(OTHER_UID);
    await assertFails(
      uploadBytes(ref(bob.storage(), `avatars/${OWNER_UID}/photo.jpg`), imageBytes, imageMetadata)
    );
  });

  it('un utilisateur authentifié peut lire un avatar existant', async () => {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await uploadBytes(ref(ctx.storage(), `avatars/${OWNER_UID}/photo.jpg`), imageBytes, imageMetadata);
    });

    const bob = testEnv.authenticatedContext(OTHER_UID);
    await assertSucceeds(getBytes(ref(bob.storage(), `avatars/${OWNER_UID}/photo.jpg`)));
  });

  it('le fichier doit être une image (content-type validé)', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);
    await assertFails(
      uploadBytes(ref(alice.storage(), `avatars/${OWNER_UID}/photo.jpg`), imageBytes, {
        contentType: 'application/pdf',
      })
    );
  });
});
