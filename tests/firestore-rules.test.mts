// Tests des règles Firestore pour le flux "Créer/Rejoindre un voyage",
// exécutés contre l'émulateur Firestore (voir firebase.json).
//
// Lancer : npm run test:rules
// (démarre l'émulateur, exécute ce fichier avec le test runner natif de Node,
// puis arrête l'émulateur — voir firebase emulators:exec dans package.json)

import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, it } from 'node:test';

import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  Timestamp,
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

const TRIP_ID = 'trip-alpha';
const OWNER_UID = 'alice';
const OTHER_UID = 'bob';

const validTripData = {
  name: 'Road trip au Portugal',
  startDate: Timestamp.fromDate(new Date('2026-08-01')),
  endDate: Timestamp.fromDate(new Date('2026-08-10')),
  destination: null,
  status: 'active',
};

const validMemberData = {
  displayName: 'Alice',
  color: '#F94144',
  photoURL: null,
  initials: 'AL',
};

let testEnv: RulesTestEnvironment;

before(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'kovly-rules-test',
    firestore: {
      rules: readFileSync('firestore.rules', 'utf8'),
      host: '127.0.0.1',
      port: 8080,
    },
  });
});

after(async () => {
  await testEnv.cleanup();
});

// Isolation : chaque test repart d'un Firestore vide, indépendamment de
// l'ordre d'exécution.
beforeEach(async () => {
  await testEnv.clearFirestore();
});

async function seedTrip(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID), {
      ...validTripData,
      createdBy: OWNER_UID,
      createdAt: Timestamp.now(),
    });
  });
}

async function seedTripWithOwnerMember(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID), {
      ...validTripData,
      createdBy: OWNER_UID,
      createdAt: Timestamp.now(),
    });
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), {
      ...validMemberData,
      joinedAt: Timestamp.now(),
    });
  });
}

describe('trips/{tripId}', () => {
  it("un utilisateur non authentifié ne peut rien lire ni écrire", async () => {
    await seedTrip();
    const unauth = testEnv.unauthenticatedContext();

    await assertFails(getDoc(doc(unauth.firestore(), 'trips', TRIP_ID)));
    await assertFails(
      setDoc(doc(unauth.firestore(), 'trips', 'trip-unauth'), {
        ...validTripData,
        createdBy: OTHER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it('un utilisateur authentifié peut créer un trip', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it("un utilisateur authentifié peut lire un trip s'il connaît l'ID exact", async () => {
    await seedTrip();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(getDoc(doc(bob.firestore(), 'trips', TRIP_ID)));
  });

  it('un utilisateur ne peut pas lister/query tous les trips', async () => {
    await seedTrip();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(getDocs(collection(alice.firestore(), 'trips')));
  });
});

describe('trips/{tripId}/members/{uid}', () => {
  it('un utilisateur peut créer son propre document membre', async () => {
    await seedTrip();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), {
        ...validMemberData,
        joinedAt: serverTimestamp(),
      })
    );
  });

  it("un utilisateur ne peut pas modifier le document membre de quelqu'un d'autre", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), {
        ...validMemberData,
        displayName: 'Piraté par Bob',
        joinedAt: Timestamp.now(),
      })
    );
  });
});
