// Tests des notifications (qui, quand, quoi), sans Firebase ni réseau.
//
// Lancer : npm run test:notifications
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { describe, it } from 'node:test';

const require = createRequire(import.meta.url);
const plan = require('../functions/lib/notifications/plan.js') as typeof import('../functions/src/notifications/plan');
const { composeCookReminders, composeGroup, detectEvents, dueGroups, eventId } = plan;

type QueueEvent = import('../functions/src/notifications/plan').QueueEvent;
type ItemInfo = import('../functions/src/notifications/plan').ItemInfo;
type TripContext = import('../functions/src/notifications/plan').TripContext;

const MIN = 60_000;
const NAMES: Record<string, string> = { ana: 'Ana', lou: 'Lou', max: 'Max', zoe: 'Zoé' };
const text = (s: string) => s.replace(/\u00a0/g, ' ');

function event(patch: Partial<QueueEvent>): QueueEvent {
  return {
    id: `${patch.type}-${patch.refId}`, tripId: 't', type: 'proposed', kind: 'meal', refId: 'x', actor: null,
    recipient: null, slotBefore: null, firstAt: 0, lastAt: patch.firstAt ?? 0, ...patch,
  };
}
function meal(title: string, by: string, patch: Partial<ItemInfo> = {}): ItemInfo {
  return { title, slot: null, proposedBy: by, proposedByName: NAMES[by], cooks: [], participants: null, votes: {}, ...patch };
}
function context(patch: Partial<TripContext>): TripContext {
  return {
    tripName: 'Noël en famille', active: true, today: '2026-12-23',
    members: Object.fromEntries(Object.entries(NAMES).map(([uid, displayName]) => [uid, { displayName, presence: null, joinedAt: -1 }])),
    items: {}, shopping: {}, ...patch,
  };
}
const read = (notices: ReturnType<typeof composeGroup>, lang: 'fr' | 'en' = 'fr') =>
  Object.fromEntries(notices.map((n) => [n.uid, `${text(n.text(lang).title)} | ${text(n.text(lang).body)}`]));

describe('regroupement', () => {
  it('10 recettes de Lou : une seule notification par personne, aucune pour Lou', () => {
    const events = Array.from({ length: 10 }, (_, i) => event({ refId: `m${i}`, actor: 'lou', firstAt: i * MIN }));
    assert.equal(dueGroups(events, 13 * MIN).length, 0);
    const [group, ...others] = dueGroups(events, 14 * MIN);
    assert.equal(others.length, 0);
    const items = Object.fromEntries(events.map((e, i) => [`meal/m${i}`, meal(`Plat ${i}`, 'lou')]));
    const sent = read(composeGroup(group, context({ items })));
    assert.deepEqual(Object.keys(sent), ['ana', 'max', 'zoe']);
    assert.equal(sent.ana, '10 nouveaux repas à voter | Lou a proposé Plat 0, Plat 1, Plat 2 et 7 autres. Noël en famille');
  });

  it('4 personnes, 1 repas chacune : chacun voit les 3 des autres', () => {
    const items = {
      'meal/a': meal('gratin', 'ana'), 'meal/l': meal('quiche', 'lou'),
      'meal/m': meal('raclette', 'max'), 'meal/z': meal('soupe', 'zoe'),
    };
    const events = [['a', 'ana'], ['l', 'lou'], ['m', 'max'], ['z', 'zoe']].map(([refId, actor], i) => event({ refId, actor, firstAt: i }));
    const groups = dueGroups(events, 6 * MIN);
    assert.equal(groups.length, 1);
    const sent = read(composeGroup(groups[0], context({ items })));
    assert.equal(sent.ana, '3 nouveaux repas à voter | Lou, Max et Zoé ont proposé quiche, raclette et soupe. Noël en famille');
    assert.equal(sent.lou, '3 nouveaux repas à voter | Ana, Max et Zoé ont proposé gratin, raclette et soupe. Noël en famille');
    assert.equal(Object.keys(sent).length, 4);
  });

  it('ajouts sans pause : envoi au plus tard après 30 minutes', () => {
    const events = Array.from({ length: 16 }, (_, i) => event({ refId: `m${i}`, firstAt: i * 2 * MIN }));
    assert.equal(dueGroups(events.slice(0, 15), 29 * MIN).length, 0);
    assert.equal(dueGroups(events, 30 * MIN).length, 1);
  });

  it('ce qui te concerne part après 1 minute, séparé par personne et par Moment', () => {
    const events = [
      event({ type: 'shopping', refId: 'a', recipient: 'ana' }), event({ type: 'shopping', refId: 'b', recipient: 'ana' }),
      event({ type: 'shopping', refId: 'c', recipient: 'max' }), event({ type: 'shopping', refId: 'd', recipient: 'ana', tripId: 'autre' }),
    ];
    assert.equal(dueGroups(events, 0.9 * MIN).length, 0);
    assert.deepEqual(dueGroups(events, MIN).map((g) => g.length), [2, 1, 1]);
  });
});

