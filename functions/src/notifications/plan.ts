import { createHash } from 'node:crypto';

import {
  cookReminderText,
  cookText,
  joinedText,
  plannedText,
  proposedText,
  shoppingText,
  type Lang,
  type NotificationText,
  type Slot,
} from './texts';

// Logique des notifications, sans Firebase (testée dans
// tests/notifications.test.mts) : qui prévenir, quand, et de quoi.

export type EventType = 'proposed' | 'planned' | 'joined' | 'cook' | 'shopping';
export type ItemKind = 'meal' | 'activity';

// Une ligne de la file d'attente. On n'y garde pas le contenu : il est relu
// au moment de l'envoi, pour que seul le dernier état compte.
export interface QueueEvent {
  id: string;
  tripId: string;
  type: EventType;
  kind: ItemKind | null;
  refId: string;
  // Qui a fait le changement ; null si une ancienne version de l'app ne le dit pas.
  actor: string | null;
  // Personne désignée (cuisine, courses).
  recipient: string | null;
  // Créneau avant le premier changement (planned).
  slotBefore: string | null;
  firstAt: number;
  lastAt: number;
}

const SECOND = 1000;
const MINUTE = 60 * SECOND;
// Le groupe : 5 min sans nouveauté, 30 min au plus. Ce qui concerne une
// personne : 1 min, 5 min au plus.
export const DELAYS = {
  group: { quiet: 5 * MINUTE, max: 30 * MINUTE },
  personal: { quiet: MINUTE, max: 5 * MINUTE },
};

export type Channel = 'personal' | 'group' | 'reminders';

export function channelOf(type: EventType): 'personal' | 'group' {
  return type === 'cook' || type === 'shopping' ? 'personal' : 'group';
}

function groupKey(event: QueueEvent): string {
  return [event.tripId, event.type, event.recipient ?? ''].join('|');
}

// Regroupe par Moment et par type (et par personne désignée), et ne garde
// que les groupes prêts à partir. Peu importe qui est l'auteur : 4 personnes
// qui proposent chacune un repas font un seul groupe.
export function dueGroups(events: QueueEvent[], now: number): QueueEvent[][] {
  const groups = new Map<string, QueueEvent[]>();
  for (const event of events) {
    const key = groupKey(event);
    groups.set(key, [...(groups.get(key) ?? []), event]);
  }
  return [...groups.values()].filter((group) => {
    const { quiet, max } = DELAYS[channelOf(group[0].type)];
    const last = Math.max(...group.map((e) => e.lastAt));
    const first = Math.min(...group.map((e) => e.firstAt));
    return now - last >= quiet || now - first >= max;
  });
}

export interface MemberInfo {
  displayName: string;
  presence: string[] | null;
  joinedAt: number;
}

export interface ItemInfo {
  title: string;
  slot: Slot | null;
  proposedBy: string;
  proposedByName: string;
  cooks: string[];
  participants: string[] | null;
  // uid → vote.
  votes: Record<string, string>;
}

export interface ShoppingInfo {
  name: string;
  assignedTo: string | null;
  done: boolean;
}

// État actuel du Moment, relu à l'envoi. Une entrée absente = supprimée.
export interface TripContext {
  tripName: string;
  active: boolean;
  // Jour courant « AAAA-MM-JJ ».
  today: string;
  members: Record<string, MemberInfo>;
  items: Record<string, ItemInfo>;
  shopping: Record<string, ShoppingInfo>;
}

export interface Notice {
  uid: string;
  channel: Channel;
  data: Record<string, string>;
  text: (lang: Lang) => NotificationText;
}

export function itemKey(kind: string | null, refId: string): string {
  return `${kind}/${refId}`;
}

export function slotKey(slot: Slot | null | undefined): string | null {
  if (!slot) return null;
  return slot.period ? `${slot.day}|${slot.period}` : `${slot.day}|${slot.startMinutes}|${slot.endMinutes}`;
}

function isPresent(member: MemberInfo, slot: Slot): boolean {
  return member.presence === null || member.presence.includes(`${slot.day}_${slot.period}`);
}

function openItem(tripId: string, kind: string | null, refId: string): Record<string, string> {
  return { tripId, target: kind === 'meal' ? 'meal' : 'activity', id: refId };
}

