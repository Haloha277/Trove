/**
 * Earthquake Monitor v2 — Scientific Education Center
 * Menggunakan diagram SVG ilmiah buatan sendiri (tanpa gambar AI generik/watermark).
 */

function createSvgFigure(svgMarkup, caption, altText) {
  const figure = document.createElement('figure');
  figure.className =
    'rounded-2xl border-2 border-[var(--border-ink)] bg-[var(--bg-canvas)] p-3 sm:p-4 flex flex-col gap-2';
  const box = document.createElement('div');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', altText);
  box.innerHTML = svgMarkup;
  const cap = document.createElement('figcaption');
  cap.className = 'text-xs font-semibold text-[var(--text-secondary)]';
  cap.textContent = caption;
  figure.append(box, cap);
  return figure;
}

const SVG_FOCUS_EPICENTER = `
<svg viewBox="0 0 600 240" class="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
  <rect x="0" y="0" width="600" height="58" fill="#dbeafe" opacity="0.55"/>
  <rect x="0" y="58" width="600" height="52" fill="#d6c5a3" opacity="0.65"/>
  <rect x="0" y="110" width="600" height="130" fill="#b08968" opacity="0.5"/>
  <line x1="0" y1="58" x2="600" y2="58" stroke="#171717" stroke-width="2"/>
  <line x1="170" y1="225" x2="395" y2="42" stroke="#9f1239" stroke-width="3" stroke-dasharray="6 4"/>
  <circle cx="290" cy="145" r="56" fill="none" stroke="#ef4444" stroke-width="1.5" stroke-dasharray="4 4"/>
  <circle cx="290" cy="145" r="32" fill="none" stroke="#ef4444" stroke-width="2"/>
  <circle cx="290" cy="145" r="9" fill="#ef4444" stroke="#171717" stroke-width="2"/>
  <line x1="290" y1="58" x2="290" y2="136" stroke="#171717" stroke-width="2" stroke-dasharray="3 3"/>
  <circle cx="290" cy="58" r="8" fill="#ffd014" stroke="#171717" stroke-width="2"/>
  <text x="305" y="50" font-size="13" font-weight="800" fill="#171717">Episentrum (Permukaan)</text>
  <text x="305" y="150" font-size="13" font-weight="800" fill="#171717">Hiposenter / Fokus (Titik Patahan)</text>
  <text x="225" y="102" font-size="11" font-weight="700" fill="#171717">Kedalaman (km)</text>
  <text x="398" y="45" font-size="11" font-weight="700" fill="#9f1239">Bidang Patahan (Fault)</text>
</svg>`;

const SVG_SEISMIC_WAVES = `
<svg viewBox="0 0 600 245" class="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
  <rect x="10" y="10" width="580" height="68" rx="10" fill="rgba(59,130,246,0.12)" stroke="#171717" stroke-width="1.6"/>
  <text x="24" y="30" font-size="13" font-weight="800" fill="currentColor">1. Gelombang P (Primer / Longitudinal) — Tercepat (~6–8 km/s di kerak)</text>
  <path d="M26 52 H120 M120 44 V60 M127 44 V60 M133 44 V60 M142 44 V60 M158 44 V60 M176 44 V60 M184 44 V60 M190 44 V60 M197 44 V60 M214 44 V60 M234 44 V60" stroke="#2563eb" stroke-width="2.5"/>
  <text x="260" y="56" font-size="11" font-weight="700" fill="currentColor">Arah getar sejajar arah rambat (rapatan &amp; renggangan)</text>

  <rect x="10" y="88" width="580" height="68" rx="10" fill="rgba(249,115,22,0.12)" stroke="#171717" stroke-width="1.6"/>
  <text x="24" y="108" font-size="13" font-weight="800" fill="currentColor">2. Gelombang S (Sekunder / Transversal) — Lebih lambat, tidak merambat di fluida</text>
  <path d="M26 132 Q46 112 66 132 T106 132 T146 132 T186 132 T226 132" fill="none" stroke="#ea580c" stroke-width="3"/>
  <text x="260" y="136" font-size="11" font-weight="700" fill="currentColor">Arah getar tegak lurus arah rambat (geser)</text>

  <rect x="10" y="166" width="580" height="68" rx="10" fill="rgba(239,68,68,0.12)" stroke="#171717" stroke-width="1.6"/>
  <text x="24" y="186" font-size="13" font-weight="800" fill="currentColor">3. Gelombang Permukaan (Love &amp; Rayleigh) — Tiba paling akhir, amplitudo besar</text>
  <path d="M26 210 C45 190 55 232 76 210 C95 188 105 232 126 210 C145 188 155 232 176 210 C195 188 205 232 226 210" fill="none" stroke="#dc2626" stroke-width="3"/>
  <text x="260" y="214" font-size="11" font-weight="700" fill="currentColor">Merambat di permukaan bumi — pemicu utama guncangan bangunan</text>
</svg>`;

