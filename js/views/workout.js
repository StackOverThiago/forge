// js/views/workout.js
import { db } from '../db.js';
import { getExerciseAnalytics, estimate1RM } from '../progression.js';

const ROTATION_ORDER = ['upper-a', 'lower-a', 'upper-b', 'lower-b'];
let restEndTime = null;
let restInterval = null;

async function getOrCreateActiveSession() {
  let active = await db.sessions.where('status').equals('in_progress').first();
  if (active) return active;

  const profile = await db.profile.get('default');
  const template = await db.templates.get(profile.nextTemplateId);

  active = {
    id: crypto.randomUUID(),
    templateId: template.id,
    templateName: template.name,
    status: 'in_progress',
    startedAt: new Date().toISOString(),
    exercises: template.exercises.map((ex) => ({
      exerciseId: ex.exerciseId,
      name: ex.name,
      repMin: ex.repMin,
      repMax: ex.repMax,
      notes: '',
      sets: Array.from({ length: ex.targetSets }, (_, i) => ({
        setNumber: i + 1,
        weightKg: null,
        reps: null,
        rir: null,
        completed: false
      }))
    }))
  };

  await db.sessions.put(active);
  return active;
}

export async function renderWorkout(container, { onWorkoutFinished }) {
  const session = await getOrCreateActiveSession();

  const analyticsMap = {};
  for (const ex of session.exercises) {
    analyticsMap[ex.exerciseId] = await getExerciseAnalytics(ex.exerciseId, ex.repMin, ex.repMax);
  }

  container.innerHTML = `
    <div id="rest-timer-slot"></div>

    <div class="card" style="display:flex; justify-content:space-between; align-items:center;">
      <div>
        <div class="card-title">Active Session (Auto-Saving)</div>
        <div class="hero-title" style="margin:0;">${session.templateName}</div>
      </div>
      <button id="start-rest-btn" class="btn-secondary">90s Rest</button>
    </div>

    ${session.exercises
      .map((ex, exIdx) => {
        const stats = analyticsMap[ex.exerciseId];
        const prevText = stats.lastEntry
          ? stats.lastEntry.sets.map((s) => `${s.weightKg}kg × ${s.reps}`).join('  |  ')
          : 'First recorded session';

        const showIncreasePrompt = stats.suggestion && stats.suggestion.increment > 0;

        return `
        <div class="exercise-card" data-ex-card="${exIdx}">
          <div class="exercise-header">
            <div>
              <div class="exercise-name">${ex.name}</div>
              <div class="rep-target">${ex.sets.length} sets × ${ex.repMin}–${ex.repMax} reps</div>
            </div>
            <span class="pr-pill" id="pr-badge-${exIdx}">
              ${stats.bestWeight > 0 ? `Best: ${stats.bestWeight}kg` : 'Baseline'}
            </span>
          </div>

          <div class="prev-performance">
            Previous: <strong>${prevText}</strong>
          </div>

          ${
            showIncreasePrompt
              ? `<div class="overload-banner">
                  <span>Ready to progress: <strong>Try ${stats.suggestion.recommendedWeight} kg</strong> (+${stats.suggestion.increment} kg)</span>
                  <button type="button" class="apply-weight-btn" data-ex="${exIdx}" data-weight="${stats.suggestion.recommendedWeight}">
                    Apply
                  </button>
                </div>`
              : ''
          }

          <div class="set-grid-5" style="font-size:0.7rem; color:var(--text-muted); text-align:center;">
            <span>SET</span><span>KG</span><span>REPS</span><span>RIR</span><span>DONE</span>
          </div>

          ${ex.sets
            .map(
              (set, setIdx) => `
            <div class="set-row set-grid-5 ${set.completed ? 'completed' : ''}" data-ex="${exIdx}" data-set="${setIdx}">
              <div class="set-num">${set.setNumber}</div>
              <input
                type="number"
                inputmode="decimal"
                step="0.5"
                placeholder="${stats.lastEntry?.sets[setIdx]?.weightKg ?? 'kg'}"
                class="num-input weight-input"
                value="${set.weightKg ?? ''}"
              />
              <input
                type="number"
                inputmode="numeric"
                placeholder="${ex.repMin}-${ex.repMax}"
                class="num-input reps-input"
                value="${set.reps ?? ''}"
              />
              <input
                type="number"
                inputmode="numeric"
                placeholder="-"
                class="num-input rir-input"
                value="${set.rir ?? ''}"
              />
              <button class="check-btn ${set.completed ? 'done' : ''}" type="button">✓</button>
            </div>`
            )
            .join('')}

          <input
            type="text"
            class="notes-input"
            data-ex="${exIdx}"
            placeholder="Exercise notes (seat height, form cue, etc.)"
            value="${ex.notes ?? ''}"
          />
        </div>`;
      })
      .join('')}

    <button id="finish-workout-btn" class="btn-primary">Finish ${session.templateName}</button>
  `;

  function checkLivePR(exIdx) {
    const ex = session.exercises[exIdx];
    const stats = analyticsMap[ex.exerciseId];
    const badge = document.getElementById(`pr-badge-${exIdx}`);
    if (!badge) return;

    let hitNewPR = false;
    for (const s of ex.sets) {
      if (s.weightKg && s.reps) {
        const e1rm = estimate1RM(s.weightKg, s.reps);
        if (stats.best1RM > 0 && (s.weightKg > stats.bestWeight || e1rm > stats.best1RM)) {
          hitNewPR = true;
        }
      }
    }

    if (hitNewPR) {
      badge.textContent = 'NEW PR';
      badge.classList.add('new-pr');
    } else {
      badge.textContent = stats.bestWeight > 0 ? `Best: ${stats.bestWeight}kg` : 'Baseline';
      badge.classList.remove('new-pr');
    }
  }

  container.addEventListener('input', async (e) => {
    if (e.target.classList.contains('notes-input')) {
      const exIdx = Number(e.target.dataset.ex);
      session.exercises[exIdx].notes = e.target.value;
      await db.sessions.put(session);
      return;
    }

    const row = e.target.closest('.set-row');
    if (!row) return;
    const exIdx = Number(row.dataset.ex);
    const setIdx = Number(row.dataset.set);
    const set = session.exercises[exIdx].sets[setIdx];

    if (e.target.classList.contains('weight-input')) {
      set.weightKg = e.target.value === '' ? null : Number(e.target.value);
    } else if (e.target.classList.contains('reps-input')) {
      set.reps = e.target.value === '' ? null : Number(e.target.value);
    } else if (e.target.classList.contains('rir-input')) {
      set.rir = e.target.value === '' ? null : Number(e.target.value);
    }

    checkLivePR(exIdx);
    await db.sessions.put(session);
  });

  container.addEventListener('click', async (e) => {
    const applyBtn = e.target.closest('.apply-weight-btn');
    if (applyBtn) {
      const exIdx = Number(applyBtn.dataset.ex);
      const newWeight = Number(applyBtn.dataset.weight);
      session.exercises[exIdx].sets.forEach((s) => {
        s.weightKg = newWeight;
      });
      await db.sessions.put(session);

      const card = container.querySelector(`[data-ex-card="${exIdx}"]`);
      card.querySelectorAll('.weight-input').forEach((inp) => {
        inp.value = newWeight;
      });
      applyBtn.textContent = 'Applied ✓';
      return;
    }

    const checkBtn = e.target.closest('.check-btn');
    if (checkBtn) {
      const row = checkBtn.closest('.set-row');
      const exIdx = Number(row.dataset.ex);
      const setIdx = Number(row.dataset.set);
      const set = session.exercises[exIdx].sets[setIdx];

      set.completed = !set.completed;
      checkBtn.classList.toggle('done', set.completed);
      row.classList.toggle('completed', set.completed);
      await db.sessions.put(session);

      if (set.completed) startRestTimer(90);
    }
  });

  document.getElementById('start-rest-btn').addEventListener('click', () => startRestTimer(90));

  document.getElementById('finish-workout-btn').addEventListener('click', async () => {
    session.status = 'completed';
    session.completedAt = new Date().toISOString();
    await db.sessions.put(session);

    const profile = await db.profile.get('default');
    const currentIdx = ROTATION_ORDER.indexOf(session.templateId);
    const nextIdx = (currentIdx + 1) % ROTATION_ORDER.length;
    profile.nextTemplateId = ROTATION_ORDER[nextIdx];
    await db.profile.put(profile);

    clearRestTimer();
    onWorkoutFinished();
  });
}

function startRestTimer(seconds) {
  restEndTime = Date.now() + seconds * 1000;
  updateRestUI();
  if (restInterval) clearInterval(restInterval);
  restInterval = setInterval(updateRestUI, 500);
}

function clearRestTimer() {
  restEndTime = null;
  if (restInterval) clearInterval(restInterval);
  const slot = document.getElementById('rest-timer-slot');
  if (slot) slot.innerHTML = '';
}

function updateRestUI() {
  const slot = document.getElementById('rest-timer-slot');
  if (!slot || !restEndTime) return;
  const remaining = Math.max(0, Math.ceil((restEndTime - Date.now()) / 1000));
  if (remaining === 0) {
    clearRestTimer();
    return;
  }
  const mins = Math.floor(remaining / 60);
  const secs = String(remaining % 60).padStart(2, '0');
  slot.innerHTML = `
    <div class="rest-bar">
      <span>Rest Timer: <strong style="color:var(--accent);">${mins}:${secs}</strong></span>
      <button class="btn-secondary" onclick="this.parentElement.remove()">Skip</button>
    </div>
  `;
}