export function composeGroup(group: QueueEvent[], ctx: TripContext): Notice[] {
  if (group.length === 0 || !ctx.active) return [];
  const { tripId, type } = group[0];
  const events = [...group].sort((a, b) => a.firstAt - b.firstAt);
  const uids = Object.keys(ctx.members);
  const nameOf = (uid: string | null) => (uid && ctx.members[uid]?.displayName) || null;
  const notices: Notice[] = [];

  if (type === 'proposed') {
    for (const uid of uids) {
      const mine = events.filter((event) => {
        const item = ctx.items[itemKey(event.kind, event.refId)];
        if (!item || item.proposedBy === uid) return false;
        // Déjà vu : la personne a voté, ou est arrivée après la proposition.
        return !(uid in item.votes) && ctx.members[uid].joinedAt <= event.lastAt;
      });
      if (mine.length === 0) continue;
      const items = mine.map((event) => {
        const item = ctx.items[itemKey(event.kind, event.refId)];
        return { kind: event.kind as ItemKind, title: item.title, by: nameOf(item.proposedBy) ?? item.proposedByName };
      });
      const target = items.every((i) => i.kind === 'meal') ? 'Meals' : 'Activities';
      notices.push({
        uid,
        channel: 'group',
        data: mine.length === 1 ? openItem(tripId, mine[0].kind, mine[0].refId) : { tripId, target },
        text: (lang) => proposedText(items, ctx.tripName, lang),
      });
    }
  }

  if (type === 'planned') {
    const changed = events.flatMap((event) => {
      const item = ctx.items[itemKey(event.kind, event.refId)];
      // Supprimé, remis « non planifié », revenu à l'horaire de départ ou déjà passé.
      if (!item?.slot || slotKey(item.slot) === event.slotBefore || item.slot.day < ctx.today) return [];
      return [{ event, item, slot: item.slot }];
    });
    for (const uid of uids) {
      const mine = changed.filter(({ event, item, slot }) => {
        if (event.actor === uid) return false;
        if (event.kind === 'meal') return isPresent(ctx.members[uid], slot) || item.cooks.includes(uid);
        const participants =
          item.participants ?? Object.keys(item.votes).filter((voter) => item.votes[voter] === 'yes');
        return participants.includes(uid) || item.proposedBy === uid;
      });
      if (mine.length === 0) continue;
      const items = mine.map(({ event, item, slot }) => ({ title: item.title, slot, moved: event.slotBefore !== null }));
      notices.push({
        uid,
        channel: 'group',
        data: mine.length === 1 ? openItem(tripId, mine[0].event.kind, mine[0].event.refId) : { tripId, target: 'Planning' },
        text: (lang) => plannedText(items, ctx.tripName, lang),
      });
    }
  }

  if (type === 'joined') {
    for (const uid of uids) {
      const names = events
        .filter((event) => event.refId !== uid && ctx.members[event.refId])
        .filter((event) => ctx.members[uid].joinedAt <= event.firstAt)
        .map((event) => ctx.members[event.refId].displayName);
      if (names.length === 0) continue;
      notices.push({
        uid,
        channel: 'group',
        data: { tripId, target: 'Activities' },
        text: (lang) => joinedText(names, uids.length, ctx.tripName, lang),
      });
    }
  }

  const uid = group[0].recipient;
  if ((type === 'cook' || type === 'shopping') && uid && ctx.members[uid]) {
    const mine = events.filter((event) => {
      if (event.actor === uid) return false;
      if (type === 'cook') {
        const meal = ctx.items[itemKey('meal', event.refId)];
        return !!meal && meal.cooks.includes(uid) && !(meal.slot && meal.slot.day < ctx.today);
      }
      const article = ctx.shopping[event.refId];
      return !!article && article.assignedTo === uid && !article.done;
    });
    if (mine.length > 0) {
      // Un seul nom si une seule personne a tout confié, sinon « Le groupe ».
      const actors = [...new Set(mine.map((event) => event.actor))];
      const actor = actors.length === 1 ? nameOf(actors[0]) : null;
      if (type === 'cook') {
        const meals = mine.map((event) => ctx.items[itemKey('meal', event.refId)]);
        notices.push({
          uid,
          channel: 'personal',
          data: mine.length === 1 ? openItem(tripId, 'meal', mine[0].refId) : { tripId, target: 'Meals' },
          text: (lang) => cookText(meals, actor, ctx.tripName, lang),
        });
      } else {
        const names = mine.map((event) => ctx.shopping[event.refId].name);
        notices.push({
          uid,
          channel: 'personal',
          data: { tripId, target: 'Shopping' },
          text: (lang) => shoppingText(names, actor, ctx.tripName, lang),
        });
      }
    }
  }
  return notices;
}

