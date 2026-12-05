// js/views/nutrition.js
import { db } from '../db.js';

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function compressMealPhoto(file, maxWidth = 768, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export async function renderNutrition(container) {
  const today = getTodayKey();
  const profile = await db.profile.get('default');
  const savedFoods = await db.savedFoods.toArray();
  const todayLogs = await db.nutritionLogs.where('date').equals(today).toArray();

  const totalCalories = todayLogs.reduce((sum, item) => sum + item.calories, 0);
  const totalProtein = todayLogs.reduce((sum, item) => sum + item.protein, 0);

  const calPercent = Math.min(100, Math.round((totalCalories / profile.calorieTarget) * 100));
  const proPercent = Math.min(100, Math.round((totalProtein / profile.proteinMax) * 100));

  const remainingCalories = Math.max(0, profile.calorieTarget - totalCalories);
  const remainingProteinMin = Math.max(0, profile.proteinMin - totalProtein);
  const remainingProteinMax = Math.max(0, profile.proteinMax - totalProtein);

  const prepFoods = savedFoods.filter((f) => f.category === 'prep');
  const mealFoods = savedFoods.filter((f) => f.category === 'meal');

  container.innerHTML = `
    <div class="card">
      <div class="card-title">Today's Intake (${today})</div>

      <div style="margin-top:10px;">
        <div style="display:flex; justify-content:space-between; font-size:0.88rem; margin-bottom:4px;">
          <span>Protein</span>
          <strong>${totalProtein}g / ${profile.proteinMin}–${profile.proteinMax}g</strong>
        </div>
        <div style="height:10px; background:var(--bg); border-radius:999px; overflow:hidden; border:1px solid var(--border);">
          <div style="height:100%; width:${proPercent}%; background:var(--accent); transition:width 0.25s;"></div>
        </div>
        <div class="subtext" style="font-size:0.78rem; margin-top:4px;">
          ${remainingProteinMin > 0
            ? `${remainingProteinMin}–${remainingProteinMax}g protein left to hit target`
            : totalProtein < profile.proteinMax
              ? `Minimum target hit! ${remainingProteinMax}g to reach upper target`
              : `Daily protein target reached`}
        </div>
      </div>

      <div style="margin-top:14px;">
        <div style="display:flex; justify-content:space-between; font-size:0.88rem; margin-bottom:4px;">
          <span>Calories</span>
          <strong>${totalCalories} / ${profile.calorieTarget} kcal</strong>
        </div>
        <div style="height:10px; background:var(--bg); border-radius:999px; overflow:hidden; border:1px solid var(--border);">
          <div style="height:100%; width:${calPercent}%; background:var(--accent); transition:width 0.25s;"></div>
        </div>
        <div class="subtext" style="font-size:0.78rem; margin-top:4px;">
          ${remainingCalories} kcal remaining
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Quick Protein Boosters (1-Tap Log)</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-top:8px;">
        ${prepFoods
          .map(
            (f) => `
          <button type="button" class="btn-secondary quick-log-btn" data-id="${f.id}" style="text-align:left; padding:10px;">
            <div style="font-size:0.82rem; font-weight:700;">${f.name}</div>
            <div style="font-size:0.74rem; color:var(--accent); margin-top:2px;">+${f.protein}g P • ${f.calories} kcal</div>
          </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-title">Household & Saved Meals</div>
      <div style="display:flex; flex-direction:column; gap:8px; margin-top:8px;">
        ${mealFoods
          .map(
            (f) => `
          <button type="button" class="btn-secondary quick-log-btn" data-id="${f.id}" style="display:flex; justify-content:space-between; align-items:center; text-align:left; padding:10px 12px;">
            <span style="font-size:0.85rem;">${f.name}</span>
            <span style="font-size:0.76rem; color:var(--accent); white-space:nowrap;">+${f.protein}g P • ${f.calories}</span>
          </button>`
          )
          .join('')}
      </div>
    </div>

    <div class="card" style="border-color: var(--accent-border);">
      <div class="card-title" style="color:var(--accent);">AI Meal & Photo Estimator</div>
      <p class="subtext" style="font-size:0.78rem; margin-bottom:10px;">
        Snap your plate or describe what you ate—FORGE estimates calories & protein automatically.
      </p>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
        <label class="btn-secondary" style="display:flex; align-items:center; justify-content:center; gap:6px; cursor:pointer; padding:10px;">
          📷 Scan Plate
          <input id="ai-meal-photo" type="file" accept="image/*" capture="environment" style="display:none;" />
        </label>
        <button id="ai-estimate-text-btn" type="button" class="btn-secondary" style="padding:10px;">
          ✨ Estimate Text
        </button>
      </div>

      <div id="ai-status-box" style="display:none; background:var(--bg); border:1px solid var(--border); border-radius:10px; padding:10px; margin-bottom:10px; font-size:0.8rem;"></div>

      <div style="display:flex; flex-direction:column; gap:8px;">
        <input id="custom-food-name" type="text" class="notes-input" style="margin:0;" placeholder="Describe meal (e.g., 1 bowl feijoada with rice)" />
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <input id="custom-food-cal" type="number" inputmode="numeric" class="num-input" placeholder="Calories (kcal)" />
          <input id="custom-food-pro" type="number" inputmode="numeric" class="num-input" placeholder="Protein (g)" />
        </div>
        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
          <button id="log-once-btn" type="button" class="btn-secondary">Log Today Only</button>
          <button id="save-and-log-btn" type="button" class="btn-primary" style="margin:0; padding:10px;">Save & Log</button>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-title">Logged Today (${todayLogs.length})</div>
      ${
        todayLogs.length === 0
          ? `<p class="subtext">Nothing logged yet today.</p>`
          : todayLogs
              .map(
                (item) => `
              <div style="padding:8px 0; border-bottom:1px solid var(--border); display:flex; justify-content:space-between; align-items:center; gap:8px;">
                <div>
                  <div style="font-size:0.88rem; font-weight:600;">${item.name}</div>
                  <div class="subtext" style="font-size:0.76rem;">${item.protein}g protein • ${item.calories} kcal</div>
                </div>
                <button type="button" class="btn-secondary delete-log-btn" data-log-id="${item.id}" style="padding:4px 9px; color:var(--danger);">✕</button>
              </div>`
              )
              .join('')
      }
    </div>
  `;

  // 1-Tap Quick Log
  container.querySelectorAll('.quick-log-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const food = savedFoods.find((f) => f.id === btn.dataset.id);
      if (!food) return;
      await db.nutritionLogs.put({
        id: crypto.randomUUID(),
        date: today,
        name: food.name,
        calories: food.calories,
        protein: food.protein,
        loggedAt: new Date().toISOString()
      });
      renderNutrition(container);
    });
  });

  // Delete entry
  container.querySelectorAll('.delete-log-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await db.nutritionLogs.delete(btn.dataset.logId);
      renderNutrition(container);
    });
  });

  async function analyzeMealWithAI(imageBase64 = null) {
    const statusBox = document.getElementById('ai-status-box');
    const nameInput = document.getElementById('custom-food-name');
    const calInput = document.getElementById('custom-food-cal');
    const proInput = document.getElementById('custom-food-pro');
    const description = nameInput.value.trim();

    if (!imageBase64 && !description) {
      statusBox.style.display = 'block';
      statusBox.textContent = 'Type a meal description first or snap a photo.';
      statusBox.style.color = 'var(--danger)';
      return;
    }

    statusBox.style.display = 'block';
    statusBox.textContent = 'Analyzing meal nutrients...';
    statusBox.style.color = 'var(--accent)';

    try {
      const res = await fetch('/api/analyze-meal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description, imageBase64 })
      });

      let result;
      try {
        result = await res.json();
      } catch {
        throw new Error('Server returned an invalid response');
      }
      if (!res.ok) throw new Error(result.error || 'Estimation failed');

      nameInput.value = String(result.mealName || description);
      calInput.value = Math.max(0, Number(result.calories) || 0);
      proInput.value = Math.max(0, Number(result.protein) || 0);

      statusBox.style.color = '';
      statusBox.innerHTML = `
        <div style="color:var(--text); font-weight:600; margin-bottom:4px;">AI Breakdown:</div>
        <div class="subtext ai-breakdown" style="font-size:0.78rem;"></div>
        <div style="display:flex; gap:6px; margin-top:8px;">
          <button type="button" class="btn-secondary portion-adj-btn" data-mult="0.8" style="font-size:0.72rem; padding:4px 8px;">Smaller (-20%)</button>
          <button type="button" class="btn-secondary portion-adj-btn" data-mult="1.2" style="font-size:0.72rem; padding:4px 8px;">Larger (+20%)</button>
        </div>
      `;
      statusBox.querySelector('.ai-breakdown').textContent = result.breakdown || '';

      statusBox.querySelectorAll('.portion-adj-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const multiplier = Number(btn.dataset.mult);
          calInput.value = Math.round(Number(calInput.value) * multiplier);
          proInput.value = Math.round(Number(proInput.value) * multiplier);
        });
      });
    } catch (err) {
      statusBox.textContent = `Could not estimate (${err.message}). You can still enter values manually.`;
      statusBox.style.color = 'var(--danger)';
    }
  }

  document.getElementById('ai-estimate-text-btn').addEventListener('click', () => {
    analyzeMealWithAI(null);
  });

  document.getElementById('ai-meal-photo').addEventListener('change', async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const statusBox = document.getElementById('ai-status-box');
    try {
      const base64 = await compressMealPhoto(file);
      await analyzeMealWithAI(base64);
    } catch {
      statusBox.style.display = 'block';
      statusBox.textContent = 'Could not read that photo. You can still describe the meal.';
      statusBox.style.color = 'var(--danger)';
    }
  });

  // Custom log handler
  async function handleCustomFood(saveToLibrary) {
    const name = document.getElementById('custom-food-name').value.trim();
    const calories = Number(document.getElementById('custom-food-cal').value) || 0;
    const protein = Number(document.getElementById('custom-food-pro').value) || 0;
    if (!name) return;

    if (saveToLibrary) {
      await db.savedFoods.put({
        id: crypto.randomUUID(),
        name,
        calories,
        protein,
        category: 'meal'
      });
    }

    await db.nutritionLogs.put({
      id: crypto.randomUUID(),
      date: today,
      name,
      calories,
      protein,
      loggedAt: new Date().toISOString()
    });

    renderNutrition(container);
  }

  document.getElementById('log-once-btn').addEventListener('click', () => handleCustomFood(false));
  document.getElementById('save-and-log-btn').addEventListener('click', () => handleCustomFood(true));
}