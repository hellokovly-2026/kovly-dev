import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, Timestamp, type DocumentSnapshot } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';

import {
  composeCookReminders,
  composeGroup,
  detectEvents,
  dueGroups,
  eventId,
  itemKey,
  type ItemInfo,
  type MemberInfo,
  type NewEvent,
  type QueueEvent,
  type TripContext,
} from './plan';
import { cleanReceipts, sendNotices } from './push';
import type { Slot } from './texts';

if (getApps().length === 0) initializeApp();

const REGION = 'europe-west1';
const TIME_ZONE = 'Europe/Paris';
// Jamais lue ni écrite par l'app (aucune règle Firestore ne l'ouvre).
const QUEUE = 'notificationQueue';
const QUEUE_LIMIT = 500;
const WATCHED = ['members', 'activities', 'meals', 'shoppingItems'];

function dayKey(date: Date): string {
  // en-CA donne « AAAA-MM-JJ ».
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date);
}

// 1. Quelqu'un agit : on note l'événement, sans rien envoyer.
export const onTripChange = onDocumentWritten(
  { document: 'trips/{tripId}/{collection}/{docId}', region: REGION, maxInstances: 10 },
  async (event) => {
    const { tripId, collection, docId } = event.params;
    if (!WATCHED.includes(collection)) return;
    const before = event.data?.before.data() ?? null;
    const after = event.data?.after.data() ?? null;
    await Promise.all(detectEvents(collection, docId, before, after).map((found) => enqueue(tripId, found)));
  }
);

async function enqueue(tripId: string, event: NewEvent): Promise<void> {
  const db = getFirestore();
  const ref = db.collection(QUEUE).doc(eventId(tripId, event));
  const proposedRef = db
    .collection(QUEUE)
    .doc(eventId(tripId, { ...event, type: 'proposed', recipient: null, slotBefore: null }));
  await db.runTransaction(async (transaction) => {
    const existing = await transaction.get(ref);
    // Proposé puis planifié dans la foulée par la même personne : la
    // notification « nouveau repas » suffit.
    if (event.type === 'planned' && !existing.exists) {
      const proposed = await transaction.get(proposedRef);
      if (proposed.exists && proposed.get('actor') === event.actor) return;
    }
    const now = Timestamp.now();
    if (existing.exists) transaction.update(ref, { actor: event.actor, lastAt: now });
    else transaction.set(ref, { ...event, tripId, firstAt: now, lastAt: now });
  });
}

function queueEvent(doc: DocumentSnapshot): QueueEvent {
  const data = doc.data()!;
  return {
    ...(data as Omit<QueueEvent, 'id' | 'firstAt' | 'lastAt'>),
    id: doc.id,
    firstAt: (data.firstAt as Timestamp).toMillis(),
    lastAt: (data.lastAt as Timestamp).toMillis(),
  };
}

// 2. Chaque minute : les groupes prêts partent, avec l'état du moment.
export const sendNotifications = onSchedule(
  { schedule: 'every 1 minutes', region: REGION, timeZone: TIME_ZONE, maxInstances: 1, timeoutSeconds: 120 },
  async () => {
    const db = getFirestore();
    const snapshot = await db.collection(QUEUE).orderBy('firstAt').limit(QUEUE_LIMIT).get();
    if (snapshot.empty) return;
    const docs = new Map(snapshot.docs.map((doc) => [doc.id, doc]));
    for (const group of dueGroups(snapshot.docs.map(queueEvent), Date.now())) {
      try {
        const notices = composeGroup(group, await loadContext(group));
        // Retirés avant l'envoi : au pire un message perdu, jamais en double.
        // Si un ajout arrive au même instant, le retrait échoue et le groupe
        // attend la minute suivante.
        const batch = db.batch();
        for (const event of group) {
          const doc = docs.get(event.id)!;
          batch.delete(doc.ref, { lastUpdateTime: doc.updateTime });
        }
        await batch.commit();
        await sendNotices(notices);
      } catch (error) {
        logger.warn('Groupe de notifications remis à plus tard', { type: group[0].type, error: String(error) });
      }
    }
  }
);

