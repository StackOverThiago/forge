// js/views/progress.js
import { db } from '../db.js';

const POSTURE_ITEMS = [
  { id: 'hip-flexor', label: 'Half-kneeling hip flexor stretch' },
  { id: 'dead-bugs', label: 'Dead bugs' },
  { id: 'glute-bridges', label: 'Glute bridges' },
  { id: 'wall-slides', label: 'Wall slides' },
  { id: 'face-pulls', label: 'Face pulls' }
];

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Client-side image compression so iPhone photos don't bloat IndexedDB
function compressImageToDataUrl(file, maxWidth = 900, quality = 0.78) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function renderWeightChart(metrics) {
  const weighed = metrics.filter((m) => typeof m.weightKg === 'number');
  if (weighed.length < 2) {
    return `<p class="subtext" style="margin-top:8px;">Log at least 2 weigh-ins to view your trend line.</p>`;
  }

  const values = weighed.map((m) => m.weightKg);
  const min = Math.min(...values) - 0.5;
  const max = Math.max(...values) + 0.5;
  const width = 300;
  const height = 85;

  const points = values
    .map((val, i) => {
      const x = (i / (values.length - 1)) * (width - 20) + 10;
      const y = height - ((val - min) / (max - min)) * (height - 20) - 10;
      return `${x},${y}`;
    })
    .join(' ');

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:90px; margin-top:10px; background:var(--bg); border-radius:10px; border:1px solid var(--border);">
      <polyline fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${points}" />
    </svg>
  `;
}

export async function renderProgress(container) {
  const today = getTodayKey();
  const profile = await db.profile.get('default');
  const allMetrics = await db.bodyMetrics.orderBy('date').toArray();
  const todayMetric = (await db.bodyMetrics.get(today)) || { date: today, weightKg: '', waistCm: '' };
  const todayHabit = (await db.dailyHabits.get(today)) || {
    date: today,
    walkDone: false,
    postureDoneIds: []
  };
  const allPhotos = await db.photos.orderBy('date').reverse().toArray();

  // Compute 7-day rolling weight average
  const recentWeights = allMetrics
    .filter((m) => typeof m.weightKg === 'number')
    .slice(-7)
    .map((m) => m.weightKg);
  const sevenDayAvg =
    recentWeights.length > 0
      ? (recentWeights.reduce((a, b) => a + b, 0) / recentWeights.length).toFixed(1)
      : profile.weightKg;

  // Weekly habit consistency (last 7 days)
  const allHabits = await db.dailyHabits.toArray();
  const sevenDaysAgoStr = new Date(Date.now() - 7 * 86400000).toLocaleDateString('en-CA');
  const walksThisWeek = allHabits.filter((h) => h.date >= sevenDaysAgoStr && h.walkDone).length;

  container.innerHTML = `
    <div class="card">
      <div class="card-title">Body Composition & Rolling Average</div>
      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:10px; margin:8px 0 12px;">
        <div style="background:var(--bg); padding:10px; border-radius:10px; border:1px solid var(--border);">
          <div class="subtext" style="font-size:0.74rem;">7-Day Avg Weight</div>
          <div style="font-size:1.2rem; font-weight:700; color:var(--accent);">${sevenDayAvg} kg</div>
        </div>
        <div style="background:var(--bg); padding:10px; border-radius:10px; border:1px solid var(--border);">
          <div class="subtext" style="font-size:0.74rem;">Latest Waist</div>
          <div style="font-size:1.2rem; font-weight:700;">
            ${allMetrics.filter((m) => m.waistCm).slice(-1)[0]?.waistCm ?? '--'} cm
          </div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <input id="body-weight-input" type="number" inputmode="decimal" step="0.1" class="num-input" placeholder="Weight (kg)" value="${todayMetric.weightKg ?? ''}" />
        <input id="body-waist-input" type="number" inputmode="decimal" step="0.5" class="num-input" placeholder="Waist (cm)" value="${todayMetric.waistCm ?? ''}" />
      </div>
      <button id="save-metrics-btn" type="button" class="btn-primary">Save Today's Check-In</button>
      ${renderWeightChart(allMetrics)}
    </div>

    <div class="card">
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div class="card-title" style="margin:0;">Daily Habits & Posture Routine</div>
        <span class="badge">${walksThisWeek}/7 Walks</span>
      </div>

      <label style="display:flex; align-items:center; gap:10px; padding:12px 0; border-bottom:1px solid var(--border); cursor:pointer; margin-top:6px;">
        <input id="habit-walk-check" type="checkbox" ${todayHabit.walkDone ? 'checked' : ''} style="width:20px; height:20px; accent-color:var(--accent);" />
        <div>
          <div style="font-weight:600; font-size:0.92rem;">30-Minute Daily Walk</div>
          <div class="subtext" style="font-size:0.76rem;">Supports energy expenditure & recovery</div>
        </div>
      </label>

      <div class="card-title" style="margin-top:12px;">Posture & Mobility Checklist</div>
      ${POSTURE_ITEMS.map(
        (item) => `
        <label style="display:flex; align-items:center; gap:10px; padding:8px 0; cursor:pointer;">
          <input type="checkbox" class="posture-check" data-id="${item.id}" ${
            todayHabit.postureDoneIds.includes(item.id) ? 'checked' : ''
          } style="width:18px; height:18px; accent-color:var(--accent);" />
          <span style="font-size:0.88rem;">${item.label}</span>
        </label>`
      ).join('')}
    </div>

    <div class="card">
      <div class="card-title">Private Local Photo Vault (Physique & Facial Hair)</div>
      <p class="subtext" style="font-size:0.78rem; margin-bottom:10px;">
        Compressed and stored strictly on your device—never uploaded to any server.
      </p>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;">
        <select id="photo-category" class="notes-input" style="margin:0;">
          <option value="physique_front">Physique: Front</option>
          <option value="physique_back">Physique: Back (V-Taper)</option>
          <option value="physique_side">Physique: Side</option>
          <option value="facial_front">Facial Hair: Moustache/Chin</option>
          <option value="facial_cheeks">Facial Hair: Cheeks</option>
        </select>
        <label class="btn-secondary" style="display:flex; align-items:center; justify-content:center; cursor:pointer;">
          + Add Photo
          <input id="photo-file-input" type="file" accept="image/*" style="display:none;" />
        </label>
      </div>

      ${
        allPhotos.length >= 2
          ? `
        <div style="margin-top:14px; padding-top:12px; border-top:1px solid var(--border);">
          <div class="card-title">Side-by-Side Comparison</div>
          <div style="display:grid; grid-template-columns: 1fr 1fr; gap:8px; margin-bottom:8px;">
            <select id="compare-left" class="notes-input" style="margin:0; font-size:0.78rem;">
              ${allPhotos
                .map((p, idx) => `<option value="${p.id}" ${idx === allPhotos.length - 1 ? 'selected' : ''}>${p.date} (${p.category.replace('_', ' ')})</option>`)
                .join('')}
            </select>
            <select id="compare-right" class="notes-input" style="margin:0; font-size:0.78rem;">
              ${allPhotos
                .map((p, idx) => `<option value="${p.id}" ${idx === 0 ? 'selected' : ''}>${p.date} (${p.category.replace('_', ' ')})</option>`)
                .join('')}
            </select>
          </div>
          <div id="compare-view" style="display:grid; grid-template-columns: 1fr 1fr; gap:8px;"></div>
        </div>`
          : allPhotos.length === 1
            ? `<div style="margin-top:12px;">
                <img src="${allPhotos[0].dataUrl}" style="width:100%; max-height:240px; object-fit:cover; border-radius:10px; border:1px solid var(--border);" />
                <div class="subtext" style="font-size:0.75rem; margin-top:4px;">${allPhotos[0].date} • Add one more photo later for side-by-side comparison.</div>
              </div>`
            : ''
      }
    </div>
  `;

  // Save Weight & Waist
  document.getElementById('save-metrics-btn').addEventListener('click', async () => {
    const wVal = document.getElementById('body-weight-input').value;
    const waistVal = document.getElementById('body-waist-input').value;
    const weightKg = wVal === '' ? undefined : Number(wVal);
    const waistCm = waistVal === '' ? undefined : Number(waistVal);

    await db.bodyMetrics.put({ date: today, weightKg, waistCm });
    if (typeof weightKg === 'number') {
      profile.weightKg = weightKg;
      await db.profile.put(profile);
    }
    renderProgress(container);
  });

  // Save Daily Habits & Posture
  async function saveHabits() {
    const walkDone = document.getElementById('habit-walk-check').checked;
    const postureDoneIds = Array.from(container.querySelectorAll('.posture-check:checked')).map(
      (el) => el.dataset.id
    );
    await db.dailyHabits.put({ date: today, walkDone, postureDoneIds });
  }

  document.getElementById('habit-walk-check').addEventListener('change', saveHabits);
  container.querySelectorAll('.posture-check').forEach((chk) => {
    chk.addEventListener('change', saveHabits);
  });

  // Save Compressed Photo Locally
  document.getElementById('photo-file-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const category = document.getElementById('photo-category').value;
    const dataUrl = await compressImageToDataUrl(file);
    await db.photos.put({
      id: crypto.randomUUID(),
      date: today,
      category,
      dataUrl
    });
    renderProgress(container);
  });

  // Side-by-Side Comparison Renderer
  if (allPhotos.length >= 2) {
    const leftSelect = document.getElementById('compare-left');
    const rightSelect = document.getElementById('compare-right');
    const compareView = document.getElementById('compare-view');

    function updateComparison() {
      const leftPhoto = allPhotos.find((p) => p.id === leftSelect.value);
      const rightPhoto = allPhotos.find((p) => p.id === rightSelect.value);
      compareView.innerHTML = [leftPhoto, rightPhoto]
        .map((p) =>
          p
            ? `<div>
                <img src="${p.dataUrl}" style="width:100%; height:190px; object-fit:cover; border-radius:10px; border:1px solid var(--border);" />
                <div class="subtext" style="font-size:0.72rem; margin-top:4px; text-align:center;">${p.date}</div>
              </div>`
            : ''
        )
        .join('');
    }

    leftSelect.addEventListener('change', updateComparison);
    rightSelect.addEventListener('change', updateComparison);
    updateComparison();
  }
}