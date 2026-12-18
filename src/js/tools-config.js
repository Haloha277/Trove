import {
  normalizeInputUrl,
  isValidHttpUrl,
  isValidTikTokUrl,
  isValidInstagramUrl,
  isValidMediafireUrl,
  isValidNglUrl,
  getSetting,
} from './api.js';

/**
 * ============================================================================
 * Trove Modular Tools Configuration (src/js/tools-config.js)
 * ============================================================================
 * Satu sumber konfigurasi untuk seluruh kategori dan 8 tool aktif.
 * Halaman kategori dan halaman tool generik membaca langsung dari array ini.
 *
 * Untuk menambah tool ke-9 nanti, cukup tambahkan 1 objek baru ke `TOOLS_CONFIG`.
 * ============================================================================
 */

export const CATEGORIES_CONFIG = [
  {
    id: 'downloader',
    nama: 'Downloader',
    deskripsi: 'Unduh video, foto, galeri Pinterest (ZIP), audio, dan file langsung dari tautan media populer.',
    icon: 'download',
    accent: 'green',
    route: '#/kategori/downloader',
  },
  {
    id: 'utility',
    nama: 'Utility',
    deskripsi: 'Alat bantu media instan: konversi file (Gambar, Dokumen/Office, Audio, ZIP), hapus background, teks & video Brat, dan QR Code Maker.',
    icon: 'sparkles',
    accent: 'violet',
    route: '#/kategori/utility',
  },
  {
    id: 'tools',
    nama: 'Tools',
    deskripsi: 'Utilitas pengiriman pesan NGL, bypass link shortener, generator password/PIN, reaction channel, direktori roadmap pembelajaran, serta Tools MI (Hero & Skin MLBB + Kalkulator Win Rate).',
    icon: 'wrench',
    accent: 'yellow',
    route: '#/kategori/tools',
  },
  {
    id: 'info',
    nama: 'Info',
    deskripsi: 'Informasi publik real-time: gempa BMKG, cuaca, WhatsApp, Berita Indonesia, anime, dan fakta acak.',
    icon: 'globe',
    accent: 'coral',
    route: '#/kategori/info',
  },
  {
    id: 'osint',
    nama: 'OSINT',
    deskripsi: 'Pencarian informasi publik (Open Source Intelligence) dari alamat IP dan nomor telepon.',
    icon: 'search',
    accent: 'butter',
    route: '#/kategori/osint',
  },
  {
    id: 'editing',
    nama: 'Editing',
    deskripsi: 'Konversi screenshot ke XML Alight Motion, buat stiker Brat V2, dan desain gambar Quote estetik.',
    icon: 'fileCode',
    accent: 'coral',
    route: '#/kategori/editing',
  },
  {
    id: 'entertainment',
    nama: 'Entertainment / Music',
    deskripsi: 'Tonton video YouTube, cari & putar musik (YTPlay & Music Player), baca manga/manhwa (KOMIKU), dan jelajahi katalog anime (ANIME STUDIO).',
    icon: 'music',
    accent: 'yellow',
    route: '#/kategori/entertainment',
  },
  {
    id: 'anime',
    nama: 'Anime',
    deskripsi: 'Cari anime, jelajahi detail episode lengkap, dan tonton streaming langsung melalui Anime Studio V2.',
    icon: 'film',
    accent: 'violet',
    route: '#/kategori/anime',
  },
  {
    id: 'ai',
    nama: 'AI',
    deskripsi: 'Chat dengan berbagai model AI populer (GPT-4o, Claude 3.5 Sonnet, Gemini 1.5 Pro) secara gratis via Puter.js.',
    icon: 'sparkles',
    accent: 'yellow',
    route: '#/kategori/ai',
  },
  {
    id: 'science',
    nama: 'Eksplorasi & Sains',
    deskripsi: 'Platform eksplorasi ilmiah 3D & riset terbuka: geografi dunia, ensiklopedia Wikimedia, biologi, dan tata surya.',
    icon: 'compass',
    accent: 'green',
    route: '#/kategori/science',
  },
];

/**
 * Daftar seluruh tools aktif di Trove.
 * @type {Array<{
 *   id: string,
 *   nama: string,
 *   shortName: string,
 *   kategori: 'downloader' | 'utility' | 'tools' | 'info' | 'osint' | 'editing',
 *   statusBadge?: 'Siap' | 'Butuh Key' | 'Lokal' | 'Sebagian Lokal',
 *   deskripsi: string,
 *   endpoint: string,
 *   method?: 'GET' | 'POST',
 *   tipe: 'json' | 'binary' | 'local-image' | 'scrape',
 *   parserKind: string,
 *   customRenderer?: 'bmkg' | 'cuaca' | 'whatsapp' | 'detik' | 'randomFacts' | 'osint' | 'screenshotXml',
 *   sourceName?: string,
 *   icon: string,
 *   accent: string,
 *   submitLabel: string,
 *   notice?: string,
 *   requiresSettingKey?: string,
 *   missingKeyMessage?: string,
 *   deploymentGuide?: { title: string, steps: string[], note?: string },
 *   fields: Array<Record<string, any>>,
 *   buildRequestUrl: (values: Record<string, string>) => string,
 *   buildRequestBody?: (values: Record<string, string>) => Record<string, any>,
 *   buildRequestHeaders?: () => Record<string, string>,
 *   validate: (values: Record<string, string>, files?: Record<string, File | null>) => { valid: boolean, error?: string, warning?: string }
 * }>}
 */
