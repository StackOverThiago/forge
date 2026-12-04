// js/views/dashboard.js
import { db } from '../db.js';
import { getExerciseAnalytics } from '../progression.js';
import { getJourneyProgress } from '../journey.js';

export const SURFACES = {
  dark: {
    label: 'Dark',
    bg: '#0a0a0a',
    surface: '#141414',
    elevated: '#1e1e1e',
    headerBg: 'rgba(10, 10, 10, 0.88)',
    navBg: 'rgba(10, 10, 10, 0.94)',
    border: '#262626',
    text: '#f5f5f5',
    muted: '#9ca3af'
  },
  light: {
    label: 'Light',
    bg: '#f8fafc',
    surface: '#ffffff',
    elevated: '#f1f5f9',
    headerBg: 'rgba(248, 250, 252, 0.90)',
    navBg: 'rgba(255, 255, 255, 0.95)',
    border: '#e2e8f0',
    text: '#0f172a',
    muted: '#64748b'
  }
};

export const ACCENTS = {
  green: { label: 'Green', swatch: '#22c55e', dark: '#22c55e', light: '#16a34a', contrastDark: '#05140a', contrastLight: '#ffffff', dim: 'rgba(34, 197, 94, 0.14)', border: 'rgba(34, 197, 94, 0.38)' },
  purple: { label: 'Purple', swatch: '#a855f7', dark: '#a855f7', light: '#9333ea', contrastDark: '#ffffff', contrastLight: '#ffffff', dim: 'rgba(168, 85, 247, 0.14)', border: 'rgba(168, 85, 247, 0.38)' },
  amber: { label: 'Amber', swatch: '#f59e0b', dark: '#f59e0b', light: '#d97706', contrastDark: '#140c02', contrastLight: '#ffffff', dim: 'rgba(245, 158, 11, 0.15)', border: 'rgba(245, 158, 11, 0.40)' },
  pink: { label: 'Pink', swatch: '#ec4899', dark: '#ec4899', light: '#db2777', contrastDark: '#ffffff', contrastLight: '#ffffff', dim: 'rgba(236, 72, 153, 0.14)', border: 'rgba(236, 72, 153, 0.38)' },
  gold: { label: 'Gold', swatch: '#eab308', dark: '#eab308', light: '#ca8a04', contrastDark: '#141002', contrastLight: '#ffffff', dim: 'rgba(234, 179, 8, 0.15)', border: 'rgba(234, 179, 8, 0.40)' },
  mono: { label: 'Mono', swatch: '#888888', dark: '#ffffff', light: '#111111', contrastDark: '#0a0a0a', contrastLight: '#ffffff', dim: 'rgba(128, 128, 128, 0.14)', border: 'rgba(128, 128, 128, 0.38)' }
};

export function applyTheme(mode = 'dark', accentKey = 'green') {
  const surface = SURFACES[mode] || SURFACES.dark;
  const accent = ACCENTS[accentKey] || ACCENTS.green;
  const isLight = mode === 'light';
  const root = document.documentElement;

  root.style.setProperty('--bg', surface.bg);
  root.style.setProperty('--surface', surface.surface);
  root.style.setProperty('--surface-elevated', surface.elevated);
  root.style.setProperty('--header-bg', surface.headerBg);
  root.style.setProperty('--nav-bg', surface.navBg);
  root.style.setProperty('--border', surface.border);
  root.style.setProperty('--text', surface.text);
  root.style.setProperty('--text-muted', surface.muted);

  root.style.setProperty('--accent', isLight ? accent.light : accent.dark);
  root.style.setProperty('--accent-contrast', isLight ? accent.contrastLight : accent.contrastDark);
  root.style.setProperty('--accent-dim', accent.dim);
  root.style.setProperty('--accent-border', accent.border);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', surface.bg);
}

