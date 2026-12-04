// js/progression.js
import { db } from './db.js';

export function estimate1RM(weightKg, reps) {
  if (!weightKg || !reps || reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
}

export async function getExerciseAnalytics(exerciseId, repMin, repMax) {
  const completed = await db.sessions
    .where('status')
    .equals('completed')
    .sortBy('completedAt');

  const history = [];
  let bestWeight = 0;
  let best1RM = 0;

  for (const session of completed) {
    const match = session.exercises.find((ex) => ex.exerciseId === exerciseId);
    if (!match) continue;

    const validSets = match.sets.filter((s) => s.completed && s.weightKg !== null && s.reps !== null);
    if (validSets.length === 0) continue;

    let sessionMaxWeight = 0;
    let sessionBest1RM = 0;

    for (const s of validSets) {
      if (s.weightKg > sessionMaxWeight) sessionMaxWeight = s.weightKg;
      const e1rm = estimate1RM(s.weightKg, s.reps);
      if (e1rm > sessionBest1RM) sessionBest1RM = e1rm;
    }

    if (sessionMaxWeight > bestWeight) bestWeight = sessionMaxWeight;
    if (sessionBest1RM > best1RM) best1RM = sessionBest1RM;

    history.push({
      date: session.completedAt,
      templateName: session.templateName,
      sets: validSets,
      notes: match.notes || '',
      maxWeight: sessionMaxWeight,
      best1RM: sessionBest1RM
    });
  }

  const lastEntry = history.length > 0 ? history[history.length - 1] : null;
  let suggestion = null;

  if (lastEntry && lastEntry.sets.length > 0) {
    const allHitTop = lastEntry.sets.every((s) => s.reps >= repMax);
    const topWeight = Math.max(...lastEntry.sets.map((s) => s.weightKg));
    const increment = exerciseId.includes('db') || exerciseId.includes('lateral') ? 2 : 2.5;

    if (allHitTop && topWeight > 0) {
      suggestion = {
        recommendedWeight: topWeight + increment,
        increment,
        reason: `Hit ${repMax}+ reps on all sets last session`
      };
    } else {
      suggestion = {
        recommendedWeight: topWeight,
        increment: 0,
        reason: `Stay at ${topWeight} kg and aim for ${repMin}–${repMax} reps`
      };
    }
  }

  return {
    history,
    lastEntry,
    bestWeight,
    best1RM,
    suggestion
  };
}