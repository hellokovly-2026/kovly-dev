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
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';

const TRIP_ID = 'trip-alpha';
const OWNER_UID = 'alice';
const OTHER_UID = 'bob';

const validTripData = {
  name: 'Road trip au Portugal',
  startDate: Timestamp.fromDate(new Date('2026-08-01')),
  endDate: Timestamp.fromDate(new Date('2026-08-10')),
  destinations: [],
  status: 'active',
};

const validMemberData = {
  uid: OWNER_UID,
  displayName: 'Alice',
  color: '#E4572E',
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

async function seedTripWithTwoMembers(): Promise<void> {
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
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'members', OTHER_UID), {
      uid: OTHER_UID,
      displayName: 'Bob',
      color: '#2FA69A',
      photoURL: null,
      initials: 'BO',
      joinedAt: Timestamp.now(),
    });
  });
}

const ACTIVITY_ID = 'activity-1';
const PROPOSED_AT = Timestamp.fromDate(new Date('2026-08-01T10:00:00Z'));

const validActivityData = {
  name: 'Randonnée dans les calanques',
  description: null,
  category: 'sportif',
  moment: 'any',
  slot: null,
  comment: null,
  proposedBy: OWNER_UID,
  proposedByName: 'Alice',
  proposedAt: PROPOSED_AT,
  yesCount: 0,
  noCount: 0,
  maybeCount: 0,
  participants: null,
};

async function seedActivity(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), validActivityData);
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

  it("un trip peut préciser le premier et le dernier repas (dîner d'arrivée, déjeuner de départ)", async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        firstMealPeriod: 'soir',
        lastMealPeriod: 'midi',
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it("un trip peut n'avoir aucun repas le premier et le dernier jour (arrivée tardive, départ le matin)", async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        firstMealPeriod: 'aucun',
        lastMealPeriod: 'aucun',
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it('un trip ne peut pas avoir un premier repas inconnu', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        firstMealPeriod: 'gouter',
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it("un trip d'un seul jour ne peut pas commencer au dîner et finir au déjeuner", async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);
    const day = Timestamp.fromDate(new Date('2026-08-01'));

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        startDate: day,
        endDate: day,
        firstMealPeriod: 'soir',
        lastMealPeriod: 'midi',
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

  it('un utilisateur peut créer un trip avec plusieurs destinations valides', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        destinations: [
          { name: 'Lisbonne', lat: 38.7223, lng: -9.1393, country: 'Portugal' },
          { name: 'Porto', lat: 41.1579, lng: -8.6291, country: 'Portugal' },
        ],
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });

  it('un utilisateur ne peut pas créer un trip avec une destination mal formée', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID), {
        ...validTripData,
        destinations: [{ name: 'Lisbonne' }], // lat/lng/country manquants
        createdBy: OWNER_UID,
        createdAt: serverTimestamp(),
      })
    );
  });
});

describe('trips/{tripId} — lien des dépenses (Tricount)', () => {
  it('un membre peut enregistrer puis retirer le lien du Tricount', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);
    const tripRef = doc(alice.firestore(), 'trips', TRIP_ID);

    await assertSucceeds(updateDoc(tripRef, { expensesLink: 'https://tricount.com/abcdef' }));
    await assertSucceeds(updateDoc(tripRef, { expensesLink: null }));
  });

  it("un membre ne peut pas enregistrer un lien non https ou qui n'est pas une URL", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);
    const tripRef = doc(alice.firestore(), 'trips', TRIP_ID);

    await assertFails(updateDoc(tripRef, { expensesLink: 'http://tricount.com/abcdef' }));
    await assertFails(updateDoc(tripRef, { expensesLink: 'notre tricount' }));
    await assertFails(updateDoc(tripRef, { expensesLink: 42 }));
  });

  it("un autre membre peut ajouter le lien, mais seul le créateur peut le modifier ou le retirer", async () => {
    await seedTripWithTwoMembers();
    const bobTripRef = doc(testEnv.authenticatedContext(OTHER_UID).firestore(), 'trips', TRIP_ID);
    const aliceTripRef = doc(testEnv.authenticatedContext(OWNER_UID).firestore(), 'trips', TRIP_ID);

    await assertSucceeds(updateDoc(bobTripRef, { expensesLink: 'https://tricount.com/bob' }));
    await assertFails(updateDoc(bobTripRef, { expensesLink: 'https://tricount.com/autre' }));
    await assertFails(updateDoc(bobTripRef, { expensesLink: null }));
    // Bob peut toujours modifier le reste du voyage sans toucher au lien.
    await assertSucceeds(updateDoc(bobTripRef, { status: 'archived' }));

    await assertSucceeds(updateDoc(aliceTripRef, { expensesLink: 'https://tricount.com/alice' }));
    await assertSucceeds(updateDoc(aliceTripRef, { expensesLink: null }));
  });

  it("un non-membre ne peut pas modifier le lien du Tricount", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      updateDoc(doc(bob.firestore(), 'trips', TRIP_ID), { expensesLink: 'https://tricount.com/abcdef' })
    );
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

  it('un membre peut mettre à jour activitiesSeenAt sur son propre document (markActivitiesSeen)', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      updateDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), {
        activitiesSeenAt: serverTimestamp(),
      })
    );
  });
});

