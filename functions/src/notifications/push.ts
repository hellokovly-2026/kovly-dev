import { getFirestore, Timestamp, type DocumentReference } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';

import type { Notice } from './plan';
import type { Lang } from './texts';

const SEND_URL = 'https://exp.host/--/api/v2/push/send';
const RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';
// Limites d'Expo : 100 messages par envoi, 1 000 reçus par lecture.
const SEND_CHUNK = 100;
const RECEIPT_CHUNK = 1000;

interface Ticket {
  status: 'ok' | 'error';
  id?: string;
  message?: string;
  details?: { error?: string };
}

function chunks<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`Expo push ${response.status}`);
  return ((await response.json()) as { data: T }).data;
}

// Envoie chaque message aux appareils de la personne, dans la langue de
// l'appareil, si elle n'a pas coupé ce type de notification.
export async function sendNotices(notices: Notice[]): Promise<void> {
  if (notices.length === 0) return;
  const db = getFirestore();
  const uids = [...new Set(notices.map((notice) => notice.uid))];
  const recipients = new Map(
    await Promise.all(
      uids.map(async (uid) => {
        const [devices, settings] = await Promise.all([
          db.collection('pushDevices').where('uid', '==', uid).get(),
          db.doc(`users/${uid}/settings/notifications`).get(),
        ]);
        return [uid, { devices: devices.docs, settings: settings.data() ?? {} }] as const;
      })
    )
  );

  const messages = notices.flatMap((notice) => {
    const { devices, settings } = recipients.get(notice.uid)!;
    if (settings[notice.channel] === false) return [];
    return devices.map((device) => {
      const lang: Lang = device.get('language') === 'en' ? 'en' : 'fr';
      return {
        ref: device.ref,
        payload: {
          to: device.id,
          ...notice.text(lang),
          data: notice.data,
          sound: 'default',
          channelId: notice.channel,
        },
      };
    });
  });

  for (const chunk of chunks(messages, SEND_CHUNK)) {
    try {
      const tickets = await postJson<Ticket[]>(SEND_URL, chunk.map((message) => message.payload));
      const batch = db.batch();
      tickets.forEach((ticket, index) => {
        const { ref } = chunk[index];
        if (ticket.status === 'ok' && ticket.id) {
          batch.set(db.collection('pushTickets').doc(ticket.id), { device: ref, at: Timestamp.now() });
        } else {
          handleFailure(ticket, ref, (dead) => batch.delete(dead));
        }
      });
      await batch.commit();
    } catch (error) {
      // Une notification perdue vaut mieux qu'une notification en double :
      // pas de nouvel essai.
      logger.error('Envoi des notifications échoué', { count: chunk.length, error: String(error) });
    }
  }
}

function handleFailure(ticket: Ticket, ref: DocumentReference, remove: (ref: DocumentReference) => void): void {
  // App désinstallée ou notifications coupées : on oublie l'appareil.
  if (ticket.details?.error === 'DeviceNotRegistered') remove(ref);
  else logger.warn('Notification refusée', { error: ticket.details?.error ?? ticket.message });
}

// Une fois par jour : Expo dit après coup quels appareils n'existent plus.
export async function cleanReceipts(): Promise<void> {
  const db = getFirestore();
  const before = Timestamp.fromMillis(Date.now() - 20 * 60 * 1000);
  const tickets = await db.collection('pushTickets').where('at', '<=', before).limit(RECEIPT_CHUNK).get();
  if (tickets.empty) return;
  const receipts = await postJson<Record<string, Ticket>>(RECEIPTS_URL, { ids: tickets.docs.map((doc) => doc.id) });
  for (const chunk of chunks(tickets.docs, 200)) {
    const batch = db.batch();
    const dead = new Set<string>();
    for (const doc of chunk) {
      const receipt = receipts[doc.id];
      const device = doc.get('device') as DocumentReference;
      if (receipt?.status === 'error' && !dead.has(device.path)) {
        handleFailure(receipt, device, (ref) => {
          dead.add(ref.path);
          batch.delete(ref);
        });
      }
      batch.delete(doc.ref);
    }
    await batch.commit();
  }
}