describe('dernier état', () => {
  it('repas supprimé ou déjà voté : rien', () => {
    const group = [event({ refId: 'a', actor: 'lou' }), event({ refId: 'b', actor: 'lou' })];
    const sent = read(composeGroup(group, context({ items: { 'meal/a': meal('Quiche', 'lou', { votes: { ana: 'yes' } }) } })));
    assert.deepEqual(Object.keys(sent), ['max', 'zoe']);
    assert.equal(sent.max, 'Lou propose : Quiche | Nouveau repas pour Noël en famille. Viens voter !');
  });

  it('activité déplacée puis remise au même horaire : rien ; sinon le bon horaire aux participants', () => {
    const slot = { day: '2026-12-24', startMinutes: 14 * 60, endMinutes: 16 * 60 };
    const e = event({ type: 'planned', kind: 'activity', refId: 'p', actor: 'max', slotBefore: '2026-12-24|840|960' });
    const items = { 'activity/p': meal('Patinoire', 'zoe', { slot, votes: { ana: 'yes', lou: 'no', max: 'yes' } }) };
    assert.equal(composeGroup([e], context({ items })).length, 0);
    const sent = read(composeGroup([{ ...e, slotBefore: '2026-12-24|600|660' }], context({ items })));
    assert.deepEqual(sent, {
      ana: "Changement : Patinoire | C'est maintenant jeudi 24 décembre à 14 h. Noël en famille",
      zoe: "Changement : Patinoire | C'est maintenant jeudi 24 décembre à 14 h. Noël en famille",
    });
  });

  it('repas planifié : seulement les présents', () => {
    const ctx = context({ items: { 'meal/q': meal('Quiche', 'lou', { slot: { day: '2026-12-25', period: 'soir' } }) } });
    ctx.members.max.presence = ['2026-12-24_soir'];
    const sent = read(composeGroup([event({ type: 'planned', refId: 'q', actor: 'lou' })], ctx));
    assert.deepEqual(Object.keys(sent), ['ana', 'zoe']);
    assert.equal(sent.ana, "C'est calé : Quiche | Rendez-vous vendredi 25 décembre au dîner. Noël en famille");
  });

  it('cuisine et courses : retiré, acheté ou fait par soi-même, rien', () => {
    const items = { 'meal/q': meal('Quiche', 'lou', { cooks: ['ana'], slot: { day: '2026-12-25', period: 'soir' } }), 'meal/r': meal('Raclette', 'lou') };
    const cook = (refId: string, actor: string) => event({ type: 'cook', refId, actor, recipient: 'ana' });
    assert.deepEqual(read(composeGroup([cook('q', 'lou'), cook('r', 'lou')], context({ items }))), {
      ana: 'Tu cuisines : Quiche | Lou compte sur toi vendredi 25 décembre au dîner. Noël en famille',
    });
    assert.equal(composeGroup([cook('q', 'ana')], context({ items })).length, 0);
    const shopping = {
      a: { name: 'lait', assignedTo: 'ana', done: false }, b: { name: 'pain', assignedTo: 'ana', done: false },
      c: { name: 'sel', assignedTo: 'ana', done: true }, d: { name: 'riz', assignedTo: 'max', done: false },
    };
    const group = ['a', 'b', 'c', 'd'].map((refId) => event({ type: 'shopping', kind: null, refId, actor: 'max', recipient: 'ana' }));
    assert.deepEqual(read(composeGroup(group, context({ shopping }))), {
      ana: '2 articles à acheter pour toi | Max compte sur toi : lait et pain. Noël en famille',
    });
  });

  it('Moment archivé : rien. Arrivée : tout le monde sauf la personne', () => {
    const joined = [event({ type: 'joined', kind: null, refId: 'zoe', actor: 'zoe' })];
    assert.equal(composeGroup(joined, context({ active: false })).length, 0);
    const sent = read(composeGroup(joined, context({})));
    assert.equal(sent.ana, 'Zoé a rejoint le Moment | Vous êtes maintenant 4 pour Noël en famille.');
    assert.equal(sent.zoe, undefined);
  });

  it('anglais', () => {
    const sent = read(composeGroup([event({ refId: 'a' })], context({ items: { 'meal/a': meal('Quiche', 'lou') } })), 'en');
    assert.equal(sent.ana, 'Lou suggests: Quiche | New meal for Noël en famille. Come and vote!');
  });
});

