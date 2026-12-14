import type { User } from 'firebase/auth';

// Prénom Firebase (Google/Apple le renseignent) sinon partie locale de l'email
// (cas du compte email/mot de passe, où displayName reste null par défaut).
export function getUserDisplayName(user: User | null): string {
  if (!user) return '';
  return user.displayName?.split(' ')[0] ?? user.email?.split('@')[0] ?? '';
}

export function getInitials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase() || '?';
}

export function formatDateRange(start: Date, end: Date, locale: string): string {
  // Hors français, on laisse Intl construire la plage dans l'ordre de la
  // langue (« Jul 21 – 25, 2026 », « Mar 12 – Apr 8, 2027 ») : l'assemblage
  // à la main donnait un ordre français en anglais (tests par agents,
  // U-18). Le français garde son rendu habituel « 21 – 25 juil. 2026 ».
  if (!isFrench(locale)) {
    const fmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }) as Intl.DateTimeFormat & {
      formatRange?: (a: Date, b: Date) => string;
    };
    if (typeof fmt.formatRange === 'function') return fmt.formatRange(start, end);
  }
  const sameMonth = start.getMonth() === end.getMonth() && start.getFullYear() === end.getFullYear();
  if (sameMonth) {
    const day = new Intl.DateTimeFormat(locale, { day: 'numeric' });
    const monthYear = new Intl.DateTimeFormat(locale, { month: 'short', year: 'numeric' });
    return `${day.format(start)} – ${day.format(end)} ${monthYear.format(end)}`;
  }
  const full = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
  return `${full.format(start)} – ${full.format(end)}`;
}

// Liste des jours du voyage (bornes incluses) — sert à proposer un créneau
// planifié directement depuis la création d'une activité.
export function getTripDays(start: Date, end: Date): Date[] {
  const days: Date[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate());
  const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  while (cursor <= last) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

// Clé stable et triable pour un jour de voyage, stockée sur ActivitySlot.day
// (indépendante du fuseau/de la locale, contrairement à toISOString()).
export function toDayKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDayLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric', month: 'short' }).format(date);
}

// Version compacte (sans le mois) pour les badges à espace réduit, ex :
// "lun. 13" plutôt que "lun. 13 août" — le voyage donne déjà le contexte du
// mois.
export function formatDayShort(date: Date, locale: string): string {
  // Intl donne « 14 Sun » en anglais pour jour de semaine + numéro : on
  // remet le jour de la semaine devant, comme on l'attend (« Sun 14 »,
  // tests par agents, U-17). Le français donne déjà « dim. 14 ».
  if (locale.toLowerCase().startsWith('en')) return `${formatWeekdayShort(date, locale)} ${formatDayNumber(date, locale)}`;
  return new Intl.DateTimeFormat(locale, { weekday: 'short', day: 'numeric' }).format(date);
}

function isFrench(locale: string): boolean {
  return locale.toLowerCase().startsWith('fr');
}

// Jour de la semaine seul et numéro du jour seul — utilisés séparément (sur
// deux lignes) dans DayStrip et l'en-tête de WeekCalendar, façon
// references/vacances-copains/App.jsx (vc-dow / vc-dnum).
export function formatWeekdayShort(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
}

export function formatDayNumber(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(date);
}

// Formate des minutes depuis minuit (ActivitySlot.startMinutes/endMinutes)
// en heure lisible, ex : 14:00 (fr) ou 2:00 PM (en).
export function formatTimeOfDay(minutes: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(minutesToTimeDate(minutes));
}

// Conversions entre minutes-depuis-minuit (stockage) et Date (attendu par
// @react-native-community/datetimepicker en mode "time") — partagées entre
// SlotFields, ActivityForm et PlanActivityModal.
export function minutesToTimeDate(minutes: number): Date {
  const date = new Date();
  date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return date;
}

export function timeDateToMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

// Map id -> liste des items en conflit d'horaire avec lui : deux créneaux
// planifiés le même jour se chevauchent dès qu'ils se recoupent strictement
// (des créneaux qui se touchent bord à bord, ex. 12:00-14:00 et 14:00-17:00,
// ne comptent pas comme un conflit). O(n²) mais n reste petit (activités
// d'un seul voyage). Retourne les items eux-mêmes (pas juste leurs ids) pour
// que l'appelant puisse afficher leur nom sur le badge de conflit.
export function findConflicts<T extends { id: string; slot: { day: string; startMinutes: number; endMinutes: number } | null }>(
  items: T[]
): Map<string, T[]> {
  const conflicts = new Map<string, T[]>();
  const planned = items.filter((item): item is T & { slot: NonNullable<T['slot']> } => item.slot !== null);
  for (let i = 0; i < planned.length; i++) {
    for (let j = i + 1; j < planned.length; j++) {
      const a = planned[i];
      const b = planned[j];
      if (a.slot.day === b.slot.day && a.slot.startMinutes < b.slot.endMinutes && b.slot.startMinutes < a.slot.endMinutes) {
        if (!conflicts.has(a.id)) conflicts.set(a.id, []);
        if (!conflicts.has(b.id)) conflicts.set(b.id, []);
        conflicts.get(a.id)!.push(b);
        conflicts.get(b.id)!.push(a);
      }
    }
  }
  return conflicts;
}

// Statut parlant d'un voyage par rapport à aujourd'hui, pour la carte de
// l'accueil : "Demain", "Dans 12 jours", "Dans 7 mois", "En cours", "Terminé".
export type TripTiming =
  | { kind: 'tomorrow' }
  | { kind: 'days'; count: number }
  | { kind: 'months'; count: number }
  | { kind: 'ongoing' }
  | { kind: 'past' };

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getTripTiming(start: Date, end: Date, now: Date = new Date()): TripTiming {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const first = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const last = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  if (today > last) return { kind: 'past' };
  if (today >= first) return { kind: 'ongoing' };
  const days = Math.round((first - today) / MS_PER_DAY);
  if (days === 1) return { kind: 'tomorrow' };
  if (days <= 45) return { kind: 'days', count: days };
  return { kind: 'months', count: Math.round(days / 30.4) };
}