describe('trips/{tripId}/members/{uid} — jours de présence', () => {
  it('un utilisateur peut rejoindre un voyage en indiquant ses jours de présence', async () => {
    await seedTrip();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), {
        ...validMemberData,
        presence: ['2026-08-01_soir', '2026-08-02_midi'],
        joinedAt: serverTimestamp(),
      })
    );
  });

  it('un membre peut modifier ses jours de présence, puis revenir à tout le séjour', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);
    const memberRef = doc(alice.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID);

    await assertSucceeds(updateDoc(memberRef, { presence: ['2026-08-03_midi'] }));
    await assertSucceeds(updateDoc(memberRef, { presence: null }));
  });

  it('des jours de présence mal formés sont refusés', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);
    const memberRef = doc(alice.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID);

    await assertFails(updateDoc(memberRef, { presence: 'tout le temps' }));
    await assertFails(updateDoc(memberRef, { presence: [42] }));
  });

  it("un membre ne peut pas modifier les jours de présence de quelqu'un d'autre", async () => {
    await seedTripWithTwoMembers();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      updateDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'members', OWNER_UID), { presence: [] })
    );
  });
});

describe('trips/{tripId}/activities/{activityId}', () => {
  it('un membre du voyage peut créer une activité', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un utilisateur qui n'est pas membre du voyage ne peut pas créer d'activité", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        proposedBy: OTHER_UID,
        proposedByName: 'Bob',
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre différent du créateur peut modifier le commentaire (modifiable par tous)", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        comment: 'Prévoir de bonnes chaussures de marche',
      })
    );
  });

  it("un membre différent du créateur peut modifier le nom, la description et la catégorie (pas de rôle organisateur)", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        name: 'Randonnée modifiée',
        description: 'Départ plus tôt finalement',
        category: 'detente',
      })
    );
  });

  it("un membre ne peut pas modifier la provenance (proposedBy/proposedByName/proposedAt) d'une activité", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        proposedBy: OTHER_UID,
        proposedByName: 'Bob',
      })
    );
  });

  it("un membre ne peut pas créer une activité avec une catégorie qui n'existe pas", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        category: 'inventee',
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas créer une activité avec un moment qui n'existe pas", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        moment: 'nuit',
        proposedAt: serverTimestamp(),
      })
    );
  });

  it('un membre peut créer une activité avec un créneau planifié valide (jour + début/fin)', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        slot: { day: '2026-08-03', startMinutes: 840, endMinutes: 960 },
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas créer une activité avec un créneau mal formé (jour manquant)", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        slot: { startMinutes: 840, endMinutes: 960 },
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas créer une activité avec un créneau où la fin précède le début", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        slot: { day: '2026-08-03', startMinutes: 960, endMinutes: 840 },
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre différent du créateur peut planifier un créneau sur une activité existante", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        slot: { day: '2026-08-03', startMinutes: 840, endMinutes: 960 },
      })
    );
  });

  it("un membre différent du créateur peut supprimer une activité (pas de rôle organisateur)", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(deleteDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID)));
  });

  it("un utilisateur qui n'est pas membre du voyage ne peut pas supprimer une activité", async () => {
    await seedTripWithOwnerMember();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(deleteDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID)));
  });

  it("un membre différent du créateur peut forcer la liste des participants (distincte du vote)", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        participants: [OWNER_UID, OTHER_UID],
      })
    );
  });

  it("un membre ne peut pas créer une activité avec des participants mal formés (pas une liste)", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID), {
        ...validActivityData,
        participants: OWNER_UID,
        proposedAt: serverTimestamp(),
      })
    );
  });
});

