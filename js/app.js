// js/app.js
import { db, initDatabase } from './db.js';
import { renderDashboard, applyTheme, ACCENTS } from './views/dashboard.js';
import { renderWorkout } from './views/workout.js';
import { renderNutrition } from './views/nutrition.js';
import { renderProgress } from './views/progress.js';

let currentTab = 'dashboard';

async function updateHeaderBadge() {
  const profile = await db.profile.get('default');
  const template = await db.templates.get(profile.nextTemplateId);
  const badge = document.getElementById('rotation-badge');
  if (badge && template) badge.textContent = `Next: ${template.name}`;
}

async function navigate(tab) {
  currentTab = tab;
  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  const oldContainer = document.getElementById('app-content');
  const container = oldContainer.cloneNode(false);
  oldContainer.parentNode.replaceChild(container, oldContainer);

  await updateHeaderBadge();

  if (tab === 'dashboard') {
    await renderDashboard(container, {
      onStartWorkout: () => navigate('workout')
    });
  } else if (tab === 'workout') {
    await renderWorkout(container, {
      onWorkoutFinished: () => navigate('dashboard')
    });
  } else if (tab === 'nutrition') {
    await renderNutrition(container);
  } else if (tab === 'progress') {
    await renderProgress(container);
  }
}

async function boot() {
  await initDatabase();

  const profile = await db.profile.get('default');
  const themeMode = profile?.themeMode || profile?.mode || 'dark';
  const savedAccent = profile?.themeAccent || profile?.accent || profile?.theme;
  const themeAccent = ACCENTS[savedAccent] ? savedAccent : savedAccent === 'rose' ? 'pink' : 'green';
  if (profile) {
    profile.themeMode = themeMode;
    profile.themeAccent = themeAccent;
    await db.profile.put(profile);
  }
  applyTheme(profile?.themeMode || 'dark', profile?.themeAccent || 'green');

  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => navigate(btn.dataset.tab));
  });

  await navigate('dashboard');
}

boot();