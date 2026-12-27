// Textes des notifications (fr/en). L'app n'est pas ouverte quand elles
// arrivent : ils sont donc écrits ici, et non dans les fichiers i18n de l'app.
export type Lang = 'fr' | 'en';
export interface NotificationText {
  title: string;
  body: string;
}

export type Slot = { day: string; period?: string; startMinutes?: number; endMinutes?: number };

const NBSP = '\u00a0';
const MAX_NAMES = 3;

// « quiche, raclette et soupe », « quiche, raclette, soupe et 7 autres ».
export function joinNames(names: string[], lang: Lang): string {
  const and = lang === 'fr' ? 'et' : 'and';
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= MAX_NAMES) return `${names.slice(0, -1).join(', ')} ${and} ${names[names.length - 1]}`;
  const rest = names.length - MAX_NAMES;
  const others = lang === 'fr' ? (rest > 1 ? 'autres' : 'autre') : rest > 1 ? 'others' : 'other';
  return `${names.slice(0, MAX_NAMES).join(', ')} ${and} ${rest}${NBSP}${others}`;
}

export function formatDay(day: string, lang: Lang): string {
  // Midi UTC : le jour ne bascule dans aucun fuseau.
  return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00Z`));
}

export function formatPeriod(period: string | undefined, lang: Lang): string {
  if (lang === 'fr') return period === 'midi' ? 'déjeuner' : 'dîner';
  return period === 'midi' ? 'lunch' : 'dinner';
}

export function formatSlot(slot: Slot, lang: Lang): string {
  const day = formatDay(slot.day, lang);
  if (slot.period) return lang === 'fr' ? `${day} au ${formatPeriod(slot.period, lang)}` : `${day}, ${formatPeriod(slot.period, lang)}`;
  const start = slot.startMinutes ?? 0;
  const h = Math.floor(start / 60);
  const m = String(start % 60).padStart(2, '0');
  if (lang === 'en') return `${day} at ${h}:${m}`;
  return `${day} à ${h}${NBSP}h${m === '00' ? '' : `${NBSP}${m}`}`;
}

export interface ProposedItem {
  kind: 'meal' | 'activity';
  title: string;
  by: string;
}

export function proposedText(items: ProposedItem[], trip: string, lang: Lang): NotificationText {
  const isMeals = items.every((i) => i.kind === 'meal');
  const isActivities = items.every((i) => i.kind === 'activity');
  if (items.length === 1) {
    const { title, by } = items[0];
    if (lang === 'fr') {
      return {
        title: `${by} propose${NBSP}: ${title}`,
        body: `${isMeals ? 'Nouveau repas' : 'Nouvelle activité'} pour ${trip}. Viens voter${NBSP}!`,
      };
    }
    return { title: `${by} suggests: ${title}`, body: `New ${isMeals ? 'meal' : 'activity'} for ${trip}. Come and vote!` };
  }
  const authors = [...new Set(items.map((i) => i.by))];
  const titles = joinNames(items.map((i) => i.title), lang);
  const who = joinNames(authors, lang);
  const n = items.length;
  if (lang === 'fr') {
    const what = isMeals ? 'nouveaux repas' : isActivities ? 'nouvelles activités' : 'nouvelles idées';
    return {
      title: `${n} ${what} à voter`,
      body: `${who} ${authors.length > 1 ? 'ont' : 'a'} proposé ${titles}. ${trip}`,
    };
  }
  const what = isMeals ? 'new meals' : isActivities ? 'new activities' : 'new ideas';
  return { title: `${n} ${what} to vote on`, body: `${who} suggested ${titles}. ${trip}` };
}

export function plannedText(
  items: { title: string; slot: Slot; moved: boolean }[],
  trip: string,
  lang: Lang
): NotificationText {
  if (items.length === 1) {
    const { title, slot, moved } = items[0];
    const when = formatSlot(slot, lang);
    if (lang === 'fr') {
      return moved
        ? { title: `Changement${NBSP}: ${title}`, body: `C'est maintenant ${when}. ${trip}` }
        : { title: `C'est calé${NBSP}: ${title}`, body: `Rendez-vous ${when}. ${trip}` };
    }
    return moved
      ? { title: `Change: ${title}`, body: `It's now ${when}. ${trip}` }
      : { title: `It's set: ${title}`, body: `See you ${when}. ${trip}` };
  }
  const titles = joinNames(items.map((i) => i.title), lang);
  return lang === 'fr'
    ? { title: `${items.length} nouveautés au planning`, body: `${titles}. ${trip}` }
    : { title: `${items.length} updates to the schedule`, body: `${titles}. ${trip}` };
}