async function loadContext(group: QueueEvent[]): Promise<TripContext> {
  const trip = getFirestore().collection('trips').doc(group[0].tripId);
  const [tripSnap, memberSnaps] = await Promise.all([trip.get(), trip.collection('members').get()]);
  const context: TripContext = {
    tripName: (tripSnap.get('name') as string | undefined) ?? '',
    active: tripSnap.exists && tripSnap.get('status') !== 'archived',
    today: dayKey(new Date()),
    members: Object.fromEntries(memberSnaps.docs.map((doc) => [doc.id, memberInfo(doc)])),
    items: {},
    shopping: {},
  };
  await Promise.all(
    group.map(async (event) => {
      if (event.type === 'shopping') {
        const doc = await trip.collection('shoppingItems').doc(event.refId).get();
        if (!doc.exists) return;
        context.shopping[event.refId] = {
          // Article venu d'un repas : son nom est le début de sa clé
          // (ingredientKey dans l'app, « nom||unité »).
          name: (doc.get('name') as string | null | undefined) ?? event.refId.split('||')[0],
          assignedTo: (doc.get('assignedTo') as string | null | undefined) ?? null,
          done: doc.get('done') === true,
        };
        return;
      }
      if (!event.kind) return;
      const ref = trip.collection(event.kind === 'meal' ? 'meals' : 'activities').doc(event.refId);
      const [doc, votes] = await Promise.all([ref.get(), ref.collection('votes').get()]);
      if (doc.exists) {
        context.items[itemKey(event.kind, event.refId)] = itemInfo(
          doc,
          Object.fromEntries(votes.docs.map((vote) => [vote.id, vote.get('value') as string]))
        );
      }
    })
  );
  return context;
}

function memberInfo(doc: DocumentSnapshot): MemberInfo {
  return {
    displayName: doc.get('displayName') as string,
    presence: (doc.get('presence') as string[] | null | undefined) ?? null,
    joinedAt: (doc.get('joinedAt') as Timestamp | undefined)?.toMillis() ?? 0,
  };
}

function itemInfo(doc: DocumentSnapshot, votes: Record<string, string>): ItemInfo {
  return {
    title: ((doc.get('title') ?? doc.get('name')) as string | undefined) ?? '',
    slot: (doc.get('slot') as Slot | null | undefined) ?? null,
    proposedBy: doc.get('proposedBy') as string,
    proposedByName: doc.get('proposedByName') as string,
    cooks: (doc.get('cooks') as string[] | undefined) ?? [],
    participants: (doc.get('participants') as string[] | null | undefined) ?? null,
    votes,
  };
}

// 3. Chaque soir à 18 h : « Demain, tu cuisines ».
export const remindCooks = onSchedule(
  { schedule: '0 18 * * *', region: REGION, timeZone: TIME_ZONE, maxInstances: 1, timeoutSeconds: 300 },
  async () => {
    const db = getFirestore();
    const now = Date.now();
    const tomorrow = dayKey(new Date(now + 24 * 60 * 60 * 1000));
    // Marge d’un jour : la fin du Moment est enregistrée à minuit, à
    // l'heure du téléphone qui l'a créé.
    const trips = await db
      .collection('trips')
      .where('endDate', '>=', Timestamp.fromMillis(now - 24 * 60 * 60 * 1000))
      .get();
    for (const trip of trips.docs) {
      if (trip.get('status') === 'archived') continue;
      try {
        const meals = await trip.ref.collection('meals').where('slot.day', '==', tomorrow).get();
        if (meals.empty) continue;
        const members = await trip.ref.collection('members').get();
        await sendNotices(
          composeCookReminders(
            trip.id,
            trip.get('name') as string,
            members.docs.map((doc) => doc.id),
            meals.docs.map((doc) => ({
              id: doc.id,
              title: doc.get('title') as string,
              period: doc.get('slot.period') as string,
              servings: doc.get('servings') as number,
              cooks: (doc.get('cooks') as string[] | undefined) ?? [],
            }))
          )
        );
      } catch (error) {
        logger.error('Rappel cuisine échoué', { tripId: trip.id, error: String(error) });
      }
    }
    await cleanReceipts();
  }
);
