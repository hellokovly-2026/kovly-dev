import { MEAL_COURSES, MEAL_PERIOD_TIMES, type Meal, type MealPeriodId } from '../../types/meal';

// Un créneau de repas planifié (jour + Midi/Soir) qui regroupe ses plats,
// avec la plage horaire indicative du créneau — même forme qu'une activité
// planifiée, pour pouvoir passer les deux à findConflicts.
export interface PlannedMealSlot {
  id: string;
  name: string;
  day: string;
  period: MealPeriodId;
  meals: Meal[];
  slot: { day: string; startMinutes: number; endMinutes: number };
}

export function groupPlannedMeals(meals: Meal[]): PlannedMealSlot[] {
  const bySlot = new Map<string, PlannedMealSlot>();
  meals.forEach((meal) => {
    if (!meal.slot) return;
    const id = `meals-${meal.slot.day}|${meal.slot.period}`;
    const times = MEAL_PERIOD_TIMES[meal.slot.period];
    const group = bySlot.get(id) ?? {
      id,
      name: '',
      day: meal.slot.day,
      period: meal.slot.period,
      meals: [],
      slot: { day: meal.slot.day, startMinutes: times.startMinutes, endMinutes: times.endMinutes },
    };
    group.meals.push(meal);
    bySlot.set(id, group);
  });
  return [...bySlot.values()].map((group) => {
    const sorted = [...group.meals].sort((a, b) => MEAL_COURSES.indexOf(a.course) - MEAL_COURSES.indexOf(b.course));
    return { ...group, meals: sorted, name: sorted.map((meal) => meal.title).join(', ') };
  });
}