export const TOOLS_CONFIG = [
  // ==========================================================================
  // A. KATEGORI: DOWNLOADER (6 Tools)
  // ==========================================================================
  {
    id: 'tiktok-downloader',
    nama: 'TikTok Downloader',
    shortName: 'TikTok',
    kategori: 'downloader',
    statusBadge: '⚡ Powered by Trove API',
    sourceName: 'Trove API · Cadangan By nexa',
    deskripsi:
      'Tonton pratinjau video & slide TikTok yang ditempel, unduh kualitas standar atau HD tanpa watermark, serta pilih slide foto per bagian.',
    endpoint: 'https://trove-api.vercel.app/api/tiktok?url=',
    tipe: 'json',
    parserKind: 'trove-tiktok',
    icon: 'video',
    accent: 'yellow',
    submitLabel: 'Ambil Video',
    fields: [
      {
        name: 'url',
        label: 'Tautan TikTok',
        type: 'url',
        placeholder: 'https://vt.tiktok.com/... atau https://www.tiktok.com/@user/video/...',
        helpText: 'Tempel tautan video atau postingan slide TikTok (vt.tiktok.com atau tiktok.com).',
        required: true,
        pasteButton: true,
      },
      {
        name: 'source',
        label: 'Sumber Server',
        type: 'select',
        defaultValue: 'trove',
        options: [
          { value: 'trove', label: 'Utama — Trove API' },
          { value: 'nexa', label: 'Cadangan — By nexa' },
        ],
        helpText: 'Gunakan cadangan By nexa bila server utama gagal atau tidak lengkap.',
      },
    ],
    buildRequestUrl: (values) => {
      const encoded = encodeURIComponent(normalizeInputUrl(values.url));
      if (values.source === 'nexa') {
        return `https://api.nexadev.my.id/api/snaptik/?url=${encoded}`;
      }
      return `https://trove-api.vercel.app/api/tiktok?url=${encoded}`;
    },
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean) return { valid: false, error: 'Silakan masukkan tautan TikTok terlebih dahulu.' };
      if (!isValidTikTokUrl(clean)) {
        return {
          valid: false,
          error: 'Link tidak valid. Gunakan tautan tiktok.com atau vt.tiktok.com.',
        };
      }
      return { valid: true };
    },
  },
  {
    id: 'instagram-downloader',
    nama: 'Instagram Downloader',
    shortName: 'Instagram',
    kategori: 'downloader',
    statusBadge: '⚡ Trove · Nexa',
    sourceName: 'Trove API · Versi Nexa',
    deskripsi:
      'Unduh video atau foto dari Instagram (Reels, Post, Story). Tersedia versi Trove (Utama) & versi Nexa (Cadangan).',
    endpoint: 'https://instagram-api-trove.vercel.app/api/instagram?url=',
    tipe: 'json',
    parserKind: 'media',
    icon: 'instagram',
    accent: 'coral',
    submitLabel: 'Ambil Media',
    fields: [
      {
        name: 'url',
        label: 'Tautan Instagram',
        type: 'url',
        placeholder: 'https://www.instagram.com/reel/... atau https://www.instagram.com/p/...',
        helpText: 'Pastikan postingan Reels, Post, atau Story berasal dari akun publik.',
        required: true,
        pasteButton: true,
      },
      {
        name: 'source',
        label: 'Versi / Sumber API',
        type: 'select',
        defaultValue: 'trove',
        options: [
          { value: 'trove', label: 'Versi Trove (Utama)' },
          { value: 'nexa', label: 'Versi Nexa (Cadangan)' },
        ],
        helpText: 'Gunakan Versi Nexa (Cadangan) bila server utama sedang sibuk.',
      },
    ],
    buildRequestUrl: (values) => {
      const encoded = encodeURIComponent(normalizeInputUrl(values.url));
      if (values.source === 'nexa') {
        return `https://api.nexadev.my.id/api/ig?url=${encoded}`;
      }
      return `https://instagram-api-trove.vercel.app/api/instagram?url=${encoded}`;
    },
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean) {
        return { valid: false, error: 'Silakan masukkan tautan Instagram terlebih dahulu.' };
      }
      if (!isValidInstagramUrl(clean)) {
        return {
          valid: false,
          error: 'Link tidak valid. Gunakan tautan Instagram Reels, Post, Story, atau IGTV.',
        };
      }
      return { valid: true };
    },
  },
  {
    id: 'mediafire-downloader',
    nama: 'Mediafire Downloader',
    shortName: 'Mediafire',
    kategori: 'downloader',
    deskripsi:
      'Bypass halaman Mediafire dan dapatkan direct download link beserta info file (nama, ukuran, tipe MIME).',
    endpoint: 'https://api.nexadev.my.id/api/mediafire?url=',
    tipe: 'json',
    parserKind: 'mediafire',
    icon: 'fileArchive',
    accent: 'green',
    submitLabel: 'Ambil File',
    fields: [
      {
        name: 'url',
        label: 'Tautan Mediafire',
        type: 'url',
        placeholder: 'https://www.mediafire.com/file/xxxxx/namafile.zip/file',
        helpText: 'Tempel tautan halaman file Mediafire yang ingin diambil direct link-nya.',
        required: true,
        pasteButton: true,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.nexadev.my.id/api/mediafire?url=${encodeURIComponent(
        normalizeInputUrl(values.url)
      )}`,
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean) {
        return { valid: false, error: 'Silakan masukkan tautan Mediafire terlebih dahulu.' };
      }
      if (!isValidMediafireUrl(clean)) {
        return {
          valid: false,
          error: 'Link tidak valid. Pastikan menggunakan domain mediafire.com.',
        };
      }
      return { valid: true };
    },
  },
  {
    id: 'pinterest-downloader',
    nama: 'Pinterest Search & Downloader',
    shortName: 'Pinterest',
    kategori: 'downloader',
    statusBadge: 'Siap',
    sourceName: 'Pinterest Search API · JSZip',
    deskripsi:
      'Cari gambar Pinterest berdasarkan kata kunci, pilih banyak gambar sekaligus, dan unduh dalam satu arsip ZIP.',
    endpoint: 'https://pinterest-search-api-tau.vercel.app/api/pinterest/search',
    tipe: 'json',
    parserKind: 'pinterest',
    customRenderer: 'pinterest',
    icon: 'image',
    accent: 'coral',
    submitLabel: 'Cari',
    fields: [],
    buildRequestUrl: () => 'https://pinterest-search-api-tau.vercel.app/api/pinterest/search',
    validate: () => ({ valid: true }),
  },
  {
    id: 'stdapi-downloader',
    nama: 'Social Media Downloader (StdAPI)',
    shortName: 'StdAPI Lokal',
    kategori: 'downloader',
    statusBadge: 'Lokal',
    sourceName: 'StdAPI Lokal',
    deskripsi:
      'Mesin ekstraksi open source yang mendukung 1000+ platform (Instagram, YouTube, TikTok, Twitter/X, Pinterest). Dijalankan lokal, sepenuhnya gratis tanpa batas.',
    endpoint: 'http://localhost:8000/extract?url=',
    tipe: 'json',
    parserKind: 'media',
    icon: 'server',
    accent: 'slate',
    submitLabel: 'Ekstrak Media',
    deploymentGuide: {
      title: 'Cara Menjalankan StdAPI di Komputer / Server Lokal',
      steps: [
        'Pasang paket: pip install stdapi',
        'Jalankan server lokal: stdapi serve --port 8000',
        'Pastikan http://localhost:8000 dapat diakses (Base URL & path dapat diubah di Pengaturan).',
      ],
    },
    fields: [
      {
        name: 'url',
        label: 'URL Media (1000+ Platform)',
        type: 'url',
        placeholder: 'https://x.com/user/status/... atau link platform lain',
        helpText: 'Mengirim permintaan langsung ke server StdAPI lokal milik Anda.',
        required: true,
        pasteButton: true,
      },
    ],
    buildRequestUrl: (values) => {
      const base = getSetting('stdapi_base_url', 'http://localhost:8000').replace(/\/+$/, '');
      let path = getSetting('stdapi_extract_path', '/extract').trim() || '/extract';
      if (!path.startsWith('/')) path = `/${path}`;
      return `${base}${path}?url=${encodeURIComponent(normalizeInputUrl(values.url))}`;
    },
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean || !isValidHttpUrl(clean)) {
        return { valid: false, error: 'Silakan masukkan URL media yang valid.' };
      }
      return { valid: true };
    },
  },

  // ==========================================================================
  // B. KATEGORI: UTILITY
  // ==========================================================================
  {
    id: 'background-remover',
    nama: 'Background Remover',
    shortName: 'Remove BG',
    kategori: 'utility',
    deskripsi:
      'Hapus background dari gambar secara otomatis. Pilih file gambar dari perangkat atau seret ke sini, hasilnya PNG transparan.',
    endpoint: 'local://browser-bg-remover',
    tipe: 'local-image',
    parserKind: 'local-bg-remover',
    icon: 'eraser',
    accent: 'violet',
    submitLabel: 'Proses Ulang',
    notice:
      'Diproses langsung di browser (tanpa perlu link URL). Mendukung JPG, PNG, dan WebP.',
    fields: [
      {
        name: 'file',
        label: 'Pilih File Gambar',
        type: 'file',
        accept: 'image/png,image/jpeg,image/webp,image/gif',
        helpText: 'Pilih atau seret gambar dari perangkat — langsung diproses otomatis.',
        required: true,
      },
      {
        name: 'mode',
        label: 'Mode Pemrosesan',
        type: 'segmented',
        defaultValue: 'ai',
        options: [
          { value: 'ai', label: 'Otomatis (AI)' },
          { value: 'canvas', label: 'Latar Polos (Cepat)' },
        ],
      },
      {
        name: 'tolerance',
        label: 'Toleransi Warna (Latar Polos)',
        type: 'range',
        min: 10,
        max: 90,
        defaultValue: '35',
        showWhenField: 'mode',
        showWhenValue: 'canvas',
        helpText: 'Geser ke kanan jika masih ada sisa warna latar di pinggir objek.',
      },
    ],
    buildRequestUrl: () => 'local://browser-bg-remover',
    validate: (values, files) => {
      const file = files?.file;
      if (!file) {
        return { valid: false, error: 'Silakan pilih file gambar terlebih dahulu.' };
      }
      if (!file.type.startsWith('image/')) {
        return {
          valid: false,
          error: 'Format file tidak didukung. Pilih gambar JPG, PNG, atau WebP.',
        };
      }
      return { valid: true };
    },
  },
  {
    id: 'brat-generator',
    nama: 'Brat Text Generator',
    shortName: 'Brat Text',
    kategori: 'utility',
    deskripsi:
      'Ubah teks jadi gambar stiker bergaya Brat minimalis. Cocok buat konten estetik.',
    endpoint: 'https://api.nexadev.my.id/api/canvas/brat?text=',
    tipe: 'binary',
    parserKind: 'blob-single',
    icon: 'type',
    accent: 'lime',
    submitLabel: 'Generate',
    fields: [
      {
        name: 'text',
        label: 'Teks Stiker Brat',
        type: 'textarea',
        placeholder: 'Tulis kata-kata singkat di sini...',
        helpText: 'Maksimal 200 karakter agar teks tetap terbaca rapi pada kanvas.',
        required: true,
        maxLength: 200,
        rows: 3,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.nexadev.my.id/api/canvas/brat?text=${encodeURIComponent(
        (values.text || '').trim()
      )}`,
    validate: (values) => {
      const text = (values.text || '').trim();
      if (!text) return { valid: false, error: 'Teks tidak boleh kosong.' };
      if (text.length > 200) {
        return { valid: false, error: 'Teks maksimal 200 karakter.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'qr-code-maker',
    nama: 'QR Code Maker',
    shortName: 'QR Maker',
    kategori: 'utility',
    statusBadge: 'Siap',
    sourceName: 'QRdx API',
    deskripsi:
      'Ubah teks atau link apa pun menjadi gambar QR code. Gratis, tanpa watermark, tanpa perlu daftar.',
    endpoint: 'https://api.qrdx.dev/v1/qr?data=',
    tipe: 'binary',
    parserKind: 'blob-single',
    icon: 'qrCode',
    accent: 'butter',
    submitLabel: 'Buat QR Code',
    fields: [
      {
        name: 'data',
        label: 'Teks atau URL untuk QR Code',
        type: 'textarea',
        placeholder: 'https://contoh.com atau teks bebas...',
        helpText: 'Masukkan URL atau teks apa pun yang ingin dijadikan kode QR.',
        required: true,
        maxLength: 500,
        rows: 3,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.qrdx.dev/v1/qr?data=${encodeURIComponent((values.data || '').trim())}`,
    validate: (values) => {
      const text = (values.data || '').trim();
      if (!text) return { valid: false, error: 'Teks atau link untuk QR code tidak boleh kosong.' };
      return { valid: true };
    },
  },
  {
    id: 'file-converter',
    nama: 'File Converter',
    shortName: 'File Converter',
    kategori: 'utility',
    statusBadge: 'Sebagian Lokal',
    sourceName: 'Browser Lokal · File Converter API',
    wideLayout: true,
    deskripsi:
      'Konversi format Gambar (PNG, JPG, WebP, BMP, ICO), Dokumen (TXT, MD, HTML, CSV, JSON, PDF + Office → PDF dengan persetujuan upload), Audio (WAV/AIFF), Arsip ZIP, serta Universal Data → JSON (TXT, CSV, TSV, XML, YAML, Log, ZIP ekspor platform).',
    endpoint: 'https://file-converter-api-production-968b0524.up.railway.app/api/convert/office',
    tipe: 'binary',
    parserKind: 'file-converter',
    customRenderer: 'fileConverter',
    icon: 'fileArchive',
    accent: 'yellow',
    submitLabel: 'Konversi File',
    fields: [],
    buildRequestUrl: () =>
      'https://file-converter-api-production-968b0524.up.railway.app/api/convert/office',
    validate: () => ({ valid: true }),
  },

  // ==========================================================================
  // C. KATEGORI: TOOLS
  // ==========================================================================
  {
    id: 'ngl-spammer',
    nama: 'NGL Spammer',
    shortName: 'NGL Spammer',
    kategori: 'tools',
    deskripsi:
      'Kirim pesan anonim ke link NGL secara massal. Isi link, pesan, dan jumlah yang diinginkan.',
    endpoint: 'https://api.nexadev.my.id/tools/nglspam/',
    tipe: 'json',
    parserKind: 'ngl',
    icon: 'send',
    accent: 'coral',
    submitLabel: 'Kirim Pesan',
    notice: 'Gunakan dengan bijak. Spam dapat melanggar ToS NGL.',
    fields: [
      {
        name: 'url',
        label: 'Link NGL',
        type: 'url',
        placeholder: 'https://ngl.link/username',
        helpText: 'Masukkan tautan profil NGL tujuan.',
        required: true,
        pasteButton: true,
      },
      {
        name: 'pesan',
        label: 'Isi Pesan Anonim',
        type: 'textarea',
        placeholder: 'Tulis pesan yang ingin dikirim...',
        required: true,
        maxLength: 300,
        rows: 3,
      },
      {
        name: 'jumlah',
        label: 'Jumlah Pengiriman (1–50)',
        type: 'number',
        defaultValue: '2',
        min: 1,
        max: 50,
        helpText: 'Dibatasi 1 hingga 50 pesan per permintaan.',
        required: true,
      },
    ],
    buildRequestUrl: (values) => {
      const url = encodeURIComponent(normalizeInputUrl(values.url));
      const pesan = encodeURIComponent((values.pesan || '').trim());
      const jumlah = encodeURIComponent(String(Number(values.jumlah) || 2));
      return `https://api.nexadev.my.id/tools/nglspam/?url=${url}&pesan=${pesan}&jumlah=${jumlah}`;
    },
    validate: (values) => {
      const cleanUrl = normalizeInputUrl(values.url);
      if (!cleanUrl || !isValidNglUrl(cleanUrl)) {
        return {
          valid: false,
          error: 'Link NGL tidak valid. Pastikan memakai format https://ngl.link/username.',
        };
      }
      const pesan = (values.pesan || '').trim();
      if (!pesan) return { valid: false, error: 'Pesan tidak boleh kosong.' };
      const jumlah = Number(values.jumlah);
      if (!Number.isInteger(jumlah) || jumlah < 1 || jumlah > 50) {
        return { valid: false, error: 'Jumlah harus berupa angka bulat antara 1 sampai 50.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'link-bypass',
    nama: 'Link Bypass',
    shortName: 'Link Bypass',
    kategori: 'tools',
    deskripsi:
      'Bypass link shortener seperti Linkvertise atau Safelinku dan dapatkan link tujuan aslinya.',
    endpoint: 'https://api.nexadev.my.id/api/bypass?key=&url=',
    tipe: 'json',
    parserKind: 'bypass',
    icon: 'link',
    accent: 'butter',
    submitLabel: 'Bypass Link',
    fields: [
      {
        name: 'url',
        label: 'URL Shortener',
        type: 'url',
        placeholder: 'https://linkvertise.com/... atau https://safelinku.com/...',
        helpText: 'Tempel tautan shortener yang ingin dibuka langsung tujuan aslinya.',
        required: true,
        pasteButton: true,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.nexadev.my.id/api/bypass?key=&url=${encodeURIComponent(
        normalizeInputUrl(values.url)
      )}`,
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean) return { valid: false, error: 'Silakan masukkan URL shortener terlebih dahulu.' };
      if (!isValidHttpUrl(clean)) {
        return { valid: false, error: 'URL tidak valid. Pastikan diawali http:// atau https://.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'link-bypass-v2',
    nama: 'Link Bypass V2',
    shortName: 'Bypass V2',
    kategori: 'tools',
    statusBadge: 'Butuh Key',
    sourceName: 'Zapi API',
    deskripsi: 'Bypass link shortener (Linkvertise, Safelinku, dll).',
    endpoint: 'https://api.zapi.ink/v1/bypass-tools:linkvertise/resolve?url=',
    tipe: 'json',
    parserKind: 'bypass',
    icon: 'zap',
    accent: 'yellow',
    submitLabel: 'Bypass Link',
    requiresSettingKey: 'zapi_api_key',
    missingKeyMessage: 'Zapi API Key belum diisi. Masukkan Zapi API Key di halaman Pengaturan.',
    fields: [
      {
        name: 'url',
        label: 'URL Shortener',
        type: 'url',
        placeholder: 'https://linkvertise.com/... atau https://safelinku.com/...',
        helpText: 'Menggunakan Zapi API Key yang tersimpan pada halaman Pengaturan.',
        required: true,
        pasteButton: true,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.zapi.ink/v1/bypass-tools:linkvertise/resolve?url=${encodeURIComponent(
        normalizeInputUrl(values.url)
      )}`,
    buildRequestHeaders: () => ({
      'x-api-key': getSetting('zapi_api_key', ''),
    }),
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean) return { valid: false, error: 'Silakan masukkan URL shortener terlebih dahulu.' };
      if (!isValidHttpUrl(clean)) {
        return { valid: false, error: 'URL tidak valid. Pastikan diawali http:// atau https://.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'reaction-channel',
    nama: 'Reaction Channel',
    shortName: 'Reaction',
    kategori: 'tools',
    deskripsi:
      'Tambahkan reaction ke channel/pesan tertentu melalui endpoint reaction.',
    endpoint: 'https://api.nexadev.my.id/api/rch?key=&url=&reaction=',
    tipe: 'json',
    parserKind: 'reaction',
    icon: 'heart',
    accent: 'slate',
    submitLabel: 'Kirim Reaction',
    fields: [
      {
        name: 'url',
        label: 'URL Target Channel / Pesan',
        type: 'url',
        placeholder: 'https://whatsapp.com/channel/... atau URL target lainnya',
        required: true,
        pasteButton: true,
      },
      {
        name: 'reaction',
        label: 'Reaction Emoji / Teks',
        type: 'emoji-select',
        placeholder: 'Pilih emoji atau ketik manual (misal 👍)',
        defaultValue: '👍',
        presets: ['👍', '❤️', '😂', '😮', '😢', '🙏'],
        required: true,
      },
      {
        name: 'key',
        label: 'API Key (Opsional)',
        type: 'text',
        placeholder: 'Kosongkan jika tidak diperlukan',
        defaultValue: '',
        advanced: true,
        required: false,
      },
    ],
    buildRequestUrl: (values) => {
      const key = encodeURIComponent((values.key || '').trim());
      const url = encodeURIComponent(normalizeInputUrl(values.url));
      const reaction = encodeURIComponent((values.reaction || '').trim());
      return `https://api.nexadev.my.id/api/rch?key=${key}&url=${url}&reaction=${reaction}`;
    },
    validate: (values) => {
      const clean = normalizeInputUrl(values.url);
      if (!clean || !isValidHttpUrl(clean)) {
        return { valid: false, error: 'URL target tidak valid.' };
      }
      if (!(values.reaction || '').trim()) {
        return { valid: false, error: 'Silakan pilih atau isi reaction terlebih dahulu.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'password-generator',
    nama: 'Password & Passphrase Generator',
    shortName: 'Password Gen',
    kategori: 'tools',
    statusBadge: 'Siap',
    sourceName: 'Password Generator API',
    deskripsi:
      'Buat password acak, PIN numerik, passphrase mudah diingat, serta cek tingkat kekuatan password.',
    endpoint: 'https://password-generator-api-ten.vercel.app/api/password',
    tipe: 'json',
    parserKind: 'password-generator',
    customRenderer: 'passwordGenerator',
    icon: 'shieldCheck',
    accent: 'butter',
    submitLabel: 'Generate',
    fields: [],
    buildRequestUrl: () => 'https://password-generator-api-ten.vercel.app/api/password',
    validate: () => ({ valid: true }),
  },
  {
    id: 'roadmap',
    nama: 'Roadmap',
    shortName: 'Roadmap',
    kategori: 'tools',
    statusBadge: 'Siap',
    sourceName: 'Trove Roadmap API',
    wideLayout: true,
    deskripsi:
      'Direktori roadmap belajar lintas bidang lengkap dengan ringkasan inti, contoh penerapan, soal latihan ber-pembahasan benar/salah, fitur Select kata/kalimat, serta tahap lanjutan Perdalam.',
    endpoint: 'https://trove-roadmap.vercel.app/api/roadmaps',
    tipe: 'json',
    parserKind: 'roadmap',
    customRenderer: 'roadmap',
    icon: 'map',
    accent: 'green',
    submitLabel: 'Jelajahi Roadmap',
    fields: [],
    buildRequestUrl: () => 'https://trove-roadmap.vercel.app/api/roadmaps',
    validate: () => ({ valid: true }),
  },
  {
    id: 'tools-mi',
    nama: 'Tools MI: Hero, Skin, Win Rate & MLBB Coach',
    shortName: 'Tools MI',
    kategori: 'tools',
    statusBadge: 'Siap',
    sourceName: 'MLBB Wiki · MLBBDex · Tools MI',
    wideLayout: true,
    deskripsi:
      'Jelajahi hero & galeri skin Mobile Legends, hitung kebutuhan kemenangan beruntun Win Rate, serta gunakan MLBB Coach untuk analisis build 6 slot, 8 mode meta, dan penggantian item situasional.',
    endpoint: 'https://tools-mi-api-production.up.railway.app/api/scripts',
    tipe: 'json',
    parserKind: 'tools-mi',
    customRenderer: 'toolsMi',
    icon: 'target',
    accent: 'blue',
    submitLabel: 'Buka Tools MI',
    fields: [],
    buildRequestUrl: () => 'https://tools-mi-api-production.up.railway.app/api/scripts',
    validate: () => ({ valid: true }),
  },

  // ==========================================================================
  // D. KATEGORI: INFO (Sumber Publik Gratis & Resmi, Tanpa NexaDev)
  // ==========================================================================
  {
    id: 'info-gempa-bmkg',
    nama: 'Info Gempa BMKG',
    shortName: 'Gempa BMKG',
    kategori: 'info',
    deskripsi:
      'Menampilkan data gempa bumi terbaru dari BMKG. Data mencakup gempa terbaru, daftar 15 gempa M 5.0+, dan gempa yang dirasakan.',
    endpoint: 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
    tipe: 'json',
    parserKind: 'bmkg',
    customRenderer: 'bmkg',
    sourceName: 'BMKG',
    icon: 'activity',
    accent: 'coral',
    submitLabel: 'Muat Ulang',
    fields: [],
    buildRequestUrl: () => 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json',
    validate: () => ({ valid: true }),
  },
  {
    id: 'earthquake-monitor-v2',
    nama: 'Earthquake Monitor v2',
    shortName: 'Gempa v2 (Global)',
    kategori: 'info',
    statusBadge: 'Siap',
    sourceName: 'USGS · BMKG · OpenStreetMap',
    wideLayout: true,
    deskripsi:
      'Pemantau gempa bumi global & Indonesia near-real-time dari USGS dan BMKG lengkap dengan peta interaktif, pencarian lokasi global, analitik SVG, dan Science Center.',
    endpoint: 'https://trove-earthquake-api.vercel.app/api/earthquakes',
    tipe: 'json',
    parserKind: 'earthquake-v2',
    customRenderer: 'earthquakeV2',
    icon: 'activity',
    accent: 'yellow',
    submitLabel: 'Muat Data',
    fields: [],
    buildRequestUrl: () => 'https://trove-earthquake-api.vercel.app/api/earthquakes',
    validate: () => ({ valid: true }),
  },
  {
    id: 'info-cuaca',
    nama: 'Info Cuaca',
    shortName: 'Cuaca',
    kategori: 'info',
    deskripsi:
      'Cek perkiraan cuaca kota tertentu secara real-time. Data dari Open-Meteo, gratis dan tanpa API key.',
    endpoint: 'https://api.open-meteo.com/v1/forecast',
    tipe: 'json',
    parserKind: 'cuaca',
    customRenderer: 'cuaca',
    sourceName: 'Open-Meteo',
    icon: 'cloudSun',
    accent: 'butter',
    submitLabel: 'Cek Cuaca',
    fields: [],
    buildRequestUrl: () => 'https://api.open-meteo.com/v1/forecast',
    validate: () => ({ valid: true }),
  },
  {
    id: 'metadata-whatsapp-channel',
    nama: 'Metadata Channel WhatsApp',
    shortName: 'WA Channel',
    kategori: 'info',
    deskripsi:
      'Mengambil informasi publik dari channel WhatsApp: nama, deskripsi, jumlah follower, dan avatar.',
    endpoint: 'https://www.whatsapp.com/channel/',
    tipe: 'scrape',
    parserKind: 'whatsapp',
    customRenderer: 'whatsapp',
    sourceName: 'WhatsApp Publik',
    icon: 'messageCircle',
    accent: 'green',
    submitLabel: 'Ambil Metadata',
    fields: [],
    buildRequestUrl: (values) => normalizeInputUrl(values.url || ''),
    validate: () => ({ valid: true }),
  },
  {
    id: 'berita-indonesia',
    nama: 'Berita Indonesia',
    shortName: 'Berita ID',
    kategori: 'info',
    statusBadge: 'Siap',
    sourceName: 'CNN & CNBC Indonesia',
    deskripsi: 'Baca berita terbaru dari CNN Indonesia dan CNBC Indonesia secara real-time.',
    endpoint: 'https://berita-indo-api.vercel.app/v1/cnn-news',
    tipe: 'json',
    parserKind: 'berita-indonesia',
    customRenderer: 'beritaIndonesia',
    icon: 'newspaper',
    accent: 'coral',
    submitLabel: 'Muat Berita',
    fields: [],
    buildRequestUrl: () => 'https://berita-indo-api.vercel.app/v1/cnn-news',
    validate: () => ({ valid: true }),
  },
  {
    id: 'detik-news',
    nama: 'Detik News',
    shortName: 'Detik News',
    kategori: 'info',
    deskripsi: 'Menampilkan headline berita terbaru dari DetikNews.',
    endpoint: 'https://news.detik.com/indeks',
    tipe: 'scrape',
    parserKind: 'detik',
    customRenderer: 'detik',
    sourceName: 'DetikNews',
    icon: 'newspaper',
    accent: 'violet',
    submitLabel: 'Muat Berita',
    fields: [],
    buildRequestUrl: () => 'https://news.detik.com/indeks',
    validate: () => ({ valid: true }),
  },
  {
    id: 'random-facts',
    nama: 'Random Facts & Advice',
    shortName: 'Random Facts',
    kategori: 'info',
    statusBadge: 'Siap',
    deskripsi:
      'Dapatkan fakta unik tentang angka secara acak, atau kata-kata bijak untuk mengisi konten.',
    endpoint: 'https://api.adviceslip.com/advice',
    tipe: 'json',
    parserKind: 'random-facts',
    customRenderer: 'randomFacts',
    sourceName: 'Numbers API · Advice Slip',
    icon: 'lightbulb',
    accent: 'lime',
    submitLabel: 'Ambil Lagi',
    fields: [],
    buildRequestUrl: () => 'https://api.adviceslip.com/advice',
    validate: () => ({ valid: true }),
  },
  {
    id: 'random-anime',
    nama: 'Random Anime V2',
    shortName: 'Random Anime',
    kategori: 'info',
    statusBadge: 'Siap',
    sourceName: 'Trove Anime API V2 · Pinterest',
    wideLayout: true,
    deskripsi:
      'Temukan anime acak lengkap dengan sinopsis, skor, dan genre (Mode Normal) atau rekomendasi anime bertema Stoicism beserta galeri visual Pinterest (Mode Stoicism).',
    endpoint: 'https://trove-anime-studio-api-git-feature-rand-ce9cdc-bala-s-projects3.vercel.app/api/random/anime',
    tipe: 'json',
    parserKind: 'random-anime-v2',
    customRenderer: 'randomAnimeV2',
    icon: 'image',
    accent: 'violet',
    submitLabel: 'Acak Anime',
    fields: [],
    buildRequestUrl: () =>
      'https://trove-anime-studio-api-git-feature-rand-ce9cdc-bala-s-projects3.vercel.app/api/random/anime?mode=normal&limit=10',
    validate: () => ({ valid: true }),
  },

  // ==========================================================================
  // E. KATEGORI: OSINT (1 Tool)
  // ==========================================================================
  {
    id: 'ip-phone-osint',
    nama: 'IP & Phone OSINT',
    shortName: 'IP & Phone',
    kategori: 'osint',
    statusBadge: 'Sebagian Lokal',
    sourceName: 'ip-api.com · PhoneInfoga',
    deskripsi:
      'Cek informasi publik dari alamat IP atau nomor telepon. Untuk IP: lokasi perkiraan, ISP. Untuk telepon: format internasional, negara, operator (via PhoneInfoga lokal).',
    endpoint: 'http://ip-api.com/json/',
    tipe: 'json',
    parserKind: 'osint',
    customRenderer: 'osint',
    icon: 'search',
    accent: 'butter',
    submitLabel: 'Periksa',
    fields: [],
    buildRequestUrl: () => 'http://ip-api.com/json/',
    validate: () => ({ valid: true }),
  },

  // ==========================================================================
  // F. KATEGORI: EDITING & BRAT VIDEO (Utility)
  // ==========================================================================
  {
    id: 'screenshot-xml',
    nama: 'Screenshot XML',
    shortName: 'Screenshot XML',
    kategori: 'editing',
    statusBadge: 'Siap',
    sourceName: 'Tesseract.js (Lokal)',
    deskripsi:
      'Ubah teks & tampilan dari screenshot percakapan menjadi file XML project Alight Motion siap edit.',
    endpoint: 'local://screenshot-xml',
    tipe: 'local-image',
    parserKind: 'screenshot-xml',
    customRenderer: 'screenshotXml',
    icon: 'fileCode',
    accent: 'coral',
    submitLabel: 'Buat XML',
    fields: [],
    buildRequestUrl: () => 'local://screenshot-xml',
    validate: () => ({ valid: true }),
  },
  {
    id: 'brat-sticker-v2',
    nama: 'Brat Sticker V2',
    shortName: 'Brat Sticker V2',
    kategori: 'editing',
    statusBadge: 'Siap',
    sourceName: 'Trove Brat V2',
    deskripsi: 'Buat stiker teks bergaya Brat minimalis. Cepat dan tanpa batas.',
    endpoint: 'https://brat-trove-api-7kjh.vercel.app/api/bratv2?text=',
    tipe: 'binary',
    parserKind: 'blob-single',
    downloadLabel: 'Download Gambar',
    allowDirectImageFallback: true,
    icon: 'sparkles',
    accent: 'lime',
    submitLabel: 'Generate',
    fields: [
      {
        name: 'text',
        label: 'Teks Stiker Brat V2',
        type: 'textarea',
        placeholder: 'Tulis kata-kata singkat di sini...',
        helpText: 'Masukkan teks untuk membuat stiker bergaya Brat minimalis.',
        required: true,
        maxLength: 250,
        rows: 3,
      },
    ],
    buildRequestUrl: (values) =>
      `https://brat-trove-api-7kjh.vercel.app/api/bratv2?text=${encodeURIComponent(
        (values.text || '').trim()
      )}`,
    validate: (values) => {
      const text = (values.text || '').trim();
      if (!text) return { valid: false, error: 'Teks tidak boleh kosong.' };
      if (text.length > 250) {
        return { valid: false, error: 'Teks maksimal 250 karakter.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'quote-maker',
    nama: 'Quote Maker',
    shortName: 'Quote Maker',
    kategori: 'editing',
    statusBadge: 'Siap',
    sourceName: 'Quote Maker API',
    deskripsi:
      'Buat gambar kutipan (quote) estetik format PNG dengan username dan display name kustom.',
    endpoint: 'https://quote-maker-api.vercel.app/api/quote',
    tipe: 'binary',
    parserKind: 'quote-maker',
    customRenderer: 'quoteMaker',
    icon: 'quote',
    accent: 'violet',
    submitLabel: 'Generate Quote',
    fields: [],
    buildRequestUrl: () => 'https://quote-maker-api.vercel.app/api/quote',
    validate: () => ({ valid: true }),
  },
  {
    id: 'windows-quotes',
    nama: 'Windows Quotes Generator',
    shortName: 'Windows Quotes',
    kategori: 'editing',
    statusBadge: 'Lokal',
    sourceName: 'HTML Canvas (Lokal)',
    wideLayout: true,
    deskripsi:
      'Buat quote meme klasik ala Windows Media Player dalam mode Gambar, Video (teks muncul bertahap + video latar), dan Mode Lagu (MP3 lokal dengan deteksi ID3, lirik tersinkron & sampul album otomatis).',
    endpoint: 'local://windows-quotes',
    tipe: 'local-image',
    parserKind: 'windows-quotes',
    customRenderer: 'windowsQuotes',
    icon: 'monitor',
    accent: 'butter',
    submitLabel: 'Generate Quote',
    fields: [],
    buildRequestUrl: () => 'local://windows-quotes',
    validate: () => ({ valid: true }),
  },
  {
    id: 'brat-video-v1',
    nama: 'Brat Video (V1)',
    shortName: 'Brat Video V1',
    kategori: 'utility',
    statusBadge: 'Siap',
    sourceName: 'NexaDev API',
    deskripsi: 'Ubah teks menjadi video animasi pendek bergaya Brat (Versi 1).',
    endpoint: 'https://api.nexadev.my.id/api/canvas/bratvid?text=',
    tipe: 'binary',
    mediaKind: 'video',
    parserKind: 'blob-video',
    icon: 'video',
    accent: 'lime',
    submitLabel: 'Buat Video',
    fields: [
      {
        name: 'text',
        label: 'Teks Video Brat (V1)',
        type: 'textarea',
        placeholder: 'Tulis kata-kata singkat di sini...',
        helpText: 'Maksimal 200 karakter agar animasi teks terbaca rapi.',
        required: true,
        maxLength: 200,
        rows: 3,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.nexadev.my.id/api/canvas/bratvid?text=${encodeURIComponent(
        (values.text || '').trim()
      )}`,
    validate: (values) => {
      const text = (values.text || '').trim();
      if (!text) return { valid: false, error: 'Teks tidak boleh kosong.' };
      if (text.length > 200) {
        return { valid: false, error: 'Teks maksimal 200 karakter.' };
      }
      return { valid: true };
    },
  },
  {
    id: 'brat-video-v2',
    nama: 'Brat Video (V2)',
    shortName: 'Brat Video V2',
    kategori: 'utility',
    statusBadge: 'Siap',
    sourceName: 'NexaDev API',
    deskripsi:
      'Ubah teks menjadi video animasi pendek bergaya Brat dengan efek/animasi yang berbeda (Versi 2).',
    endpoint: 'https://api.nexadev.my.id/api/bratvid2?text=',
    tipe: 'binary',
    mediaKind: 'video',
    parserKind: 'blob-video',
    icon: 'video',
    accent: 'yellow',
    submitLabel: 'Buat Video',
    fields: [
      {
        name: 'text',
        label: 'Teks Video Brat (V2)',
        type: 'textarea',
        placeholder: 'Tulis kata-kata singkat di sini...',
        helpText: 'Maksimal 200 karakter untuk video animasi Brat versi 2.',
        required: true,
        maxLength: 200,
        rows: 3,
      },
    ],
    buildRequestUrl: (values) =>
      `https://api.nexadev.my.id/api/bratvid2?text=${encodeURIComponent(
        (values.text || '').trim()
      )}`,
    validate: (values) => {
      const text = (values.text || '').trim();
      if (!text) return { valid: false, error: 'Teks tidak boleh kosong.' };
      if (text.length > 200) {
        return { valid: false, error: 'Teks maksimal 200 karakter.' };
      }
      return { valid: true };
    },
  },

  // ==========================================================================
  // G. KATEGORI: ENTERTAINMENT / MUSIC
  // ==========================================================================
  {
    id: 'ytplay',
    nama: 'YTPlay',
    shortName: 'YTPlay',
    kategori: 'entertainment',
    statusBadge: 'Siap',
    sourceName: 'YTPlay API · YouTube IFrame',
    deskripsi:
      'Music discovery dan pemutar musik bergaya YouTube Music: cari lagu atau artis, putar langsung via YouTube IFrame Player API, kelola antrean, lagu disukai, dan playlist.',
    endpoint: 'https://ytmusic-api-trove.vercel.app/api/ytplay?q=',
    tipe: 'json',
    parserKind: 'ytplay',
    customRenderer: 'ytplay',
    icon: 'music',
    accent: 'coral',
    submitLabel: 'Cari Musik',
    fields: [],
    buildRequestUrl: () => 'https://ytmusic-api-trove.vercel.app/api/ytplay',
    validate: () => ({ valid: true }),
  },
  {
    id: 'music-search-player',
    nama: 'Music Search & Player',
    shortName: 'Music Search & Player',
    kategori: 'entertainment',
    statusBadge: 'Siap',
    sourceName: 'JioSaavn Music API',
    deskripsi:
      'Cari lagu favoritmu dan putar langsung di Trove. Tanpa iklan, tanpa aplikasi tambahan. Katalog lengkap dari JioSaavn.',
    endpoint: 'https://music-api-xi-three.vercel.app/api/search/songs',
    tipe: 'json',
    parserKind: 'music-search-player',
    customRenderer: 'musicSearchPlayer',
    wideLayout: true,
    icon: 'headphones',
    accent: 'yellow',
    submitLabel: 'Cari',
    fields: [],
    buildRequestUrl: () => 'https://music-api-xi-three.vercel.app/api/search/songs',
    validate: () => ({ valid: true }),
  },
  {
    id: 'komiku',
    nama: 'KOMIKU',
    shortName: 'KOMIKU',
    kategori: 'entertainment',
    statusBadge: 'Siap',
    sourceName: 'MangaDex via KOMIKU API',
    wideLayout: true,
    deskripsi:
      'Jelajahi manga, manhwa, dan manhua trending maupun terbaru, lihat daftar chapter lengkap dengan kredit scanlation, dan baca vertikal langsung di Trove.',
    endpoint: 'https://trove-komiku-api.vercel.app/api/komiku/trending',
    tipe: 'json',
    parserKind: 'komiku',
    customRenderer: 'komiku',
    icon: 'bookOpen',
    accent: 'blue',
    submitLabel: 'Buka KOMIKU',
    fields: [],
    buildRequestUrl: () => 'https://trove-komiku-api.vercel.app/api/komiku/trending',
    validate: () => ({ valid: true }),
  },
  {
    id: 'anime-studio',
    nama: 'ANIME STUDIO',
    shortName: 'ANIME STUDIO',
    kategori: 'entertainment',
    statusBadge: 'Siap',
    sourceName: 'AniList via Anime Studio API',
    wideLayout: true,
    deskripsi:
      'Katalog penemuan anime berbasis AniList: trending, pencarian, filter genre/musim/format, jadwal tayang lokal, detail lengkap, serta tautan resmi penyedia eksternal.',
    endpoint: 'https://trove-anime-studio-api.vercel.app/api/anime/trending',
    tipe: 'json',
    parserKind: 'anime-studio',
    customRenderer: 'animeStudio',
    icon: 'tv',
    accent: 'blue',
    submitLabel: 'Buka ANIME STUDIO',
    fields: [],
    buildRequestUrl: () => 'https://trove-anime-studio-api.vercel.app/api/anime/trending',
    validate: () => ({ valid: true }),
  },
  {
    id: 'anime-studio-v2',
    nama: 'Anime Studio V2',
    shortName: 'Anime Studio V2',
    kategori: 'anime',
    statusBadge: 'Siap',
    sourceName: 'AniList · Direct HLS Stream (@iamglitch404/qtme)',
    wideLayout: true,
    deskripsi:
      'Cari anime dari katalog AniList, lihat detail episode, lalu putar stream langsung (.m3u8 / .mp4) menggunakan pemutar HLS bawaan dengan proxy media aman.',
    endpoint: '/api/anime-v2/home',
    tipe: 'json',
    parserKind: 'anime-studio-v2',
    customRenderer: 'animeStudioV2',
    icon: 'film',
    accent: 'violet',
    submitLabel: 'Buka Anime Studio V2',
    fields: [],
    buildRequestUrl: () => '/api/anime-v2/home',
    validate: () => ({ valid: true }),
  },
  {
    id: 'youtube',
    nama: 'YouTube',
    shortName: 'YouTube',
    kategori: 'entertainment',
    statusBadge: 'Siap',
    sourceName: 'YouTube IFrame · Dark Mode',
    wideLayout: true,
    deskripsi:
      'Jelajahi beranda video, cari konten favorit, dan tonton langsung dengan pemutar YouTube mode gelap ala aplikasi YouTube resmi.',
    endpoint: '/api/ytplay?q=',
    tipe: 'json',
    parserKind: 'youtube',
    customRenderer: 'youtube',
    icon: 'youtube',
    accent: 'coral',
    submitLabel: 'Buka YouTube',
    fields: [],
    buildRequestUrl: () => '/api/ytplay',
    validate: () => ({ valid: true }),
  },
  {
    id: 'trove-ai',
    nama: 'Trove AI',
    shortName: 'Trove AI',
    kategori: 'ai',
    statusBadge: 'Siap',
    sourceName: 'Puter.js AI',
    wideLayout: true,
    deskripsi:
      'Asisten chat AI multi-model gratis tanpa API key langsung di browser menggunakan Puter.js (GPT-4o, Claude 3.5 Sonnet, Gemini 1.5 Pro).',
    endpoint: 'puter://ai.chat',
    tipe: 'json',
    parserKind: 'trove-ai',
    customRenderer: 'troveAi',
    icon: 'sparkles',
    accent: 'yellow',
    submitLabel: 'Mulai Chat',
    fields: [],
    buildRequestUrl: () => 'puter://ai.chat',
    validate: () => ({ valid: true }),
  },

  // ==========================================================================
  // H. KATEGORI: EKSPLORASI & SAINS
  // ==========================================================================
  {
    id: 'world-geography',
    nama: 'World Geography',
    shortName: 'World Geography',
    kategori: 'science',
    statusBadge: 'Siap',
    sourceName: 'World Bank · GeoNames · Natural Earth · Wikidata',
    wideLayout: true,
    deskripsi:
      'Peta 2D interaktif negara, kota, dan wilayah dunia lengkap dengan batas Natural Earth, profil sejarah, pemimpin, bahasa, tokoh penting, bangunan populer, serta indikator World Bank.',
    endpoint: 'https://trove-world-geography-api.vercel.app/api/countries',
    tipe: 'json',
    parserKind: 'world-geography',
    customRenderer: 'worldGeography',
    icon: 'globe',
    accent: 'green',
    submitLabel: 'Jelajahi',
    fields: [],
    buildRequestUrl: () => 'https://trove-world-geography-api.vercel.app/api/countries',
    validate: () => ({ valid: true }),
  },
  {
    id: 'wikiscope',
    nama: 'WikiScope',
    shortName: 'WikiScope',
    kategori: 'science',
    statusBadge: 'Siap',
    sourceName: 'Wikipedia · Commons · Wikidata',
    wideLayout: true,
    deskripsi:
      'Ensiklopedia Wikimedia terpadu bergaya Wikipedia: baca artikel 348 bahasa lengkap dengan ringkasan, daftar isi interaktif, galeri foto Commons, fakta Wikidata, dan artikel terkait dalam satu halaman.',
    endpoint: 'https://trove-wikiscope-api-8237.vercel.app/api/search',
    tipe: 'json',
    parserKind: 'wikiscope',
    customRenderer: 'wikiscope',
    icon: 'bookOpen',
    accent: 'violet',
    submitLabel: 'Telusuri',
    fields: [],
    buildRequestUrl: () => 'https://trove-wikiscope-api-8237.vercel.app/api/search',
    validate: () => ({ valid: true }),
  },
  {
    id: 'bioscope',
    nama: 'BioScope',
    shortName: 'BioScope',
    kategori: 'science',
    statusBadge: 'Siap',
    sourceName: 'NCBI · Ensembl · UniProt · PDBe · GBIF · iNaturalist · Europe PMC',
    wideLayout: true,
    deskripsi:
      'Eksplorasi data hayati & genomik terpadu: gen NCBI, taksonomi, sekuens & homologi Ensembl, protein UniProt, struktur PDBe, sebaran GBIF, iNaturalist, dan literatur Europe PMC.',
    endpoint: 'https://trove-bioscope-api.vercel.app/api/genes/search',
    tipe: 'json',
    parserKind: 'bioscope',
    customRenderer: 'bioscope',
    icon: 'dna',
    accent: 'butter',
    submitLabel: 'Eksplorasi',
    fields: [],
    buildRequestUrl: () => 'https://trove-bioscope-api.vercel.app/api/genes/search',
    validate: () => ({ valid: true }),
  },
  {
    id: 'solar-system-explorer',
    nama: 'Solar System Explorer',
    shortName: 'Solar System',
    kategori: 'science',
    statusBadge: 'Siap',
    sourceName: 'NASA/JPL Horizons · SBDB · Wikimedia',
    wideLayout: true,
    deskripsi:
      'Observatorium tata surya 2D interaktif berbasis posisi J2000 NASA/JPL Horizons, galeri foto nyata planet, katalog asteroid/komet SBDB, dan Experimental Lab fisika planet.',
    endpoint: 'https://trove-solar-system-api.vercel.app/api/bodies',
    tipe: 'json',
    parserKind: 'solar-system',
    customRenderer: 'solarSystem',
    icon: 'atom',
    accent: 'coral',
    submitLabel: 'Buka Observatorium',
    fields: [],
    buildRequestUrl: () => 'https://trove-solar-system-api.vercel.app/api/bodies',
    validate: () => ({ valid: true }),
  },
];

export function getCategoryById(id) {
  return CATEGORIES_CONFIG.find((c) => c.id === id) || null;
}

export function getToolsByCategory(categoryId) {
  return TOOLS_CONFIG.filter((t) => t.kategori === categoryId);
}

export function getToolById(toolId) {
  return TOOLS_CONFIG.find((t) => t.id === toolId) || null;
}
