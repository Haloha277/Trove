/**
 * Solar System Explorer — Interactive 2D Observatory Diagram
 * Menggunakan koordinat J2000 Ecliptic (xAu, yAu, distanceAu) dari NASA/JPL Horizons.
 * Tanpa Three.js — tajam, cepat, responsif di semua layar.
 */

const SVG_NS = 'http://www.w3.org/2000/svg';

const AU_FALLBACK = {
  mercury: 0.39,
  venus: 0.72,
  earth: 1.0,
  mars: 1.52,
  jupiter: 5.2,
  saturn: 9.58,
  uranus: 19.2,
  neptune: 30.05,
};

const ORBIT_ORDER = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
];

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, String(v)));
  return el;
}

/**
 * Skala radius visual menggunakan akar kuadrat terkompresi agar planet dalam
 * (Merkurius–Mars) dan raksasa luar (Jupiter–Neptunus) tetap proporsional & tidak bertumpuk.
 */
function auToCanvasRadius(au, focusInner) {
  const maxAu = focusInner ? 2.1 : 31.5;
  const clamped = Math.min(Math.max(Number(au) || 0.39, 0.2), maxAu);
  const norm = Math.sqrt(clamped) / Math.sqrt(maxAu);
  return 42 + norm * 168;
}

export function createSolarSystem2D({ bodies = [], onSelectBody }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'sci-observatory p-4 sm:p-5 flex flex-col gap-4';

  let currentPositions = [];
  let selectedSlug = 'earth';
  let focusInner = false;
  let activeDate = '';

  // Header controls inside dark observatory panel
  const head = document.createElement('div');
  head.className = 'flex flex-wrap items-center justify-between gap-3';

  const titleCol = document.createElement('div');
  const eye = document.createElement('p');
  eye.className = 'text-[11px] font-semibold uppercase tracking-[0.12em] text-teal-300';
  eye.textContent = 'Diagram Heliosentris 2D · Bidang Ekliptika J2000';
  const h2 = document.createElement('h3');
  h2.className = 'text-base sm:text-lg font-bold text-slate-100 mt-0.5';
  h2.textContent = 'Posisi Planet Tata Surya (NASA/JPL Horizons)';
  titleCol.append(eye, h2);

  const viewControls = document.createElement('div');
  viewControls.className = 'flex flex-wrap items-center gap-2';

  const btnAll = document.createElement('button');
  btnAll.type = 'button';
  const btnInner = document.createElement('button');
  btnInner.type = 'button';

  const syncModeButtons = () => {
    const base =
      'px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer';
    btnAll.className = `${base} ${
      !focusInner
        ? 'bg-teal-400 text-slate-950 border-teal-300'
        : 'bg-slate-900/70 text-slate-300 border-slate-700 hover:border-slate-500'
    }`;
    btnInner.className = `${base} ${
      focusInner
        ? 'bg-teal-400 text-slate-950 border-teal-300'
        : 'bg-slate-900/70 text-slate-300 border-slate-700 hover:border-slate-500'
    }`;
  };

  btnAll.textContent = 'Semua Planet (0.3–30 AU)';
  btnInner.textContent = 'Fokus Tata Surya Dalam';

  btnAll.addEventListener('click', () => {
    focusInner = false;
    syncModeButtons();
    renderDiagram();
  });
  btnInner.addEventListener('click', () => {
    focusInner = true;
    syncModeButtons();
    renderDiagram();
  });

  syncModeButtons();
  viewControls.append(btnAll, btnInner);
  head.append(titleCol, viewControls);

  // SVG 2D Orbital Canvas
  const svgHost = document.createElement('div');
  svgHost.className =
    'relative w-full rounded-xl border border-slate-800/90 bg-slate-950/70 overflow-hidden';

  const svg = createSvgEl('svg', {
    viewBox: '0 0 880 460',
    class: 'w-full h-[320px] sm:h-[420px] block select-none',
    role: 'img',
    'aria-label': 'Peta orbit 2D tata surya berdasarkan posisi NASA JPL Horizons',
  });
  svgHost.appendChild(svg);

  // Legend / readout footer bar inside observatory
  const footBar = document.createElement('div');
  footBar.className =
    'flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 font-mono';
  const dateReadout = document.createElement('span');
  const noteReadout = document.createElement('span');
  noteReadout.textContent = 'Klik orbit atau planet untuk memuat foto & telemetri NASA';
  footBar.append(dateReadout, noteReadout);

  function renderDiagram() {
    svg.innerHTML = '';
    const cx = 440;
    const cy = 230;

    // Defs for Sun glow & subtle grid
    const defs = createSvgEl('defs');
    const sunGrad = createSvgEl('radialGradient', { id: 'trove-sun-glow', cx: '50%', cy: '50%', r: '50%' });
    sunGrad.append(
      createSvgEl('stop', { offset: '0%', 'stop-color': '#fef08a' }),
      createSvgEl('stop', { offset: '45%', 'stop-color': '#f59e0b' }),
      createSvgEl('stop', { offset: '100%', 'stop-color': 'rgba(245,158,11,0)' })
    );
    defs.appendChild(sunGrad);
    svg.appendChild(defs);

    // Subtle deterministic stars (no random flicker across re-renders)
    for (let i = 0; i < 65; i += 1) {
      const sx = ((i * 137.5) % 860) + 10;
      const sy = ((i * 89.3 + 41) % 440) + 10;
      const r = i % 5 === 0 ? 1.4 : 0.85;
      svg.appendChild(
        createSvgEl('circle', {
          cx: sx.toFixed(1),
          cy: sy.toFixed(1),
          r,
          fill: i % 7 === 0 ? 'rgba(186,230,253,0.55)' : 'rgba(226,232,240,0.3)',
        })
      );
    }

    // Ecliptic crosshair axes
    svg.appendChild(
      createSvgEl('line', {
        x1: 24,
        y1: cy,
        x2: 856,
        y2: cy,
        stroke: 'rgba(148,163,184,0.1)',
        'stroke-dasharray': '4 6',
      })
    );
    svg.appendChild(
      createSvgEl('line', {
        x1: cx,
        y1: 18,
        x2: cx,
        y2: 442,
        stroke: 'rgba(148,163,184,0.1)',
        'stroke-dasharray': '4 6',
      })
    );

    // Sun aura + disc
    svg.appendChild(
      createSvgEl('circle', { cx, cy, r: 34, fill: 'url(#trove-sun-glow)', opacity: '0.85' })
    );
    svg.appendChild(
      createSvgEl('circle', { cx, cy, r: 12, fill: '#fbbf24', stroke: '#fef08a', 'stroke-width': 1.5 })
    );
    const sunLbl = createSvgEl('text', {
      x: cx,
      y: cy + 25,
      'text-anchor': 'middle',
      fill: '#fde68a',
      'font-size': '10',
      'font-weight': '600',
    });
    sunLbl.textContent = 'Matahari';
    svg.appendChild(sunLbl);

    const visibleBodies = bodies.filter((b) => {
      if (!focusInner) return true;
      return ['mercury', 'venus', 'earth', 'mars'].includes(b.slug);
    });

    // Draw orbit circles first
    visibleBodies.forEach((b, idx) => {
      const pos = currentPositions.find((p) => p.slug === b.slug);
      const distAu = pos ? Number(pos.distanceAu) : AU_FALLBACK[b.slug] || idx + 1;
      const rPx = auToCanvasRadius(distAu, focusInner);
      const isSelected = b.slug === selectedSlug;

      const orbitRing = createSvgEl('circle', {
        cx,
        cy,
        r: rPx.toFixed(1),
        fill: 'none',
        stroke: isSelected ? 'rgba(45, 212, 191, 0.68)' : 'rgba(148, 163, 184, 0.2)',
        'stroke-width': isSelected ? 1.8 : 1,
        'stroke-dasharray': isSelected ? '' : '3 4',
      });
      svg.appendChild(orbitRing);
    });

    // Draw planet markers on top of orbit lines
    visibleBodies.forEach((b, idx) => {
      const pos = currentPositions.find((p) => p.slug === b.slug);
      const distAu = pos ? Number(pos.distanceAu) : AU_FALLBACK[b.slug] || idx + 1;
      const rPx = auToCanvasRadius(distAu, focusInner);
      const fallbackAngle = (ORBIT_ORDER.indexOf(b.slug) * 0.9) % (Math.PI * 2);
      const angle = pos ? Math.atan2(Number(pos.yAu), Number(pos.xAu)) : fallbackAngle;

      const px = cx + Math.cos(angle) * rPx;
      const py = cy - Math.sin(angle) * rPx; // SVG y-down vs ecliptic +y north
      const isSelected = b.slug === selectedSlug;
      const nodeRadius =
        b.slug === 'jupiter' ? 10 : b.slug === 'saturn' ? 8.5 : b.slug === 'earth' || b.slug === 'venus' ? 6.5 : 5.5;

      const g = createSvgEl('g', {
        class: 'cursor-pointer',
        tabindex: '0',
        role: 'button',
        'aria-label': `${b.name} (${distAu.toFixed(2)} AU)`,
      });

      if (isSelected) {
        g.appendChild(
          createSvgEl('circle', {
            cx: px.toFixed(1),
            cy: py.toFixed(1),
            r: (nodeRadius + 8).toFixed(1),
            fill: 'rgba(45, 212, 191, 0.16)',
            stroke: '#2dd4bf',
            'stroke-width': 1.5,
          })
        );
      }

      if (b.slug === 'saturn') {
        g.appendChild(
          createSvgEl('ellipse', {
            cx: px.toFixed(1),
            cy: py.toFixed(1),
            rx: (nodeRadius + 7).toFixed(1),
            ry: '3.2',
            fill: 'none',
            stroke: '#fde68a',
            'stroke-width': '1.6',
            transform: `rotate(-20 ${px.toFixed(1)} ${py.toFixed(1)})`,
          })
        );
      }

      g.appendChild(
        createSvgEl('circle', {
          cx: px.toFixed(1),
          cy: py.toFixed(1),
          r: nodeRadius,
          fill: b.color || '#38bdf8',
          stroke: isSelected ? '#ffffff' : 'rgba(255,255,255,0.6)',
          'stroke-width': isSelected ? 2 : 1,
        })
      );

      // Transparent larger hit area for easy touch/click
      g.appendChild(
        createSvgEl('circle', {
          cx: px.toFixed(1),
          cy: py.toFixed(1),
          r: 18,
          fill: 'transparent',
        })
      );

      const labelY = py - nodeRadius - 9;
      const label = createSvgEl('text', {
        x: px.toFixed(1),
        y: (labelY < 16 ? py + nodeRadius + 15 : labelY).toFixed(1),
        'text-anchor': 'middle',
        fill: isSelected ? '#5eead4' : '#e2e8f0',
        'font-size': isSelected ? '12' : '11',
        'font-weight': isSelected ? '700' : '600',
      });
      label.textContent = b.name;
      g.appendChild(label);

      g.addEventListener('click', () => onSelectBody?.(b));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelectBody?.(b);
        }
      });

      svg.appendChild(g);
    });

    dateReadout.textContent = activeDate
      ? `Ephemeris Date: ${activeDate} (J2000 Ecliptic)`
      : 'Ephemeris J2000';
  }

  wrapper.append(head, svgHost, footBar);
  renderDiagram();

  return {
    element: wrapper,
    updatePositions(positions, dateStr) {
      currentPositions = Array.isArray(positions) ? positions : [];
      if (dateStr) activeDate = dateStr;
      renderDiagram();
    },
    focusSlug(slug) {
      selectedSlug = slug;
      if (focusInner && !['mercury', 'venus', 'earth', 'mars'].includes(slug)) {
        focusInner = false;
        syncModeButtons();
      }
      renderDiagram();
    },
    resetView() {
      focusInner = false;
      syncModeButtons();
      renderDiagram();
    },
    destroy() {
      // No WebGL context or raf loop to clean up
    },
  };
}