const SVG_TECTONIC_PLATES = `
<svg viewBox="0 0 600 220" class="w-full h-auto block" xmlns="http://www.w3.org/2000/svg">
  <rect x="8" y="12" width="186" height="196" rx="10" fill="rgba(255,77,121,0.12)" stroke="#171717" stroke-width="1.6"/>
  <text x="20" y="34" font-size="12" font-weight="800" fill="currentColor">Batas Konvergen (Subduksi)</text>
  <polygon points="18,95 96,95 142,155 18,132" fill="#64748b" stroke="#171717" stroke-width="1.5"/>
  <polygon points="96,95 182,78 182,132 110,132" fill="#d97706" stroke="#171717" stroke-width="1.5"/>
  <path d="M35 82 H78 M165 68 H122" stroke="#171717" stroke-width="2" marker-end="url(#arr)"/>
  <text x="20" y="188" font-size="10.5" font-weight="600" fill="currentColor">Umum di Palung Sunda &amp; Jepang</text>

  <rect x="207" y="12" width="186" height="196" rx="10" fill="rgba(34,197,94,0.12)" stroke="#171717" stroke-width="1.6"/>
  <text x="219" y="34" font-size="12" font-weight="800" fill="currentColor">Batas Divergen (Pemekaran)</text>
  <rect x="219" y="95" width="70" height="45" fill="#94a3b8" stroke="#171717" stroke-width="1.5"/>
  <rect x="311" y="95" width="70" height="45" fill="#94a3b8" stroke="#171717" stroke-width="1.5"/>
  <polygon points="292,160 300,88 308,160" fill="#ef4444" stroke="#171717" stroke-width="1.2"/>
  <text x="219" y="188" font-size="10.5" font-weight="600" fill="currentColor">Lempeng saling menjauh (punggungan)</text>

  <rect x="406" y="12" width="186" height="196" rx="10" fill="rgba(255,208,20,0.18)" stroke="#171717" stroke-width="1.6"/>
  <text x="418" y="34" font-size="12" font-weight="800" fill="currentColor">Batas Transform (Geser)</text>
  <rect x="422" y="75" width="72" height="75" fill="#cbd5e1" stroke="#171717" stroke-width="1.5"/>
  <rect x="502" y="92" width="72" height="75" fill="#94a3b8" stroke="#171717" stroke-width="1.5"/>
  <line x1="498" y1="62" x2="498" y2="176" stroke="#dc2626" stroke-width="2.5" stroke-dasharray="4 3"/>
  <text x="418" y="188" font-size="10.5" font-weight="600" fill="currentColor">Contoh: Sesar Semangko &amp; San Andreas</text>
</svg>`;

