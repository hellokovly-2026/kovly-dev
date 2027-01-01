import type { MealComment } from '../../types/mealComment';

// Du plus ancien au plus récent, comme une discussion.
export function groupCommentsByMeal(comments: MealComment[]): Map<string, MealComment[]> {
  const groups = new Map<string, MealComment[]>();
  [...comments]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .forEach((comment) => {
      const group = groups.get(comment.mealId);
      if (group) group.push(comment);
      else groups.set(comment.mealId, [comment]);
    });
  return groups;
}

export type CommentAge = { kind: 'now' | 'yesterday' | 'date' } | { kind: 'minutes' | 'hours'; count: number };

// « à l'instant », « il y a 2 h », « hier », puis la date.
export function commentAge(date: Date, now: Date): CommentAge {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  // Une horloge de téléphone un peu en retard ne doit pas donner « -2 min ».
  if (minutes < 1) return { kind: 'now' };
  if (minutes < 60) return { kind: 'minutes', count: minutes };
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (date >= midnight) return { kind: 'hours', count: Math.floor(minutes / 60) };
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  return { kind: date >= yesterday ? 'yesterday' : 'date' };
}
