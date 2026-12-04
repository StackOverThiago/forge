// js/journey.js
import { db } from './db.js';

const CHECKPOINTS = [
  {
    week: 1,
    minDays: 1,
    title: 'Week 1: Baseline Locked In',
    message: 'Your Upper/Lower rotation and baseline weights are recorded. Focus on hitting 120–150g protein and learning the movements.'
  },
  {
    week: 2,
    minDays: 7,
    title: 'Week 2: Neural Adaptation & Routine',
    message: 'Strength jumps right now are your nervous system getting more efficient. Keep logging every set and hitting your 30-min walks.'
  },
  {
    week: 4,
    minDays: 18,
    title: 'Month 1 (4 Weeks): Habit & Pump Consistency',
    message: 'Your posture routine and protein habits should feel automatic now. Expect fuller muscle bellies in your shoulders and chest.'
  },
  {
    week: 6,
    minDays: 28,
    title: '6-Week Checkpoint: Visible Upper-Body Changes',
    message: 'You have hit 6 weeks. At 182 cm, this is where lateral delts, upper chest, and lat width start showing noticeable visual changes—take a fresh front & back check-in photo.'
  },
  {
    week: 8,
    minDays: 38,
    title: '8-Week Checkpoint: Recomp & Waist Tightening',
    message: 'Two full months of progressive overload + 2,250 kcal discipline. Compare your 7-day average weight and waist measurement against Week 1.'
  },
  {
    week: 12,
    minDays: 55,
    title: '12-Week Transformation Milestone',
    message: 'A full 3-month training block complete. Compare your side-by-side photos from Day 1—shoulders, back thickness, and V-taper should look markedly sharper.'
  }
];

export async function getJourneyProgress() {
  const uniqueDays = new Set();

  const sessions = await db.sessions.where('status').equals('completed').toArray();
  sessions.forEach((s) => {
    if (s.completedAt) uniqueDays.add(new Date(s.completedAt).toLocaleDateString('en-CA'));
  });

  const meals = await db.nutritionLogs.toArray();
  meals.forEach((m) => m.date && uniqueDays.add(m.date));

  const metrics = await db.bodyMetrics.toArray();
  metrics.forEach((b) => b.date && uniqueDays.add(b.date));

  const habits = await db.dailyHabits.toArray();
  habits.forEach((h) => {
    if (h.walkDone || (h.postureDoneIds && h.postureDoneIds.length > 0)) {
      uniqueDays.add(h.date);
    }
  });

  const photos = await db.photos.toArray();
  photos.forEach((p) => p.date && uniqueDays.add(p.date));

  const sortedDays = Array.from(uniqueDays).sort();
  const totalDays = sortedDays.length;

  let elapsedWeeks = 1;
  if (sortedDays.length > 0) {
    const firstDate = new Date(sortedDays[0]);
    const diffDays = Math.max(0, Math.floor((Date.now() - firstDate.getTime()) / 86400000));
    elapsedWeeks = Math.floor(diffDays / 7) + 1;
  }

  // Determine highest unlocked checkpoint and next upcoming checkpoint
  let currentCheckpoint = CHECKPOINTS[0];
  let nextCheckpoint = CHECKPOINTS[1] || null;

  for (let i = 0; i < CHECKPOINTS.length; i++) {
    if (elapsedWeeks >= CHECKPOINTS[i].week && totalDays >= CHECKPOINTS[i].minDays) {
      currentCheckpoint = CHECKPOINTS[i];
      nextCheckpoint = CHECKPOINTS[i + 1] || null;
    }
  }

  const progressToNext = nextCheckpoint
    ? Math.min(100, Math.round((totalDays / nextCheckpoint.minDays) * 100))
    : 100;

  return {
    totalDays,
    elapsedWeeks,
    startDate: sortedDays[0] || null,
    currentCheckpoint,
    nextCheckpoint,
    progressToNext
  };
}