describe('détection', () => {
  const at = (ms: number) => ({ toMillis: () => ms });
  const base = { title: 'Quiche', proposedBy: 'lou', cooks: [], slot: null, yesCount: 0 };

  it('un vote ou une modification de recette ne note rien', () => {
    assert.deepEqual(detectEvents('meals', 'q', base, { ...base, yesCount: 1 }), []);
    assert.deepEqual(detectEvents('meals', 'q', base, { ...base, title: 'Quiche au thon' }), []);
    assert.deepEqual(detectEvents('votes', 'q', null, {}), []);
    assert.deepEqual(detectEvents('meals', 'q', base, null), []);
  });

  it('proposition avec cuisinier ; se désigner soi-même ne note rien', () => {
    const found = detectEvents('meals', 'q', null, { ...base, cooks: ['lou', 'ana'] });
    assert.deepEqual(found.map((e) => [e.type, e.recipient, e.actor]), [['proposed', null, 'lou'], ['cook', 'ana', 'lou']]);
  });

  it("l'auteur n'est retenu que si ce changement l'a écrit (testeurs restés en 1.3.0)", () => {
    const slot = { day: '2026-12-25', period: 'soir' };
    const old = { ...base, changedBy: 'max', changedAt: at(1) };
    assert.equal(detectEvents('meals', 'q', old, { ...old, slot })[0].actor, null);
    assert.equal(detectEvents('meals', 'q', old, { ...old, slot, changedBy: 'ana', changedAt: at(2) })[0].actor, 'ana');
  });

  it('même créneau, clés dans un autre ordre : pas de changement', () => {
    const before = { ...base, slot: { day: '2026-12-25', period: 'soir' } };
    assert.deepEqual(detectEvents('meals', 'q', before, { ...before, slot: { period: 'soir', day: '2026-12-25' } }), []);
  });

  it('courses : confié à quelqu’un d’autre seulement', () => {
    const item = { assignedTo: 'ana', changedBy: 'max', changedAt: at(1) };
    assert.equal(detectEvents('shoppingItems', 's', null, item)[0].recipient, 'ana');
    assert.deepEqual(detectEvents('shoppingItems', 's', null, { ...item, changedBy: 'ana' }), []);
    assert.deepEqual(detectEvents('shoppingItems', 's', item, { ...item, done: true }), []);
  });

  it('même changement, même ligne de file', () => {
    const [a] = detectEvents('meals', 'q', base, { ...base, slot: { day: '2026-12-25', period: 'soir' } });
    assert.equal(eventId('t', a), eventId('t', { ...a, actor: 'ana', slotBefore: 'x' }));
    assert.notEqual(eventId('t', a), eventId('t2', a));
  });
});

it('rappel de la veille : un message, déjeuner avant dîner', () => {
  const meals = [
    { id: 'r', title: 'Raclette', period: 'soir', servings: 6, cooks: ['ana'] },
    { id: 'q', title: 'Quiche', period: 'midi', servings: 6, cooks: ['ana', 'lou'] },
  ];
  assert.deepEqual(read(composeCookReminders('t', 'Noël en famille', Object.keys(NAMES), meals)), {
    ana: 'Demain, tu cuisines 2 repas | Quiche (déjeuner) et Raclette (dîner). Noël en famille',
    lou: 'Demain, tu cuisines : Quiche | Au déjeuner, pour 6 personnes. Noël en famille',
  });
});
