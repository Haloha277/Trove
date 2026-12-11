/**
 * Earthquake Monitor v2 — Advanced Analytics SVG Charts
 * Setiap grafik memiliki judul, label sumbu, satuan, tooltip interaktif, empty state,
 * keterangan periode, dan keterangan sumber data aktual.
 */

function createEmptyChartState(title, message) {
  const card = document.createElement('div');
  card.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-2';
  const h3 = document.createElement('h3');
  h3.className = 'text-sm font-extrabold text-[var(--text-primary)]';
  h3.textContent = title;
  const p = document.createElement('p');
  p.className = 'text-xs text-[var(--text-secondary)] py-8 text-center border-2 border-dashed border-[var(--border-ink)]/25 rounded-xl';
  p.textContent = message;
  card.append(h3, p);
  return card;
}

function createBarChartCard({
  title,
  subtitle,
  xLabel,
  yLabel,
  unit,
  periodLabel,
  sourceLabel,
  bars,
}) {
  const card = document.createElement('div');
  card.className = 'trove-surface-sm rounded-2xl p-4 sm:p-5 flex flex-col gap-3';

  const head = document.createElement('div');
  head.className = 'flex items-start justify-between gap-2 flex-wrap';
  const hWrap = document.createElement('div');
  const h3 = document.createElement('h3');
  h3.className = 'text-sm sm:text-base font-extrabold text-[var(--text-primary)]';
  h3.textContent = title;
  const sub = document.createElement('p');
  sub.className = 'text-xs text-[var(--text-secondary)]';
  sub.textContent = subtitle;
  hWrap.append(h3, sub);

  const metaTag = document.createElement('span');
  metaTag.className = 'text-[11px] font-mono font-bold text-[var(--text-muted)]';
  metaTag.textContent = `${periodLabel} · ${unit}`;
  head.append(hWrap, metaTag);

  const totalCount = bars.reduce((acc, b) => acc + b.value, 0);
  if (bars.length === 0 || totalCount === 0) {
    return createEmptyChartState(title, `Belum ada data untuk grafik ini pada periode ${periodLabel}.`);
  }

  const tooltip = document.createElement('div');
  tooltip.className =
    'px-2.5 py-1.5 rounded-lg border border-[var(--border-ink)]/30 bg-[var(--bg-surface-muted)] text-xs font-mono font-bold text-[var(--text-primary)] min-h-[28px] flex items-center justify-between';
  tooltip.textContent = `Arahkan atau ketuk batang grafik untuk melihat rincian (${unit}).`;

  const svgNS = 'http://www.w3.org/2000/svg';
  const W = 520;
  const H = 220;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 42;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const maxVal = Math.max(...bars.map((b) => b.value), 1);

  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${title} — ${periodLabel}`);
  svg.className = 'w-full h-auto block select-none';

  // Horizontal grid lines & Y axis ticks
  const steps = 4;
  for (let i = 0; i <= steps; i++) {
    const ratio = i / steps;
    const y = padT + plotH - ratio * plotH;
    const tickVal = Math.round(maxVal * ratio);

    const line = document.createElementNS(svgNS, 'line');
    line.setAttribute('x1', String(padL));
    line.setAttribute('x2', String(W - padR));
    line.setAttribute('y1', String(y));
    line.setAttribute('y2', String(y));
    line.setAttribute('stroke', 'currentColor');
    line.setAttribute('stroke-opacity', i === 0 ? '0.45' : '0.12');
    line.setAttribute('stroke-width', i === 0 ? '1.5' : '1');
    svg.appendChild(line);

    const txt = document.createElementNS(svgNS, 'text');
    txt.setAttribute('x', String(padL - 6));
    txt.setAttribute('y', String(y + 4));
    txt.setAttribute('text-anchor', 'end');
    txt.setAttribute('font-size', '10');
    txt.setAttribute('font-family', 'JetBrains Mono, monospace');
    txt.setAttribute('fill', 'currentColor');
    txt.setAttribute('opacity', '0.68');
    txt.textContent = String(tickVal);
    svg.appendChild(txt);
  }

  // Y axis label
  const yLbl = document.createElementNS(svgNS, 'text');
  yLbl.setAttribute('x', '12');
  yLbl.setAttribute('y', String(padT + plotH / 2));
  yLbl.setAttribute('transform', `rotate(-90 12 ${padT + plotH / 2})`);
  yLbl.setAttribute('text-anchor', 'middle');
  yLbl.setAttribute('font-size', '10');
  yLbl.setAttribute('font-weight', '700');
  yLbl.setAttribute('fill', 'currentColor');
  yLbl.setAttribute('opacity', '0.75');
  yLbl.textContent = yLabel;
  svg.appendChild(yLbl);

  const slotW = plotW / bars.length;
  const barW = Math.max(8, Math.min(48, slotW * 0.68));

  bars.forEach((b, idx) => {
    const barH = Math.max(b.value > 0 ? 4 : 0, (b.value / maxVal) * plotH);
    const x = padL + idx * slotW + (slotW - barW) / 2;
    const y = padT + plotH - barH;

    const rect = document.createElementNS(svgNS, 'rect');
    rect.setAttribute('x', String(x));
    rect.setAttribute('y', String(y));
    rect.setAttribute('width', String(barW));
    rect.setAttribute('height', String(barH));
    rect.setAttribute('rx', '4');
    rect.setAttribute('fill', b.color || '#ffd014');
    rect.setAttribute('stroke', 'currentColor');
    rect.setAttribute('stroke-width', '1.4');
    rect.style.cursor = 'pointer';

    const showTip = () => {
      tooltip.textContent = `${b.label}: ${b.value} ${unit}${b.detail ? ` — ${b.detail}` : ''}`;
    };
    rect.addEventListener('pointerenter', showTip);
    rect.addEventListener('click', showTip);
    svg.appendChild(rect);

    if (b.value > 0 && bars.length <= 12) {
      const valTxt = document.createElementNS(svgNS, 'text');
      valTxt.setAttribute('x', String(x + barW / 2));
      valTxt.setAttribute('y', String(Math.max(12, y - 5)));
      valTxt.setAttribute('text-anchor', 'middle');
      valTxt.setAttribute('font-size', '10');
      valTxt.setAttribute('font-weight', '700');
      valTxt.setAttribute('font-family', 'JetBrains Mono, monospace');
      valTxt.setAttribute('fill', 'currentColor');
      valTxt.textContent = String(b.value);
      svg.appendChild(valTxt);
    }

    // X tick label
    const showXLabel = bars.length <= 10 || idx % Math.ceil(bars.length / 8) === 0;
    if (showXLabel) {
      const xTxt = document.createElementNS(svgNS, 'text');
      xTxt.setAttribute('x', String(x + barW / 2));
      xTxt.setAttribute('y', String(H - 22));
      xTxt.setAttribute('text-anchor', 'middle');
      xTxt.setAttribute('font-size', '9.5');
      xTxt.setAttribute('font-family', 'JetBrains Mono, monospace');
      xTxt.setAttribute('fill', 'currentColor');
      xTxt.setAttribute('opacity', '0.8');
      xTxt.textContent = b.shortLabel || b.label;
      svg.appendChild(xTxt);
    }
  });

  const xLbl = document.createElement('text');
  xLbl.setAttribute('x', String(padL + plotW / 2));
  xLbl.setAttribute('y', String(H - 4));
  xLbl.setAttribute('text-anchor', 'middle');
  xLbl.setAttribute('font-size', '10');
  xLbl.setAttribute('font-weight', '700');
  xLbl.setAttribute('fill', 'currentColor');
  xLbl.setAttribute('opacity', '0.75');
  xLbl.textContent = xLabel;
  svg.appendChild(xLbl);

  const foot = document.createElement('div');
  foot.className = 'flex items-center justify-between gap-2 flex-wrap text-[11px] font-semibold text-[var(--text-muted)]';
  const f1 = document.createElement('span');
  f1.textContent = `Periode: ${periodLabel}`;
  const f2 = document.createElement('span');
  f2.textContent = `Sumber: ${sourceLabel}`;
  foot.append(f1, f2);

  card.append(head, svg, tooltip, foot);
  return card;
}

/**
 * Membangun seluruh grafik analitik berdasarkan data gempa aktual (USGS & BMKG terpisah/terlacak).
 */
export function renderAnalyticsPanel({ usgsEvents, bmkgEvents, periodLabel, sourceFilter }) {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  const activeEvents =
    sourceFilter === 'usgs'
      ? usgsEvents
      : sourceFilter === 'bmkg'
        ? bmkgEvents
        : [...usgsEvents, ...bmkgEvents];

  const srcText =
    sourceFilter === 'usgs'
      ? 'USGS'
      : sourceFilter === 'bmkg'
        ? 'BMKG'
        : 'USGS & BMKG (masing-masing mempertahankan provenance)';

  if (periodLabel === '7 hari' || periodLabel === '30 hari') {
    const note = document.createElement('div');
    note.className =
      'rounded-xl border-2 border-[var(--border-ink)] bg-[var(--pop-butter)] text-[#111111] px-4 py-3 text-xs font-bold leading-relaxed';
    note.textContent =
      'Catatan cakupan backend: USGS pada feed utama dibatasi hingga 500 kejadian terbaru dalam rentang hari terpilih, sedangkan feed terbuka BMKG hanya menyajikan sekitar 15–30 kejadian terbaru di Indonesia.';
    wrap.appendChild(note);
  }

  const grid = document.createElement('div');
  grid.className = 'grid grid-cols-1 lg:grid-cols-2 gap-4';

  // 1. Distribusi Magnitudo
  const magBuckets = [
    { label: 'M < 2.0', shortLabel: '<2.0', min: -10, max: 2, color: '#22c55e', value: 0 },
    { label: 'M 2.0–2.9', shortLabel: '2–2.9', min: 2, max: 3, color: '#84cc16', value: 0 },
    { label: 'M 3.0–4.4', shortLabel: '3–4.4', min: 3, max: 4.5, color: '#eab308', value: 0 },
    { label: 'M 4.5–5.9', shortLabel: '4.5–5.9', min: 4.5, max: 6, color: '#f97316', value: 0 },
    { label: 'M 6.0+', shortLabel: '6.0+', min: 6, max: 99, color: '#ef4444', value: 0 },
  ];
  activeEvents.forEach((ev) => {
    if (ev.magnitude === null) return;
    const b = magBuckets.find((k) => ev.magnitude >= k.min && ev.magnitude < k.max);
    if (b) b.value += 1;
  });

  grid.appendChild(
    createBarChartCard({
      title: 'Distribusi Magnitudo',
      subtitle: 'Sebaran jumlah gempa berdasarkan kelas magnitudo',
      xLabel: 'Kelas Magnitudo (M)',
      yLabel: 'Jumlah Kejadian',
      unit: 'kejadian',
      periodLabel,
      sourceLabel: srcText,
      bars: magBuckets,
    })
  );

  // 2. Distribusi Kedalaman
  const depthBuckets = [
    { label: 'Dangkal (<70 km)', shortLabel: '<70 km', min: -5, max: 70, color: '#ff4d79', value: 0 },
    { label: 'Menengah (70–300 km)', shortLabel: '70–300', min: 70, max: 300, color: '#ffd014', value: 0 },
    { label: 'Dalam (>300 km)', shortLabel: '>300 km', min: 300, max: 2000, color: '#8b74ff', value: 0 },
  ];
  activeEvents.forEach((ev) => {
    if (ev.depthKm === null) return;
    const b = depthBuckets.find((k) => ev.depthKm >= k.min && ev.depthKm < k.max);
    if (b) b.value += 1;
  });

  grid.appendChild(
    createBarChartCard({
      title: 'Distribusi Kedalaman',
      subtitle: 'Klasifikasi kedalaman hiposenter (dangkal, menengah, dalam)',
      xLabel: 'Kedalaman (km)',
      yLabel: 'Jumlah Kejadian',
      unit: 'kejadian',
      periodLabel,
      sourceLabel: srcText,
      bars: depthBuckets,
    })
  );

  // 3. Aktivitas Berdasarkan Waktu
  const validTimes = activeEvents
    .map((e) => (e.time ? new Date(e.time).getTime() : NaN))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);

  let timeBars = [];
  if (validTimes.length > 0) {
    const minT = validTimes[0];
    const maxT = validTimes[validTimes.length - 1];
    const span = Math.max(maxT - minT, 3600 * 1000);
    const binCount = 8;
    const step = span / binCount;
    timeBars = Array.from({ length: binCount }, (_, idx) => {
      const startMs = minT + idx * step;
      const endMs = startMs + step;
      const d = new Date(startMs);
      const short =
        span <= 48 * 3600 * 1000
          ? d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
          : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });
      const label = `${new Date(startMs).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })} – ${new Date(endMs).toLocaleTimeString('id-ID', { timeStyle: 'short' })}`;
      const count = validTimes.filter((t) =>
        idx === binCount - 1 ? t >= startMs && t <= endMs : t >= startMs && t < endMs
      ).length;
      return {
        label,
        shortLabel: short,
        value: count,
        color: '#22c55e',
      };
    });
  }

  grid.appendChild(
    createBarChartCard({
      title: 'Aktivitas Berdasarkan Waktu',
      subtitle: 'Frekuensi kejadian gempa sepanjang rentang waktu data aktif',
      xLabel: 'Waktu Kejadian (Lokal)',
      yLabel: 'Kejadian',
      unit: 'kejadian',
      periodLabel,
      sourceLabel: srcText,
      bars: timeBars,
    })
  );

  // 4. Perbandingan Sumber + Wilayah Teratas
  const sourceBars = [
    {
      label: 'USGS (Global)',
      shortLabel: 'USGS',
      value: usgsEvents.length,
      color: '#3b82f6',
      detail: 'U.S. Geological Survey',
    },
    {
      label: 'BMKG (Indonesia)',
      shortLabel: 'BMKG',
      value: bmkgEvents.length,
      color: '#ff4d79',
      detail: 'Badan Meteorologi, Klimatologi, dan Geofisika',
    },
  ];

  grid.appendChild(
    createBarChartCard({
      title: 'Perbandingan Jumlah Kejadian per Sumber',
      subtitle: 'USGS dan BMKG dihitung dan ditampilkan terpisah tanpa penggabungan paksa',
      xLabel: 'Sumber Resmi',
      yLabel: 'Jumlah Catatan',
      unit: 'catatan',
      periodLabel,
      sourceLabel: 'USGS · BMKG',
      bars: sourceBars,
    })
  );

  wrap.appendChild(grid);

  // 5. Ringkasan Wilayah Terbanyak (ekstrak sufiks wilayah dari string `place`)
  const regionMap = new Map();
  activeEvents.forEach((ev) => {
    if (!ev.place) return;
    const parts = ev.place.split(',');
    const region = (parts.length > 1 ? parts[parts.length - 1] : ev.place).trim();
    if (!region || region.length > 60) return;
    regionMap.set(region, (regionMap.get(region) || 0) + 1);
  });
  const topRegions = Array.from(regionMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, count]) => ({
      label: name,
      shortLabel: name.length > 12 ? `${name.slice(0, 11)}…` : name,
      value: count,
      color: '#8b74ff',
    }));

  wrap.appendChild(
    createBarChartCard({
      title: 'Statistik Wilayah Terbanyak (Berdasarkan Label Lokasi)',
      subtitle: 'Wilayah atau segmen lokasi yang paling sering muncul pada kejadian periode aktif',
      xLabel: 'Wilayah',
      yLabel: 'Jumlah Kejadian',
      unit: 'kejadian',
      periodLabel,
      sourceLabel: srcText,
      bars: topRegions,
    })
  );

  return wrap;
}