function renderMiniChart(history) {
  if (history.length < 2) {
    return `<p class="subtext" style="margin-top:8px;">Log at least 2 sessions of this exercise to view your progression curve.</p>`;
  }

  const values = history.map((h) => h.best1RM);
  const min = Math.min(...values) * 0.95;
  const max = Math.max(...values) * 1.05 || 1;
  const width = 300;
  const height = 90;

  const points = values
    .map((val, i) => {
      const x = (i / (values.length - 1)) * (width - 20) + 10;
      const y = height - ((val - min) / (max - min)) * (height - 20) - 10;
      return `${x},${y}`;
    })
    .join(' ');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:95px; margin-top:10px; background:var(--bg); border-radius:10px; border:1px solid var(--border);">
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
    </svg>
    <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-top:4px;">
      <span>Start: ${values[0]} kg est. 1RM</span>
      <span style="color:var(--accent);">Latest: ${values[values.length - 1]} kg est. 1RM</span>
    </div>
  `;
}

export async function renderDashboard(container, { onStartWorkout }) {
  const profile = await db.profile.get('default');
  const activeSession = await db.sessions.where('status').equals('in_progress').first();
  const nextTemplate = await db.templates.get(profile.nextTemplateId);
  const templates = await db.templates.toArray();
  const completedSessions = await db.sessions
    .where('status')
    .equals('completed')
    .reverse()
    .sortBy('completedAt');

  const todayKey = new Date().toLocaleDateString('en-CA');
  const todayNutrition = await db.nutritionLogs.where('date').equals(todayKey).toArray();
  const todayProtein = todayNutrition.reduce((sum, item) => sum + item.protein, 0);
  const journey = await getJourneyProgress();

  const sevenDaysAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const thisWeekCount = completedSessions.filter(
    (s) => new Date(s.completedAt).getTime() >= sevenDaysAgo
  ).length;

  const uniqueExercises = [];
  const seen = new Set();
  for (const t of templates) {
    for (const ex of t.exercises) {
      if (!seen.has(ex.exerciseId)) {
        seen.add(ex.exerciseId);
        uniqueExercises.push(ex);
      }
    }
  }

  const defaultEx = uniqueExercises[0];
  const initialAnalytics = await getExerciseAnalytics(defaultEx.exerciseId, defaultEx.repMin, defaultEx.repMax);
  const currentMode = profile.themeMode || 'dark';
  const currentAccent = profile.themeAccent || 'green';

  container.innerHTML = `
    <div class="stats-grid">
      <div class="stat-box">
        <div class="card-title">Weight</div>
        <div class="stat-value">${profile.weightKg} kg</div>
      </div>
      <div class="stat-box">
        <div class="card-title">7-Day Sessions</div>
        <div class="stat-value" style="color:var(--accent);">${thisWeekCount} / 4</div>
      </div>
      <div class="stat-box">
        <div class="card-title">Today Protein</div>
        <div class="stat-value">${todayProtein}/${profile.proteinMin}g</div>
      </div>
    </div>

    <div class="card" style="border-color: var(--accent-border); background: linear-gradient(145deg, var(--surface) 0%, var(--accent-dim) 100%);">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div class="card-title" style="margin:0; color:var(--accent);">Transformation Logbook</div>
        <span class="badge">Week ${journey.elapsedWeeks} • ${journey.totalDays} Active ${journey.totalDays === 1 ? 'Day' : 'Days'}</span>
      </div>

      <div style="font-size:1.05rem; font-weight:700; margin-top:8px;">
        ${journey.currentCheckpoint.title}
      </div>
      <p class="subtext" style="margin-top:4px; font-size:0.84rem;">
        ${journey.currentCheckpoint.message}
      </p>

      ${
        journey.nextCheckpoint
          ? `
        <div style="margin-top:12px; padding-top:10px; border-top:1px solid var(--border);">
          <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-bottom:5px;">
            <span>Next: <strong>${journey.nextCheckpoint.title}</strong></span>
            <span>${journey.totalDays} / ${journey.nextCheckpoint.minDays} days</span>
          </div>
          <div style="height:6px; background:var(--bg); border-radius:999px; overflow:hidden;">
            <div style="height:100%; width:${journey.progressToNext}%; background:var(--accent); border-radius:999px;"></div>
          </div>
        </div>`
          : ''
      }
    </div>

    <div class="card">
      <div class="card-title">${activeSession ? 'Workout In Progress' : 'Up Next in Rotation'}</div>
      <div class="hero-title">${activeSession ? activeSession.templateName : nextTemplate.name}</div>
      <div class="subtext">
        ${activeSession
          ? 'Auto-saved session ready to resume.'
          : `${nextTemplate.exercises.length} exercises • Sequential rotation (never resets Monday)`}
      </div>
      <button id="start-workout-btn" class="btn-primary">
        ${activeSession ? 'Resume Workout' : `Start ${nextTemplate.name}`}
      </button>
    </div>

    <div class="card">
      <div class="card-title">Strength Progression</div>
      <select id="exercise-chart-select" class="notes-input" style="margin-top:4px;">
        ${uniqueExercises
          .map((ex) => `<option value="${ex.exerciseId}">${ex.name}</option>`)
          .join('')}
      </select>
      <div id="exercise-chart-area">
        ${renderMiniChart(initialAnalytics.history)}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Recent Workouts (${completedSessions.length} Total)</div>
      ${
        completedSessions.length === 0
          ? `<p class="subtext">No completed workouts yet.</p>`
          : completedSessions
              .slice(0, 5)
              .map(
                (s) => `
              <div style="padding: 8px 0; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between;">
                <strong>${s.templateName}</strong>
                <span class="subtext">${new Date(s.completedAt).toLocaleDateString()}</span>
              </div>`
              )
              .join('')
      }
    </div>

    <div class="card">
      <div class="card-title">Appearance</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px;">
        ${Object.entries(SURFACES)
          .map(
            ([key, s]) => `
          <button
            type="button"
            class="mode-btn"
            data-mode="${key}"
            style="background:var(--bg); border:2px solid ${
              currentMode === key ? 'var(--accent)' : 'var(--border)'
            }; color:var(--text); padding:9px; border-radius:10px; font-size:0.82rem; font-weight:700; cursor:pointer;"
          >
            ${s.label} Mode
          </button>`
          )
          .join('')}
      </div>

      <div style="display:flex; gap:8px; margin-top:10px; flex-wrap:wrap;">
        ${Object.entries(ACCENTS)
          .map(([key, a]) => {
            const dotColor = key === 'mono' ? (currentMode === 'light' ? '#111111' : '#ffffff') : a.swatch;
            return `
            <button
              type="button"
              class="theme-swatch-btn"
              data-accent="${key}"
              style="display:flex; align-items:center; gap:6px; background:var(--bg); border:2px solid ${
                currentAccent === key ? 'var(--accent)' : 'var(--border)'
              }; color:var(--text); padding:6px 11px; border-radius:999px; font-size:0.78rem; font-weight:600; cursor:pointer;"
            >
              <span style="width:12px; height:12px; border-radius:50%; background:${dotColor}; border:1px solid var(--border); display:inline-block;"></span>
              ${a.label}
            </button>`;
          })
          .join('')}
      </div>

      <div class="card-title" style="margin-top:16px;">Daily Targets</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr 1fr; gap:8px; margin-top:6px;">
        <div>
          <label class="subtext" style="font-size:0.7rem;">Calories</label>
          <input id="target-cal-input" type="number" inputmode="numeric" class="num-input" value="${profile.calorieTarget}" />
        </div>
        <div>
          <label class="subtext" style="font-size:0.7rem;">Min Protein (g)</label>
          <input id="target-pmin-input" type="number" inputmode="numeric" class="num-input" value="${profile.proteinMin}" />
        </div>
        <div>
          <label class="subtext" style="font-size:0.7rem;">Max Protein (g)</label>
          <input id="target-pmax-input" type="number" inputmode="numeric" class="num-input" value="${profile.proteinMax}" />
        </div>
      </div>
      <button id="save-targets-btn" type="button" class="btn-secondary" style="width:100%; margin-top:8px;">Update Targets</button>

      <div class="card-title" style="margin-top:16px;">Data Ownership & Backup</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:6px;">
        <button id="export-backup-btn" type="button" class="btn-secondary">Export JSON Backup</button>
        <label class="btn-secondary" style="display:flex; align-items:center; justify-content:center; cursor:pointer;">
          Restore Backup
          <input id="import-backup-input" type="file" accept=".json" style="display:none;" />
        </label>
      </div>
    </div>
  `;

  document.getElementById('start-workout-btn').addEventListener('click', onStartWorkout);

  document.getElementById('exercise-chart-select').addEventListener('change', async (e) => {
    const selected = uniqueExercises.find((ex) => ex.exerciseId === e.target.value);
    const data = await getExerciseAnalytics(selected.exerciseId, selected.repMin, selected.repMax);
    document.getElementById('exercise-chart-area').innerHTML = renderMiniChart(data.history);
  });

  container.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      profile.themeMode = btn.dataset.mode;
      await db.profile.put(profile);
      applyTheme(profile.themeMode, profile.themeAccent || 'green');
      renderDashboard(container, { onStartWorkout });
    });
  });

  container.querySelectorAll('.theme-swatch-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      profile.themeAccent = btn.dataset.accent;
      await db.profile.put(profile);
      applyTheme(profile.themeMode || 'dark', profile.themeAccent);
      renderDashboard(container, { onStartWorkout });
    });
  });

  // Update Targets
  document.getElementById('save-targets-btn').addEventListener('click', async () => {
    profile.calorieTarget = Number(document.getElementById('target-cal-input').value) || 2250;
    profile.proteinMin = Number(document.getElementById('target-pmin-input').value) || 120;
    profile.proteinMax = Number(document.getElementById('target-pmax-input').value) || 150;
    await db.profile.put(profile);
    renderDashboard(container, { onStartWorkout });
  });

  // Export Full Backup
  document.getElementById('export-backup-btn').addEventListener('click', async () => {
    const backup = {
      exportedAt: new Date().toISOString(),
      profile: await db.profile.toArray(),
      templates: await db.templates.toArray(),
      sessions: await db.sessions.toArray(),
      savedFoods: await db.savedFoods.toArray(),
      nutritionLogs: await db.nutritionLogs.toArray(),
      bodyMetrics: await db.bodyMetrics.toArray(),
      dailyHabits: await db.dailyHabits.toArray(),
      photos: await db.photos.toArray()
    };

    const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forge-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Restore Full Backup
  document.getElementById('import-backup-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    const data = JSON.parse(text);

    if (data.profile) await db.profile.bulkPut(data.profile);
    if (data.templates) await db.templates.bulkPut(data.templates);
    if (data.sessions) await db.sessions.bulkPut(data.sessions);
    if (data.savedFoods) await db.savedFoods.bulkPut(data.savedFoods);
    if (data.nutritionLogs) await db.nutritionLogs.bulkPut(data.nutritionLogs);
    if (data.bodyMetrics) await db.bodyMetrics.bulkPut(data.bodyMetrics);
    if (data.dailyHabits) await db.dailyHabits.bulkPut(data.dailyHabits);
    if (data.photos) await db.photos.bulkPut(data.photos);

    const updatedProfile = await db.profile.get('default');
    const themeMode = updatedProfile?.themeMode || updatedProfile?.mode || 'dark';
    const savedAccent = updatedProfile?.themeAccent || updatedProfile?.accent || updatedProfile?.theme;
    const themeAccent = ACCENTS[savedAccent] ? savedAccent : savedAccent === 'rose' ? 'pink' : 'green';
    if (updatedProfile) {
      updatedProfile.themeMode = themeMode;
      updatedProfile.themeAccent = themeAccent;
      await db.profile.put(updatedProfile);
    }
    applyTheme(themeMode, themeAccent);
    renderDashboard(container, { onStartWorkout });
  });
}