describe('trips/{tripId}/activities/{activityId}/votes/{uid}', () => {
  it('un membre peut créer son propre vote', async () => {
    await seedTripWithOwnerMember();
    await seedActivity();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID, 'votes', OWNER_UID), {
        value: 'yes',
        votedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas créer le vote d'un autre membre", async () => {
    await seedTripWithTwoMembers();
    await seedActivity();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'activities', ACTIVITY_ID, 'votes', OWNER_UID), {
        value: 'yes',
        votedAt: serverTimestamp(),
      })
    );
  });
});

const MEAL_ID = 'meal-1';

const validMealData = {
  title: 'Pâtes pesto',
  course: 'plat',
  servings: 4,
  recipeServings: 4,
  recipeUrl: null,
  cooks: [],
  ingredients: [{ id: 'ing-1', name: 'Pâtes', qty: 400, unit: 'grammes', category: 'epicerie' }],
  slot: null,
  proposedBy: OWNER_UID,
  proposedByName: 'Alice',
  proposedAt: PROPOSED_AT,
  yesCount: 0,
  noCount: 0,
};

async function seedMeal(): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), validMealData);
  });
}

describe('trips/{tripId}/meals/{mealId}', () => {
  it('un membre du voyage peut proposer un repas', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un utilisateur qui n'est pas membre du voyage ne peut pas proposer de repas", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        proposedBy: OTHER_UID,
        proposedByName: 'Bob',
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre différent du créateur peut modifier le repas (pas de rôle organisateur)", async () => {
    await seedTripWithTwoMembers();
    await seedMeal();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        title: 'Pâtes carbonara',
        ingredients: [
          { id: 'ing-1', name: 'Pâtes', qty: 400, unit: 'grammes' },
          { id: 'ing-2', name: 'Lardons', qty: 200, unit: 'grammes' },
        ],
      })
    );
  });

  it("un membre ne peut pas modifier la provenance d'un repas", async () => {
    await seedTripWithTwoMembers();
    await seedMeal();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        proposedBy: OTHER_UID,
        proposedByName: 'Bob',
      })
    );
  });

  it("un membre ne peut pas proposer un repas avec un type de plat qui n'existe pas", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        course: 'apero',
        proposedAt: serverTimestamp(),
      })
    );
  });

  it('un membre peut planifier un repas sur un jour et un créneau valides', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        slot: { day: '2026-08-03', period: 'soir' },
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas planifier un repas sur un créneau qui n'existe pas", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID), {
        ...validMealData,
        slot: { day: '2026-08-03', period: 'gouter' },
        proposedAt: serverTimestamp(),
      })
    );
  });

  it("un membre différent du créateur peut supprimer un repas", async () => {
    await seedTripWithTwoMembers();
    await seedMeal();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertSucceeds(deleteDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID)));
  });
});

describe('trips/{tripId}/meals/{mealId}/votes/{uid}', () => {
  it('un membre peut créer son propre vote (oui/non seulement)', async () => {
    await seedTripWithOwnerMember();
    await seedMeal();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID, 'votes', OWNER_UID), {
        value: 'yes',
        votedAt: serverTimestamp(),
      })
    );
  });

  it("un membre ne peut pas créer le vote d'un autre membre", async () => {
    await seedTripWithTwoMembers();
    await seedMeal();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID, 'votes', OWNER_UID), {
        value: 'yes',
        votedAt: serverTimestamp(),
      })
    );
  });

  it("un vote sur un repas ne peut pas valoir 'maybe' (pas de Pourquoi pas pour les repas)", async () => {
    await seedTripWithOwnerMember();
    await seedMeal();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'meals', MEAL_ID, 'votes', OWNER_UID), {
        value: 'maybe',
        votedAt: serverTimestamp(),
      })
    );
  });
});

