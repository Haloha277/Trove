import { createDropdown } from '../dropdown.js';

const SPEED_OF_LIGHT_KM_S = 299792.458;
const EARTH_GRAVITY = 9.807;
const EARTH_RADIUS_KM = 6371;

/**
 * Experimental Lab (Exp A - Exp E) menggunakan angka nyata dari /api/bodies & /api/positions.
 */
export function renderSolarLab({ bodies = [], positions = [] }) {
  const card = document.createElement('div');
  card.className = 'sci-card p-5 sm:p-6 flex flex-col gap-4';

  const header = document.createElement('div');
  header.className = 'flex flex-wrap items-center justify-between gap-2';
  header.innerHTML =
    '<div><h3 class="text-base sm:text-lg font-bold text-[var(--sci-text)]">Experimental Lab (Eksperimen A–E)</h3><p class="text-xs text-[var(--sci-text-secondary)] mt-0.5">Perhitungan ilmiah berbasis parameter nyata planet NASA/JPL.</p></div>';

  const expTabs = [
    { id: 'A', label: 'Exp A · Perbandingan' },
    { id: 'B', label: 'Exp B · Ukuran Relatif' },
    { id: 'C', label: 'Exp C · Gravitasi Permukaan' },
    { id: 'D', label: 'Exp D · Waktu Orbit' },
    { id: 'E', label: 'Exp E · Jarak & Cahaya' },
  ];

  let activeExp = 'A';
  let compareA = bodies[2]?.slug || 'earth';
  let compareB = bodies[3]?.slug || 'mars';
  let userMassKg = 65;
  let dropHeightM = 10;
  let earthAgeYears = 20;

  const btnBar = document.createElement('div');
  btnBar.className = 'flex flex-wrap items-center gap-1.5 border-b border-[var(--sci-border)] pb-3';
  const bodyHost = document.createElement('div');
  bodyHost.className = 'flex flex-col gap-3';

  const btnMap = new Map();
  expTabs.forEach((t) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sci-tab';
    b.textContent = t.label;
    b.addEventListener('click', () => {
      activeExp = t.id;
      sync();
      renderExp();
    });
    btnMap.set(t.id, b);
    btnBar.appendChild(b);
  });

  function sync() {
    btnMap.forEach((b, id) => {
      b.setAttribute('aria-pressed', activeExp === id ? 'true' : 'false');
    });
  }

  function renderExp() {
    bodyHost.innerHTML = '';
    if (bodies.length === 0) {
      bodyHost.innerHTML =
        '<p class="text-xs font-medium text-[var(--sci-text-secondary)]">Data planet belum termuat.</p>';
      return;
    }

    if (activeExp === 'A') {
      const pickRow = document.createElement('div');
      pickRow.className = 'flex flex-wrap items-center gap-3';
      const d1 = createDropdown({
        ariaLabel: 'Planet pertama',
        className: 'w-44',
        value: compareA,
        options: bodies.map((b) => ({ value: b.slug, label: b.name })),
        onChange: (v) => {
          compareA = v;
          renderExp();
        },
      });
      const vs = document.createElement('span');
      vs.className = 'text-xs font-bold text-[var(--sci-text-muted)]';
      vs.textContent = 'VS';
      const d2 = createDropdown({
        ariaLabel: 'Planet kedua',
        className: 'w-44',
        value: compareB,
        options: bodies.map((b) => ({ value: b.slug, label: b.name })),
        onChange: (v) => {
          compareB = v;
          renderExp();
        },
      });
      pickRow.append(d1, vs, d2);

      const p1 = bodies.find((b) => b.slug === compareA) || bodies[0];
      const p2 = bodies.find((b) => b.slug === compareB) || bodies[1];
      const pos1 = positions.find((p) => p.slug === p1.slug);
      const pos2 = positions.find((p) => p.slug === p2.slug);

      const tbl = document.createElement('div');
      tbl.className = 'overflow-x-auto rounded-xl border border-[var(--sci-border)]';
      tbl.innerHTML = `
        <table class="w-full text-xs text-left border-collapse">
          <thead>
            <tr class="border-b border-[var(--sci-border)] bg-[var(--sci-surface-alt)]">
              <th class="p-3 font-bold">Parameter Nyata</th>
              <th class="p-3 font-bold">${p1.name}</th>
              <th class="p-3 font-bold">${p2.name}</th>
            </tr>
          </thead>
          <tbody>
            <tr class="border-b border-[var(--sci-border)]"><td class="p-3 font-semibold">Radius Rata-rata</td><td class="p-3 font-mono">${Number(p1.radiusKm).toLocaleString('en-US')} km</td><td class="p-3 font-mono">${Number(p2.radiusKm).toLocaleString('en-US')} km</td></tr>
            <tr class="border-b border-[var(--sci-border)]"><td class="p-3 font-semibold">Gravitasi Permukaan</td><td class="p-3 font-mono">${p1.gravity} m/s²</td><td class="p-3 font-mono">${p2.gravity} m/s²</td></tr>
            <tr class="border-b border-[var(--sci-border)]"><td class="p-3 font-semibold">Panjang Hari (Rotasi)</td><td class="p-3 font-mono">${p1.dayHours} jam</td><td class="p-3 font-mono">${p2.dayHours} jam</td></tr>
            <tr class="border-b border-[var(--sci-border)]"><td class="p-3 font-semibold">Periode Orbit (Tahun)</td><td class="p-3 font-mono">${Number(p1.yearDays).toLocaleString('en-US')} hari Bumi</td><td class="p-3 font-mono">${Number(p2.yearDays).toLocaleString('en-US')} hari Bumi</td></tr>
            <tr class="border-b border-[var(--sci-border)]"><td class="p-3 font-semibold">Jumlah Bulan Diketahui</td><td class="p-3 font-mono">${p1.moons}</td><td class="p-3 font-mono">${p2.moons}</td></tr>
            <tr><td class="p-3 font-semibold">Jarak dari Matahari (Tanggal Aktif)</td><td class="p-3 font-mono">${pos1 ? `${Number(pos1.distanceAu).toFixed(3)} AU` : 'N/A'}</td><td class="p-3 font-mono">${pos2 ? `${Number(pos2.distanceAu).toFixed(3)} AU` : 'N/A'}</td></tr>
          </tbody>
        </table>
      `;
      bodyHost.append(pickRow, tbl);
    } else if (activeExp === 'B') {
      const maxR = Math.max(...bodies.map((b) => Number(b.radiusKm) || 1));
      const list = document.createElement('div');
      list.className = 'flex flex-col gap-3';
      bodies.forEach((b) => {
        const pct = ((Number(b.radiusKm) || 0) / maxR) * 100;
        const ratioEarth = ((Number(b.radiusKm) || 0) / EARTH_RADIUS_KM).toFixed(2);
        const row = document.createElement('div');
        row.className = 'flex flex-col gap-1.5';
        row.innerHTML = `
          <div class="flex justify-between text-xs font-semibold">
            <span>${b.name}</span>
            <span class="font-mono text-[var(--sci-text-secondary)]">${Number(b.radiusKm).toLocaleString('en-US')} km (${ratioEarth}× Bumi)</span>
          </div>
          <div class="w-full h-3 rounded-full border border-[var(--sci-border)] bg-[var(--sci-surface-alt)] overflow-hidden">
            <div class="h-full rounded-full" style="width:${Math.max(2, pct).toFixed(1)}%;background:${b.color || '#14b8a6'}"></div>
          </div>
        `;
        list.appendChild(row);
      });
      bodyHost.appendChild(list);
    } else if (activeExp === 'C') {
      const note = document.createElement('div');
      note.className =
        'sci-subcard px-3.5 py-2.5 text-xs font-medium text-[var(--sci-text-secondary)]';
      note.textContent =
        'Catatan Ilmiah: Simulasi gravitasi permukaan teoretis menggunakan nilai g permukaan resmi NASA (tanpa hambatan atmosfer atau gaya apung).';

      const inputs = document.createElement('div');
      inputs.className = 'flex flex-wrap items-center gap-4 text-xs';
      const mIn = document.createElement('input');
      mIn.type = 'number';
      mIn.min = '1';
      mIn.max = '10000';
      mIn.value = String(userMassKg);
      mIn.className = 'sci-input !w-24 !min-h-[36px] !py-1 font-mono font-semibold';
      mIn.addEventListener('change', () => {
        userMassKg = Math.max(1, Number(mIn.value) || 65);
        renderExp();
      });

      const hIn = document.createElement('input');
      hIn.type = 'number';
      hIn.min = '1';
      hIn.max = '1000';
      hIn.value = String(dropHeightM);
      hIn.className = 'sci-input !w-24 !min-h-[36px] !py-1 font-mono font-semibold';
      hIn.addEventListener('change', () => {
        dropHeightM = Math.max(1, Number(hIn.value) || 10);
        renderExp();
      });

      const lbl1 = document.createElement('label');
      lbl1.className = 'font-semibold flex items-center gap-2';
      lbl1.append('Massa di Bumi (kg):', mIn);
      const lbl2 = document.createElement('label');
      lbl2.className = 'font-semibold flex items-center gap-2';
      lbl2.append('Tinggi jatuh bebas (m):', hIn);
      inputs.append(lbl1, lbl2);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5';
      bodies.forEach((b) => {
        const g = Number(b.gravity) || EARTH_GRAVITY;
        const eqWeightKgf = (userMassKg * (g / EARTH_GRAVITY)).toFixed(1);
        const dropSec = Math.sqrt((2 * dropHeightM) / g).toFixed(2);
        const tile = document.createElement('div');
        tile.className = 'sci-subcard p-3 text-xs';
        tile.innerHTML = `<p class="font-bold text-[var(--sci-text)]">${b.name}</p><p class="font-mono text-[11px] text-[var(--sci-text-muted)]">g = ${g} m/s²</p><p class="font-mono font-semibold mt-1">Berat setara: ${eqWeightKgf} kgf</p><p class="font-mono text-[11px] text-[var(--sci-text-secondary)]">Jatuh ${dropHeightM}m: ${dropSec} dtk</p>`;
        grid.appendChild(tile);
      });
      bodyHost.append(note, inputs, grid);
    } else if (activeExp === 'D') {
      const ctrl = document.createElement('div');
      ctrl.className = 'flex items-center gap-3 text-xs';
      const ageIn = document.createElement('input');
      ageIn.type = 'number';
      ageIn.min = '1';
      ageIn.max = '200';
      ageIn.value = String(earthAgeYears);
      ageIn.className = 'sci-input !w-24 !min-h-[36px] !py-1 font-mono font-semibold';
      ageIn.addEventListener('change', () => {
        earthAgeYears = Math.max(0.1, Number(ageIn.value) || 20);
        renderExp();
      });
      const lbl = document.createElement('label');
      lbl.className = 'font-semibold flex items-center gap-2';
      lbl.append('Usia / Durasi dalam Tahun Bumi:', ageIn);
      ctrl.appendChild(lbl);

      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-2 sm:grid-cols-4 gap-2.5';
      bodies.forEach((b) => {
        const planetYears = ((earthAgeYears * 365.25) / (Number(b.yearDays) || 365.25)).toFixed(2);
        const tile = document.createElement('div');
        tile.className = 'sci-subcard p-3 text-xs';
        tile.innerHTML = `<p class="font-bold">${b.name}</p><p class="font-mono font-semibold text-[var(--sci-accent)] mt-1">${planetYears} tahun ${b.name}</p><p class="font-mono text-[11px] text-[var(--sci-text-muted)]">1 hari = ${b.dayHours} jam</p>`;
        grid.appendChild(tile);
      });
      bodyHost.append(ctrl, grid);
    } else if (activeExp === 'E') {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5';
      bodies.forEach((b) => {
        const pos = positions.find((p) => p.slug === b.slug);
        const distKm = Number(pos?.distanceKm);
        const lightMin = Number.isFinite(distKm) ? (distKm / SPEED_OF_LIGHT_KM_S / 60).toFixed(2) : null;
        const tile = document.createElement('div');
        tile.className = 'sci-subcard p-3 text-xs';
        tile.innerHTML = `
          <p class="font-bold">${b.name}</p>
          <p class="font-mono font-semibold text-[var(--sci-accent)] mt-1">${pos ? `${Number(pos.distanceAu).toFixed(4)} AU` : 'Posisi belum termuat'}</p>
          <p class="font-mono text-[11px] text-[var(--sci-text-secondary)]">${Number.isFinite(distKm) ? `${Math.round(distKm).toLocaleString('en-US')} km` : '-'}</p>
          <p class="font-mono text-[11px] text-[var(--sci-text-muted)] mt-0.5">Waktu cahaya Matahari: ${lightMin !== null ? `${lightMin} menit` : '-'}</p>
        `;
        grid.appendChild(tile);
      });
      bodyHost.appendChild(grid);
    }
  }

  sync();
  renderExp();
  card.append(header, btnBar, bodyHost);

  return {
    element: card,
    update(newBodies, newPositions) {
      bodies = newBodies || bodies;
      positions = newPositions || positions;
      renderExp();
    },
  };
}
