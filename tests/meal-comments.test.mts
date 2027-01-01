import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { commentAge, groupCommentsByMeal } from '../src/features/trips/mealComments.ts';
import type { MealComment } from '../src/types/mealComment.ts';

const now = new Date(2027, 0, 1, 14, 0);

describe('âge d’un commentaire', () => {
  const cases: [string, Date, object][] = [
    ['à l’instant', new Date(2027, 0, 1, 13, 59, 30), { kind: 'now' }],
    ['horloge en retard', new Date(2027, 0, 1, 14, 3), { kind: 'now' }],
    ['minutes', new Date(2027, 0, 1, 13, 15), { kind: 'minutes', count: 45 }],
    ['heures', new Date(2027, 0, 1, 11, 30), { kind: 'hours', count: 2 }],
    ['hier, même à minuit moins cinq', new Date(2026, 11, 31, 23, 55), { kind: 'yesterday' }],
    ['plus ancien', new Date(2026, 11, 30, 23, 55), { kind: 'date' }],
  ];
  for (const [label, date, expected] of cases) it(label, () => assert.deepEqual(commentAge(date, now), expected));
});

it('range les commentaires par plat, du plus ancien au plus récent', () => {
  const make = (id: string, mealId: string, hour: number): MealComment => ({
    id, mealId, text: id, authorUid: 'a', authorName: 'A', createdAt: new Date(2027, 0, 1, hour), editedAt: null,
  });
  const groups = groupCommentsByMeal([make('3', 'x', 12), make('1', 'x', 8), make('2', 'y', 9)]);
  assert.deepEqual(groups.get('x')?.map((c) => c.id), ['1', '3']);
  assert.deepEqual(groups.get('y')?.map((c) => c.id), ['2']);
});