export function joinedText(names: string[], memberCount: number, trip: string, lang: Lang): NotificationText {
  const who = joinNames(names, lang);
  if (lang === 'fr') {
    return {
      title: `${who} ${names.length > 1 ? 'ont' : 'a'} rejoint le Moment`,
      body: `Vous êtes maintenant ${memberCount} pour ${trip}.`,
    };
  }
  return { title: `${who} joined the Moment`, body: `There are now ${memberCount} of you for ${trip}.` };
}

export function cookText(
  meals: { title: string; slot: Slot | null }[],
  actor: string | null,
  trip: string,
  lang: Lang
): NotificationText {
  const titles = joinNames(meals.map((m) => m.title), lang);
  if (lang === 'fr') {
    const count = `${actor ?? 'Le groupe'} compte sur toi`;
    if (meals.length > 1) return { title: `Tu cuisines ${meals.length} repas`, body: `${count}${NBSP}: ${titles}. ${trip}` };
    const when = meals[0].slot ? ` ${formatSlot(meals[0].slot, lang)}` : '';
    return { title: `Tu cuisines${NBSP}: ${titles}`, body: `${count}${when}. ${trip}` };
  }
  const count = `${actor ?? 'The group'} is counting on you`;
  if (meals.length > 1) return { title: `You're cooking ${meals.length} meals`, body: `${count}: ${titles}. ${trip}` };
  const when = meals[0].slot ? ` for ${formatSlot(meals[0].slot, lang)}` : '';
  return { title: `You're cooking: ${titles}`, body: `${count}${when}. ${trip}` };
}

export function shoppingText(names: string[], actor: string | null, trip: string, lang: Lang): NotificationText {
  const list = joinNames(names, lang);
  if (lang === 'fr') {
    return {
      title: names.length > 1 ? `${names.length} articles à acheter pour toi` : `Un article à acheter${NBSP}: ${list}`,
      body: `${actor ?? 'Le groupe'} compte sur toi${names.length > 1 ? `${NBSP}: ${list}` : ' pour les courses'}. ${trip}`,
    };
  }
  return {
    title: names.length > 1 ? `${names.length} items for you to buy` : `One item to buy: ${list}`,
    body: `${actor ?? 'The group'} is counting on you${names.length > 1 ? `: ${list}` : ' for the shopping'}. ${trip}`,
  };
}

export function cookReminderText(
  meals: { title: string; period: string; servings: number }[],
  trip: string,
  lang: Lang
): NotificationText {
  if (meals.length === 1) {
    const { title, period, servings } = meals[0];
    if (lang === 'fr') {
      return {
        title: `Demain, tu cuisines${NBSP}: ${title}`,
        body: `Au ${formatPeriod(period, lang)}, pour ${servings}${NBSP}personne${servings > 1 ? 's' : ''}. ${trip}`,
      };
    }
    return {
      title: `Tomorrow, you're cooking: ${title}`,
      body: `For ${formatPeriod(period, lang)}, ${servings} ${servings > 1 ? 'people' : 'person'}. ${trip}`,
    };
  }
  const list = joinNames(meals.map((m) => `${m.title} (${formatPeriod(m.period, lang)})`), lang);
  return lang === 'fr'
    ? { title: `Demain, tu cuisines ${meals.length} repas`, body: `${list}. ${trip}` }
    : { title: `Tomorrow, you're cooking ${meals.length} meals`, body: `${list}. ${trip}` };
}