describe('trips/{tripId}/shoppingItems/{itemId}', () => {
  it('un membre peut créer un article manuel valide', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: null,
        name: 'Papier toilette',
        qty: 2,
        unit: 'pieces',
      })
    );
  });

  it("un membre peut créer/mettre à jour l'état d'un article dérivé d'un ingrédient (sans nom/qté/unité)", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'pates||grammes'), {
        manual: false,
        done: true,
        assignedTo: OWNER_UID,
        category: 'epicerie',
      })
    );
  });

  it('un membre peut ranger un article manuel dans le rayon Maison', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-maison'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: 'maison',
        name: 'Éponges',
        qty: 2,
        unit: 'pieces',
      })
    );
  });

  it('un membre peut ranger un article dans les rayons Viande et Poisson (séparés)', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    for (const category of ['viande', 'poisson']) {
      await assertSucceeds(
        setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', `derive-${category}`), {
          manual: false,
          done: false,
          assignedTo: null,
          category,
        })
      );
    }
  });

  it("l'ancien rayon viande_poisson reste accepté (articles d'avant la séparation)", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'derive-ancien'), {
        manual: false,
        done: true,
        assignedTo: null,
        category: 'viande_poisson',
      })
    );
  });

  it("un utilisateur qui n'est pas membre du voyage ne peut pas créer d'article de courses", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      setDoc(doc(bob.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: null,
        name: 'Papier toilette',
        qty: 2,
        unit: 'pieces',
      })
    );
  });

  it('un membre ne peut pas créer un article manuel sans nom', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: null,
        name: '',
        qty: 2,
        unit: 'pieces',
      })
    );
  });

  it('un membre ne peut pas créer un article dérivé qui porte un nom (réservé au manuel)', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      setDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'pates||grammes'), {
        manual: false,
        done: true,
        assignedTo: null,
        category: null,
        name: 'Pâtes',
      })
    );
  });

  it("un membre ne peut pas transformer un article manuel en article dérivé (manual immuable)", async () => {
    await seedTripWithOwnerMember();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: null,
        name: 'Papier toilette',
        qty: 2,
        unit: 'pieces',
      });
    });
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertFails(
      updateDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: false,
      })
    );
  });

  it('un membre peut supprimer un article manuel', async () => {
    await seedTripWithOwnerMember();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1'), {
        manual: true,
        done: false,
        assignedTo: null,
        category: null,
        name: 'Papier toilette',
        qty: 2,
        unit: 'pieces',
      });
    });
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(deleteDoc(doc(alice.firestore(), 'trips', TRIP_ID, 'shoppingItems', 'manual-1')));
  });
});

// getUserTrips repose sur une requête collectionGroup('members') filtrée par
// uid == request.auth.uid — distincte des règles nested ci-dessus (voir le
// commentaire dans firestore.rules sur le wildcard récursif {path=**}).
describe("collectionGroup('members') — utilisé par getUserTrips", () => {
  it('un utilisateur peut lister ses propres appartenances via collectionGroup', async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID);

    await assertSucceeds(
      getDocs(query(collectionGroup(alice.firestore(), 'members'), where('uid', '==', OWNER_UID)))
    );
  });

  it("un utilisateur ne peut pas lister les appartenances d'un autre utilisateur via collectionGroup", async () => {
    await seedTripWithOwnerMember();
    const bob = testEnv.authenticatedContext(OTHER_UID);

    await assertFails(
      getDocs(query(collectionGroup(bob.firestore(), 'members'), where('uid', '==', OWNER_UID)))
    );
  });
});

