// js/db.js
export const db = new Dexie('ForgeDB');

db.version(1).stores({
  profile: 'id',
  templates: 'id, orderIndex',
  sessions: 'id, templateId, status, completedAt'
});

db.version(2).stores({
  profile: 'id',
  templates: 'id, orderIndex',
  sessions: 'id, templateId, status, completedAt',
  savedFoods: 'id, category',
  nutritionLogs: 'id, date'
});

db.version(3).stores({
  profile: 'id',
  templates: 'id, orderIndex',
  sessions: 'id, templateId, status, completedAt',
  savedFoods: 'id, category',
  nutritionLogs: 'id, date',
  bodyMetrics: 'date',
  dailyHabits: 'date',
  photos: 'id, date, category'
});

const INITIAL_TEMPLATES = [
  {
    id: 'upper-a',
    name: 'Upper A',
    orderIndex: 0,
    exercises: [
      { id: 'ua-1', exerciseId: 'incline-db-press', name: 'Incline Dumbbell Press', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'ua-2', exerciseId: 'flat-chest-press', name: 'Flat Chest Press Machine', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'ua-3', exerciseId: 'lat-pulldown', name: 'Lat Pulldown', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'ua-4', exerciseId: 'cable-lateral-raise', name: 'Cable Lateral Raise', targetSets: 3, repMin: 10, repMax: 15 },
      { id: 'ua-5', exerciseId: 'pec-deck', name: 'Pec Deck', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'ua-6', exerciseId: 'bayesian-curl', name: 'Bayesian Cable Curl', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'ua-7', exerciseId: 'overhead-tri-ext', name: 'Overhead Triceps Extension', targetSets: 2, repMin: 10, repMax: 15 }
    ]
  },
  {
    id: 'lower-a',
    name: 'Lower A',
    orderIndex: 1,
    exercises: [
      { id: 'la-1', exerciseId: 'hack-squat', name: 'Hack Squat', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'la-2', exerciseId: 'rdl', name: 'Romanian Deadlift', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'la-3', exerciseId: 'leg-extension', name: 'Leg Extension', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'la-4', exerciseId: 'leg-curl', name: 'Leg Curl', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'la-5', exerciseId: 'standing-calf-raise', name: 'Standing Calf Raise', targetSets: 2, repMin: 8, repMax: 15 },
      { id: 'la-6', exerciseId: 'cable-crunch', name: 'Cable Crunch', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'la-7', exerciseId: 'hanging-leg-raise', name: 'Hanging Leg Raise', targetSets: 2, repMin: 10, repMax: 15 }
    ]
  },
  {
    id: 'upper-b',
    name: 'Upper B',
    orderIndex: 2,
    exercises: [
      { id: 'ub-1', exerciseId: 'incline-smith-press', name: 'Incline Smith Press', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'ub-2', exerciseId: 'seated-cable-row', name: 'Seated Cable Row', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'ub-3', exerciseId: 'lat-pulldown-alt', name: 'Lat Pulldown or Alternative', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'ub-4', exerciseId: 'machine-shoulder-press', name: 'Machine Shoulder Press', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'ub-5', exerciseId: 'cable-upright-row', name: 'Cable Upright Row', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'ub-6', exerciseId: 'rear-delt-fly', name: 'Rear Delt Fly', targetSets: 2, repMin: 12, repMax: 20 },
      { id: 'ub-7', exerciseId: 'preacher-curl', name: 'Preacher Curl', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'ub-8', exerciseId: 'triceps-pushdown', name: 'Triceps Pushdown', targetSets: 2, repMin: 10, repMax: 15 }
    ]
  },
  {
    id: 'lower-b',
    name: 'Lower B',
    orderIndex: 3,
    exercises: [
      { id: 'lb-1', exerciseId: 'leg-press', name: 'Leg Press', targetSets: 2, repMin: 6, repMax: 10 },
      { id: 'lb-2', exerciseId: 'smith-split-squat', name: 'Smith Bulgarian Split Squat', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'lb-3', exerciseId: 'leg-curl', name: 'Leg Curl', targetSets: 2, repMin: 8, repMax: 12 },
      { id: 'lb-4', exerciseId: 'calf-raise', name: 'Calf Raise', targetSets: 2, repMin: 8, repMax: 15 },
      { id: 'lb-5', exerciseId: 'cable-crunch', name: 'Cable Crunch', targetSets: 2, repMin: 10, repMax: 15 },
      { id: 'lb-6', exerciseId: 'hanging-leg-raise', name: 'Hanging Leg Raise', targetSets: 2, repMin: 10, repMax: 15 }
    ]
  }
];

const INITIAL_FOODS = [
  // Protein Prep Boosters
  { id: 'f-eggs-2', name: '2 Large Eggs', calories: 145, protein: 12, category: 'prep' },
  { id: 'f-eggs-3', name: '3 Large Eggs', calories: 215, protein: 18, category: 'prep' },
  { id: 'f-chicken-150', name: 'Chicken Breast (150g cooked)', calories: 245, protein: 46, category: 'prep' },
  { id: 'f-tuna-can', name: 'Tinned Tuna in Water (1 can)', calories: 130, protein: 28, category: 'prep' },
  { id: 'f-sardines-can', name: 'Tinned Sardines (1 can)', calories: 210, protein: 23, category: 'prep' },
  { id: 'f-yoghurt-200', name: 'Plain Yoghurt (200g)', calories: 130, protein: 10, category: 'prep' },
  { id: 'f-milk-250', name: 'Full Cream Milk (250ml)', calories: 155, protein: 8, category: 'prep' },
  { id: 'f-beans-cup', name: 'Beans / Lentils (1 cup cooked)', calories: 230, protein: 15, category: 'prep' },
  // Household & Mozambican/Portuguese Meals (Editable estimates)
  { id: 'm-feijoada', name: 'Feijoada (1 generous bowl)', calories: 580, protein: 34, category: 'meal' },
  { id: 'm-caril-frango', name: 'Caril de Frango & Rice (1 plate)', calories: 640, protein: 38, category: 'meal' },
  { id: 'm-roast-chicken', name: 'Roasted Chicken, Sweet Potato & Salad', calories: 560, protein: 42, category: 'meal' },
  { id: 'm-spaghetti-chicken', name: 'Spaghetti with Chicken (1 plate)', calories: 610, protein: 36, category: 'meal' },
  { id: 'm-butter-chicken', name: 'Butter Chicken & Rice (1 plate)', calories: 720, protein: 35, category: 'meal' },
  { id: 'm-pasta-meat', name: 'Pasta with Meat Sauce (1 plate)', calories: 650, protein: 32, category: 'meal' }
];

export async function initDatabase() {
  const existingProfile = await db.profile.get('default');
  if (!existingProfile) {
    await db.profile.put({
      id: 'default',
      weightKg: 75,
      heightCm: 182,
      calorieTarget: 2250,
      proteinMin: 120,
      proteinMax: 150,
      nextTemplateId: 'upper-a'
    });
  }

  const templateCount = await db.templates.count();
  if (templateCount === 0) {
    await db.templates.bulkPut(INITIAL_TEMPLATES);
  }

  const foodCount = await db.savedFoods.count();
  if (foodCount === 0) {
    await db.savedFoods.bulkPut(INITIAL_FOODS);
  }
}