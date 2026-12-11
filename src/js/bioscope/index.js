import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { createIcon } from '../icons.js';
import { createDropdown } from '../dropdown.js';
import { bioscopeApi } from './api.js';

const SECTIONS = [
  { id: 'overview', label: 'Overview', icon: 'microscope' },
  { id: 'genes', label: 'Genes', icon: 'dna' },
  { id: 'organisms', label: 'Organisms', icon: 'globe' },
  { id: 'genome', label: 'Genome', icon: 'code' },
  { id: 'proteins', label: 'Proteins', icon: 'atom' },
  { id: 'structures', label: 'Structures', icon: 'layers' },
  { id: 'biodiversity', label: 'Biodiversity', icon: 'mapPin' },
  { id: 'observations', label: 'Observations', icon: 'camera' },
  { id: 'literature', label: 'Literature', icon: 'bookOpen' },
];

function renderMetaBadge(meta) {
  if (!meta) return null;
  const bar = document.createElement('div');
  bar.className =
    'sci-subcard px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--sci-text-secondary)]';
  const left = document.createElement('span');
  left.textContent = `Sumber resmi: ${meta.source || 'BioScope Upstream'}`;
  const right = document.createElement('span');
  right.textContent = meta.retrievedAt
    ? `Diambil: ${new Date(meta.retrievedAt).toLocaleString('id-ID')}`
    : '';
  bar.append(left, right);
  return bar;
}