describe('notifications', () => {
  const TOKEN = 'ExponentPushToken[abc]';
  const device = (uid: string) => ({ uid, language: 'fr', platform: 'ios', updatedAt: serverTimestamp() });

  it('chacun enregistre son appareil, à son nom seulement, et personne ne lit les jetons', async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
    await assertSucceeds(setDoc(doc(alice, 'pushDevices', TOKEN), device(OWNER_UID)));
    await assertFails(setDoc(doc(alice, 'pushDevices', 'autre'), device(OTHER_UID)));
    await assertFails(setDoc(doc(alice, 'pushDevices', 'autre'), { ...device(OWNER_UID), extra: 1 }));
    await assertFails(getDoc(doc(alice, 'pushDevices', TOKEN)));
    await assertFails(setDoc(doc(testEnv.unauthenticatedContext().firestore(), 'pushDevices', 'x'), device(OWNER_UID)));
  });

  it("un appareil passe à la personne qui s'y connecte ; l'ancienne ne peut plus le retirer", async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
    const bob = testEnv.authenticatedContext(OTHER_UID).firestore();
    await assertSucceeds(setDoc(doc(alice, 'pushDevices', TOKEN), device(OWNER_UID)));
    await assertFails(deleteDoc(doc(bob, 'pushDevices', TOKEN)));
    await assertSucceeds(setDoc(doc(bob, 'pushDevices', TOKEN), device(OTHER_UID)));
    await assertFails(deleteDoc(doc(alice, 'pushDevices', TOKEN)));
    await assertSucceeds(deleteDoc(doc(bob, 'pushDevices', TOKEN)));
  });

  it('les réglages sont privés et bien formés', async () => {
    const settings = { personal: true, group: false, reminders: true };
    const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
    const bob = testEnv.authenticatedContext(OTHER_UID).firestore();
    const path = ['users', OWNER_UID, 'settings', 'notifications'] as const;
    await assertSucceeds(getDoc(doc(alice, ...path)));
    await assertSucceeds(setDoc(doc(alice, ...path), settings));
    await assertFails(setDoc(doc(alice, ...path), { ...settings, group: 'non' }));
    await assertFails(getDoc(doc(bob, ...path)));
    await assertFails(setDoc(doc(bob, ...path), settings));
  });

  it("la file d'attente du serveur est fermée à l'app", async () => {
    const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
    await assertFails(getDoc(doc(alice, 'notificationQueue', 'x')));
    await assertFails(setDoc(doc(alice, 'notificationQueue', 'x'), { tripId: TRIP_ID }));
  });

  it("un changement peut être signé de son nom, pas de celui d'un autre, ou pas signé (1.3.0)", async () => {
    await seedTripWithOwnerMember();
    const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
    const item = { manual: false, done: false, assignedTo: null, category: null };
    const ref = doc(alice, 'trips', TRIP_ID, 'shoppingItems', 'lait-litre');
    await assertFails(setDoc(ref, { ...item, changedBy: OTHER_UID, changedAt: serverTimestamp() }));
    await assertSucceeds(setDoc(ref, item));
    await assertSucceeds(updateDoc(ref, { assignedTo: OTHER_UID, changedBy: OWNER_UID, changedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { assignedTo: null, changedBy: OTHER_UID, changedAt: serverTimestamp() }));
    await assertFails(updateDoc(ref, { changedAt: Timestamp.fromMillis(0) }));
    await assertSucceeds(updateDoc(ref, { done: true }));
  });
});

describe('retirer son vote', () => {
  for (const kind of ['activities', 'meals']) {
    it(`${kind} : chacun retire le sien, pas celui d'un autre`, async () => {
      await seedTripWithOwnerMember();
      await testEnv.withSecurityRulesDisabled(async (ctx) => {
        for (const uid of [OWNER_UID, OTHER_UID]) {
          await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, kind, 'x', 'votes', uid), { value: 'yes', votedAt: Timestamp.now() });
        }
      });
      const alice = testEnv.authenticatedContext(OWNER_UID).firestore();
      const bob = testEnv.authenticatedContext(OTHER_UID).firestore();
      await assertFails(deleteDoc(doc(alice, 'trips', TRIP_ID, kind, 'x', 'votes', OTHER_UID)));
      await assertSucceeds(deleteDoc(doc(alice, 'trips', TRIP_ID, kind, 'x', 'votes', OWNER_UID)));
      // Bob n'est pas membre du Moment.
      await assertFails(deleteDoc(doc(bob, 'trips', TRIP_ID, kind, 'x', 'votes', OTHER_UID)));
    });
  }
});