export function renderScienceCenterPanel() {
  const wrap = document.createElement('div');
  wrap.className = 'flex flex-col gap-5';

  const sections = [
    {
      title: '1. Understanding Earthquakes (Dasar Gempa Bumi)',
      accent: 'coral',
      points: [
        'Gempa bumi adalah pelepasan energi regangan elastis secara tiba-tiba di kerak atau mantel atas Bumi yang menjalar sebagai gelombang seismik.',
        'Fokus / Hiposenter adalah titik di dalam Bumi tempat patahan mulai bergerak; Episentrum adalah proyeksi tegak lurus titik tersebut di permukaan Bumi.',
        'Magnitudo (M) mengukur energi sumber gempa (bersifat tunggal per kejadian), sedangkan Intensitas (MMI) menggambarkan tingkat guncangan di lokasi tertentu yang dipengaruhi jarak, kedalaman, dan kondisi tanah.',
        'Kedalaman gempa diklasifikasikan secara umum menjadi dangkal (< 70 km), menengah (70–300 km), dan dalam (> 300 km). Gempa dangkal dengan magnitudo besar umumnya menghasilkan guncangan permukaan lebih kuat.',
      ],
      figure: createSvgFigure(
        SVG_FOCUS_EPICENTER,
        'Diagram penampang vertikal yang membedakan hiposenter (fokus) di bidang patahan dan episentrum di permukaan.',
        'Diagram ilmiah hiposenter vs episentrum dan bidang patahan gempa bumi'
      ),
    },
    {
      title: '2. Seismic Waves (Gelombang Seismik)',
      accent: 'yellow',
      points: [
        'Gelombang P (Primer) adalah gelombang kompresi tercepat yang merambat melalui batuan padat maupun fluida, tiba pertama kali di stasiun seismograf.',
        'Gelombang S (Sekunder) adalah gelombang geser yang datang setelah gelombang P, memiliki amplitudo lebih besar, dan tidak dapat merambat melalui inti luar Bumi yang cair.',
        'Gelombang Permukaan (Love dan Rayleigh) merambat di sepanjang permukaan Bumi dengan kecepatan lebih lambat namun sering menimbulkan guncangan paling lama dan paling merusak pada struktur.',
      ],
      figure: createSvgFigure(
        SVG_SEISMIC_WAVES,
        'Perbandingan mekanisme getaran gelombang P, S, dan Permukaan berdasarkan arah rambat.',
        'Ilustrasi ilmiah gelombang seismik P, S, dan permukaan'
      ),
    },
    {
      title: '3. Tectonic Plates (Lempeng Tektonik & Indonesia)',
      accent: 'violet',
      points: [
        'Litosfer Bumi terpecah menjadi lempeng-lempeng tektonik kaku yang bergerak relatif satu sama lain beberapa sentimeter per tahun.',
        'Batas Konvergen terjadi saat dua lempeng bertumbukan/menunjam (subduksi), Batas Divergen saat lempeng saling menjauh, dan Batas Transform saat lempeng bergeser sejajar.',
        'Indonesia berada pada pertemuan aktif tiga lempeng besar — Indo-Australia, Eurasia, dan Pasifik (serta Lempeng Laut Filipina) — sehingga memiliki zona subduksi aktif dan sesar darat seperti Sesar Sumatera dan Palu-Koro.',
      ],
      figure: createSvgFigure(
        SVG_TECTONIC_PLATES,
        'Tiga tipe utama batas lempeng tektonik: konvergen, divergen, dan transform.',
        'Diagram batas lempeng tektonik konvergen, divergen, dan transform'
      ),
    },
    {
      title: '4. Earthquake Magnitude (Skala Magnitudo & Dampak)',
      accent: 'butter',
      points: [
        'Skala magnitudo modern (seperti Moment Magnitude / Mw, Ml lokal, mb) bersifat logaritmik: kenaikan +1.0 magnitudo setara sekitar ~10x amplitudo gelombang seismogram dan ~31.6x pelepasan energi.',
        'Magnitudo TIDAK sama dengan tingkat kerusakan. Dampak nyata bergantung pada kedalaman, jarak ke pemukiman, jenis tanah lunak (efek amplifikasi), serta kualitas konstruksi bangunan.',
        'Karena itu, Earthquake Monitor v2 tidak menyederhanakan angka magnitudo menjadi klaim pasti kerusakan.',
      ],
      figure: null,
    },
    {
      title: '5. Earthquake Safety (Kesiapsiagaan Resmi)',
      accent: 'green',
      points: [
        'Saat guncangan terjadi: Berlindung (Drop, Cover, Hold On) di bawah meja kokoh jauh dari kaca atau benda gantung; lindungi kepala dan leher.',
        'Setelah guncangan berhenti: Keluar dengan tenang melalui tangga (jangan gunakan lift), periksa kebocoran gas/listrik, dan menjauh dari pantai jika berada di kawasan pesisir dan guncangan terasa kuat/lama.',
        'Selalu ikuti arahan resmi BMKG (bmkg.go.id / @infoBMKG), BNPB, atau badan geofisika nasional setempat. Tool ini BUKAN sistem peringatan dini (EWS).',
      ],
      figure: null,
    },
  ];

  sections.forEach((sec) => {
    const card = document.createElement('section');
    card.className = 'trove-surface-sm rounded-2xl p-5 flex flex-col gap-3';

    const h3 = document.createElement('h3');
    h3.className = 'text-base sm:text-lg font-extrabold text-[var(--text-primary)]';
    h3.textContent = sec.title;

    const ul = document.createElement('ul');
    ul.className = 'list-disc list-inside flex flex-col gap-1.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed';
    sec.points.forEach((pt) => {
      const li = document.createElement('li');
      li.textContent = pt;
      ul.appendChild(li);
    });

    card.append(h3, ul);
    if (sec.figure) card.appendChild(sec.figure);
    wrap.appendChild(card);
  });

  return wrap;
}