export function renderBioscopeTool({ showToast }) {
  const root = document.createElement('div');
  root.className = 'flex flex-col gap-5 trove-fade-in';

  const state = {
    section: 'overview',
    loading: false,
    error: null,
    meta: null,

    genes: { query: 'TP53', list: [], detail: null },
    organisms: { query: 'Panthera tigris', list: [], detail: null },
    genome: {
      symbol: 'TP53',
      species: 'homo_sapiens',
      seqType: 'cdna',
      lookup: null,
      sequence: null,
      homology: null,
    },
    proteins: { query: 'P04637', list: [], detail: null },
    structures: { pdbId: '1cbs', detail: null },
    biodiversity: { query: 'Panthera tigris', species: [], selectedKey: null, occurrences: [] },
    observations: { query: 'Komodo', list: [] },
    literature: { query: 'CRISPR gene editing', list: [] },
  };

  let controller = new AbortController();
  let gbifMap = null;
  let gbifLayer = null;

  const navCard = document.createElement('div');
  navCard.className = 'sci-card p-3 flex flex-wrap items-center gap-1.5';
  const navBtns = new Map();

  SECTIONS.forEach((sec) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sci-tab';
    b.appendChild(createIcon(sec.icon, 15));
    const s = document.createElement('span');
    s.textContent = sec.label;
    b.appendChild(s);
    b.addEventListener('click', () => {
      state.section = sec.id;
      state.error = null;
      state.meta = null;
      syncNav();
      renderMain();
    });
    navBtns.set(sec.id, b);
    navCard.appendChild(b);
  });

  function syncNav() {
    navBtns.forEach((btn, id) => {
      const active = state.section === id;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
  }

  const host = document.createElement('div');
  host.className = 'flex flex-col gap-4';

  function destroyGbifMap() {
    if (gbifMap) {
      gbifMap.remove();
      gbifMap = null;
      gbifLayer = null;
    }
  }

  async function runTask(fn) {
    controller.abort();
    controller = new AbortController();
    state.loading = true;
    state.error = null;
    renderMain();
    try {
      await fn(controller.signal);
    } catch (err) {
      if (err instanceof Error && err.name !== 'AbortError') {
        state.error = err.message;
      }
    } finally {
      state.loading = false;
      renderMain();
    }
  }

  function createSearchBar(placeholder, initialVal, btnLabel, onSubmit) {
    const card = document.createElement('div');
    card.className = 'sci-card p-4';
    const form = document.createElement('form');
    form.className = 'flex flex-col sm:flex-row gap-2.5';
    const input = document.createElement('input');
    input.type = 'search';
    input.placeholder = placeholder;
    input.value = initialVal;
    input.className = 'sci-input flex-1';
    const btn = document.createElement('button');
    btn.type = 'submit';
    btn.className = 'sci-btn sci-btn-primary text-xs sm:text-sm';
    btn.appendChild(createIcon('search', 16));
    const t = document.createElement('span');
    t.textContent = state.loading ? 'Memproses...' : btnLabel;
    btn.appendChild(t);
    btn.disabled = state.loading;

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = input.value.trim();
      if (!val) return;
      onSubmit(val);
    });
    form.append(input, btn);
    card.appendChild(form);
    return card;
  }

  function renderOverview() {
    const card = document.createElement('div');
    card.className = 'sci-card p-5 sm:p-6 flex flex-col gap-4';
    card.innerHTML = `
      <div>
        <h3 class="text-lg sm:text-xl font-bold text-[var(--sci-text)]">BioScope — Life Sciences Research Explorer</h3>
        <p class="text-xs sm:text-sm text-[var(--sci-text-secondary)] mt-1 leading-relaxed">
          Eksplorasi terpadu 7 basis data biologi dan keanekaragaman hayati resmi secara langsung: <strong>NCBI Gene &amp; Taxonomy</strong>, <strong>Ensembl</strong>, <strong>UniProt</strong>, <strong>PDBe</strong>, <strong>GBIF</strong>, <strong>iNaturalist</strong>, dan <strong>Europe PMC</strong>.
        </p>
      </div>
    `;

    const quickGrid = document.createElement('div');
    quickGrid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3';
    [
      {
        title: 'Cari Gen (NCBI)',
        ex: 'TP53 · BRCA1 · INS',
        q: () => {
          state.section = 'genes';
          syncNav();
          runTask(async (s) => {
            const r = await bioscopeApi.genesSearch('TP53', 10, s);
            state.genes.list = r.data || [];
            state.meta = r.meta;
          });
        },
      },
      {
        title: 'Sekuens Ensembl',
        ex: 'TP53 (homo_sapiens)',
        q: () => {
          state.section = 'genome';
          syncNav();
          runTask(async (s) => {
            const l = await bioscopeApi.ensemblLookup('TP53', 'homo_sapiens', s);
            state.genome.lookup = l.data;
            state.meta = l.meta;
            const txId = String(l.data?.canonical_transcript || '').split('.')[0];
            const geneId = l.data?.id;
            const [sq, h] = await Promise.allSettled([
              txId ? bioscopeApi.ensemblSequence(txId, 'cdna', s) : Promise.resolve(null),
              geneId ? bioscopeApi.ensemblHomology(geneId, s) : Promise.resolve(null),
            ]);
            state.genome.sequence = sq.status === 'fulfilled' ? sq.value?.data || null : null;
            state.genome.homology = h.status === 'fulfilled' ? h.value?.data || null : null;
          });
        },
      },
      {
        title: 'Protein (UniProt)',
        ex: 'P04637 (Tumor p53)',
        q: () => {
          state.section = 'proteins';
          syncNav();
          runTask(async (s) => {
            const r = await bioscopeApi.proteinDetail('P04637', s);
            state.proteins.detail = r.data;
            state.meta = r.meta;
          });
        },
      },
      {
        title: 'Struktur Makromolekul',
        ex: 'PDB 1CBS (PDBe)',
        q: () => {
          state.section = 'structures';
          syncNav();
          runTask(async (s) => {
            const r = await bioscopeApi.structureDetail('1cbs', s);
            state.structures.detail = r.data;
            state.meta = r.meta;
          });
        },
      },
    ].forEach((item) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className =
        'sci-subcard p-4 text-left flex flex-col gap-1 cursor-pointer hover:border-[var(--sci-accent)] transition-colors';
      b.innerHTML = `<span class="text-sm font-bold text-[var(--sci-text)]">${item.title}</span><span class="text-xs font-mono text-[var(--sci-text-muted)]">Contoh: ${item.ex}</span>`;
      b.addEventListener('click', item.q);
      quickGrid.appendChild(b);
    });
    card.appendChild(quickGrid);
    return card;
  }

  function renderGenes() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar('Cari gen NCBI (contoh: TP53, BRCA1, ACE2)...', state.genes.query, 'Cari Gen', (q) => {
        state.genes.query = q;
        state.genes.detail = null;
        runTask(async (s) => {
          const r = await bioscopeApi.genesSearch(q, 10, s);
          state.genes.list = Array.isArray(r.data) ? r.data : [];
          state.meta = r.meta;
        });
      })
    );

    if (state.genes.detail) {
      const g = state.genes.detail;
      const card = document.createElement('div');
      card.className = 'sci-card p-5 flex flex-col gap-3';
      card.innerHTML = `
        <div>
          <span class="text-xs font-mono font-bold text-[var(--sci-accent)]">NCBI GENE ID ${g.id || g.uid}</span>
          <h4 class="text-lg font-bold mt-0.5">${g.name || '-'} — ${g.description || ''}</h4>
          <p class="text-xs text-[var(--sci-text-secondary)]">Organisme: ${g.organism?.scientificname || '-'} (${g.organism?.commonname || '-'}) · Kromosom: ${g.chromosome || '-'} · Peta: ${g.maplocation || '-'}</p>
        </div>
        <p class="text-xs sm:text-sm leading-relaxed text-[var(--sci-text)]">${g.summary || 'Ringkasan tidak tersedia dari sumber.'}</p>
        <p class="text-xs font-mono text-[var(--sci-text-secondary)]">Alias: ${g.otheraliases || '-'}</p>
      `;
      const ensemblBtn = document.createElement('button');
      ensemblBtn.type = 'button';
      ensemblBtn.className = 'sci-btn text-xs self-start';
      ensemblBtn.textContent = 'Cari Symbol Gen di Ensembl →';
      ensemblBtn.addEventListener('click', () => {
        state.section = 'genome';
        state.genome.symbol = g.name || 'TP53';
        syncNav();
        renderMain();
      });
      card.appendChild(ensemblBtn);
      wrap.appendChild(card);
    }

    if (state.genes.list.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      state.genes.list.forEach((g) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sci-card-interactive p-4 text-left cursor-pointer flex flex-col gap-1';
        b.innerHTML = `<span class="text-[11px] font-mono font-semibold text-[var(--sci-text-muted)]">ID: ${g.id || g.uid} · Chr ${g.chromosome || '-'}</span><h4 class="text-sm font-bold">${g.name} — ${g.description || ''}</h4><p class="text-xs text-[var(--sci-text-secondary)]">${g.organism?.scientificname || '-'}</p>`;
        b.addEventListener('click', () =>
          runTask(async (s) => {
            const r = await bioscopeApi.geneDetail(g.id || g.uid, s);
            state.genes.detail = r.data;
            state.meta = r.meta;
          })
        );
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function renderOrganisms() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Cari organisme NCBI Taxonomy (contoh: Homo sapiens, Panthera tigris)...',
        state.organisms.query,
        'Cari Takson',
        (q) => {
          state.organisms.query = q;
          state.organisms.detail = null;
          runTask(async (s) => {
            const r = await bioscopeApi.organismsSearch(q, 10, s);
            state.organisms.list = Array.isArray(r.data) ? r.data : [];
            state.meta = r.meta;
          });
        }
      )
    );

    if (state.organisms.detail) {
      const o = state.organisms.detail;
      const card = document.createElement('div');
      card.className = 'sci-card p-5 flex flex-col gap-2';
      card.innerHTML = `
        <span class="text-xs font-mono font-bold text-[var(--sci-accent)]">TAXON ID ${o.taxid || o.id} · ${o.rank || '-'}</span>
        <h4 class="text-lg font-bold italic">${o.scientificname || '-'}</h4>
        <p class="text-xs sm:text-sm text-[var(--sci-text-secondary)]">Nama umum: ${o.commonname || 'Tidak tersedia'} · Divisi: ${o.division || '-'}</p>
      `;
      wrap.appendChild(card);
    }

    if (state.organisms.list.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      state.organisms.list.forEach((o) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sci-card-interactive p-4 text-left cursor-pointer';
        b.innerHTML = `<span class="text-[11px] font-mono font-semibold text-[var(--sci-text-muted)]">TaxID ${o.taxid || o.id} · ${o.rank || '-'}</span><h4 class="text-sm font-bold italic">${o.scientificname}</h4><p class="text-xs text-[var(--sci-text-secondary)]">${o.commonname || o.division || ''}</p>`;
        b.addEventListener('click', () =>
          runTask(async (s) => {
            const r = await bioscopeApi.taxonomyDetail(o.taxid || o.id, s);
            state.organisms.detail = r.data;
            state.meta = r.meta;
          })
        );
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function renderGenome() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';

    const ctrl = document.createElement('div');
    ctrl.className = 'sci-card p-4 flex flex-wrap items-center gap-3';

    const symIn = document.createElement('input');
    symIn.type = 'text';
    symIn.value = state.genome.symbol;
    symIn.placeholder = 'Symbol Gen (TP53, BRCA1) atau Ensembl ID (ENST... / ENSG...)';
    symIn.className = 'sci-input flex-1 min-w-[200px] font-mono font-semibold';

    const spDrop = createDropdown({
      ariaLabel: 'Spesies Ensembl',
      className: 'w-44',
      value: state.genome.species,
      options: [
        { value: 'homo_sapiens', label: 'Homo sapiens' },
        { value: 'mus_musculus', label: 'Mus musculus' },
        { value: 'danio_rerio', label: 'Danio rerio' },
        { value: 'drosophila_melanogaster', label: 'D. melanogaster' },
      ],
      onChange: (v) => {
        state.genome.species = v;
      },
    });

    const seqDrop = createDropdown({
      ariaLabel: 'Tipe sekuens Ensembl',
      className: 'w-32',
      value: state.genome.seqType,
      options: [
        { value: 'cdna', label: 'cDNA' },
        { value: 'cds', label: 'CDS' },
        { value: 'protein', label: 'Protein' },
        { value: 'genomic', label: 'Genomic' },
      ],
      onChange: (v) => {
        state.genome.seqType = v;
      },
    });

    const goBtn = document.createElement('button');
    goBtn.type = 'button';
    goBtn.className = 'sci-btn sci-btn-primary text-xs sm:text-sm';
    goBtn.textContent = 'Lookup + Sequence + Homology';
    goBtn.addEventListener('click', () => {
      const val = symIn.value.trim();
      if (!val) return;
      state.genome.symbol = val;
      runTask(async (s) => {
        if (/^ENST\d+/i.test(val)) {
          const sq = await bioscopeApi.ensemblSequence(val.split('.')[0], state.genome.seqType, s);
          state.genome.lookup = null;
          state.genome.sequence = sq.data;
          state.genome.homology = null;
          state.meta = sq.meta;
          return;
        }
        if (/^ENSG\d+/i.test(val)) {
          const h = await bioscopeApi.ensemblHomology(val.split('.')[0], s);
          state.genome.lookup = null;
          state.genome.sequence = null;
          state.genome.homology = h.data;
          state.meta = h.meta;
          return;
        }
        const lRes = await bioscopeApi.ensemblLookup(val, state.genome.species, s);
        state.genome.lookup = lRes.data;
        state.meta = lRes.meta;
        const txId = String(lRes.data?.canonical_transcript || '').split('.')[0];
        const geneId = lRes.data?.id;
        const [sqRes, hRes] = await Promise.allSettled([
          txId ? bioscopeApi.ensemblSequence(txId, state.genome.seqType, s) : Promise.resolve(null),
          geneId ? bioscopeApi.ensemblHomology(geneId, s) : Promise.resolve(null),
        ]);
        state.genome.sequence = sqRes.status === 'fulfilled' ? sqRes.value?.data || null : null;
        state.genome.homology = hRes.status === 'fulfilled' ? hRes.value?.data || null : null;
      });
    });

    ctrl.append(symIn, spDrop, seqDrop, goBtn);
    wrap.appendChild(ctrl);

    if (state.genome.lookup) {
      const l = state.genome.lookup;
      const box = document.createElement('div');
      box.className = 'sci-card p-5 text-xs sm:text-sm flex flex-col gap-1';
      box.innerHTML = `<h4 class="text-base font-bold">${l.display_name || l.id} (${l.object_type || 'Feature'})</h4><p class="text-[var(--sci-text-secondary)]">Spesies: ${l.species || '-'} · Biotype: ${l.biotype || '-'} · Lokasi: Chr ${l.seq_region_name || '-'}:${l.start || '-'}-${l.end || '-'} · Assembly: ${l.assembly_name || '-'}</p><p class="text-xs text-[var(--sci-text-muted)]">${l.description || ''}</p>`;
      wrap.appendChild(box);
    }

    if (state.genome.sequence?.seq) {
      const seqStr = state.genome.sequence.seq;
      const seqBox = document.createElement('div');
      seqBox.className = 'sci-card p-5 flex flex-col gap-2.5';
      const head = document.createElement('div');
      head.className = 'flex items-center justify-between gap-2';
      head.innerHTML = `<h4 class="text-sm font-bold">Sekuens ${state.genome.seqType.toUpperCase()} (${seqStr.length} bp/aa)</h4>`;
      const copyBtn = document.createElement('button');
      copyBtn.type = 'button';
      copyBtn.className = 'sci-btn !min-h-[34px] text-xs';
      copyBtn.textContent = 'Salin Sekuens';
      copyBtn.addEventListener('click', () => {
        navigator.clipboard?.writeText(seqStr);
        showToast('Sekuens disalin ke clipboard');
      });
      head.appendChild(copyBtn);

      const pre = document.createElement('pre');
      pre.className =
        'sci-subcard p-3 font-mono text-[11px] break-all whitespace-pre-wrap max-h-64 overflow-y-auto';
      pre.textContent = seqStr;
      seqBox.append(head, pre);
      wrap.appendChild(seqBox);
    }

    const homologies = state.genome.homology?.data?.[0]?.homologies || [];
    if (homologies.length > 0) {
      const hBox = document.createElement('div');
      hBox.className = 'sci-card p-5 flex flex-col gap-2.5';
      hBox.innerHTML = `<h4 class="text-sm font-bold">Homologi Evolusioner Ensembl (${homologies.length})</h4>`;
      const list = document.createElement('div');
      list.className = 'grid grid-cols-1 md:grid-cols-2 gap-2 max-h-72 overflow-y-auto';
      homologies.slice(0, 20).forEach((h) => {
        const row = document.createElement('div');
        row.className = 'sci-subcard p-2.5 text-xs';
        row.innerHTML = `<span class="font-bold">${h.type || '-'}</span> · <span class="font-mono">${h.target?.species || '-'}</span><p class="text-[11px] text-[var(--sci-text-secondary)]">Target: ${h.target?.id || '-'} · Taksonomi: ${h.taxonomy_level || '-'}</p>`;
        list.appendChild(row);
      });
      hBox.appendChild(list);
      wrap.appendChild(hBox);
    }

    return wrap;
  }

  function renderProteins() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Cari protein UniProt (contoh: insulin, TP53, P04637)...',
        state.proteins.query,
        'Cari Protein',
        (q) => {
          state.proteins.query = q;
          state.proteins.detail = null;
          runTask(async (s) => {
            if (/^[OPQ][0-9][A-Z0-9]{3}[0-9]|[A-NR-Z][0-9]([A-Z][A-Z0-9]{2}[0-9]){1,2}$/i.test(q)) {
              const r = await bioscopeApi.proteinDetail(q.toUpperCase(), s);
              state.proteins.detail = r.data;
              state.meta = r.meta;
            } else {
              const r = await bioscopeApi.proteinsSearch(q, 10, s);
              state.proteins.list = Array.isArray(r.data) ? r.data : [];
              state.meta = r.meta;
            }
          });
        }
      )
    );

    if (state.proteins.detail) {
      const p = state.proteins.detail;
      const box = document.createElement('div');
      box.className = 'sci-card p-5 flex flex-col gap-2';
      const fullName =
        p.proteinDescription?.recommendedName?.fullName?.value ||
        p.uniProtkbId ||
        p.primaryAccession;
      const fnComment =
        (p.comments || []).find((c) => c.commentType === 'FUNCTION')?.texts?.[0]?.value || '';
      box.innerHTML = `
        <span class="text-xs font-mono font-bold text-[var(--sci-accent)]">UniProt ${p.primaryAccession} · ${p.uniProtkbId || ''}</span>
        <h4 class="text-lg font-bold">${fullName}</h4>
        <p class="text-xs text-[var(--sci-text-secondary)]">Organisme: ${p.organism?.scientificName || '-'} · Panjang: ${p.sequence?.length || '-'} aa · Massa: ${p.sequence?.molWeight || '-'} Da</p>
        <p class="text-xs sm:text-sm leading-relaxed mt-1">${fnComment || 'Deskripsi fungsi tidak tersedia.'}</p>
      `;
      wrap.appendChild(box);
    }

    if (state.proteins.list.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      state.proteins.list.forEach((p) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sci-card-interactive p-4 text-left cursor-pointer';
        b.innerHTML = `<span class="text-[11px] font-mono font-semibold text-[var(--sci-text-muted)]">${p.accession} · ${p.length || '-'} aa</span><h4 class="text-sm font-bold">${p.protein || p.id}</h4><p class="text-xs text-[var(--sci-text-secondary)]">${p.organism || '-'}</p>`;
        b.addEventListener('click', () =>
          runTask(async (s) => {
            const r = await bioscopeApi.proteinDetail(p.accession, s);
            state.proteins.detail = r.data;
            state.meta = r.meta;
          })
        );
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function renderStructures() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Masukkan PDB ID 4 karakter (contoh: 1cbs, 4hhb, 6vxx)...',
        state.structures.pdbId,
        'Muat Struktur PDBe',
        (q) => {
          state.structures.pdbId = q.toLowerCase();
          runTask(async (s) => {
            const r = await bioscopeApi.structureDetail(state.structures.pdbId, s);
            state.structures.detail = r.data;
            state.meta = r.meta;
          });
        }
      )
    );

    if (state.structures.detail) {
      const key = Object.keys(state.structures.detail)[0];
      const entry = key ? state.structures.detail[key]?.[0] : null;
      if (entry) {
        const box = document.createElement('div');
        box.className = 'sci-card p-5 flex flex-col gap-3';
        const entitiesCount =
          Number(entry.number_of_entities?.polypeptide || 0) +
          Number(entry.number_of_entities?.ligand || 0) +
          Number(entry.number_of_entities?.water || 0);
        box.innerHTML = `
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs font-mono font-bold px-2.5 py-0.5 rounded bg-[var(--sci-accent-soft)] text-[var(--sci-accent)]">PDB ID: ${key.toUpperCase()}</span>
            <a href="https://www.ebi.ac.uk/pdbe/entry/pdb/${encodeURIComponent(key)}" target="_blank" rel="noopener noreferrer" class="sci-btn text-xs">Buka Penampil 3D Resmi PDBe ↗</a>
          </div>
          <h4 class="text-base sm:text-lg font-bold">${entry.title || '-'}</h4>
          <p class="text-xs text-[var(--sci-text-secondary)]">Metode Eksperimental: ${(entry.experimental_method || []).join(', ') || '-'} · Rilis: ${entry.release_date || '-'}</p>
          <p class="text-xs text-[var(--sci-text-secondary)]">Penulis Entri: ${(entry.entry_authors || []).slice(0, 5).join(', ')}</p>
          <div class="sci-subcard p-3.5 text-xs">
            <p class="font-bold mb-1">Komposisi Entitas Terukur (${entitiesCount} total):</p>
            <p class="font-mono">Polypeptide: ${entry.number_of_entities?.polypeptide ?? 0} · Ligand: ${entry.number_of_entities?.ligand ?? 0} · Water: ${entry.number_of_entities?.water ?? 0} · Assemblies: ${(entry.assemblies || []).length}</p>
          </div>
        `;
        wrap.appendChild(box);
      }
    }
    return wrap;
  }

  function renderBiodiversity() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Cari spesies GBIF (contoh: Panthera tigris, Pongo pygmaeus)...',
        state.biodiversity.query,
        'Cari Spesies GBIF',
        (q) => {
          state.biodiversity.query = q;
          state.biodiversity.occurrences = [];
          runTask(async (s) => {
            const r = await bioscopeApi.biodiversitySpecies(q, 10, s);
            const list = Array.isArray(r.data) ? r.data : r.data ? [r.data] : [];
            state.biodiversity.species = list;
            state.meta = r.meta;
          });
        }
      )
    );

    if (state.biodiversity.species.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 md:grid-cols-2 gap-3';
      state.biodiversity.species.forEach((sp) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'sci-card-interactive p-4 text-left cursor-pointer';
        b.innerHTML = `<span class="text-[11px] font-mono font-semibold text-[var(--sci-text-muted)]">UsageKey ${sp.usageKey || sp.key} · ${sp.rank || '-'}</span><h4 class="text-sm font-bold italic">${sp.scientificName}</h4><p class="text-xs text-[var(--sci-text-secondary)]">${[sp.kingdom, sp.phylum, sp.class, sp.family].filter(Boolean).join(' › ')}</p>`;
        b.addEventListener('click', () => {
          state.biodiversity.selectedKey = sp.usageKey || sp.key;
          runTask(async (s) => {
            const r = await bioscopeApi.biodiversityOccurrences(
              state.biodiversity.selectedKey,
              20,
              s
            );
            state.biodiversity.occurrences = Array.isArray(r.data) ? r.data : [];
            state.meta = r.meta;
          });
        });
        grid.appendChild(b);
      });
      wrap.appendChild(grid);
    }

    if (state.biodiversity.occurrences.length > 0) {
      destroyGbifMap();
      const mapHost = document.createElement('div');
      mapHost.className =
        'trove-leaflet-host w-full h-72 rounded-2xl overflow-hidden bg-[#dbeafe]';
      wrap.appendChild(mapHost);

      setTimeout(() => {
        if (!mapHost.isConnected) return;
        gbifMap = L.map(mapHost, { center: [0, 110], zoom: 2, minZoom: 2 });
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors · Occurrences: GBIF',
        }).addTo(gbifMap);
        gbifLayer = L.layerGroup().addTo(gbifMap);

        const coords = [];
        state.biodiversity.occurrences.forEach((occ) => {
          if (Number.isFinite(Number(occ.latitude)) && Number.isFinite(Number(occ.longitude))) {
            const pt = [Number(occ.latitude), Number(occ.longitude)];
            coords.push(pt);
            L.circleMarker(pt, {
              radius: 6,
              color: '#0f172a',
              weight: 1.5,
              fillColor: '#0f766e',
              fillOpacity: 0.88,
            })
              .bindPopup(
                `${occ.scientificName}<br/>${occ.country || '-'} (${occ.eventDate || '-'})<br/>Lisensi: ${occ.license || '-'}`
              )
              .addTo(gbifLayer);
          }
        });
        if (coords.length > 0) {
          gbifMap.fitBounds(L.latLngBounds(coords).pad(0.25), { maxZoom: 7 });
        }
      }, 40);

      const listCard = document.createElement('div');
      listCard.className = 'sci-card p-5 flex flex-col gap-2';
      listCard.innerHTML = `<h4 class="text-sm font-bold">Catatan Kemunculan GBIF (${state.biodiversity.occurrences.length})</h4>`;
      state.biodiversity.occurrences.forEach((occ) => {
        const row = document.createElement('div');
        row.className = 'sci-subcard p-3 text-xs';
        row.innerHTML = `<p class="font-bold">${occ.scientificName} · ${occ.country || '-'} (${occ.eventDate || '-'})</p><p class="font-mono text-[11px] text-[var(--sci-text-secondary)]">Lisensi: ${occ.license || 'Tidak dicantumkan'} · DatasetKey: ${occ.datasetKey || '-'}</p>`;
        listCard.appendChild(row);
      });
      wrap.appendChild(listCard);
    }
    return wrap;
  }

  function renderObservations() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Cari observasi alam iNaturalist (contoh: Komodo, Orangutan, Rafflesia)...',
        state.observations.query,
        'Cari Observasi',
        (q) => {
          state.observations.query = q;
          runTask(async (s) => {
            const r = await bioscopeApi.observations(q, 12, s);
            state.observations.list = Array.isArray(r.data) ? r.data : [];
            state.meta = r.meta;
          });
        }
      )
    );

    if (state.observations.list.length > 0) {
      const grid = document.createElement('div');
      grid.className = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5';
      state.observations.list.forEach((obs) => {
        const card = document.createElement('div');
        card.className = 'sci-card p-3.5 flex flex-col gap-2';
        const photo = obs.photos?.[0];
        if (photo?.url) {
          const img = document.createElement('img');
          img.src = photo.url;
          img.alt = obs.speciesGuess || obs.taxon?.name || 'iNaturalist observation';
          img.loading = 'lazy';
          img.referrerPolicy = 'no-referrer';
          img.className =
            'w-full h-44 object-cover rounded-xl border border-[var(--sci-border)]';
          card.appendChild(img);
        }
        const title = document.createElement('h4');
        title.className = 'text-sm font-bold';
        title.textContent =
          obs.taxon?.commonName || obs.speciesGuess || obs.taxon?.name || 'Observasi';
        const sub = document.createElement('p');
        sub.className = 'text-xs text-[var(--sci-text-secondary)]';
        sub.textContent = `${obs.place || '-'} · ${obs.observedOn || '-'} · ${obs.qualityGrade || ''}`;
        const attr = document.createElement('p');
        attr.className = 'text-[10.5px] font-mono text-[var(--sci-text-muted)]';
        attr.textContent = `Lisensi: ${photo?.licenseCode || 'iNaturalist'} · ${photo?.attribution || obs.user || ''}`;
        card.append(title, sub, attr);
        grid.appendChild(card);
      });
      wrap.appendChild(grid);
    }
    return wrap;
  }

  function renderLiterature() {
    const wrap = document.createElement('div');
    wrap.className = 'flex flex-col gap-4';
    wrap.appendChild(
      createSearchBar(
        'Cari makalah biomedis Europe PMC (contoh: CRISPR, malaria vaccine)...',
        state.literature.query,
        'Cari Literatur',
        (q) => {
          state.literature.query = q;
          runTask(async (s) => {
            const r = await bioscopeApi.literatureSearch(q, 10, s);
            state.literature.list = Array.isArray(r.data) ? r.data : [];
            state.meta = r.meta;
          });
        }
      )
    );

    if (state.literature.list.length > 0) {
      const list = document.createElement('div');
      list.className = 'flex flex-col gap-3';
      state.literature.list.forEach((doc) => {
        const card = document.createElement('article');
        card.className = 'sci-card p-5 flex flex-col gap-2';
        const h4 = document.createElement('h4');
        h4.className = 'text-sm sm:text-base font-bold text-[var(--sci-text)]';
        h4.textContent = doc.title || 'Tanpa Judul';
        const meta = document.createElement('p');
        meta.className = 'text-xs font-medium text-[var(--sci-text-secondary)]';
        meta.textContent = `${doc.authors || '-'} · ${doc.date || '-'} · ${doc.openAccess ? 'Open Access' : 'Subscription'} · PMID: ${doc.pmid || '-'} · DOI: ${doc.doi || '-'}`;
        const abs = document.createElement('p');
        abs.className = 'text-xs text-[var(--sci-text-secondary)] leading-relaxed';
        abs.textContent = doc.abstract || 'Abstrak tidak tersedia dari sumber.';
        card.append(h4, meta, abs);
        if (doc.doi || doc.pmcid) {
          const a = document.createElement('a');
          a.href = doc.doi
            ? `https://doi.org/${encodeURIComponent(doc.doi)}`
            : `https://europepmc.org/article/PMC/${encodeURIComponent(doc.pmcid)}`;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.className = 'text-xs font-bold text-[var(--sci-accent)] hover:underline self-start';
          a.textContent = doc.doi ? `Buka DOI (${doc.doi}) ↗` : `Buka Europe PMC (${doc.pmcid}) ↗`;
          card.appendChild(a);
        }
        list.appendChild(card);
      });
      wrap.appendChild(list);
    }
    return wrap;
  }

  function renderMain() {
    if (state.section !== 'biodiversity') {
      destroyGbifMap();
    }
    host.innerHTML = '';

    if (state.loading) {
      const box = document.createElement('div');
      box.className =
        'sci-card p-6 text-center text-sm font-medium text-[var(--sci-text-secondary)]';
      box.textContent = 'Mengambil data ilmiah dari upstream BioScope...';
      host.appendChild(box);
    }

    if (state.error) {
      const err = document.createElement('div');
      err.className = 'sci-card p-4 text-xs sm:text-sm font-semibold text-rose-600';
      err.textContent = state.error;
      host.appendChild(err);
    }

    const metaEl = renderMetaBadge(state.meta);
    if (metaEl) host.appendChild(metaEl);

    if (state.section === 'overview') host.appendChild(renderOverview());
    else if (state.section === 'genes') host.appendChild(renderGenes());
    else if (state.section === 'organisms') host.appendChild(renderOrganisms());
    else if (state.section === 'genome') host.appendChild(renderGenome());
    else if (state.section === 'proteins') host.appendChild(renderProteins());
    else if (state.section === 'structures') host.appendChild(renderStructures());
    else if (state.section === 'biodiversity') host.appendChild(renderBiodiversity());
    else if (state.section === 'observations') host.appendChild(renderObservations());
    else if (state.section === 'literature') host.appendChild(renderLiterature());
  }

  syncNav();
  renderMain();
  root.append(navCard, host);

  const cleanup = () => {
    controller.abort();
    destroyGbifMap();
    window.removeEventListener('trove:route-change', cleanup);
  };
  window.addEventListener('trove:route-change', cleanup);

  return root;
}