describe('trips/{tripId}/info/lodging', () => {
  const path = ['trips', TRIP_ID, 'info', 'lodging'] as const;
  const stamp = (uid: string) => ({ updatedBy: uid, updatedAt: serverTimestamp() });

  it('un participant ajoute, lit et complète le logement', async () => {
    await seedTripWithOwnerMember();
    const ref = doc(testEnv.authenticatedContext(OWNER_UID).firestore(), ...path);
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(setDoc(ref, { listingUrl: 'https://www.airbnb.fr/rooms/1', wifiCode: 'surf', ...stamp(OWNER_UID) }, { merge: true }));
    await assertSucceeds(setDoc(ref, { wifiCode: null, arrivalNotes: 'Code 0000', ...stamp(OWNER_UID) }, { merge: true }));
  });

  it("une personne qui n'a pas rejoint le Moment ne peut ni lire ni écrire", async () => {
    await seedTripWithOwnerMember();
    const bob = doc(testEnv.authenticatedContext(OTHER_UID).firestore(), ...path);
    await assertFails(getDoc(bob));
    await assertFails(setDoc(bob, { address: 'Ici', ...stamp(OTHER_UID) }));
    await assertFails(getDoc(doc(testEnv.unauthenticatedContext().firestore(), ...path)));
  });

  it('refuse un lien non web, un champ inconnu, un texte trop long, une fausse signature', async () => {
    await seedTripWithOwnerMember();
    const ref = doc(testEnv.authenticatedContext(OWNER_UID).firestore(), ...path);
    await assertFails(setDoc(ref, { listingUrl: 'javascript:alert(1)', ...stamp(OWNER_UID) }));
    await assertFails(setDoc(ref, { autre: 'x', ...stamp(OWNER_UID) }));
    await assertFails(setDoc(ref, { wifiCode: 'x'.repeat(101), ...stamp(OWNER_UID) }));
    await assertFails(setDoc(ref, { address: 'Ici', ...stamp(OTHER_UID) }));
  });
});

describe('trips/{tripId}/mealComments/{commentId}', () => {
  const path = ['trips', TRIP_ID, 'mealComments', 'c1'] as const;
  const mealPath = ['trips', TRIP_ID, 'meals', 'm1'] as const;
  const comment = (uid: string) => ({
    mealId: 'm1', text: 'Sans viande ?', authorUid: uid, authorName: uid, createdAt: serverTimestamp(), editedAt: null,
  });

  // Alice et Bob participent, Carla non ; le commentaire c1 est d'Alice.
  async function seedComment(): Promise<void> {
    await seedTripWithOwnerMember();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), 'trips', TRIP_ID, 'members', OTHER_UID), { uid: OTHER_UID });
      await setDoc(doc(ctx.firestore(), ...mealPath), { title: 'Lasagnes' });
      await setDoc(doc(ctx.firestore(), ...path), { ...comment(OWNER_UID), createdAt: Timestamp.now() });
    });
  }

  it('un participant lit et commente en son nom seulement, sur un plat existant', async () => {
    await seedComment();
    const bob = testEnv.authenticatedContext(OTHER_UID).firestore();
    const ref = doc(bob, 'trips', TRIP_ID, 'mealComments', 'c2');
    await assertSucceeds(getDocs(collection(bob, 'trips', TRIP_ID, 'mealComments')));
    await assertFails(setDoc(ref, comment(OWNER_UID)));
    await assertFails(setDoc(ref, { ...comment(OTHER_UID), text: '' }));
    await assertFails(setDoc(ref, { ...comment(OTHER_UID), text: 'x'.repeat(1001) }));
    await assertFails(setDoc(ref, { ...comment(OTHER_UID), mealId: 'absent' }));
    await assertSucceeds(setDoc(ref, comment(OTHER_UID)));
  });

  it('une personne hors du Moment ne lit ni ne commente', async () => {
    await seedComment();
    const carla = testEnv.authenticatedContext('carla').firestore();
    await assertFails(getDocs(collection(carla, 'trips', TRIP_ID, 'mealComments')));
    await assertFails(setDoc(doc(carla, 'trips', TRIP_ID, 'mealComments', 'c2'), comment('carla')));
  });

  it('chacun ne modifie et ne supprime que le sien', async () => {
    await seedComment();
    const alice = doc(testEnv.authenticatedContext(OWNER_UID).firestore(), ...path);
    const bob = doc(testEnv.authenticatedContext(OTHER_UID).firestore(), ...path);
    await assertFails(updateDoc(bob, { text: 'Autre', editedAt: serverTimestamp() }));
    await assertFails(deleteDoc(bob));
    await assertFails(updateDoc(alice, { authorName: 'Bob', editedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(alice, { text: 'Avec épinards', editedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(alice));
  });

  it("les commentaires d'un repas supprimé peuvent être nettoyés", async () => {
    await seedComment();
    await testEnv.withSecurityRulesDisabled(async (ctx) => deleteDoc(doc(ctx.firestore(), ...mealPath)));
    await assertSucceeds(deleteDoc(doc(testEnv.authenticatedContext(OTHER_UID).firestore(), ...path)));
  });
});