export interface ReminderMeal {
  id: string;
  title: string;
  period: string;
  servings: number;
  cooks: string[];
}

// La veille à 18 h : un seul message par personne et par Moment.
export function composeCookReminders(
  tripId: string,
  tripName: string,
  memberUids: string[],
  meals: ReminderMeal[]
): Notice[] {
  const ordered = [...meals].sort((a, b) => (a.period === b.period ? 0 : a.period === 'midi' ? -1 : 1));
  return memberUids.flatMap((uid): Notice[] => {
    const mine = ordered.filter((meal) => meal.cooks.includes(uid));
    if (mine.length === 0) return [];
    return [
      {
        uid,
        channel: 'reminders',
        data: mine.length === 1 ? openItem(tripId, 'meal', mine[0].id) : { tripId, target: 'Meals' },
        text: (lang) => cookReminderText(mine, tripName, lang),
      },
    ];
  });
}

// ---- Détection : ce qu'un changement de document ajoute à la file. ----

type Data = Record<string, unknown>;
export type NewEvent = Omit<QueueEvent, 'id' | 'firstAt' | 'lastAt' | 'tripId'>;

function sameInstant(a: unknown, b: unknown): boolean {
  const ms = (value: unknown) => (value as { toMillis?: () => number } | null | undefined)?.toMillis?.() ?? null;
  return ms(a) === ms(b);
}

// changedBy n'est fiable que si changedAt a bougé avec ce changement : une
// version plus ancienne de l'app laisse le nom de la personne précédente.
function actorOf(before: Data | null, after: Data): string | null {
  if (typeof after.changedBy !== 'string') return null;
  if (before && sameInstant(before.changedAt, after.changedAt)) return null;
  return after.changedBy;
}

export function detectEvents(collection: string, refId: string, before: Data | null, after: Data | null): NewEvent[] {
  if (!after) return [];
  const base = { refId, kind: null, recipient: null, slotBefore: null };

  if (collection === 'members') return before ? [] : [{ ...base, type: 'joined', actor: refId }];

  if (collection === 'shoppingItems') {
    const assignedTo = after.assignedTo as string | null | undefined;
    if (!assignedTo || assignedTo === before?.assignedTo) return [];
    const actor = actorOf(before, after);
    return actor === assignedTo ? [] : [{ ...base, type: 'shopping', actor, recipient: assignedTo }];
  }

  if (collection !== 'meals' && collection !== 'activities') return [];
  const kind: ItemKind = collection === 'meals' ? 'meal' : 'activity';
  const actor = before ? actorOf(before, after) : (after.proposedBy as string);
  const events: NewEvent[] = [];

  if (!before) events.push({ ...base, kind, type: 'proposed', actor });
  else {
    const slotBefore = slotKey(before.slot as Slot | null);
    const slotAfter = slotKey(after.slot as Slot | null);
    if (slotBefore !== slotAfter) events.push({ ...base, kind, type: 'planned', actor, slotBefore });
  }
  if (kind === 'meal') {
    const previous = (before?.cooks as string[] | undefined) ?? [];
    for (const uid of new Set((after.cooks as string[] | undefined) ?? [])) {
      if (!previous.includes(uid) && uid !== actor) events.push({ ...base, kind, type: 'cook', actor, recipient: uid });
    }
  }
  return events;
}

// Même changement = même ligne : dix allers-retours n'en font qu'une.
export function eventId(tripId: string, event: NewEvent): string {
  const key = [tripId, event.type, event.kind, event.refId, event.recipient].join('|');
  return createHash('sha256').update(key).digest('hex');
}
