/**
 * ============================================================================
 * Trove Roadmap — Expanded Catalog, Topics, & "Perdalam" Specialization Data
 * ============================================================================
 * Memperluas katalog live API menjadi 10 bidang/kategori dan ~26 roadmap
 * terstruktur dengan minimal 4-5 materi inti per level/fase serta fase khusus
 * "Perdalam (Jika Tahap 1 Sudah Selesai)" di setiap roadmap.
 */

export const EXTRA_CATEGORIES = [
  {
    id: 'ai-data-science',
    name: 'AI, Data Science & Analytics',
    description:
      'Analisis data, SQL, Machine Learning, Deep Learning, dan rekayasa prompt/LLM dari nol hingga produksi.',
  },
  {
    id: 'cybersecurity-cloud',
    name: 'Cybersecurity, Jaringan & Cloud',
    description:
      'Keamanan siber defensif, jaringan komputer, Linux, Docker, CI/CD, dan arsitektur cloud.',
  },
  {
    id: 'career-productivity',
    name: 'Karier, Riset & Berpikir Sistem',
    description:
      'Berpikir sistem, manajemen proyek, persiapan wawancara teknis, dan metodologi riset.',
  },
];

/**
 * Helper pembuat definisi topik ringkas yang terstruktur.
 * Setiap topik otomatis diperkaya lebih lanjut oleh content-engine.js bila perlu.
 */
function makeTopic({
  id,
  title,
  description,
  level = 'Beginner',
  prerequisites = [],
  resources = [],
  summary = '',
  example = '',
  exampleTitle = 'Contoh Penerapan',
  quizzes = [],
  sourceQuery = '',
}) {
  return {
    id,
    title,
    description,
    level,
    prerequisites,
    resources,
    summary,
    example,
    exampleTitle,
    quizzes,
    sourceQuery: sourceQuery || title,
  };
}

/**
 * Topik tambahan untuk memperkaya fase Tahap 1 pada roadmap bawaan API
 * agar setiap fase memiliki >= 4-5 materi inti yang padat dan mudah dipahami.
 */
export const API_PHASE_EXPANSIONS = {
  'python-developer': {
    foundations: [
      makeTopic({
        id: 'python-io-formatting',
        title: 'Input, Output, dan F-String Formatting',
        description:
          'Membaca masukan pengguna lewat input(), memformat teks dinamis dengan f-string, dan membersihkan string.',
        level: 'Beginner',
        prerequisites: ['python-syntax'],
        resources: [
          {
            title: 'Python Fancier Output Formatting',
            url: 'https://docs.python.org/3/tutorial/inputoutput.html',
            type: 'documentation',
          },
        ],
        summary:
          'Dalam program Python interaktif, komunikasi dengan pengguna terjadi lewat fungsi input() untuk menerima teks dari keyboard dan print() untuk menampilkan hasil ke layar. Karena input() selalu menghasilkan tipe data string (teks), kita perlu mengubahnya memakai int() atau float() sebelum melakukan perhitungan matematika.\n\nUntuk menyusun kalimat yang rapi dan mudah dibaca, Python modern menyediakan f-string (formatted string literal) dengan awalan huruf f sebelum tanda kutip. Di dalam kurung kurawal { }, kita bisa langsung menyisipkan variabel, operasi hitung, maupun format angka desimal dan pemisah ribuan agar keluaran terlihat profesional.',
        example:
          'nama = input("Masukkan nama: ").strip().title()\nskor = 87.456\nprint(f"Halo {nama}, nilai akhirmu adalah {skor:.1f}%")',
        quizzes: [
          {
            question: 'Apa tipe data yang dikembalikan oleh fungsi input() di Python secara bawaan?',
            options: [
              'Selalu bertipe int (bilangan bulat)',
              'Selalu bertipe str (string / teks)',
              'Otomatis berubah menjadi float jika berisi angka',
              'Bertipe boolean (True/False)',
            ],
            correctIndex: 1,
            correctExplanation:
              'Tepat! Fungsi input() selalu mengembalikan string (str), meskipun pengguna mengetikkan angka seperti "25". Karena itu konversi dengan int() atau float() diperlukan sebelum menghitung.',
            wrongExplanations: [
              'Kurang tepat. Python tidak otomatis mengubah input keyboard menjadi int; mengetik "10" tetap menghasilkan teks "10".',
              '',
              'Kurang tepat. Python tidak menebak tipe angka dari input(); Anda harus memanggil float() secara eksplisit.',
              'Kurang tepat. Boolean hanya dihasilkan oleh perbandingan atau fungsi bool(), bukan input().',
            ],
          },
        ],
      }),
    ],
    'core-data': [
      makeTopic({
        id: 'python-error-handling',
        title: 'Penanganan Error (try, except, finally)',
        description:
          'Mencegah program berhenti mendadak saat input salah, file hilang, atau koneksi bermasalah.',
        level: 'Intermediate',
        prerequisites: ['python-files'],
        resources: [
          {
            title: 'Errors and Exceptions — Python Docs',
            url: 'https://docs.python.org/3/tutorial/errors.html',
            type: 'documentation',
          },
        ],
        summary:
          'Program yang tangguh tidak boleh langsung crash hanya karena pengguna memasukkan huruf saat diminta angka atau karena berkas belum tersedia. Di Python, mekanisme try-except memungkinkan kita mengisolasi kode yang berisiko gagal dan menyiapkan jalur cadangan yang aman.\n\nBlok try menjalankan kode utama, blok except menangkap jenis pengecualian tertentu (seperti ValueError atau FileNotFoundError) tanpa menangkap error yang tidak terduga secara membabi buta, sedangkan blok finally selalu dieksekusi untuk menutup berkas atau membersihkan sumber daya.',
        example:
          'try:\n    umur = int(input("Umur: "))\n    print(f"Tahun depan umurmu {umur + 1}")\nexcept ValueError:\n    print("Mohon masukkan angka bulat yang valid.")\nfinally:\n    print("Proses pemeriksaan selesai.")',
        quizzes: [
          {
            question: 'Mengapa disarankan menulis exception spesifik seperti except ValueError dibanding except kosong?',
            options: [
              'Agar kode berjalan lebih cepat 100 kali lipat',
              'Agar hanya kesalahan yang memang diantisipasi yang tertangkap, sehingga bug lain tidak tersembunyi',
              'Karena Python melarang penggunaan except tanpa nama error',
              'Agar blok finally tidak ikut dijalankan',
            ],
            correctIndex: 1,
            correctExplanation:
              'Benar! Menangkap exception spesifik mencegah bug tak terduga (seperti salah ketik nama variabel / NameError) tertelan diam-diam sehingga proses debugging jauh lebih akurat.',
            wrongExplanations: [
              'Kurang tepat. Performa eksekusi bukan alasan utamanya; kejelasan penanganan error lah yang terpenting.',
              '',
              'Kurang tepat. Python masih mengizinkan bare except secara sintaks, namun dianggap bad practice dalam PEP 8.',
              'Kurang tepat. Blok finally tetap berjalan dalam kondisi apa pun, baik sukses maupun error.',
            ],
          },
        ],
      }),
    ],
  },
  'web-developer': {
    foundations: [
      makeTopic({
        id: 'web-accessibility-a11y',
        title: 'Aksesibilitas Web (Semantic HTML & ARIA)',
        description:
          'Membuat antarmuka web dapat digunakan pengguna keyboard, screen reader, dan semua ukuran layar.',
        level: 'Beginner',
        prerequisites: [],
        resources: [
          {
            title: 'MDN Web Accessibility Guide',
            url: 'https://developer.mozilla.org/en-US/docs/Learn/Accessibility',
            type: 'documentation',
          },
        ],
        summary:
          'Aksesibilitas (a11y) memastikan situs web dapat dinavigasi tidak hanya lewat mouse di layar besar, tetapi juga lewat keyboard (tombol Tab/Enter), pembaca layar (screen reader), dan kondisi kontras cahaya rendah.\n\nLangkah paling berdampak adalah memakai elemen HTML semantik seperti <button>, <nav>, <main>, dan <label for="..."> alih-alih <div> yang diberi klik. Elemen semantik secara otomatis menyediakan fokus keyboard dan peran aksesibilitas tanpa kode tambahan.',
        example:
          '<label for="email-user">Email Aktif</label>\n<input id="email-user" type="email" required />\n<button type="submit" aria-label="Kirim formulir pendaftaran">Daftar</button>',
      }),
    ],
    'js-browser': [
      makeTopic({
        id: 'web-async-fetch',
        title: 'Pemrograman Asinkron (Promise, async/await, Fetch API)',
        description:
          'Mengambil data dari server API tanpa membekukan tampilan browser serta menangani status loading dan error.',
        level: 'Intermediate',
        prerequisites: [],
        resources: [
          {
            title: 'MDN Using the Fetch API',
            url: 'https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch',
            type: 'documentation',
          },
        ],
        summary:
          'JavaScript di browser berjalan pada satu utas utama (single-threaded) untuk merender UI dan merespons klik. Jika pengambilan data jaringan memblokir utas tersebut, seluruh halaman akan macet.\n\nDengan Promise dan sintaks async/await, browser dapat mengirim permintaan HTTP lewat fetch() sambil tetap responsif. Penting untuk selalu memeriksa response.ok (karena status 404/500 tidak otomatis melempar error di fetch) dan membungkusnya dengan try/catch untuk menampilkan pesan error yang ramah.',
        example:
          'async function muatProfil(username) {\n  const res = await fetch(`https://api.github.com/users/${username}`);\n  if (!res.ok) throw new Error(`HTTP ${res.status}`);\n  return await res.json();\n}',
      }),
    ],
  },
};

/**
 * Fase ke-4 khusus: "Perdalam (Jika Tahap 1 Sudah Selesai)"
 * Ditempelkan ke SETIAP roadmap bawaan API maupun roadmap baru.
 */
export const PERDALAM_PHASES_BY_ROADMAP = {
  'python-developer': {
    id: 'perdalam',
    title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
    isPerdalam: true,
    description:
      'Setelah menguasai dasar hingga lanjutan Python di Tahap 1, fase Perdalam membawa Anda ke arsitektur aplikasi nyata, konkurensi, pengujian otomatis, dan optimasi performa.',
    topics: [
      makeTopic({
        id: 'py-perdalam-oop-typing',
        title: 'Type Hinting, Dataclasses & Desain OOP Bersih',
        description:
          'Membangun struktur kode skala tim dengan typing, Protocol, dataclass, dan prinsip SOLID.',
        level: 'Advanced',
        resources: [
          {
            title: 'Python Typing & Dataclasses Docs',
            url: 'https://docs.python.org/3/library/typing.html',
            type: 'documentation',
          },
        ],
        summary:
          'Saat proyek Python tumbuh melewati ribuan baris, bug tersering berasal dari ketidaksesuaian tipe data antar fungsi. Type hinting (misalnya def hitung(harga: float) -> float) dan modul dataclasses membuat struktur data terdokumentasi jelas dan dapat diperiksa sebelum kode dijalankan memakai mypy atau pyright.\n\nMengombinasikan dataclass dengan komposisi objek (memecah tanggung jawab kecil dibanding pewarisan kelas bertingkat yang kaku) menjaga kode tetap mudah diuji dan diubah tanpa merusak modul lain.',
        example:
          'from dataclasses import dataclass\n\n@dataclass(frozen=True)\nclass Pesanan:\n    id_produk: str\n    qty: int\n    harga_satuan: float\n\n    def total(self) -> float:\n        return self.qty * self.harga_satuan',
      }),
      makeTopic({
        id: 'py-perdalam-async',
        title: 'Konkurensi: asyncio, Threading vs Multiprocessing',
        description:
          'Memilih strategi paralel yang tepat untuk tugas I/O-bound (API/database) dan CPU-bound (komputasi berat).',
        level: 'Advanced',
        resources: [
          {
            title: 'Python asyncio Official Docs',
            url: 'https://docs.python.org/3/library/asyncio.html',
            type: 'documentation',
          },
        ],
        summary:
          'Tidak semua pekerjaan lambat bisa diselesaikan dengan cara yang sama. Pekerjaan I/O-bound seperti memanggil 50 API sekaligus paling efisien ditangani dengan asyncio atau threading karena program hanya menunggu respons jaringan.\n\nSebaliknya, pekerjaan CPU-bound seperti pengolahan citra atau simulasi matematika di Python terbatasi oleh GIL (Global Interpreter Lock), sehingga harus memakai multiprocessing atau pustaka C/Rust (NumPy, Polars) agar benar-benar memanfaatkan banyak inti prosesor.',
        example:
          'import asyncio\n\nasync def ambil_data(id_item: int) -> str:\n    await asyncio.sleep(0.2)\n    return f"Item-{id_item}"\n\nasync def main():\n    hasil = await asyncio.gather(*(ambil_data(i) for i in range(5)))\n    print(hasil)',
      }),
      makeTopic({
        id: 'py-perdalam-testing',
        title: 'Automated Testing dengan pytest, Fixtures & Mocking',
        description:
          'Menulis unit test dan integration test yang cepat agar fitur baru tidak merusak fitur lama.',
        level: 'Advanced',
        resources: [
          {
            title: 'Pytest Documentation',
            url: 'https://docs.pytest.org/en/stable/',
            type: 'documentation',
          },
        ],
        summary:
          'Pengujian otomatis (automated testing) adalah jaring pengaman utama pengembang profesional. Dengan pytest, setiap fungsi kritis diuji memakai skenario normal, nilai batas (edge case), dan kondisi gagal.\n\nFitur fixture menyediakan data uji bersih secara berulang, sementara mocking menggantikan ketergantungan eksternal (seperti API pembayaran atau database produksi) dengan tiruan terkontrol sehingga test selesai dalam hitungan milidetik.',
        example:
          'def bagi(a: float, b: float) -> float:\n    if b == 0:\n        raise ValueError("Pembagi tidak boleh nol")\n    return a / b\n\n# test_math.py\nimport pytest\ndef test_bagi_nol():\n    with pytest.raises(ValueError):\n        bagi(10, 0)',
      }),
      makeTopic({
        id: 'py-perdalam-packaging-api',
        title: 'Produksi API (FastAPI) & Packaging Modern (pyproject.toml)',
        description:
          'Membungkus logika Python menjadi REST API berkecepatan tinggi dengan validasi Pydantic dan manajemen dependensi modern.',
        level: 'Advanced',
        resources: [
          {
            title: 'FastAPI Official Tutorial',
            url: 'https://fastapi.tiangolo.com/tutorial/',
            type: 'documentation',
          },
        ],
        summary:
          'Tahap akhir memperdalam Python adalah mengubah skrip lokal menjadi layanan yang dapat dipakai pengguna lain atau aplikasi frontend. FastAPI memanfaatkan type hints Python untuk memvalidasi input JSON otomatis lewat Pydantic dan menghasilkan dokumentasi OpenAPI interaktif secara cuma-cuma.\n\nDengan standar pyproject.toml dan virtual environment yang terisolasi (uv atau poetry), proyek Anda dapat di-deploy secara konsisten ke server Docker mana pun tanpa masalah "berjalan di laptop saya, gagal di server".',
        example:
          'from fastapi import FastAPI\nfrom pydantic import BaseModel\n\napp = FastAPI()\n\nclass Item(BaseModel):\n    nama: str\n    harga: float\n\n@app.post("/items")\ndef buat_item(item: Item):\n    return {"status": "dibuat", "total": item.harga}',
      }),
    ],
  },
  'web-developer': {
    id: 'perdalam',
    title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
    isPerdalam: true,
    description:
      'Pendalaman arsitektur web produksi: performa rendering, keamanan aplikasi web, state management modern, dan pengiriman CI/CD.',
    topics: [
      makeTopic({
        id: 'web-perdalam-perf',
        title: 'Web Performance & Core Web Vitals (LCP, INP, CLS)',
        description:
          'Mengoptimalkan kecepatan muat, respons interaksi, caching HTTP, dan ukuran bundle JavaScript.',
        level: 'Advanced',
        resources: [
          {
            title: 'web.dev Core Web Vitals',
            url: 'https://web.dev/articles/vitals',
            type: 'guide',
          },
        ],
        summary:
          'Aplikasi web yang tampak bagus tetap akan ditinggalkan pengguna jika lambat terbuka atau tersendat saat diklik. Core Web Vitals mengukur tiga hal nyata: LCP (seberapa cepat konten utama muncul), INP (seberapa sigap halaman merespons klik/ketikan), dan CLS (seberapa stabil tata letak agar tombol tidak bergeser tiba-tiba).\n\nTeknik pendalaman meliputi code-splitting (lazy loading modul berat), optimasi gambar modern (WebP/AVIF + ukuran eksplisit), prefetch data kritis, serta pemanfaatan Cache-Control HTTP header.',
        example:
          '// Memuat modul grafik berat hanya saat pengguna membuka tab analitik\nconst button = document.getElementById("btn-chart");\nbutton.addEventListener("click", async () => {\n  const { renderChart } = await import("./heavy-chart.js");\n  renderChart();\n});',
      }),
      makeTopic({
        id: 'web-perdalam-security',
        title: 'Keamanan Web: XSS, CSRF, CORS & Sanitasi DOM',
        description:
          'Melindungi pengguna dan aplikasi dari injeksi skrip berbahaya, pembajakan sesi, dan kesalahan konfigurasi API.',
        level: 'Advanced',
        resources: [
          {
            title: 'OWASP Top 10 Web Security',
            url: 'https://owasp.org/www-project-top-ten/',
            type: 'reference',
          },
        ],
        summary:
          'Setiap input pengguna maupun respons API pihak ketiga tidak boleh langsung dipercaya sebagai HTML mentah. Serangan XSS (Cross-Site Scripting) terjadi ketika skrip berbahaya disisipkan lewat innerHTML sehingga penyerang dapat mencuri token sesi pengguna.\n\nAturan emas pengembang web tingkat lanjut: selalu gunakan textContent untuk menampilkan teks dinamis, terapkan Content Security Policy (CSP), pahami mekanisme CORS di browser, serta lindungi endpoint sensitif dengan token anti-CSRF dan validasi sisi server.',
        example:
          '// AMAN: gunakan textContent agar tag <script> tidak dieksekusi\nconst el = document.getElementById("komentar");\nel.textContent = inputDariUser;\n// BERBAHAYA jika memakai: el.innerHTML = inputDariUser;',
      }),
      makeTopic({
        id: 'web-perdalam-architecture',
        title: 'Arsitektur Komponen, State Management & TypeScript',
        description:
          'Menjaga kode frontend tetap bersih dan terprediksi ketika fitur dan tim semakin besar.',
        level: 'Advanced',
        resources: [
          {
            title: 'TypeScript Handbook',
            url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
            type: 'documentation',
          },
        ],
        summary:
          'Saat aplikasi tumbuh memiliki puluhan halaman, membiarkan state tersebar di banyak variabel global memicu bug sinkronisasi UI yang sulit dilacak. Arsitektur yang sehat memisahkan lapisan data (API client & store), logika domain murni, dan komponen tampilan (UI).\n\nMenggunakan TypeScript menambah jaminan tipe statis pada kontrak data API dan props komponen, sehingga kesalahan nama properti langsung terdeteksi di editor sebelum kode dikirim ke pengguna.',
        example:
          'interface Task {\n  id: string;\n  title: string;\n  done: boolean;\n}\nfunction toggleTask(list: Task[], targetId: string): Task[] {\n  return list.map(t => t.id === targetId ? { ...t, done: !t.done } : t);\n}',
      }),
      makeTopic({
        id: 'web-perdalam-testing-deploy',
        title: 'End-to-End Testing & CI/CD Deployment Pipeline',
        description:
          'Otomasi pemeriksaan lint, build, dan pengujian alur pengguna nyata sebelum rilis ke produksi.',
        level: 'Advanced',
        resources: [
          {
            title: 'Playwright Testing Docs',
            url: 'https://playwright.dev/docs/intro',
            type: 'documentation',
          },
        ],
        summary:
          'Pengujian menyeluruh menggabungkan unit test untuk fungsi logika murni dan End-to-End (E2E) testing memakai Playwright/Cypress untuk menyimulasikan klik pengguna di browser sungguhan.\n\nDengan menghubungkan GitHub Actions atau pipeline CI/CD, setiap perubahan kode otomatis melalui pengecekan type-check, lint, test, dan preview deploy sehingga risiko merusak aplikasi produksi berkurang drastis.',
        example:
          '# Contoh langkah CI (.github/workflows/ci.yml)\nnpm ci\nnpm run lint\nnpm run build',
      }),
    ],
  },
};

/**
 * Roadmap-roadmap baru untuk memperluas bidang & topik di luar 14 roadmap awal API.
 * Setiap roadmap punya 3 fase Tahap 1 (masing-masing >= 4-5 topik) + 1 fase Perdalam.
 */
export const EXTRA_ROADMAPS = [
  {
    id: 'ai-machine-learning',
    categoryId: 'ai-data-science',
    title: 'AI & Machine Learning Engineer',
    summary:
      'Jalur lengkap memahami matematika ML, Python data stack, supervised/unsupervised learning, hingga Deep Learning dan deployment model AI.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'ml-foundations',
        title: 'Fondasi Matematika & Data Python',
        topics: [
          makeTopic({
            id: 'ml-linear-algebra',
            title: 'Vektor, Matriks, dan Aljabar Linear Praktis',
            description:
              'Memahami bagaimana gambar, teks, dan tabel direpresentasikan sebagai tensor angka untuk model AI.',
            level: 'Beginner',
            resources: [
              {
                title: '3Blue1Brown Essence of Linear Algebra',
                url: 'https://www.3blue1brown.com/topics/linear-algebra',
                type: 'video',
              },
            ],
            summary:
              'Di balik setiap model kecerdasan buatan, semua informasi diubah menjadi angka dalam bentuk vektor (daftar 1 dimensi) dan matriks (tabel 2 dimensi). Sebuah gambar berwarna berukuran 28x28 piksel, misalnya, dibaca komputer sebagai matriks angka intensitas warna.\n\nOperasi perkalian titik (dot product) dan perkalian matriks adalah mesin utama yang menghitung seberapa cocok pola masukan terhadap bobot (weights) yang dipelajari model.',
            example:
              'import numpy as np\nfitur = np.array([0.8, 0.2, 0.5])  # [jam_belajar, absen, latihan]\nbobot = np.array([0.6, -0.4, 0.5])\nskor = np.dot(fitur, bobot)  # 0.8*0.6 + 0.2*(-0.4) + 0.5*0.5 = 0.65',
          }),
          makeTopic({
            id: 'ml-numpy-pandas',
            title: 'Manipulasi Data dengan NumPy & Pandas',
            description:
              'Membersihkan data kosong, menyaring baris, agregasi grup, dan menyiapkan dataset siap latih.',
            level: 'Beginner',
            prerequisites: ['ml-linear-algebra'],
            resources: [
              {
                title: 'Pandas Getting Started',
                url: 'https://pandas.pydata.org/docs/getting_started/index.html',
                type: 'documentation',
              },
            ],
            summary:
              'Delapan puluh persen waktu praktisi AI dihabiskan untuk memahami dan membersihkan data (data cleaning). Data dunia nyata sering memiliki nilai kosong (missing values), format tanggal kacau, atau duplikat yang bisa menyesatkan model.\n\nNumPy menyediakan array numerik super cepat berbasis C, sedangkan Pandas menghadirkan DataFrame layaknya spreadsheet terprogram untuk memfilter, menggabungkan tabel, dan merangkum statistik dalam satu baris kode.',
            example:
              'import pandas as pd\ndf = pd.DataFrame({"kota": ["Bandung", "Jakarta", "Bandung"], "harga": [100, 200, None]})\ndf["harga"] = df["harga"].fillna(df["harga"].median())\nprint(df.groupby("kota")["harga"].mean())',
          }),
          makeTopic({
            id: 'ml-prob-stats',
            title: 'Probabilitas, Distribusi & Statistik Dasar',
            description:
              'Memahami rata-rata, varians, probabilitas bersyarat, dan korelasi agar tidak tertipu bias data.',
            level: 'Beginner',
            resources: [
              {
                title: 'Khan Academy Statistics & Probability',
                url: 'https://www.khanacademy.org/math/statistics-probability',
                type: 'course',
              },
            ],
            summary:
              'Machine Learning pada dasarnya adalah inferensi statistik otomatis yang mencari pola probabilitas dari data historis. Memahami mean vs median mencegah Anda tertipu nilai ekstrem (outlier), sedangkan standar deviasi mengukur seberapa menyebar data Anda.\n\nKonsep probabilitas bersyarat P(A|B) dan Teorema Bayes juga menjadi pondasi cara model memprediksi peluang suatu email adalah spam atau kemungkinan pelanggan berhenti berlangganan.',
            example:
              'data = [10, 12, 11, 13, 500]  # 500 adalah outlier\n# Mean = 109.2 (tertarik outlier), sedangkan Median = 12 (lebih mewakili mayoritas)',
          }),
          makeTopic({
            id: 'ml-eda-viz',
            title: 'Exploratory Data Analysis (EDA) & Visualisasi',
            description:
              'Membaca pola, anomali, dan ketidakseimbangan kelas dengan grafik Matplotlib dan Seaborn.',
            level: 'Beginner',
            prerequisites: ['ml-numpy-pandas'],
            resources: [
              {
                title: 'Seaborn Tutorial',
                url: 'https://seaborn.pydata.org/tutorial.html',
                type: 'documentation',
              },
            ],
            summary:
              'Sebelum melatih model apa pun, Anda wajib "berbicara" dengan data melalui Exploratory Data Analysis (EDA). Visualisasi histogram memperlihatkan distribusi fitur, scatter plot menampakkan hubungan dua variabel, dan heatmap korelasi menyoroti fitur mana yang paling relevan.\n\nEDA juga mengungkap class imbalance (misalnya 99% transaksi normal vs 1% penipuan) yang jika diabaikan akan membuat model tampak akurat padahal gagal mendeteksi kasus penting.',
            example:
              'import seaborn as sns\nimport matplotlib.pyplot as plt\n# sns.histplot(data=df, x="usia", hue="status_lulus", kde=True)',
          }),
        ],
      },
      {
        id: 'ml-core',
        title: 'Supervised & Unsupervised Learning (Scikit-Learn)',
        topics: [
          makeTopic({
            id: 'ml-train-test-split',
            title: 'Train/Validation/Test Split & Overfitting',
            description:
              'Mencegah model sekadar menghafal data latih agar mampu memprediksi data baru dengan akurat.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Scikit-Learn Cross Validation Guide',
                url: 'https://scikit-learn.org/stable/modules/cross_validation.html',
                type: 'documentation',
              },
            ],
            summary:
              'Kesalahan fatal pemula ML adalah menguji model memakai data yang sama dengan data latihnya—ibarat siswa yang diberi soal ujian persis sama dengan latihan kemarin. Model yang terlalu kompleks akan mengalami overfitting: nilainya 99% di latihan, tetapi hancur di dunia nyata.\n\nKarena itu dataset selalu dipecah menjadi data latih (train), validasi (untuk menyetel hyperparameter via cross-validation), dan uji akhir (test) yang benar-benar belum pernah disentuh model.',
            example:
              'from sklearn.model_selection import train_test_split\nX_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)',
          }),
          makeTopic({
            id: 'ml-regression-classification',
            title: 'Regresi Linear, Logistik & Pohon Keputusan',
            description:
              'Memprediksi angka kontinu (harga rumah) dan kategori diskret (lulus/gagal) beserta interpretasi modelnya.',
            level: 'Intermediate',
            prerequisites: ['ml-train-test-split'],
            resources: [
              {
                title: 'Scikit-Learn Supervised Learning',
                url: 'https://scikit-learn.org/stable/supervised_learning.html',
                type: 'documentation',
              },
            ],
            summary:
              'Supervised Learning terbagi menjadi dua tugas utama: Regresi (memprediksi nilai angka seperti suhu atau harga) dan Klasifikasi (memilih label kategori seperti spam atau bukan). Regresi Linear menarik garis terbaik untuk meminimalkan selisih prediksi, sedangkan Regresi Logistik mengubah keluaran menjadi peluang 0 sampai 1.\n\nDecision Tree dan Random Forest bekerja seperti rangkaian pertanyaan "jika-maka" bertingkat yang sangat kuat menangani data tabel dengan hubungan non-linear.',
            example:
              'from sklearn.ensemble import RandomForestClassifier\nclf = RandomForestClassifier(n_estimators=100, random_state=42)\nclf.fit(X_train, y_train)\nprediksi = clf.predict(X_test)',
          }),
          makeTopic({
            id: 'ml-metrics',
            title: 'Metrik Evaluasi: Accuracy, Precision, Recall, F1 & RMSE',
            description:
              'Memilih alat ukur keberhasilan model yang sesuai risiko bisnis atau medis.',
            level: 'Intermediate',
            prerequisites: ['ml-regression-classification'],
            resources: [
              {
                title: 'Scikit-Learn Model Evaluation',
                url: 'https://scikit-learn.org/stable/modules/model_evaluation.html',
                type: 'documentation',
              },
            ],
            summary:
              'Akurasi saja sering menipu. Pada deteksi kanker di mana hanya 2% pasien sakit, model bodoh yang selalu menebak "sehat" sudah meraih akurasi 98%, padahal ia gagal menyelamatkan seluruh pasien sakit!\n\nDi sinilah Precision (dari yang ditebak positif, berapa yang benar), Recall (dari seluruh kasus positif nyata, berapa yang berhasil ditangkap), dan F1-Score berperan penting. Untuk regresi, kita memakai MAE dan RMSE untuk mengukur rata-rata selisih prediksi.',
            example:
              'from sklearn.metrics import classification_report\nprint(classification_report(y_test, prediksi))',
          }),
          makeTopic({
            id: 'ml-unsupervised',
            title: 'Unsupervised Learning: K-Means Clustering & PCA',
            description:
              'Mengelompokkan pola tersembunyi tanpa label dan mereduksi dimensi fitur.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Scikit-Learn Clustering',
                url: 'https://scikit-learn.org/stable/modules/clustering.html',
                type: 'documentation',
              },
            ],
            summary:
              'Saat data tidak memiliki label jawaban sama sekali, Unsupervised Learning membantu menemukan struktur alami di dalamnya. K-Means membagi ribuan pelanggan atau dokumen menjadi K kelompok yang sifatnya paling mirip.\n\nSementara itu, Principal Component Analysis (PCA) menyederhanakan ratusan kolom menjadi beberapa komponen utama yang tetap menyimpan informasi terbesar, mempercepat pelatihan dan memudahkan visualisasi.',
            example:
              'from sklearn.cluster import KMeans\nkmeans = KMeans(n_clusters=3, n_init="auto").fit(X_scaled)\nlabel_klaster = kmeans.labels_',
          }),
        ],
      },
      {
        id: 'ml-deep',
        title: 'Deep Learning & Neural Networks (PyTorch)',
        topics: [
          makeTopic({
            id: 'ml-nn-backprop',
            title: 'Arsitektur Neural Network, Aktivasi & Backpropagation',
            description:
              'Memahami cara neuron buatan belajar lewat fungsi aktivasi ReLU, loss function, dan gradient descent.',
            level: 'Advanced',
            resources: [
              {
                title: 'PyTorch Learn the Basics',
                url: 'https://pytorch.org/tutorials/beginner/basics/intro.html',
                type: 'documentation',
              },
            ],
            summary:
              'Neural Network menyusun lapisan neuron berlapis (input, hidden, output) yang dihubungkan bobot numerik. Tanpa fungsi aktivasi non-linear seperti ReLU, tumpukan lapisan sebanyak apa pun hanya setara satu garis lurus; ReLU memberi jaringan kemampuan mempelajari pola gambar, suara, dan bahasa yang rumit.\n\nProses belajarnya berlangsung melalui tiga siklus berulang: Forward Pass (menghitung prediksi), Loss Calculation (mengukur kesalahan), dan Backpropagation + Optimizer (mengoreksi setiap bobot ke arah yang menurunkan error).',
            example:
              'import torch.nn as nn\nmodel = nn.Sequential(\n    nn.Linear(10, 64),\n    nn.ReLU(),\n    nn.Linear(64, 2)\n)',
          }),
          makeTopic({
            id: 'ml-cnn-vision',
            title: 'Convolutional Neural Network (CNN) & Transfer Learning',
            description:
              'Mengenali objek dan pola visual gambar dengan filter konvolusi serta memanfaatkan model pralatih.',
            level: 'Advanced',
            prerequisites: ['ml-nn-backprop'],
            resources: [
              {
                title: 'PyTorch Transfer Learning Tutorial',
                url: 'https://pytorch.org/tutorials/beginner/transfer_learning_tutorial.html',
                type: 'tutorial',
              },
            ],
            summary:
              'CNN menggunakan jendela filter kecil (kernel) yang bergeser di atas gambar untuk mendeteksi tepi, tekstur, hingga bentuk objek utuh tanpa terpengaruh sedikit pergeseran posisi.\n\nDalam praktik nyata, kita jarang melatih CNN dari nol dengan jutaan foto. Melalui Transfer Learning, kita mengambil model terlatih seperti ResNet atau ConvNeXt lalu menyesuaikan lapisan akhirnya agar cocok dengan dataset spesifik kita hanya dalam hitungan menit.',
            example:
              '# Menggunakan ResNet pralatih & mengganti layer akhir untuk 5 kelas\n# model.fc = nn.Linear(model.fc.in_features, 5)',
          }),
          makeTopic({
            id: 'ml-transformers-nlp',
            title: 'Attention & Arsitektur Transformer (Dasar LLM)',
            description:
              'Memahami mekanisme Self-Attention, tokenisasi teks, dan embedding di balik model bahasa modern.',
            level: 'Advanced',
            prerequisites: ['ml-nn-backprop'],
            resources: [
              {
                title: 'Hugging Face NLP Course',
                url: 'https://huggingface.co/learn/nlp-course',
                type: 'course',
              },
            ],
            summary:
              'Sebelum Transformer muncul pada 2017, model teks membaca kalimat kata demi kata secara berurutan sehingga sulit mengingat konteks awal pada paragraf panjang. Mekanisme Self-Attention memungkinkan setiap token langsung melihat dan menimbang hubungannya dengan seluruh token lain sekaligus.\n\nKalimat dipecah menjadi potongan sub-kata (token) oleh tokenizer lalu diubah menjadi vektor makna (embedding), memungkinkan model memahami sinonim, tata bahasa, hingga penalaran kode.',
            example:
              '// Konsep Self-Attention: Query mencari Key yang paling relevan untuk mengambil Value konteks.',
          }),
          makeTopic({
            id: 'ml-finetune-eval',
            title: 'Fine-Tuning, Regularisasi & Pencegahan Data Leakage',
            description:
              'Menjaga kestabilan pelatihan deep learning memakai Dropout, BatchNorm, dan learning rate scheduler.',
            level: 'Advanced',
            resources: [
              {
                title: 'PyTorch Optimization Guide',
                url: 'https://pytorch.org/tutorials/beginner/basics/optimization_tutorial.html',
                type: 'documentation',
              },
            ],
            summary:
              'Model besar berisiko cepat menghafal data latih atau mengalami gradien yang meledak/menghilang. Teknik Dropout mematikan sebagian neuron secara acak saat latihan agar jaringan tidak bergantung pada satu jalur saja, sementara AdamW dan cosine learning rate scheduler memperhalus penurunan error.\n\nSelalu pastikan proses normalisasi statistik hanya dihitung dari data latih agar tidak terjadi kebocoran informasi (data leakage) dari data uji.',
            example:
              'optimizer = torch.optim.AdamW(model.parameters(), lr=3e-4, weight_decay=0.01)',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Lanjutan setelah menguasai ML & Deep Learning: membangun sistem RAG, MLOps produksi, optimasi inferensi, dan evaluasi sistem AI nyata.',
        topics: [
          makeTopic({
            id: 'ml-perdalam-rag',
            title: 'Retrieval-Augmented Generation (RAG) & Vector Database',
            description:
              'Menghubungkan LLM ke dokumen internal terbaru menggunakan embeddings dan pencarian semantik.',
            level: 'Advanced',
            resources: [
              {
                title: 'Pinecone / Vector Search Concepts',
                url: 'https://www.pinecone.io/learn/retrieval-augmented-generation/',
                type: 'guide',
              },
            ],
            summary:
              'Model bahasa umum tidak mengetahui dokumen privat perusahaan atau kejadian setelah tanggal pelatihannya. Pola RAG memecah dokumen menjadi potongan terindeks (chunks), mengubahnya menjadi vektor embedding, lalu mencari potongan paling relevan saat pengguna bertanya.\n\nPotongan fakta tersebut disisipkan ke prompt sebagai konteks rujukan sehingga AI menjawab akurat berdasarkan sumber asli dan mengurangi halusinasi.',
            example:
              '1. Dokumen -> Split Chunks -> Embedding Vector\n2. Pertanyaan User -> Search Top-K Chunks -> Prompt + Konteks -> Jawaban Terverifikasi',
          }),
          makeTopic({
            id: 'ml-perdalam-mlops',
            title: 'MLOps: Model Versioning, Monitoring & Data Drift',
            description:
              'Memantau performa model setelah rilis agar tidak menurun diam-diam seiring perubahan perilaku pengguna.',
            level: 'Advanced',
            resources: [
              {
                title: 'Made With ML — MLOps',
                url: 'https://madewithml.com/',
                type: 'course',
              },
            ],
            summary:
              'Model AI bukan perangkat lunak statis; akurasinya bisa merosot ketika pola dunia nyata berubah (data drift)—misalnya model prediksi belanja sebelum dan sesudah pandemi.\n\nMLOps menggabungkan pelacakan eksperimen (MLflow/Weights & Biases), registrasi versi model, pengujian bayangan (shadow deployment), serta alarm otomatis jika distribusi input bergeser.',
            example:
              '# Catat parameter & metrik setiap eksperimen agar dapat direproduksi ulang dengan tepat.',
          }),
          makeTopic({
            id: 'ml-perdalam-quantization',
            title: 'Optimasi Inferensi: Quantization, ONNX & Batching',
            description:
              'Memperkecil ukuran model dan memangkas latensi serta biaya GPU di produksi.',
            level: 'Advanced',
            resources: [
              {
                title: 'ONNX Runtime Docs',
                url: 'https://onnxruntime.ai/docs/',
                type: 'documentation',
              },
            ],
            summary:
              'Model yang terlalu lambat dan mahal di server tidak layak rilis. Quantization menurunkan presisi bobot dari 32-bit float menjadi 8-bit atau 4-bit integer sehingga pemakaian memori turun hingga 4x lipat dengan penurunan akurasi minimal.\n\nMengekspor model ke format ONNX atau memakai dynamic batching memaksimalkan throughput agar satu GPU dapat melayani puluhan permintaan bersamaan.',
            example:
              '# FP32 (4 byte/bobot) -> INT8 (1 byte/bobot) = hemat ~75% memori model.',
          }),
          makeTopic({
            id: 'ml-perdalam-eval-guardrails',
            title: 'AI Evaluation Harness & Guardrails Keamanan',
            description:
              'Menguji keandalan prompt/model secara otomatis dan mencegah prompt injection serta keluaran berbahaya.',
            level: 'Advanced',
            resources: [
              {
                title: 'OWASP Top 10 for LLM Applications',
                url: 'https://owasp.org/www-project-top-10-for-large-language-model-applications/',
                type: 'reference',
              },
            ],
            summary:
              'Mengandalkan perasaan "tampaknya sudah bagus" tidak cukup untuk aplikasi AI serius. Kita perlu dataset uji baku (golden eval set) yang dijalankan otomatis setiap kali prompt atau model diubah.\n\nSelain itu, lapisan guardrails memeriksa validitas skema JSON keluaran, menyaring data sensitif (PII), dan membatasi izin eksekusi alat (tool calling) agar serangan prompt injection tidak bisa menyalahgunakan sistem.',
            example:
              '// Selalu validasi struktur JSON output AI dengan skema ketat sebelum disimpan ke database.',
          }),
        ],
      },
    ],
  },

  {
    id: 'cybersecurity-analyst',
    categoryId: 'cybersecurity-cloud',
    title: 'Cybersecurity & Ethical Hacking',
    summary:
      'Memahami jaringan, Linux, kerentanan web OWASP, kriptografi praktis, hingga pertahanan SOC dan respons insiden.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'sec-foundations',
        title: 'Fondasi Jaringan, OS & Konsep Keamanan',
        topics: [
          makeTopic({
            id: 'sec-cia-triad',
            title: 'CIA Triad, Threat Modeling & Prinsip Least Privilege',
            description:
              'Memahami kerahasiaan (Confidentiality), keutuhan (Integrity), ketersediaan (Availability), dan pembatasan hak akses.',
            level: 'Beginner',
            resources: [
              {
                title: 'NIST Cybersecurity Framework',
                url: 'https://www.nist.gov/cyberframework',
                type: 'reference',
              },
            ],
            summary:
              'Keamanan siber berpusat pada tiga pilar utama bernama CIA Triad: Confidentiality (data hanya boleh dibaca pihak berwenang, misalnya lewat enkripsi), Integrity (data tidak boleh diubah diam-diam tanpa ketahuan), dan Availability (sistem tetap bisa diakses pengguna sah saat dibutuhkan).\n\nPrinsip Least Privilege memastikan setiap akun dan aplikasi hanya diberi izin minimum yang diperlukan untuk bekerja, sehingga bila satu komponen jebol, kerusakannya tidak merembet ke seluruh sistem.',
            example:
              'Contoh: Akun web publik hanya diberi hak SELECT/INSERT pada tabel tertentu, BUKAN hak DROP DATABASE.',
          }),
          makeTopic({
            id: 'sec-tcpip-dns',
            title: 'TCP/IP, Port, DNS, HTTP & Analisis Paket Dasar',
            description:
              'Membaca alur lalu lintas jaringan dari resolusi domain hingga jabat tangan TLS.',
            level: 'Beginner',
            resources: [
              {
                title: 'Cloudflare Learning Center — What is DNS',
                url: 'https://www.cloudflare.com/learning/dns/what-is-dns/',
                type: 'guide',
              },
            ],
            summary:
              'Anda tidak bisa mengamankan lalu lintas jaringan bila tidak tahu cara paket data berjalan. Ketika Anda mengetik alamat web, DNS menerjemahkan nama domain ke alamat IP, lalu TCP membuka koneksi tiga arah (SYN, SYN-ACK, ACK) ke port standar seperti 80 (HTTP) atau 443 (HTTPS).\n\nMenguasai konsep port, subnet, dan header HTTP memudahkan Anda membaca log firewall serta mengenali pemindaian port atau lalu lintas mencurigakan di Wireshark.',
            example:
              'Port umum: 22 (SSH), 53 (DNS), 80 (HTTP), 443 (HTTPS), 5432 (PostgreSQL).',
          }),
          makeTopic({
            id: 'sec-linux-cli',
            title: 'Dasar Linux, Hak Akses File (chmod) & Manajemen Proses',
            description:
              'Mengoperasikan shell Linux, memeriksa permission file, log sistem, dan layanan yang aktif.',
            level: 'Beginner',
            resources: [
              {
                title: 'Linux Journey',
                url: 'https://linuxjourney.com/',
                type: 'interactive',
              },
            ],
            summary:
              'Sebagian besar server internet dan perangkat keamanan berjalan di atas Linux. Menguasai perintah dasar seperti ls -la, grep, ss -tulnp, dan journalctl membantu Anda melihat proses apa yang membuka koneksi jaringan dan siapa yang memiliki akses baca/tulis pada berkas sensitif.\n\nKesalahan izin seperti chmod 777 pada berkas konfigurasi sering menjadi pintu masuk eskalasi hak akses (privilege escalation).',
            example:
              'chmod 600 ~/.ssh/id_ed25519  # Hanya pemilik file yang boleh membaca/menulis kunci privat',
          }),
          makeTopic({
            id: 'sec-crypto-basics',
            title: 'Kriptografi Praktis: Hashing, Enkripsi Simetris & Asimetris',
            description:
              'Membedakan fungsi hash (SHA-256/Argon2) untuk password dengan enkripsi AES/RSA/TLS.',
            level: 'Beginner',
            resources: [
              {
                title: 'MDN Web Crypto & TLS Overview',
                url: 'https://developer.mozilla.org/en-US/docs/Web/Security/Transport_Layer_Security',
                type: 'documentation',
              },
            ],
            summary:
              'Banyak pemula mencampuradukkan encoding (Base64 — bisa dibalik siapa saja), hashing (satu arah, tidak bisa dikembalikan ke teks asli), dan enkripsi (dua arah dengan kunci). Password pengguna TIDAK BOLEH dienkripsi dengan kunci yang bisa didekripsi; password wajib di-hash dengan salt menggunakan algoritma lambat seperti Argon2id atau bcrypt.\n\nSementara itu, enkripsi simetris (AES) cepat untuk mengacak data besar, dan enkripsi asimetris (kunci publik & privat) memungkinkan dua pihak saling bertukar kunci rahasia secara aman di internet.',
            example:
              'Base64("rahasia") -> mudah didekode semua orang.\nArgon2id("rahasia" + salt_acak) -> aman disimpan di database.',
          }),
        ],
      },
      {
        id: 'sec-web-app',
        title: 'Keamanan Aplikasi Web & OWASP Top 10',
        topics: [
          makeTopic({
            id: 'sec-sqli-injection',
            title: 'SQL Injection & Parameterized Queries',
            description:
              'Memahami cara manipulasi input merusak query database dan bagaimana prepared statements menghentikannya total.',
            level: 'Intermediate',
            resources: [
              {
                title: 'OWASP SQL Injection Prevention',
                url: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html',
                type: 'reference',
              },
            ],
            summary:
              'SQL Injection terjadi ketika input pengguna digabungkan langsung ke string perintah SQL, sehingga penyerang dapat mengubah logika query untuk membypass login atau menyedot seluruh isi database.\n\nSolusi yang benar bukan sekadar memblokir kata "SELECT" atau tanda kutip, melainkan memakai Parameterized Query / Prepared Statements agar database memisahkan struktur perintah SQL dari data input.',
            example:
              '-- BERBAHAYA: "SELECT * FROM users WHERE email = \'" + email + "\'"\n-- AMAN: SELECT * FROM users WHERE email = $1  (nilai dikirim sebagai parameter terpisah)',
          }),
          makeTopic({
            id: 'sec-xss-csp',
            title: 'Cross-Site Scripting (XSS) & Content Security Policy',
            description:
              'Mencegah eksekusi JavaScript berbahaya di browser korban dengan encoding output dan header CSP.',
            level: 'Intermediate',
            resources: [
              {
                title: 'OWASP XSS Prevention',
                url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html',
                type: 'reference',
              },
            ],
            summary:
              'XSS muncul ketika aplikasi menampilkan teks dari pengguna sebagai HTML aktif di browser orang lain. Baik Stored XSS (tersimpan di database komentar) maupun Reflected XSS (dari parameter URL) memungkinkan penyerang menjalankan skrip seolah-olah dirinya adalah korban.\n\nPertahanan lapis ganda: lakukan context-aware escaping (memakai textContent, bukan innerHTML), tandai cookie sesi dengan atribut HttpOnly, dan aktifkan header Content-Security-Policy (CSP) untuk memblokir skrip tak dikenal.',
            example:
              'Content-Security-Policy: default-src \'self\'; script-src \'self\'; object-src \'none\';',
          }),
          makeTopic({
            id: 'sec-auth-idor',
            title: 'Broken Access Control, IDOR & Manajemen Sesi',
            description:
              'Memastikan pengguna hanya bisa mengakses data miliknya sendiri pada setiap endpoint API.',
            level: 'Intermediate',
            resources: [
              {
                title: 'OWASP Broken Access Control',
                url: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control/',
                type: 'reference',
              },
            ],
            summary:
              'Kerentanan nomor satu di OWASP Top 10 adalah Broken Access Control, termasuk IDOR (Insecure Direct Object Reference). Contohnya: pengguna mengganti /api/invoice/105 menjadi /api/invoice/106 dan langsung bisa melihat tagihan orang lain karena server lupa mengecek kepemilikan.\n\nAturan wajib: otorisasi harus selalu diperiksa di sisi server pada setiap request memakai identitas sesi terautentikasi, bukan mengandalkan penyembunyian tombol di frontend.',
            example:
              'SELECT * FROM invoices WHERE id = $1 AND owner_user_id = $2;',
          }),
          makeTopic({
            id: 'sec-recon-enum',
            title: 'Reconnaissance, Port Scanning & Pengujian Terkendali',
            description:
              'Memetakan permukaan serangan (attack surface) secara etis pada lingkungan lab legal.',
            level: 'Intermediate',
            resources: [
              {
                title: 'PortSwigger Web Security Academy',
                url: 'https://portswigger.net/web-security',
                type: 'interactive',
              },
            ],
            summary:
              'Sebelum menguji atau mempertahankan sistem, profesional keamanan memetakan aset apa saja yang terekspos: subdomain, port terbuka, versi layanan, dan endpoint API yang terlupakan. Pemindaian yang etis hanya dilakukan pada sistem milik sendiri atau yang memiliki izin tertulis (scope bug bounty / lab).\n\nMemahami cara kerja penguji penetrasi melatih Anda menutup celah konfigurasi standar sebelum ditemukan pihak tak bertanggung jawab.',
            example:
              '# Lab legal untuk latihan: PortSwigger Web Security Academy, TryHackMe, Hack The Box.',
          }),
        ],
      },
      {
        id: 'sec-defense',
        title: 'Pertahanan Jaringan, SIEM & Incident Response',
        topics: [
          makeTopic({
            id: 'sec-logging-siem',
            title: 'Centralized Logging, Deteksi Anomali & SIEM',
            description:
              'Mengumpulkan log autentikasi, firewall, dan aplikasi untuk mendeteksi serangan secara dini.',
            level: 'Advanced',
            resources: [
              {
                title: 'OWASP Logging Cheat Sheet',
                url: 'https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html',
                type: 'reference',
              },
            ],
            summary:
              'Serangan sering kali memberi tanda jauh sebelum data dicuri—seperti lonjakan login gagal dari ribuan IP, akses SSH di luar jam kerja, atau pembuatan akun admin baru. Sistem SIEM mengumpulkan log dari berbagai server ke satu pusat agar pola lintas perangkat dapat dikorelasikan.\n\nPenting juga memastikan log TIDAK pernah mencatat password, API key, atau token rahasia dalam bentuk teks polos.',
            example:
              'Aturan Deteksi: Jika >= 15 kali gagal login dari IP yang sama dalam 2 menit -> picu alert & batasi rate limit.',
          }),
          makeTopic({
            id: 'sec-hardening',
            title: 'Server Hardening, Firewall & Zero Trust Basics',
            description:
              'Memperkecil celah sistem operasi, mematikan layanan tak terpakai, dan menerapkan autentikasi kunci.',
            level: 'Advanced',
            resources: [
              {
                title: 'CIS Benchmarks Overview',
                url: 'https://www.cisecurity.org/cis-benchmarks',
                type: 'reference',
              },
            ],
            summary:
              'Server default biasanya disetel untuk kemudahan, bukan keamanan. Proses hardening menonaktifkan login root langsung via SSH, mewajibkan SSH key + MFA, menutup semua port kecuali yang benar-benar dibutuhkan melalui firewall (ufw/nftables), serta mengaktifkan pembaruan keamanan otomatis.\n\nPendekatan Zero Trust menolak anggapan bahwa jaringan internal pasti aman; setiap layanan harus memverifikasi identitas pemanggilnya.',
            example:
              'ufw default deny incoming\nufw allow 443/tcp\nufw enable',
          }),
          makeTopic({
            id: 'sec-ir-lifecycle',
            title: 'Siklus Incident Response (Preparation → Recovery)',
            description:
              'Prosedur sistematis menangani kebocoran data atau ransomware tanpa merusak barang bukti digital.',
            level: 'Advanced',
            resources: [
              {
                title: 'NIST Incident Handling Guide',
                url: 'https://csrc.nist.gov/publications/detail/sp/800-61/rev-2/final',
                type: 'reference',
              },
            ],
            summary:
              'Saat insiden keamanan terjadi, kepanikan sering membuat tim langsung mematikan server atau menghapus file sehingga jejak forensik ikut hilang. Standar NIST membagi respons insiden ke dalam tahap: Persiapan, Deteksi & Analisis, Isolasi (Containment), Pemberantasan (Eradication), Pemulihan, dan Pembelajaran (Lessons Learned).\n\nPrioritas pertama saat mesin terkompromi adalah mengisolasinya dari jaringan sambil mengambil snapshot memori/log untuk investigasi akar masalah.',
            example:
              'Urutan cepat: Isolasi host terinfeksi -> Rotasi semua kredensial/API key -> Tambal celah -> Pulihkan dari backup bersih.',
          }),
          makeTopic({
            id: 'sec-secrets-supply',
            title: 'Manajemen Rahasia (Secrets) & Keamanan Supply Chain',
            description:
              'Mencegah kebocoran API key di repositori Git dan memindai kerentanan paket pihak ketiga.',
            level: 'Advanced',
            resources: [
              {
                title: 'GitHub Secret Scanning Docs',
                url: 'https://docs.github.com/en/code-security/secret-scanning',
                type: 'documentation',
              },
            ],
            summary:
              'Satu API key atau password database yang telanjur di-commit ke Git publik bisa langsung disalahgunakan bot otomatis dalam hitungan detik. Kredensial harus selalu disuntikkan melalui environment variables atau secret manager, bukan ditulis keras (hardcode) di kode.\n\nSelain itu, alat seperti npm audit, pip-audit, dan Dependabot membantu mendeteksi pustaka pihak ketiga yang memiliki celah keamanan CVE terbuka.',
            example:
              'const dbUrl = process.env.DATABASE_URL; // Jangan pernah menulis password langsung di file .js/.ts',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman profesional keamanan siber: Threat Hunting, Cloud Security Posture, Forensik Digital, dan DevSecOps otomatis.',
        topics: [
          makeTopic({
            id: 'sec-perdalam-devsecops',
            title: 'DevSecOps: SAST, DAST & Keamanan CI/CD Pipeline',
            description:
              'Menyisipkan pemindaian kerentanan otomatis ke setiap pull request sebelum kode dirilis.',
            level: 'Advanced',
            resources: [
              {
                title: 'OWASP DevSecOps Guideline',
                url: 'https://owasp.org/www-project-devsecops-guideline/',
                type: 'guide',
              },
            ],
            summary:
              'Memeriksa keamanan hanya setahun sekali lewat audit manual terlalu lambat untuk rilis modern. DevSecOps mengotomatiskan SAST (analisis kode statis untuk menemukan pola rawan XSS/SQLi), pemindaian container image, dan DAST (pengujian aplikasi berjalan) langsung di pipeline CI/CD.\n\nDengan umpan balik cepat kepada pengembang saat kode baru ditulis, biaya perbaikan celah turun berkali lipat dibanding jika baru ditemukan di produksi.',
            example:
              'Pipeline aman: Commit -> Secret Scan -> SAST -> Dependency Audit -> Build Image -> Deploy.',
          }),
          makeTopic({
            id: 'sec-perdalam-cloud',
            title: 'Cloud Security (IAM, Bucket Policy & Network Isolation)',
            description:
              'Mengamankan konfigurasi AWS/GCP/Cloudflare agar kesalahan izin tidak mengekspos data publik.',
            level: 'Advanced',
            resources: [
              {
                title: 'Cloud Security Alliance Guidance',
                url: 'https://cloudsecurityalliance.org/',
                type: 'reference',
              },
            ],
            summary:
              'Sebagian besar insiden kebocoran cloud bukan disebabkan celah teknis penyedia cloud, melainkan kesalahan konfigurasi pelanggan—seperti bucket penyimpanan S3 terbuka untuk publik atau peran IAM dengan izin wildcard (*).\n\nPendalaman cloud security berfokus pada segmentasi VPC (memisahkan database di subnet privat tanpa IP publik), rotasi kredensial pendek (short-lived tokens), dan audit kebijakan IAM secara berkala.',
            example:
              'Prinsip Cloud: Database tidak boleh memiliki IP publik; hanya backend di subnet internal yang boleh terhubung.',
          }),
          makeTopic({
            id: 'sec-perdalam-threat-hunt',
            title: 'Threat Hunting & Kerangka MITRE ATT&CK',
            description:
              'Berburu teknik penyerang tingkat lanjut secara proaktif memakai taktik dan indikator MITRE ATT&CK.',
            level: 'Advanced',
            resources: [
              {
                title: 'MITRE ATT&CK Matrix',
                url: 'https://attack.mitre.org/',
                type: 'reference',
              },
            ],
            summary:
              'Tidak semua penyusupan langsung membunyikan alarm antivirus. Threat hunter secara aktif membuat hipotesis—"Bagaimana jika penyerang sudah masuk dan memakai PowerShell atau scheduled task untuk bertahan?"—lalu mencari buktinya di telemetri endpoint.\n\nKerangka MITRE ATT&CK memetakan taktik nyata penyerang dari Initial Access hingga Exfiltration sehingga tim pertahanan bisa menilai celah deteksi mereka secara terukur.',
            example:
              'Hipotesis Hunting: Periksa proses anak mencurigakan yang dijalankan oleh web server (mis. nginx -> bash).',
          }),
          makeTopic({
            id: 'sec-perdalam-forensics',
            title: 'Digital Forensics & Analisis Malware Dasar',
            description:
              'Menganalisis artefak sistem file, memori, dan perilaku berkas mencurigakan secara aman di sandbox.',
            level: 'Advanced',
            resources: [
              {
                title: 'SANS Digital Forensics Resources',
                url: 'https://www.sans.org/digital-forensics-incident-response/',
                type: 'guide',
              },
            ],
            summary:
              'Analisis forensik menjawab pertanyaan kritis setelah insiden: kapan penyerang masuk, berkas apa yang disentuh, dan bagaimana ia bertahan. Pemeriksaan dilakukan pada salinan bukti (disk image / memory dump) sembari menjaga integritas hash SHA-256.\n\nDalam analisis statis dasar, string, header PE/ELF, dan pemanggilan API diperiksa di mesin terisolasi (sandbox) tanpa menjalankan malware di jaringan nyata.',
            example:
              'sha256sum bukti_disk.img > bukti_disk.sha256  # Menjaga rantai integritas barang bukti.',
          }),
        ],
      },
    ],
  },

  {
    id: 'cloud-devops-docker',
    categoryId: 'cybersecurity-cloud',
    title: 'Cloud & DevOps Engineer',
    summary:
      'Menguasai Git workflow, Linux server, containerisasi Docker, CI/CD otomatis, Kubernetes dasar, dan observabilitas produksi.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'devops-foundations',
        title: 'Fondasi Linux, Git & Jaringan Server',
        topics: [
          makeTopic({
            id: 'devops-git',
            title: 'Git Workflow, Branching & Resolusi Konflik',
            description:
              'Mengelola riwayat kode tim dengan branch terstruktur, pull request, dan rebase/merge yang aman.',
            level: 'Beginner',
            resources: [
              {
                title: 'Pro Git Book',
                url: 'https://git-scm.com/book/en/v2',
                type: 'book',
              },
            ],
            summary:
              'Git adalah tulang punggung kolaborasi perangkat lunak modern. Bekerja langsung di cabang main berisiko menabrak pekerjaan rekan tim; pola feature branch membuat setiap fitur atau perbaikan bug dikerjakan di jalur terpisah lalu digabungkan melalui tinjauan kode (Pull Request).\n\nMemahami cara kerja commit, diff, stash, dan menyelesaikan merge conflict memastikan Anda selalu percaya diri mengembalikan kondisi kode jika terjadi kesalahan.',
            example:
              'git checkout -b feat/login-oauth\ngit add .\ngit commit -m "feat: tambah validasi sesi login"',
          }),
          makeTopic({
            id: 'devops-linux-systemd',
            title: 'Administrasi Linux, Systemd & Reverse Proxy (Nginx)',
            description:
              'Menjalankan aplikasi di latar belakang sebagai service dan meneruskan trafik HTTPS lewat Nginx.',
            level: 'Beginner',
            resources: [
              {
                title: 'Nginx Beginner Guide',
                url: 'https://nginx.org/en/docs/beginners_guide.html',
                type: 'documentation',
              },
            ],
            summary:
              'Menjalankan server web di terminal langsung akan mati begitu Anda menutup SSH. Layanan systemd memastikan aplikasi berjalan otomatis saat komputer menyala dan langsung restart bila terjadi crash.\n\nDi depan aplikasi, Reverse Proxy seperti Nginx atau Caddy menerima permintaan HTTPS di port 443, menangani sertifikat SSL/TLS, lalu meneruskannya ke port internal aplikasi Anda (misalnya localhost:3000).',
            example:
              'location /api/ {\n    proxy_pass http://127.0.0.1:3000;\n    proxy_set_header Host $host;\n}',
          }),
          makeTopic({
            id: 'devops-env-networking',
            title: 'DNS, TLS/SSL (Let’s Encrypt) & Environment Config',
            description:
              'Menghubungkan domain ke server produksi dengan sertifikat HTTPS otomatis dan pemisahan konfigurasi.',
            level: 'Beginner',
            resources: [
              {
                title: 'Let’s Encrypt How It Works',
                url: 'https://letsencrypt.org/how-it-works/',
                type: 'documentation',
              },
            ],
            summary:
              'Aplikasi produksi memisahkan kode (yang sama di mana pun) dari konfigurasi (yang berbeda antara lokal, staging, dan produksi) menggunakan environment variables. Sementara itu, rekor DNS (A, AAAA, CNAME) mengarahkan nama domain manusia ke IP server.\n\nDengan ACME / Let’s Encrypt, sertifikat HTTPS dapat diterbitkan dan diperpanjang otomatis secara gratis sehingga seluruh komunikasi pengguna terenkripsi.',
            example:
              'A record: app.contoh.com -> 203.0.113.10\nNODE_ENV=production PORT=3000',
          }),
          makeTopic({
            id: 'devops-bash-automation',
            title: 'Shell Scripting & Otomasi Tugas Berkala (Cron)',
            description:
              'Menulis skrip Bash yang aman untuk backup database, rotasi log, dan pengecekan kesehatan server.',
            level: 'Beginner',
            resources: [
              {
                title: 'GNU Bash Reference',
                url: 'https://www.gnu.org/software/bash/manual/',
                type: 'documentation',
              },
            ],
            summary:
              'Tugas berulang yang dilakukan manual oleh manusia suatu saat pasti terlupa atau salah ketik. Skrip shell kecil yang diawali #!/usr/bin/env bash serta set -euo pipefail memastikan skrip langsung berhenti bila salah satu perintah gagal.\n\nDigabungkan dengan cron atau systemd timer, pencadangan (backup) dan pembersihan berkas sementara berjalan disiplin setiap malam tanpa campur tangan manual.',
            example:
              '#!/usr/bin/env bash\nset -euo pipefail\necho "Memulai backup $(date -Iseconds)"',
          }),
        ],
      },
      {
        id: 'devops-containers',
        title: 'Containerisasi Docker & CI/CD Pipeline',
        topics: [
          makeTopic({
            id: 'devops-docker-basics',
            title: 'Konsep Container, Dockerfile & Multi-Stage Build',
            description:
              'Membungkus aplikasi dan seluruh dependensinya ke dalam image ringan yang portabel.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Docker Overview & Guides',
                url: 'https://docs.docker.com/get-started/',
                type: 'documentation',
              },
            ],
            summary:
              'Container mengisolasi proses aplikasi beserta pustakanya di atas kernel sistem operasi yang sama—jauh lebih ringan dan cepat dinyalakan dibanding Virtual Machine penuh. Dockerfile adalah resep langkah demi langkah untuk membangun image tersebut.\n\nDengan Multi-Stage Build, alat kompilasi besar hanya dipakai di tahap build, lalu hasil kompilasinya disalin ke image akhir yang super ramping dan lebih aman.',
            example:
              'FROM node:20-alpine AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci\nCOPY . .\nRUN npm run build',
          }),
          makeTopic({
            id: 'devops-docker-compose',
            title: 'Docker Compose, Volume & Jaringan Antar Layanan',
            description:
              'Menjalankan aplikasi web, database PostgreSQL, dan Redis secara bersamaan dengan satu perintah.',
            level: 'Intermediate',
            prerequisites: ['devops-docker-basics'],
            resources: [
              {
                title: 'Docker Compose Docs',
                url: 'https://docs.docker.com/compose/',
                type: 'documentation',
              },
            ],
            summary:
              'Aplikasi nyata jarang berdiri sendiri—ia membutuhkan database, cache, dan worker. Docker Compose mendefinisikan semua layanan tersebut dalam satu berkas compose.yaml sehingga tim baru cukup menjalankan docker compose up untuk menyalakan lingkungan kerja identik.\n\nData database wajib disimpan di Named Volume agar tidak ikut terhapus saat container diperbarui atau dihapus.',
            example:
              'services:\n  db:\n    image: postgres:16-alpine\n    volumes:\n      - pgdata:/var/lib/postgresql/data',
          }),
          makeTopic({
            id: 'devops-cicd-actions',
            title: 'Continuous Integration & Deployment (GitHub Actions)',
            description:
              'Mengotomatiskan test, build Docker image, dan deployment setiap kali kode di-push.',
            level: 'Intermediate',
            resources: [
              {
                title: 'GitHub Actions Quickstart',
                url: 'https://docs.github.com/en/actions/quickstart',
                type: 'documentation',
              },
            ],
            summary:
              'CI/CD mengubah proses rilis dari acara menegangkan di Jumat malam menjadi rutinitas yang membosankan dan terpercaya. Continuous Integration menjalankan pengujian otomatis di lingkungan bersih tiap ada commit.\n\nContinuous Deployment melanjutkan dengan membangun artefak rilis, mendorong image ke registry, lalu memperbarui server produksi dengan zero-downtime atau rollback cepat jika health check gagal.',
            example:
              'on: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: npm ci && npm test',
          }),
          makeTopic({
            id: 'devops-observability',
            title: 'Observabilitas: Metrics, Logs & Health Checks',
            description:
              'Memantau CPU, latensi HTTP, tingkat error, dan ketersediaan layanan secara real-time.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Prometheus Introduction',
                url: 'https://prometheus.io/docs/introduction/overview/',
                type: 'documentation',
              },
            ],
            summary:
              'Anda tidak bisa memperbaiki apa yang tidak terlihat. Observabilitas berdiri di atas tiga pilar: Logs (catatan kejadian per permintaan dalam format JSON terstruktur), Metrics (angka agregat seperti latensi p95 dan rasio error 5xx), dan Traces (melacak satu permintaan melintasi beberapa layanan).\n\nEndpoint /health memungkinkan load balancer mengetahui apakah aplikasi siap menerima trafik atau perlu diganti container sehat baru.',
            example:
              'app.get("/health", (req, res) => res.status(200).json({ status: "ok" }));',
          }),
        ],
      },
      {
        id: 'devops-scale',
        title: 'Orkestrasi, Infrastructure as Code & Cloud Architecture',
        topics: [
          makeTopic({
            id: 'devops-iac-terraform',
            title: 'Infrastructure as Code (Terraform / OpenTofu)',
            description:
              'Mendefinisikan server, jaringan, dan database sebagai kode yang dapat ditinjau dan diulang.',
            level: 'Advanced',
            resources: [
              {
                title: 'Terraform Introduction',
                url: 'https://developer.hashicorp.com/terraform/intro',
                type: 'documentation',
              },
            ],
            summary:
              'Mengklik puluhan menu di dashboard cloud secara manual rawan salah dan mustahil direplikasi persis untuk lingkungan staging. Infrastructure as Code (IaC) mendeskripsikan bentuk akhir infrastruktur dalam berkas konfigurasi deklaratif.\n\nPerintah plan memperlihatkan perubahan apa saja yang akan dibuat atau dihapus sebelum dieksekusi, sehingga seluruh riwayat infrastruktur tercatat di Git layaknya kode aplikasi.',
            example:
              'resource "aws_s3_bucket" "assets" {\n  bucket = "trove-static-assets-prod"\n}',
          }),
          makeTopic({
            id: 'devops-k8s-basics',
            title: 'Arsitektur Kubernetes: Pod, Deployment, Service & Ingress',
            description:
              'Mengatur penskalaan otomatis dan pemulihan mandiri container di banyak node server.',
            level: 'Advanced',
            resources: [
              {
                title: 'Kubernetes Concepts',
                url: 'https://kubernetes.io/docs/concepts/',
                type: 'documentation',
              },
            ],
            summary:
              'Jika satu server penuh atau mati, Docker biasa di satu mesin akan ikut tumbang. Kubernetes mengelola klaster berisi banyak mesin dan menjaga agar jumlah replika aplikasi (Deployment) selalu sesuai target.\n\nService memberi alamat jaringan internal yang stabil meski alamat IP Pod terus berganti, sementara Ingress mengatur pengarah rute domain eksternal masuk ke klaster.',
            example:
              'spec:\n  replicas: 3  # Kubernetes otomatis menjaga 3 salinan Pod tetap hidup',
          }),
          makeTopic({
            id: 'devops-loadbalance-cdn',
            title: 'Load Balancing, Caching & CDN Global',
            description:
              'Membagi beban trafik tinggi dan menyajikan aset statis dekat dengan lokasi pengguna.',
            level: 'Advanced',
            resources: [
              {
                title: 'Cloudflare What is a CDN',
                url: 'https://www.cloudflare.com/learning/cdn/what-is-a-cdn/',
                type: 'guide',
              },
            ],
            summary:
              'Satu server aplikasi punya batas kapasitas koneksi. Load balancer menyebarkan permintaan pengguna ke beberapa server sehat secara merata (round-robin atau least-connections).\n\nDengan menempatkan CDN (Content Delivery Network) dan cache HTTP di tepi jaringan, gambar, CSS, dan bundle JS dilayani dari server terdekat dengan pengguna sehingga beban server asal turun drastis.',
            example:
              'Cache-Control: public, max-age=31536000, immutable  # Untuk file aset ber-hash unik',
          }),
          makeTopic({
            id: 'devops-backup-dr',
            title: 'Strategi Backup, RPO/RTO & Disaster Recovery',
            description:
              'Merancang sistem tahan gangguan dengan target kehilangan data dan waktu pemulihan yang terukur.',
            level: 'Advanced',
            resources: [
              {
                title: 'AWS Well-Architected Reliability Pillar',
                url: 'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html',
                type: 'guide',
              },
            ],
            summary:
              'Backup yang tidak pernah diuji pemulihannya (restore drill) sama saja dengan tidak punya backup. Dua metrik utama keandalan adalah RPO (seberapa banyak data terbaru yang masih boleh hilang saat bencana) dan RTO (seberapa cepat layanan harus kembali online).\n\nAturan klasik 3-2-1 menganjurkan menyimpan 3 salinan data pada 2 media berbeda dengan minimal 1 salinan berada di lokasi/wilayah geografis terpisah.',
            example:
              'Contoh target: RPO <= 15 menit (point-in-time recovery DB), RTO <= 30 menit.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman tingkat lanjut bagi Cloud & DevOps Engineer: GitOps, SRE Error Budgets, Chaos Engineering, dan FinOps.',
        topics: [
          makeTopic({
            id: 'devops-perdalam-gitops',
            title: 'GitOps dengan ArgoCD / Flux & Immutable Infrastructure',
            description:
              'Menjadikan Git sebagai satu-satunya sumber kebenaran kondisi klaster produksi.',
            level: 'Advanced',
            resources: [
              {
                title: 'OpenGitOps Principles',
                url: 'https://opengitops.dev/',
                type: 'reference',
              },
            ],
            summary:
              'Dalam GitOps, tidak ada insinyur yang menjalankan perintah kubectl apply manual ke produksi. Agen di dalam klaster (seperti ArgoCD) terus membandingkan kondisi nyata klaster dengan definisi YAML di repositori Git dan otomatis menyelaraskannya bila terjadi penyimpangan.\n\nHasilnya adalah jejak audit penuh atas siapa mengubah apa, serta kemampuan rollback seluruh lingkungan cukup dengan perintah git revert.',
            example:
              'Alur GitOps: Update tag image di repo config -> PR disetujui -> ArgoCD sinkronisasi otomatis ke klaster.',
          }),
          makeTopic({
            id: 'devops-perdalam-sre',
            title: 'Site Reliability Engineering: SLI, SLO & Error Budget',
            description:
              'Menyeimbangkan kecepatan rilis fitur baru dengan keandalan sistem berbasis data.',
            level: 'Advanced',
            resources: [
              {
                title: 'Google SRE Book Online',
                url: 'https://sre.google/sre-book/table-of-contents/',
                type: 'book',
              },
            ],
            summary:
              'Mengejar ketersediaan 100% hampir mustahil dan justru membekukan inovasi karena tim takut merilis perubahan. SRE memperkenalkan SLO (target keandalan realistis, misal 99,9% permintaan sukses) dan Error Budget (jatah gangguan 0,1% per bulan).\n\nSelama Error Budget masih tersedia, tim bebas meluncurkan fitur baru cepat-cepat; jika jatah habis karena gangguan, rilis fitur ditahan sementara untuk fokus memperbaiki stabilitas.',
            example:
              'SLO 99.9% dalam 30 hari = jatah downtime maksimal ~43 menit per bulan.',
          }),
          makeTopic({
            id: 'devops-perdalam-finops',
            title: 'Cloud FinOps & Optimasi Biaya Infrastruktur',
            description:
              'Mengendalikan tagihan cloud lewat right-sizing, autoscaling, dan pemilihan tier komputasi.',
            level: 'Advanced',
            resources: [
              {
                title: 'FinOps Foundation Framework',
                url: 'https://www.finops.org/framework/',
                type: 'reference',
              },
            ],
            summary:
              'Server yang menyala besar sepanjang waktu padahal hanya sibuk 4 jam sehari adalah pemborosan besar. FinOps menghubungkan metrik teknis ke biaya per transaksi atau per pengguna aktif.\n\nStrategi utama mencakup penghapusan volume yatim, penjadwalan mati-otomatis lingkungan dev di malam hari, pemanfaatan spot/reserved instances, dan caching agresif untuk memangkas biaya bandwidth egress.',
            example:
              'Autoscaling: 2 node saat jam sepi malam -> otomatis naik ke 8 node saat puncak trafik siang.',
          }),
          makeTopic({
            id: 'devops-perdalam-chaos',
            title: 'Chaos Engineering & Game Day Reliability Drills',
            description:
              'Menguji ketahanan sistem terhadap kegagalan nyata secara terkendali sebelum insiden tak terduga terjadi.',
            level: 'Advanced',
            resources: [
              {
                title: 'Principles of Chaos Engineering',
                url: 'https://principlesofchaos.org/',
                type: 'reference',
              },
            ],
            summary:
              'Banyak arsitektur cadangan gagal bekerja persis di hari bencana karena mekanisme failover-nya belum pernah dicoba sungguhan. Chaos Engineering secara terencana menyuntikkan gangguan kecil—seperti mematikan satu replika database atau menambah latensi jaringan 300ms—di lingkungan uji.\n\nDari eksperimen ini, tim memverifikasi apakah circuit breaker, timeout, dan alarm benar-benar berfungsi sesuai rancangan.',
            example:
              'Eksperimen Game Day: Matikan 1 node worker -> pastikan antrean tugas otomatis diambil node lain dalam < 10 detik.',
          }),
        ],
      },
    ],
  },

  {
    id: 'mobile-app-developer',
    categoryId: 'programming-technology',
    title: 'Mobile App Developer (Flutter & React Native)',
    summary:
      'Membangun aplikasi iOS & Android lintas platform dengan UI responsif, navigasi, penyimpanan lokal, API integration, hingga rilis Play Store & App Store.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'mob-foundations',
        title: 'Fondasi UI Mobile & Layout Responsif',
        topics: [
          makeTopic({
            id: 'mob-platform-basics',
            title: 'Ekosistem Mobile, Siklus Hidup Aplikasi & Safe Area',
            description:
              'Memahami perbedaan layar Android/iOS, notch/status bar, dan lifecycle saat aplikasi di-minimize.',
            level: 'Beginner',
            resources: [
              {
                title: 'Flutter Learn Documentation',
                url: 'https://docs.flutter.dev/get-started/learn-more',
                type: 'documentation',
              },
            ],
            summary:
              'Berbeda dengan halaman web desktop, aplikasi seluler berjalan di layar bervariasi dengan poni (notch), navigasi gestur bawah, dan gangguan telepon masuk. Menggunakan pembungkus SafeArea memastikan tombol penting tidak tertutup bilah status sistem.\n\nMemahami lifecycle (aktif, latar belakang/paused, dihentikan) penting agar pemutaran audio berhenti sopan atau draft formulir otomatis tersimpan saat pengguna berpindah aplikasi.',
            example:
              '// Selalu bungkus konten utama dengan SafeArea agar tidak menabrak status bar atau poni layar.',
          }),
          makeTopic({
            id: 'mob-layout-widgets',
            title: 'Komposisi Widget / Komponen: Row, Column, Flex & Scroll',
            description:
              'Menyusun tata letak adaptif yang tidak overflow di layar ponsel kecil maupun tablet.',
            level: 'Beginner',
            resources: [
              {
                title: 'React Native Core Components',
                url: 'https://reactnative.dev/docs/components-and-apis',
                type: 'documentation',
              },
            ],
            summary:
              'Kesalahan klasik aplikasi mobile pemula adalah memakai ukuran piksel tinggi tetap yang langsung menyebabkan error "RenderFlex overflowed" di ponsel berlayar sempit. Tata letak mobile modern bertumpu pada Flexbox/Column/Row yang fleksibel ditambah Expanded/flex: 1.\n\nUntuk daftar panjang berisi ratusan kartu, selalu gunakan ListView.builder atau FlatList agar hanya item yang tampak di layar yang dirender di memori.',
            example:
              '// Gunakan FlatList (React Native) atau ListView.builder (Flutter) untuk daftar panjang.',
          }),
          makeTopic({
            id: 'mob-state-events',
            title: 'Interaksi Sentuh, Formulir & State Lokal',
            description:
              'Mengelola input teks, validasi formulir, feedback tombol, dan pembaruan state layar.',
            level: 'Beginner',
            resources: [
              {
                title: 'Flutter Interactivity Guide',
                url: 'https://docs.flutter.dev/ui/interactivity',
                type: 'documentation',
              },
            ],
            summary:
              'Aplikasi mobile menuntut umpan balik sentuhan yang instan. Tombol wajib memiliki area sentuh minimal 44-48dp agar mudah ditekan ibu jari, disertai indikator visual saat ditekan.\n\nMengelola state lokal untuk mengendalikan teks input, status loading tombol kirim, dan pesan validasi harus memisahkan tampilan (UI) dari aturan validasi agar kode mudah diuji.',
            example:
              'Pastikan ukuran target sentuh tombol minimal 48x48 dp sesuai pedoman aksesibilitas Material & Apple HIG.',
          }),
          makeTopic({
            id: 'mob-navigation',
            title: 'Navigasi: Stack, Bottom Tabs & Deep Linking',
            description:
              'Mengatur perpindahan antar layar dengan tombol back Android yang konsisten dan tab bawah.',
            level: 'Beginner',
            resources: [
              {
                title: 'React Navigation Docs',
                url: 'https://reactnavigation.org/docs/getting-started/',
                type: 'documentation',
              },
            ],
            summary:
              'Pola navigasi inti di hampir seluruh aplikasi mobile adalah kombinasi Bottom Tab Bar (untuk 3–5 menu utama yang sering diakses) dan Stack Navigation (menumpuk halaman detail di atas daftar sehingga tombol Back kembali tepat ke posisi gulir sebelumnya).\n\nDeep Linking memungkinkan tautan web seperti myapp://produk/42 langsung membuka layar produk tertentu di dalam aplikasi.',
            example:
              'Tab Beranda -> Stack Detail Produk -> Stack Keranjang (Back kembali berurutan).',
          }),
        ],
      },
      {
        id: 'mob-data-api',
        title: 'Integrasi API, Storage Lokal & Fitur Perangkat',
        topics: [
          makeTopic({
            id: 'mob-networking',
            title: 'Konsumsi REST API, Pagination & Penanganan Offline',
            description:
              'Mengambil data JSON dengan efisien, pull-to-refresh, infinite scroll, dan retry saat sinyal lemah.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Flutter Networking Cookbook',
                url: 'https://docs.flutter.dev/cookbook/networking/fetch-data',
                type: 'documentation',
              },
            ],
            summary:
              'Pengguna mobile sering berada di jaringan seluler yang tidak stabil atau berpindah dari Wi-Fi ke 4G. Setiap permintaan API wajib memiliki timeout yang jelas, tombol "Coba Lagi", dan penanganan status kosong (empty state).\n\nMenggunakan pagination (memuat 20 item per halaman saat digulir ke bawah) menjaga kuota internet pengguna hemat dan layar tetap responsif.',
            example:
              'GET /api/articles?page=1&limit=20  -> muat halaman berikutnya saat scroll mendekati bawah.',
          }),
          makeTopic({
            id: 'mob-local-storage',
            title: 'Penyimpanan Lokal: Key-Value, Secure Storage & SQLite',
            description:
              'Menyimpan preferensi tema, token login terenkripsi, dan cache data agar aplikasi tetap cepat.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Flutter Persistence Guide',
                url: 'https://docs.flutter.dev/cookbook/persistence',
                type: 'documentation',
              },
            ],
            summary:
              'Tidak semua data boleh disimpan di tempat yang sama. Preferensi ringan seperti tema gelap cocok di SharedPreferences/AsyncStorage, sedangkan token autentikasi WAJIB disimpan di Keychain (iOS) / Keystore (Android) melalui Secure Storage.\n\nUntuk data relasional kompleks yang harus tetap bisa dicari tanpa internet (offline-first), gunakan SQLite.',
            example:
              'Tema UI -> SharedPreferences\nAuth Refresh Token -> SecureStorage (terenkripsi hardware)\nCatatan/Katalog -> SQLite',
          }),
          makeTopic({
            id: 'mob-state-mgmt',
            title: 'State Management Lintas Layar (Riverpod / Zustand)',
            description:
              'Berbagi data keranjang, profil pengguna, dan status filter ke banyak layar tanpa spaghetti code.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Flutter State Management Options',
                url: 'https://docs.flutter.dev/data-and-backend/state-mgmt/options',
                type: 'documentation',
              },
            ],
            summary:
              'Mengoper data lewat parameter konstruktor menembus 5 lapis widget (prop drilling) cepat membuat kode rapuh. State management terstruktur menyimpan state bersama di satu pengelola pusat sehingga layar yang membutuhkan otomatis diperbarui saat data berubah.\n\nKuncinya adalah hanya me-rebuild widget kecil yang benar-benar berubah, bukan menggambar ulang seluruh halaman.',
            example:
              'State Keranjang di store -> Badge Tab Bar & Layar Checkout otomatis sinkron saat 1 barang ditambah.',
          }),
          makeTopic({
            id: 'mob-permissions-native',
            title: 'Izin Perangkat (Kamera, Lokasi, Notifikasi) Secara Etis',
            description:
              'Meminta izin runtime hanya saat fitur dibutuhkan disertai penjelasan manfaat bagi pengguna.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Android App Permissions Best Practices',
                url: 'https://developer.android.com/training/permissions/requesting',
                type: 'documentation',
              },
            ],
            summary:
              'Memborbardir pengguna dengan 5 pop-up izin kamera, lokasi, dan kontak tepat saat aplikasi baru pertama dibuka hampir selalu berakhir ditolak. Praktik terbaik adalah "just-in-time permission": minta izin kamera tepat saat pengguna menekan tombol pindai QR.\n\nSelalu tangani kasus ketika pengguna memilih "Tolak Permanen" dengan mengarahkan ramah ke halaman Pengaturan Aplikasi.',
            example:
              'Jika izin ditolak -> tampilkan penjelasan manfaat & tombol "Buka Pengaturan".',
          }),
        ],
      },
      {
        id: 'mob-production',
        title: 'Animasi, Optimasi Performa & Rilis ke Store',
        topics: [
          makeTopic({
            id: 'mob-perf-60fps',
            title: 'Menjaga Frame Rate 60/120fps & Optimasi Gambar',
            description:
              'Menghindari jank/patah-patah dengan memindahkan komputasi berat dari UI thread dan caching gambar.',
            level: 'Advanced',
            resources: [
              {
                title: 'Flutter Performance Best Practices',
                url: 'https://docs.flutter.dev/perf/best-practices',
                type: 'documentation',
              },
            ],
            summary:
              'Untuk mencapai animasi mulus 60fps, setiap bingkai gambar harus selesai dihitung di bawah 16 milidetik. Memuat foto resolusi 4000px ke kartu thumbnail 100px atau memproses JSON raksasa di thread utama langsung membuat layar macet.\n\nGunakan pemrosesan paralel (Isolate / background worker) untuk tugas berat serta cache gambar disk agar gulir galeri tetap mulus.',
            example:
              'Gunakan decode/resize gambar sesuai ukuran tampil agar hemat RAM di perangkat kelas menengah.',
          }),
          makeTopic({
            id: 'mob-animations',
            title: 'Animasi Halus, Hero Transition & Gestur Swipe',
            description:
              'Memberi nuansa alami melalui transisi elemen bersama dan animasi berbasis fisika.',
            level: 'Advanced',
            resources: [
              {
                title: 'Flutter Animations Overview',
                url: 'https://docs.flutter.dev/ui/animations',
                type: 'documentation',
              },
            ],
            summary:
              'Animasi yang baik bukan sekadar hiasan—ia memberi konteks arah perubahan tata letak. Transisi Hero menerbangkan gambar sampul kartu ke header halaman detail sehingga mata pengguna tidak kehilangan fokus.\n\nAnimasi sebaiknya menggerakkan properti transformasi dan opasitas agar dapat dikerjakan langsung oleh GPU tanpa menghitung ulang tata letak setiap frame.',
            example:
              'Durasi micro-interaction ideal: 150ms - 250ms dengan kurva easeOut.',
          }),
          makeTopic({
            id: 'mob-testing-ci',
            title: 'Widget Test, Integration Test & Fastlane Automation',
            description:
              'Menguji alur login dan checkout secara otomatis sebelum membangun APK/AAB/IPA.',
            level: 'Advanced',
            resources: [
              {
                title: 'Flutter Testing Overview',
                url: 'https://docs.flutter.dev/testing/overview',
                type: 'documentation',
              },
            ],
            summary:
              'Menguji manual di 10 jenis HP berbeda setiap kali rilis memakan waktu berjam-jam. Menggabungkan unit test untuk logika bisnis dan widget/integration test untuk alur kritis menangkap regresi UI sejak dini.\n\nAlat seperti Fastlane dan EAS Build mengotomatiskan penandatanganan sertifikat rilis dan unggahan berkala ke jalur beta Play Console dan TestFlight.',
            example:
              'Alur rilis aman: Test Pass -> Build Release Signed AAB/IPA -> Internal Testing Track -> Staged Rollout.',
          }),
          makeTopic({
            id: 'mob-store-release',
            title: 'App Signing, Privacy Policy & Review Play Store / App Store',
            description:
              'Menyiapkan keystore, kepatuhan privasi data, dan strategi rilis bertahap (staged rollout).',
            level: 'Advanced',
            resources: [
              {
                title: 'Google Play App Launch Checklist',
                url: 'https://developer.android.com/distribute/best-practices/launch/launch-checklist',
                type: 'guide',
              },
            ],
            summary:
              'Merilis aplikasi ke toko resmi memiliki aturan ketat: kunci penandatanganan (upload keystore) harus dicadangkan aman karena jika hilang aplikasi tidak bisa diperbarui selamanya.\n\nSelalu nyatakan secara jujur data apa yang dikumpulkan aplikasi di bagian Data Safety / App Privacy dan luncurkan pembaruan awal ke 5–10% pengguna (staged rollout) untuk memantau crash rate sebelum dibuka ke 100% pengguna.',
            example:
              'Staged rollout: 10% hari ke-1 -> pantau Crashlytics -> 50% -> 100%.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman arsitektur aplikasi mobile kelas produksi: Offline-First Sync, Native Bridging, Keamanan Mobile, dan Crash Telemetry.',
        topics: [
          makeTopic({
            id: 'mob-perdalam-offline-sync',
            title: 'Arsitektur Offline-First & Sinkronisasi Konflik',
            description:
              'Memungkinkan pengguna bekerja penuh tanpa internet lalu menyelaraskan perubahan secara aman saat online.',
            level: 'Advanced',
            resources: [
              {
                title: 'Android Guide to Offline-First Architecture',
                url: 'https://developer.android.com/topic/architecture/data-layer/offline-first',
                type: 'guide',
              },
            ],
            summary:
              'Di banyak wilayah atau kondisi perjalanan, koneksi internet sering terputus. Pola Offline-First menjadikan database lokal (SQLite/Drift/WatermelonDB) sebagai sumber utama tampilan UI, sementara antrean sinkronisasi di latar belakang mengirim perubahan ke server begitu sinyal kembali.\n\nTantangan utamanya adalah resolusi konflik ketika dua perangkat mengubah catatan yang sama secara luring, yang diselesaikan memakai timestamp versi atau operasi idempoten.',
            example:
              'UI baca/tulis -> Local DB (langsung tampil) <-> Sync Worker (antrean dengan retry eksponensial) <-> API.',
          }),
          makeTopic({
            id: 'mob-perdalam-native-bridge',
            title: 'Native Modules: Platform Channels, Swift & Kotlin Interop',
            description:
              'Mengakses API sistem terbaru atau SDK perangkat keras yang belum tersedia di pustaka lintas platform.',
            level: 'Advanced',
            resources: [
              {
                title: 'Flutter Platform Channels',
                url: 'https://docs.flutter.dev/platform-integration/platform-channels',
                type: 'documentation',
              },
            ],
            summary:
              'Framework lintas platform tidak selalu langsung membungkus fitur OS terbaru seperti Live Activities iOS, sensor NFC khusus, atau SDK pembaca kartu Bluetooth. Dengan Platform Channel / Native Module, aplikasi dapat memanggil kode Kotlin (Android) dan Swift (iOS) secara langsung.\n\nPemahaman dasar arsitektur native ini membedakan pengembang pemula dengan mobile engineer senior yang tidak buntu saat menghadapi kebutuhan perangkat keras.',
            example:
              'Dart/JS -> MethodChannel("com.app/battery") -> Kotlin BatteryManager / Swift UIDevice.',
          }),
          makeTopic({
            id: 'mob-perdalam-security',
            title: 'Keamanan Mobile: Obfuscation, SSL Pinning & Biometrik',
            description:
              'Melindungi aplikasi dari dekompilasi mudah, penyadapan Man-in-the-Middle, dan akses tidak sah.',
            level: 'Advanced',
            resources: [
              {
                title: 'OWASP Mobile Application Security (MASVS)',
                url: 'https://mas.owasp.org/MASVS/',
                type: 'reference',
              },
            ],
            summary:
              'Berkas APK atau IPA berada di perangkat pengguna dan dapat dibongkar dengan alat decompiler. Oleh karena itu, jangan pernah menanamkan secret API key rahasia admin di dalam kode klien—gunakan proxy backend.\n\nUntuk aplikasi finansial, aktifkan kode obfuscation (R8/ProGuard), autentikasi biometrik berbasis kunci kriptografi perangkat, dan verifikasi sertifikat TLS yang ketat.',
            example:
              'Aturan Emas: Apa pun yang dikirim di dalam APK/IPA harus dianggap dapat dibaca oleh penyerang.',
          }),
          makeTopic({
            id: 'mob-perdalam-telemetry',
            title: 'Crash Reporting, Remote Config & Feature Flags',
            description:
              'Mematikan fitur bermasalah secara instan tanpa menunggu ulasan ulang Play Store / App Store.',
            level: 'Advanced',
            resources: [
              {
                title: 'Firebase Crashlytics & Remote Config Docs',
                url: 'https://firebase.google.com/docs/crashlytics',
                type: 'documentation',
              },
            ],
            summary:
              'Berbeda dengan web di mana perbaikan bug bisa tayang dalam 2 menit, pembaruan aplikasi mobile harus melewati peninjauan Store dan menunggu pengguna menekan tombol Update. Dengan Feature Flags (Remote Config), Anda dapat menyembunyikan fitur baru yang ternyata memicu crash hanya dalam hitungan detik dari server.\n\nDigabungkan dengan stack-trace crash reporting terdeobfuscate, bug langka di tipe HP tertentu bisa langsung ditemukan dan ditambal.',
            example:
              'if (remoteConfig.getBool("enable_checkout_v2")) { bukaV2(); } else { bukaV1Aman(); }',
          }),
        ],
      },
    ],
  },

  {
    id: 'data-analytics-sql',
    categoryId: 'ai-data-science',
    title: 'Data Analyst & SQL Mastery',
    summary:
      'Menguasai SQL dari dasar hingga window functions, pembersihan data, perancangan metrik bisnis, dan dashboard storytelling.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'da-sql-basics',
        title: 'Fondasi SQL & Berpikir dengan Data',
        topics: [
          makeTopic({
            id: 'da-select-where',
            title: 'SELECT, WHERE, ORDER BY & Logika Filtering SQL',
            description:
              'Mengambil data spesifik dari tabel relasional, menyaring kondisi gabungan, dan mengurutkan hasil.',
            level: 'Beginner',
            resources: [
              {
                title: 'PostgreSQL Tutorial — SELECT',
                url: 'https://www.postgresql.org/docs/current/tutorial-select.html',
                type: 'documentation',
              },
            ],
            summary:
              'SQL (Structured Query Language) adalah bahasa universal analis data di hampir seluruh perusahaan teknologi. Perintah SELECT menentukan kolom apa yang diambil, FROM menunjuk tabel sumber, WHERE menyaring baris berdasarkan syarat logis (AND, OR, IN, BETWEEN), dan ORDER BY + LIMIT mengambil peringkat teratas.\n\nBerhati-hatilah dengan nilai NULL (kosong): NULL tidak sama dengan nol atau string kosong, sehingga harus dicek memakai IS NULL, bukan = NULL.',
            example:
              'SELECT nama_produk, harga\nFROM produk\nWHERE kategori = \'Elektronik\' AND stok > 0\nORDER BY harga DESC\nLIMIT 10;',
          }),
          makeTopic({
            id: 'da-agg-groupby',
            title: 'Agregasi (COUNT, SUM, AVG), GROUP BY & HAVING',
            description:
              'Meringkas jutaan baris transaksi menjadi laporan penjualan per kategori, kota, atau bulan.',
            level: 'Beginner',
            prerequisites: ['da-select-where'],
            resources: [
              {
                title: 'PostgreSQL Aggregate Functions',
                url: 'https://www.postgresql.org/docs/current/tutorial-agg.html',
                type: 'documentation',
              },
            ],
            summary:
              'Data mentah berupa jutaan baris transaksi hampir tidak berguna sebelum diringkas. GROUP BY mengelompokkan baris berdasarkan kolom tertentu (misal per kota), lalu menghitung ringkasan memakai COUNT, SUM, AVG, MIN, dan MAX.\n\nPerbedaan penting yang wajib dipahami: WHERE menyaring baris mentah SEBELUM dikelompokkan, sedangkan HAVING menyaring hasil kelompok SETELAH dihitung agregasinya.',
            example:
              'SELECT kota, COUNT(*) AS jml_order, SUM(total) AS omzet\nFROM pesanan\nGROUP BY kota\nHAVING SUM(total) > 10000000;',
          }),
          makeTopic({
            id: 'da-joins',
            title: 'Relasi Tabel: INNER JOIN, LEFT JOIN & Anti-Join',
            description:
              'Menggabungkan tabel pelanggan, pesanan, dan produk tanpa menggandakan angka omzet secara tidak sengaja.',
            level: 'Beginner',
            prerequisites: ['da-agg-groupby'],
            resources: [
              {
                title: 'SQL Joins Explained (PostgreSQL)',
                url: 'https://www.postgresql.org/docs/current/tutorial-join.html',
                type: 'documentation',
              },
            ],
            summary:
              'Database bisnis memecah data ke tabel terpisah agar rapi: tabel users, orders, dan order_items. INNER JOIN hanya menampilkan baris yang cocok di kedua tabel, sementara LEFT JOIN mempertahankan seluruh baris tabel kiri meskipun belum punya pasangan (misalnya pengguna yang sudah daftar tapi belum pernah berbelanja).\n\nSelalu periksa kardinalitas relasi (1-ke-banyak) agar penggabungan tidak membuat nilai penjumlahan terduplikasi.',
            example:
              'SELECT u.nama, COUNT(o.id) AS total_transaksi\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nGROUP BY u.id, u.nama;',
          }),
          makeTopic({
            id: 'da-spreadsheet-clean',
            title: 'Pembersihan Data, Tipe Tanggal & Validasi Kualitas',
            description:
              'Menangani duplikat, zona waktu, format mata uang, dan anomali pencatatan sebelum analisis.',
            level: 'Beginner',
            resources: [
              {
                title: 'Mode SQL Data Cleaning',
                url: 'https://mode.com/sql-tutorial/sql-data-cleaning/',
                type: 'tutorial',
              },
            ],
            summary:
              'Prinsip "Garbage In, Garbage Out" berlaku mutlak di analitik: grafik secantik apa pun menjadi menyesatkan jika sumber datanya kotor. Sebelum menghitung angka KPI, analis wajib memeriksa apakah ada ID transaksi ganda, nilai negatif tidak masuk akal, atau pencampuran zona waktu UTC dan WIB.\n\nFungsi SQL seperti COALESCE, TRIM, LOWER, dan DATE_TRUNC menjadi senjata harian untuk menstandarkan kolom berantakan.',
            example:
              'SELECT DATE_TRUNC(\'month\', created_at AT TIME ZONE \'Asia/Jakarta\') AS bulan,\n       COALESCE(kategori, \'Tanpa Kategori\') AS kategori_bersih\nFROM transaksi;',
          }),
        ],
      },
      {
        id: 'da-intermediate',
        title: 'SQL Lanjutan (CTE & Window Functions) + Visualisasi',
        topics: [
          makeTopic({
            id: 'da-cte',
            title: 'Common Table Expressions (WITH / CTE) untuk Query Rapi',
            description:
              'Memecah query analisis panjang menjadi langkah-langkah logis yang mudah dibaca dan diaudit.',
            level: 'Intermediate',
            resources: [
              {
                title: 'PostgreSQL WITH Queries (CTE)',
                url: 'https://www.postgresql.org/docs/current/queries-with.html',
                type: 'documentation',
              },
            ],
            summary:
              'Menulis subquery bertingkat-tingkat di dalam tanda kurung sangat sulit dibaca dan rawan kesalahan logika. Common Table Expressions (CTE) memakai kata kunci WITH untuk memberi nama pada hasil sementara di bagian atas query.\n\nDengan CTE, alur analisis terbaca berurutan dari atas ke bawah—langkah 1 membersihkan data, langkah 2 menghitung ringkasan per pengguna, langkah 3 menggabungkan ke laporan akhir.',
            example:
              'WITH order_bulanan AS (\n  SELECT user_id, SUM(total) AS belanja\n  FROM orders\n  GROUP BY user_id\n)\nSELECT AVG(belanja) AS rata_belanja_pelanggan FROM order_bulanan;',
          }),
          makeTopic({
            id: 'da-window-functions',
            title: 'Window Functions: ROW_NUMBER, RANK, LAG & Running Total',
            description:
              'Menghitung peringkat per kategori, pertumbuhan bulan ke bulan, dan total kumulatif tanpa menghilangkan detail baris.',
            level: 'Intermediate',
            prerequisites: ['da-cte'],
            resources: [
              {
                title: 'PostgreSQL Window Functions',
                url: 'https://www.postgresql.org/docs/current/tutorial-window.html',
                type: 'documentation',
              },
            ],
            summary:
              'Berbeda dengan GROUP BY yang memadatkan banyak baris menjadi satu baris ringkasan, Window Function (OVER (PARTITION BY ... ORDER BY ...)) melakukan perhitungan lintas baris sambil tetap mempertahankan setiap baris aslinya.\n\nIni adalah keterampilan pembeda utama Data Analyst: mengambil 3 produk terlaris di SETIAP kategori dengan ROW_NUMBER(), membandingkan omzet hari ini dengan kemarin memakai LAG(), atau menghitung akumulasi pendapatan sepanjang tahun.',
            example:
              'SELECT tanggal, omzet,\n       SUM(omzet) OVER (ORDER BY tanggal) AS akumulasi_omzet,\n       LAG(omzet) OVER (ORDER BY tanggal) AS omzet_kemarin\nFROM penjualan_harian;',
          }),
          makeTopic({
            id: 'da-metrics-kpi',
            title: 'Merancang Metrik Bisnis: Funnel, Retensi Cohort & Churn',
            description:
              'Mengubah pertanyaan manajemen yang kabur menjadi definisi metrik terukur dan adil.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Amplitude Product Analytics Guide',
                url: 'https://amplitude.com/blog/cohort-analysis',
                type: 'guide',
              },
            ],
            summary:
              'Angka total pendaftar yang terus naik bisa menutupi masalah besar jika 95% pengguna baru berhenti memakai aplikasi di minggu kedua. Analisis Funnel melacak konversi langkah demi langkah (Kunjung -> Daftar -> Beli), sedangkan Cohort Retention mengelompokkan pengguna berdasarkan minggu bergabung untuk melihat daya tahan jangka panjang.\n\nSetiap metrik wajib memiliki definisi tunggal yang disepakati seluruh tim agar tidak ada dua divisi melaporkan angka berbeda.',
            example:
              'Retensi Hari ke-7 = (Pengguna Cohort Jan yang masih aktif di hari ke-7) / (Total Cohort Jan) x 100%',
          }),
          makeTopic({
            id: 'da-storytelling',
            title: 'Visualisasi Data & Data Storytelling untuk Pengambil Keputusan',
            description:
              'Memilih jenis grafik tepat (Line, Bar, Scatter) dan menyajikan rekomendasi aksi, bukan sekadar kumpulan angka.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Storytelling with Data Guides',
                url: 'https://www.storytellingwithdata.com/blog',
                type: 'guide',
              },
            ],
            summary:
              'Grafik pie dengan 12 irisan warna-warni atau sumbu Y yang dipotong secara curang menghambat pemahaman. Pilih Line Chart untuk tren waktu, Bar Chart horizontal untuk membandingkan peringkat kategori, dan hilangkan dekorasi tak perlu (chartjunk).\n\nLaporan analis terbaik selalu mengikuti struktur: Apa yang terjadi -> Mengapa itu terjadi (akar masalah) -> Apa rekomendasi langkah konkretnya.',
            example:
              'Judul grafik yang kuat: "Konversi checkout mobile turun 18% sejak rilis form alamat baru (12 Mei)".',
          }),
        ],
      },
      {
        id: 'da-advanced',
        title: 'Eksperimen A/B Testing, Python Analytics & Optimasi Query',
        topics: [
          makeTopic({
            id: 'da-ab-testing',
            title: 'A/B Testing & Uji Signifikansi Statistik',
            description:
              'Membuktikan secara ilmiah apakah desain tombol atau harga baru benar-benar lebih efektif, bukan kebetulan.',
            level: 'Advanced',
            resources: [
              {
                title: 'Evan Miller A/B Testing Tools & Guides',
                url: 'https://www.evanmiller.org/ab-testing/',
                type: 'guide',
              },
            ],
            summary:
              'Jika grup A mendapat konversi 5,2% dan grup B 5,5%, apakah B pasti lebih baik atau sekadar fluktuasi acak? A/B testing membagi pengguna secara acak menjadi kontrol dan perlakuan, lalu menghitung ukuran sampel minimum sebelum tes dimulai.\n\nHindari "peeking" (menghentikan tes terlalu cepat saat baru melihat hasil sementara unggul) karena itu melambungkan peluang kesimpulan palsu.',
            example:
              'Tentukan metrik utama, MDE (selisih minimum berarti), dan durasi penuh (minimal 1-2 siklus mingguan) sebelum mulai.',
          }),
          makeTopic({
            id: 'da-query-tuning',
            title: 'Optimasi Query SQL: EXPLAIN ANALYZE & Indexing',
            description:
              'Mempercepat query laporan yang berjalan puluhan detik menjadi milidetik dengan indeks tepat.',
            level: 'Advanced',
            resources: [
              {
                title: 'Use The Index, Luke!',
                url: 'https://use-the-index-luke.com/',
                type: 'guide',
              },
            ],
            summary:
              'Query yang cepat di data 1.000 baris bisa membekukan database produksi saat tabel mencapai 50 juta baris. Memeriksa rencana eksekusi memakai EXPLAIN ANALYZE menunjukkan apakah database terpaksa membaca seluruh tabel (Sequential Scan) atau memanfaatkan B-Tree Index.\n\nHindari membungkus kolom terindeks dengan fungsi di klausa WHERE (seperti WHERE YEAR(created_at) = 2026) karena membuat indeks tidak bisa dipakai; gunakan rentang tanggal (>= dan <).',
            example:
              '-- SARGable (bisa pakai index):\nWHERE created_at >= \'2026-01-01\' AND created_at < \'2027-01-01\'',
          }),
          makeTopic({
            id: 'da-python-automation',
            title: 'Otomasi Laporan dengan Python & DuckDB / Polars',
            description:
              'Mengolah jutaan baris CSV/Parquet langsung di laptop dengan performa analitik tinggi.',
            level: 'Advanced',
            resources: [
              {
                title: 'DuckDB Documentation',
                url: 'https://duckdb.org/docs/',
                type: 'documentation',
              },
            ],
            summary:
              'Ketika file CSV sudah melebihi 1 juta baris, aplikasi spreadsheet mulai macet. Memakai Python dengan DuckDB atau Polars memungkinkan Anda mengeksekusi query SQL atau transformasi kolom paralel langsung pada berkas Parquet/CSV berukuran gigabyte dalam hitungan detik.\n\nDengan skrip terjadwal, laporan mingguan dapat diperbarui otomatis tanpa proses salin-tempel manual yang rawan human error.',
            example:
              'import duckdb\nhasil = duckdb.sql("SELECT kategori, SUM(nilai) FROM \'data.parquet\' GROUP BY 1").df()',
          }),
          makeTopic({
            id: 'da-data-modeling',
            title: 'Dimensional Data Modeling (Star Schema: Fact & Dimension)',
            description:
              'Merancang gudang data analitik agar mudah diquery oleh analis dan alat BI seperti Metabase/Looker.',
            level: 'Advanced',
            resources: [
              {
                title: 'dbt Data Modeling Guide',
                url: 'https://docs.getdbt.com/guides',
                type: 'guide',
              },
            ],
            summary:
              'Database transaksi aplikasi dioptimalkan untuk tulis cepat per baris, bukan untuk laporan agregasi besar. Pada Data Warehouse, struktur Star Schema memisahkan tabel Fakta (kejadian terukur seperti penjualan atau klik) di tengah yang dikelilingi tabel Dimensi (atribut deskriptif seperti pelanggan, tanggal, produk).\n\nPemisahan ini membuat query analitik jauh lebih sederhana, cepat, dan konsisten di seluruh dashboard perusahaan.',
            example:
              'fct_orders (order_id, date_key, customer_key, amount)\ndim_customers (customer_key, nama, segmen, kota)',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman tingkat lanjut untuk Data Analyst senior: Analytics Engineering (dbt), Causal Inference, & Experimentation Platform.',
        topics: [
          makeTopic({
            id: 'da-perdalam-dbt',
            title: 'Analytics Engineering dengan dbt, Tests & Data Lineage',
            description:
              'Menerapkan prinsip software engineering (version control, testing, dokumentasi) pada transformasi SQL.',
            level: 'Advanced',
            resources: [
              {
                title: 'dbt Learn Courses',
                url: 'https://courses.getdbt.com/',
                type: 'course',
              },
            ],
            summary:
              'Saat ratusan tabel analitik dibuat saling bergantung, satu perubahan kolom di hulu bisa merusak 20 dashboard secara diam-diam. Dengan dbt (data build tool), setiap model SQL modular memiliki tes otomatis (unique, not_null, accepted_values) dan peta silsilah data (lineage graph).\n\nJika tabel sumber bermasalah, pipeline langsung memberi peringatan sebelum angka salah terbaca oleh manajemen.',
            example:
              '# schema.yml: pastikan order_id selalu unique & not_null pada setiap run harian.',
          }),
          makeTopic({
            id: 'da-perdalam-causal',
            title: 'Korelasi vs Kausalitas & Causal Inference Dasar',
            description:
              'Mengukur dampak sebab-akibat nyata saat A/B test tidak mungkin dilakukan.',
            level: 'Advanced',
            resources: [
              {
                title: 'Causal Inference for The Brave and True',
                url: 'https://matheusfacure.github.io/python-causality-handbook/',
                type: 'book',
              },
            ],
            summary:
              'Penjualan es krim berkorelasi tinggi dengan kasus tenggelam—bukan karena es krim penyebabnya, melainkan faktor ketiga (cuaca panas musim kemarau). Banyak keputusan bisnis keliru karena menyamakan korelasi dengan sebab-akibat.\n\nMetode seperti Difference-in-Differences dan Propensity Score Matching membantu analis memperkirakan dampak kebijakan ketika eksperimen acak tidak etis atau mustahil dilakukan.',
            example:
              'Selalu cari variabel pengganggu (confounder) sebelum mengklaim fitur A menyebabkan peningkatan omzet.',
          }),
          makeTopic({
            id: 'da-perdalam-anomaly',
            title: 'Root Cause Analysis (RCA) & Diagnostik Penurunan Metrik',
            description:
              'Kerangka investigasi terstruktur saat metrik utama bisnis tiba-tiba anjlok.',
            level: 'Advanced',
            resources: [
              {
                title: 'Reforge Analytics & RCA Concepts',
                url: 'https://www.reforge.com/blog',
                type: 'article',
              },
            ],
            summary:
              'Saat metrik konversi turun 15% semalam, analis senior tidak langsung menebak. Ia memulai dengan memeriksa integritas tracking data (apakah ada bug logging?), lalu membelah metrik berdasarkan segmen platform (iOS/Android/Web), negara, sumber trafik, dan tanggal rilis.\n\nPendekatan pohon metrik (metric decomposition) mengisolasi akar masalah dengan cepat: apakah jumlah pengunjung turun, atau pengunjung tetap sama tetapi satu langkah pembayaran gagal?',
            example:
              'Pendapatan = Trafik x Konversi x Rata-rata Nilai Order -> pecah per komponen untuk menemukan yang berubah.',
          }),
          makeTopic({
            id: 'da-perdalam-selfservice',
            title: 'Membangun Semantic Layer & Tata Kelola Data Perusahaan',
            description:
              'Menyatukan definisi metrik terpusat agar seluruh tim non-teknis dapat mengeksplorasi data dengan aman.',
            level: 'Advanced',
            resources: [
              {
                title: 'MetricFlow / Semantic Layer Docs',
                url: 'https://docs.getdbt.com/docs/build/about-metricflow',
                type: 'documentation',
              },
            ],
            summary:
              'Analis sering tenggelam oleh permintaan ad-hoc berulang seperti "Tolong tarik angka penjualan bulan lalu per provinsi". Dengan membangun Semantic Layer dan dashboard self-service berfilter jelas, tim bisnis bisa mengambil angka terpercaya secara mandiri.\n\nDefinisi logika seperti "Apa syarat pesanan dihitung sebagai Gross Merchandise Value?" dikunci satu kali di lapisan semantik agar konsisten selamanya.',
            example:
              'Satu definisi terpusat -> konsisten di laporan keuangan, dashboard produk, dan ekspor CSV.',
          }),
        ],
      },
    ],
  },

  {
    id: 'digital-marketing-seo',
    categoryId: 'business-economics',
    title: 'Digital Marketing, SEO & Growth',
    summary:
      'Strategi akuisisi organik (SEO teknis & konten), copywriting konversi, iklan berbayar, email retention, dan pengukuran ROI pemasaran.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'mkt-foundations',
        title: 'Fondasi Riset Pasar, Funnel & Copywriting',
        topics: [
          makeTopic({
            id: 'mkt-icp-positioning',
            title: 'Ideal Customer Profile (ICP) & Value Proposition',
            description:
              'Memetakan masalah nyata target audiens agar pesan pemasaran langsung menyentuh kebutuhan mereka.',
            level: 'Beginner',
            resources: [
              {
                title: 'Google Digital Garage Fundamentals',
                url: 'https://skillshop.exceedlms.com/student/catalog/list?category_ids=7879-digital-marketing',
                type: 'course',
              },
            ],
            summary:
              'Menjual kepada "semua orang" sama artinya tidak berbicara kepada siapa pun. Ideal Customer Profile (ICP) merumuskan secara spesifik siapa calon pembeli paling cocok, masalah mendesak apa yang mereka hadapi, dan alternatif apa yang selama ini mereka pakai.\n\nValue Proposition yang kuat tidak sekadar mendaftar fitur teknis, melainkan menonjolkan hasil nyata yang dirasakan pengguna dalam kalimat singkat dan jelas.',
            example:
              'Lemah: "Aplikasi catatan berteknologi sinkronisasi cloud."\nKuat: "Catat ide rapat dalam 3 detik, otomatis rapi dan bisa dicari di HP maupun laptop."',
          }),
          makeTopic({
            id: 'mkt-funnel-aac',
            title: 'Customer Journey & Funnel AAARRR (Pirate Metrics)',
            description:
              'Memahami tahap Awareness, Acquisition, Activation, Retention, Revenue, dan Referral.',
            level: 'Beginner',
            resources: [
              {
                title: 'Ahrefs Marketing Funnel Guide',
                url: 'https://ahrefs.com/blog/marketing-funnel/',
                type: 'guide',
              },
            ],
            summary:
              'Banyak kampanye gagal karena mengeluarkan biaya iklan besar untuk mendatangkan pengunjung (Awareness), sementara halaman pendaftaran membingungkan sehingga pengguna langsung kabur (Activation bocor).\n\nKerangka AAARRR memaksa pemasar melihat seluruh rantai perjalanan pelanggan dan menambal kebocoran dari tahap retensi dan aktivasi terlebih dahulu sebelum memperbesar anggaran akuisisi.',
            example:
              'Urutan perbaiki bocor: Pastikan pelanggan lama betah (Retention) -> barulah perbesar iklan (Acquisition).',
          }),
          makeTopic({
            id: 'mkt-copywriting',
            title: 'Copywriting Persuasif (PAS, AIDA & Headline Testing)',
            description:
              'Menulis teks landing page dan iklan yang jelas, kredibel, dan mendorong aksi nyata tanpa clickbait.',
            level: 'Beginner',
            resources: [
              {
                title: 'Copyhackers Copywriting Guides',
                url: 'https://copyhackers.com/blog/',
                type: 'guide',
              },
            ],
            summary:
              'Kejelasan selalu mengalahkan kecerdikan kata-kata puitis. Rumus PAS (Problem – Agitate – Solution) memulai dengan masalah yang dikenal pembaca, memperjelas dampaknya bila dibiarkan, lalu memperkenalkan solusi Anda beserta bukti sosial (testimoni atau angka nyata).\n\nHeadline halaman utama hanya memiliki waktu kurang dari 5 detik untuk menjawab tiga pertanyaan pengunjung: Ini apa, untuk siapa, dan apa untungnya buat saya?',
            example:
              'PAS: Sering lupa tagihan klien? (P) Terlambat menagih bikin arus kas tersendat. (A) Buat & kirim invoice otomatis via WhatsApp dalam 30 detik. (S)',
          }),
          makeTopic({
            id: 'mkt-analytics-utm',
            title: 'Pelacakan Dasar: GA4 Events & Parameter UTM',
            description:
              'Menandai sumber tautan Instagram, YouTube, atau email agar tahu saluran mana yang benar-benar menghasilkan penjualan.',
            level: 'Beginner',
            resources: [
              {
                title: 'Google Analytics 4 Campaign URL Guide',
                url: 'https://support.google.com/analytics/answer/10917952',
                type: 'documentation',
              },
            ],
            summary:
              'Tanpa parameter UTM, pengunjung yang datang dari bio TikTok atau newsletter email sering tercampur sebagai trafik "Direct" yang misterius. UTM menambahkan penanda terstruktur pada URL (utm_source, utm_medium, utm_campaign) sehingga setiap klik dan konversi dapat ditelusuri balik ke saluran asalnya.\n\nDengan mengetahui biaya iklan vs hasil konversi per kampanye, anggaran pemasaran diarahkan ke saluran yang paling menguntungkan.',
            example:
              'https://contoh.com/daftar?utm_source=instagram&utm_medium=bio&utm_campaign=promo_awal',
          }),
        ],
      },
      {
        id: 'mkt-seo-content',
        title: 'SEO Teknis, Konten Organik & Media Sosial',
        topics: [
          makeTopic({
            id: 'mkt-keyword-intent',
            title: 'Riset Kata Kunci & Search Intent (Informational vs Transactional)',
            description:
              'Memahami apa yang sebenarnya ingin ditemukan pencari Google sebelum menulis artikel atau halaman produk.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Google Search Central SEO Starter Guide',
                url: 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
                type: 'documentation',
              },
            ],
            summary:
              'Kesalahan umum SEO adalah mengejar kata kunci bervolume besar tetapi niat pencarinya tidak cocok. Orang yang mencari "apa itu invoice" ingin belajar (Informational — cocok untuk panduan blog), sedangkan pencari "aplikasi invoice gratis UMKM" siap mencoba produk (Commercial/Transactional — cocok untuk landing page).\n\nSelaraskan format halaman dengan halaman teratas di hasil pencarian untuk kata kunci tersebut.',
            example:
              'Intent "cara membuat..." -> artikel tutorial terstruktur.\nIntent "harga / beli..." -> halaman produk + perbandingan paket.',
          }),
          makeTopic({
            id: 'mkt-onpage-tech-seo',
            title: 'On-Page SEO, Struktur Heading, Meta Tags & Technical Crawl',
            description:
              'Mengoptimalkan judul, struktur H1-H3, sitemap XML, canonical URL, dan kecepatan halaman agar mudah diindeks.',
            level: 'Intermediate',
            prerequisites: ['mkt-keyword-intent'],
            resources: [
              {
                title: 'Google Search Central — Crawling & Indexing',
                url: 'https://developers.google.com/search/docs/crawling-indexing',
                type: 'documentation',
              },
            ],
            summary:
              'Technical SEO memastikan bot mesin pencari dapat menemukan, merender, dan memahami isi halaman Anda tanpa hambatan. Gunakan satu H1 yang jelas per halaman, tag <title> dan meta description yang menggugah klik, serta sitemap.xml yang bersih.\n\nTag rel="canonical" mencegah hukuman konten duplikat ketika satu produk dapat diakses lewat beberapa parameter URL filter.',
            example:
              '<link rel="canonical" href="https://contoh.com/panduan-seo" />',
          }),
          makeTopic({
            id: 'mkt-content-distribution',
            title: 'Sistem Konten Pilar (Content Pillar) & Repurposing Multi-Platform',
            description:
              'Mengubah satu riset mendalam menjadi artikel SEO, video pendek, carousel, dan utas email.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Ahrefs Content Marketing Guide',
                url: 'https://ahrefs.com/blog/content-marketing/',
                type: 'guide',
              },
            ],
            summary:
              'Membuat ide baru dari nol setiap hari untuk TikTok, YouTube, Blog, dan Newsletter sangat melelahkan. Pola Content Pillar memulai dari satu materi riset utama yang mendalam, lalu memecahnya menjadi potongan ringkas sesuai budaya tiap platform.\n\nInternal linking antar artikel dalam satu topik membangun Topical Authority sehingga Google memandang situs Anda sebagai rujukan terpercaya.',
            example:
              '1 Panduan Utama (2000 kata) -> 3 Video Pendek (Reels/TikTok) + 1 Carousel + 1 Ringkasan Email.',
          }),
          makeTopic({
            id: 'mkt-cro-landing',
            title: 'Conversion Rate Optimization (CRO) pada Landing Page',
            description:
              'Meningkatkan persentase pengunjung yang mendaftar atau membeli lewat bukti sosial dan pengurangan friksi.',
            level: 'Intermediate',
            resources: [
              {
                title: 'CXL Conversion Optimization Blog',
                url: 'https://cxl.com/blog/',
                type: 'article',
              },
            ],
            summary:
              'Jika landing page saat ini mengonversi 2% pengunjung menjadi pembeli, menaikkannya menjadi 4% menggandakan hasil bisnis tanpa menambah biaya iklan sepeser pun. CRO berfokus menghilangkan keraguan dan langkah berbelit—seperti memangkas 8 kolom formulir menjadi 2 kolom penting saja.\n\nMenjawab keberatan umum (harga, garansi, keamanan) tepat di dekat tombol ajakan bertindak (CTA) terbukti mendongkrak konversi.',
            example:
              'Di bawah tombol "Mulai Uji Coba Gratis": tambahkan teks kecil "Tanpa kartu kredit · Batal kapan saja".',
          }),
        ],
      },
      {
        id: 'mkt-paid-retention',
        title: 'Paid Acquisition, CRM Email Retention & Ekonomi Unit',
        topics: [
          makeTopic({
            id: 'mkt-unit-economics',
            title: 'CAC, LTV, Payback Period & ROAS',
            description:
              'Menghitung apakah biaya mendapatkan satu pelanggan masih sehat dibanding keuntungan jangka panjangnya.',
            level: 'Advanced',
            resources: [
              {
                title: 'SaaS / Growth Unit Economics Guide',
                url: 'https://www.forentrepreneurs.com/saas-metrics-2/',
                type: 'guide',
              },
            ],
            summary:
              'Iklan dengan banyak klik murah belum tentu menguntungkan bila pembelinya tidak bertahan. CAC (Customer Acquisition Cost) adalah total biaya pemasaran & penjualan dibagi jumlah pelanggan baru, sedangkan LTV (Lifetime Value) adalah total margin laba yang dihasilkan satu pelanggan selama berlangganan.\n\nSebagai patokan sehat di banyak industri, rasio LTV : CAC minimal 3:1 agar bisnis masih punya ruang menutupi biaya operasional.',
            example:
              'Jika CAC = Rp150.000 dan laba bersih per pelanggan (LTV) = Rp600.000 -> LTV:CAC = 4:1 (Sehat).',
          }),
          makeTopic({
            id: 'mkt-paid-ads',
            title: 'Struktur Iklan Berbayar (Search & Social Ads) & Creative Testing',
            description:
              'Menguji variasi hook video dan audiens tanpa membakar anggaran di materi iklan yang lemah.',
            level: 'Advanced',
            resources: [
              {
                title: 'Google Ads & Meta Blueprint Principles',
                url: 'https://skillshop.withgoogle.com/',
                type: 'course',
              },
            ],
            summary:
              'Di era algoritma iklan modern, materi kreatif (3 detik pertama video atau gambar penawaran) lebih menentukan biaya iklan dibanding penargetan mikro yang terlalu sempit. Pengujian kreatif yang disiplin mengisolasi satu variabel dalam satu waktu: hook pembuka berbeda dengan isi penawaran yang sama.\n\nJangan pernah menilai keberhasilan iklan dari jumlah Like; selalu ukur berdasarkan biaya per konversi nyata (CPA).',
            example:
              'Uji 3 variasi Hook pembuka berbeda (Masalah, Pertanyaan, Demo Cepat) -> matikan yang CPA-nya melampaui batas.',
          }),
          makeTopic({
            id: 'mkt-lifecycle-crm',
            title: 'Lifecycle Marketing: Onboarding, Email Automation & Re-engagement',
            description:
              'Menjaga pelanggan tetap aktif melalui pesan tepat waktu berbasis perilaku mereka di aplikasi.',
            level: 'Advanced',
            resources: [
              {
                title: 'Customer.io Lifecycle Guides',
                url: 'https://customer.io/learn/',
                type: 'guide',
              },
            ],
            summary:
              'Mendatangkan pelanggan baru jauh lebih mahal daripada mempertahankan pelanggan yang sudah ada. Otomasi pesan berbasis perilaku (trigger-based) mengirim panduan singkat tepat saat pengguna berhenti di tengah proses onboarding, bukan mengirim email promosi massal yang sama ke semua orang.\n\nSegmentasi memisahkan pengguna aktif loyal dari pengguna yang mulai jarang membuka aplikasi agar penawaran relevan.',
            example:
              'Trigger: User daftar tapi belum buat proyek pertama setelah 24 jam -> kirim panduan video 1 menit.',
          }),
          makeTopic({
            id: 'mkt-attribution',
            title: 'Marketing Attribution & Incrementality Testing',
            description:
              'Menghindari klaim ganda antar platform iklan dan mengukur dampak murni kampanye.',
            level: 'Advanced',
            resources: [
              {
                title: 'Think with Google Measurement',
                url: 'https://www.thinkwithgoogle.com/',
                type: 'article',
              },
            ],
            summary:
              'Sering kali dashboard Meta Ads mengklaim 100 penjualan dan Google Ads mengklaim 80 penjualan padahal total transaksi riil di kasir hanya 120! Setiap platform iklan cenderung mengklaim kredit lebih besar.\n\nMenggabungkan data server-side dengan pengujian inkrementalitas (membandingkan wilayah yang diberi iklan vs yang ditahan) memastikan anggaran benar-benar menghasilkan penjualan tambahan, bukan sekadar memanen orang yang memang sudah berniat membeli.',
            example:
              'Bandingkan konversi kota uji (iklan aktif) vs kota kontrol (tanpa iklan) selama 4 minggu.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman Growth Strategist: Programmatic SEO, Growth Loops Berkelanjutan, Product-Led Growth (PLG), dan Marketing Mix Modeling.',
        topics: [
          makeTopic({
            id: 'mkt-perdalam-loops',
            title: 'Growth Loops vs Linear Funnel',
            description:
              'Merancang mesin pertumbuhan di mana keluaran satu pengguna otomatis mendatangkan pengguna berikutnya.',
            level: 'Advanced',
            resources: [
              {
                title: 'Reforge Growth Loops Framework',
                url: 'https://www.reforge.com/blog/growth-loops',
                type: 'article',
              },
            ],
            summary:
              'Funnel konvensional terus membutuhkan bensin uang iklan baru untuk menjaga jumlah pengunjung. Growth Loop menciptakan siklus majemuk di mana satu kohort pengguna memicu datangnya pengguna baru—seperti pengguna Canva atau Figma yang membagikan tautan desain kepada rekan kerja, yang lalu ikut membuat akun.\n\nLoop yang sehat bisa berasal dari konten buatan pengguna (UGC), efek jaringan kolaborasi, atau referral insentif dua arah.',
            example:
              'Pengguna buat proyek -> bagikan link hasil ("Dibuat dengan Trove") -> penerima klik & coba buat sendiri.',
          }),
          makeTopic({
            id: 'mkt-perdalam-progseo',
            title: 'Programmatic SEO & Data-Driven Assets',
            description:
              'Menghasilkan ratusan halaman pencari bernilai tinggi berbasis dataset unik tanpa spam.',
            level: 'Advanced',
            resources: [
              {
                title: 'Ahrefs Programmatic SEO Guide',
                url: 'https://ahrefs.com/blog/programmatic-seo/',
                type: 'guide',
              },
            ],
            summary:
              'Situs seperti Wise (kalkulator konversi ribuan pasangan mata uang) atau Zapier (halaman integrasi antar aplikasi) tumbuh masif lewat Programmatic SEO—membuat halaman terstruktur otomatis dari database asli yang menjawab kueri spesifik panjang.\n\nKuncinya adalah setiap halaman wajib menawarkan utilitas, kalkulator, atau data unik nyata—bukan sekadar mengganti nama kota pada paragraf generik yang dianggap spam oleh mesin pencari.',
            example:
              'Pola bernilai: Halaman "Jadwal & Tarif Rute X ke Y" berbasis data jadwal resmi yang selalu mutakhir.',
          }),
          makeTopic({
            id: 'mkt-perdalam-plg',
            title: 'Product-Led Growth (PLG) & Time-to-Value',
            description:
              'Menjadikan produk sendiri sebagai pendorong akuisisi, aktivasi, dan konversi berbayar.',
            level: 'Advanced',
            resources: [
              {
                title: 'ProductLed Principles',
                url: 'https://productled.com/blog',
                type: 'guide',
              },
            ],
            summary:
              'Dalam strategi PLG, calon pelanggan merasakan nilai inti produk dalam hitungan menit secara gratis (freemium atau free trial tanpa gesekan) sebelum diminta berbicara dengan tim penjualan atau membayar langganan.\n\nMetrik kuncinya adalah Time-to-Value (TTV): memangkas jarak antara klik "Daftar" hingga momen "Aha!" pertama lewat template siap pakai dan data contoh otomatis.',
            example:
              'Jangan tampilkan kanvas kosong saat login pertama; sediakan 3 template siap edit satu klik.',
          }),
          makeTopic({
            id: 'mkt-perdalam-mmm',
            title: 'Marketing Mix Modeling (MMM) & Perencanaan Anggaran',
            description:
              'Mengalokasikan anggaran lintas kanal offline dan online tanpa bergantung penuh pada cookie pihak ketiga.',
            level: 'Advanced',
            resources: [
              {
                title: 'Meta Robyn MMM Open Source',
                url: 'https://facebookexperimental.github.io/Robyn/',
                type: 'documentation',
              },
            ],
            summary:
              'Seiring pembatasan pelacakan cookie dan privasi iOS, pelacakan individu lintas situs makin tidak lengkap. Marketing Mix Modeling memakai regresi statistik pada data agregat mingguan (belanja tiap saluran, musim, promo, harga) untuk memodelkan kontribusi penjualan dan titik jenuh (diminishing returns) tiap kanal.\n\nDengan mengetahui titik jenuh, perusahaan tahu kapan berhenti menambah anggaran di kanal A dan memindahkannya ke kanal B.',
            example:
              'Kurva jenuh: Rp10jt pertama di Search menghasilkan 100 order; Rp10jt ke-5 mungkin hanya menambah 15 order.',
          }),
        ],
      },
    ],
  },

  {
    id: 'japanese-language',
    categoryId: 'languages',
    title: 'Japanese Language (JLPT N5 → N2)',
    summary:
      'Belajar bahasa Jepang sistematis: Kana (Hiragana & Katakana), Kanji bertahap, partikel inti, tata bahasa percakapan sopan hingga kasual dan bisnis (Keigo).',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'jp-n5',
        title: 'JLPT N5 — Sistem Tulisan & Struktur Kalimat Dasar',
        topics: [
          makeTopic({
            id: 'jp-hiragana-katakana',
            title: 'Menguasai Hiragana & Katakana Tanpa Romaji',
            description:
              'Membaca dan menulis seluruh 46 huruf dasar beserta variasi dakuten, handakuten, dan bunyi gabungan.',
            level: 'Beginner',
            resources: [
              {
                title: 'Tofugu Learn Hiragana Guide',
                url: 'https://www.tofugu.com/japanese/learn-hiragana/',
                type: 'guide',
              },
            ],
            summary:
              'Langkah pertama yang menentukan kelancaran belajar bahasa Jepang adalah segera meninggalkan huruf Latin (Romaji) dan menguasai Hiragana serta Katakana dalam 1–2 minggu pertama. Hiragana digunakan untuk kata asli Jepang dan akhiran tata bahasa, sedangkan Katakana dipakai untuk kata serapan asing seperti コンピュータ (kompyuuta) dan nama negara.\n\nPerhatikan perbedaan pelafalan vokal panjang (おう vs お) dan konsonan ganda (っ / tsu kecil) karena salah panjang bunyi dapat mengubah arti kata sepenuhnya—misalnya おばさん (bibi) vs おばあさん (nenek).',
            example:
              'Hiragana: わたし (watashi = saya) | Katakana: コーヒー (koohii = kopi)\nTsu kecil: きって (kitte = perangko) vs きて (kite = datanglah)',
          }),
          makeTopic({
            id: 'jp-particles-core',
            title: 'Partikel Inti: は (wa), が (ga), を (wo), に (ni), で (de)',
            description:
              'Menandai topik, subjek, objek langsung, tujuan waktu/tempat, serta alat atau lokasi aksi.',
            level: 'Beginner',
            prerequisites: ['jp-hiragana-katakana'],
            resources: [
              {
                title: 'Tae Kim’s Guide to Japanese — Particles',
                url: 'https://guidetojapanese.org/learn/grammar/particlesintro',
                type: 'guide',
              },
            ],
            summary:
              'Bahasa Jepang memiliki urutan kata fleksibel (meski kata kerja selalu di akhir) karena peran setiap kata ditandai oleh partikel di belakangnya. Partikel は (dibaca "wa") memperkenalkan topik pembicaraan, sedangkan を (dibaca "o") menandai objek langsung yang dikenai tindakan.\n\nBedakan に (ni) yang menandai titik tujuan atau lokasi keberadaan ("di sekolah ada buku") dengan で (de) yang menandai tempat berlangsungnya aktivitas aktif ("belajar di sekolah") atau alat ("pergi naik kereta").',
            example:
              'わたしは 図書館で 本を 読みます。\n(Watashi wa toshokan de hon o yomimasu = Saya membaca buku di perpustakaan.)',
          }),
          makeTopic({
            id: 'jp-verb-masu',
            title: 'Konjugasi Kata Kerja Sopan (~ます / ~ません / ~ました)',
            description:
              'Mengubah kata kerja bentuk kamus menjadi bentuk sopan masa kini, negatif, dan lampau.',
            level: 'Beginner',
            prerequisites: ['jp-particles-core'],
            resources: [
              {
                title: 'NHK World Easy Japanese Lessons',
                url: 'https://www.nhk.or.jp/lesson/en/',
                type: 'course',
              },
            ],
            summary:
              'Bentuk ~ます (masu) adalah pondasi percakapan sopan standar yang aman digunakan kepada guru, rekan baru, dan di tempat umum. Perubahan waktunya sangat teratur: akhiran ~masu untuk sekarang/akan datang, ~masen untuk negatif, ~mashita untuk lampau, dan ~masen deshita untuk negatif lampau.\n\nKenali tiga kelompok kata kerja Jepang: Golongan 1 (Godan), Golongan 2 (Ichidan — tinggal buang る), dan dua kata tidak beraturan yaitu する (melakukan) dan 来る/くる (datang).',
            example:
              '食べる (taberu = makan) -> 食べます (makan) / 食べません (tidak makan) / 食べました (sudah makan).',
          }),
          makeTopic({
            id: 'jp-adjectives-kanji',
            title: 'Kata Sifat (い-adj & な-adj) serta 100 Kanji Pertama',
            description:
              'Mendeskripsikan benda, membuat kalimat negatif kata sifat, dan memahami konsep Kunyomi vs Onyomi.',
            level: 'Beginner',
            resources: [
              {
                title: 'Jisho Japanese Dictionary',
                url: 'https://jisho.org/',
                type: 'reference',
              },
            ],
            summary:
              'Kata sifat Jepang terbagi menjadi dua jenis dengan aturan tata bahasa berbeda. Kata sifat-i (seperti おいしい / lezat) berubah langsung di akhirannya (おいしくない = tidak lezat), sedangkan kata sifat-na (seperti 静か / tenang) memerlukan な saat menempel di depan kata benda dan じゃない untuk negatif.\n\nSaat belajar Kanji, hafalkan bersama kata utuhnya (kosakata) alih-alih menghafal bunyi Onyomi/Kunyomi secara terpisah agar langsung terpakai dalam membaca kalimat.',
            example:
              'い-adj: 高い本 (buku mahal) / 高くない (tidak mahal)\nな-adj: 静かな部屋 (kamar tenang) / 静かじゃない (tidak tenang)',
          }),
        ],
      },
      {
        id: 'jp-n4-n3',
        title: 'JLPT N4–N3 — Bentuk ~て (~te), Kasual & Kalimat Majemuk',
        topics: [
          makeTopic({
            id: 'jp-te-form',
            title: 'Menguasai Bentuk ~て (~te form) dan Aplikasinya',
            description:
              'Menyambung beberapa aksi berurutan, meminta tolong (~てください), dan menyatakan sedang berlangsung (~ている).',
            level: 'Intermediate',
            resources: [
              {
                title: 'Tae Kim — Compound Sentences & Te-form',
                url: 'https://guidetojapanese.org/learn/grammar/compound',
                type: 'guide',
              },
            ],
            summary:
              'Bentuk ~て adalah gerbang menuju bahasa Jepang tingkat menengah karena puluhan pola kalimat penting dibangun di atasnya. Menggabungkan ~て + ください menjadi permintaan sopan ("tolong..."), ~て + います menyatakan aksi yang sedang terjadi atau kondisi tetap ("sedang makan" / "tinggal di..."), dan ~て + もいいですか dipakai untuk meminta izin.\n\nMenghubungkan beberapa kata kerja dalam satu kalimat juga memakai bentuk ~て sebelum ditutup oleh kata kerja utama di akhir kalimat.',
            example:
              '朝起きて、コーヒーを飲んで、会社に行きます。\n(Pagi bangun, minum kopi, lalu pergi ke kantor.)',
          }),
          makeTopic({
            id: 'jp-plain-form',
            title: 'Bentuk Biasa/Kasual (Plain Form) & Pengutip (~と思います)',
            description:
              'Berbicara akrab dengan teman sebaya serta menempelkan klausa opini dan kutipan langsung/tidak langsung.',
            level: 'Intermediate',
            prerequisites: ['jp-te-form'],
            resources: [
              {
                title: 'Tae Kim — Polite & Casual Speech',
                url: 'https://guidetojapanese.org/learn/grammar/polite',
                type: 'guide',
              },
            ],
            summary:
              'Banyak pelajar terkejut saat mendengar percakapan anime atau teman Jepang karena jauh lebih pendek daripada buku teks N5. Bahasa kasual (Plain Form) memakai bentuk kamus untuk kata kerja positif, ~ない untuk negatif, dan ~た untuk lampau.\n\nSelain untuk berbicara akrab, Plain Form wajib dipakai di dalam anak kalimat sebelum partikel pengutip と (seperti ~と思います = "saya pikir...", ~と言いました = "ia berkata...") dan di depan kata benda untuk membentuk klausa relatif.',
            example:
              '明日は雨が降ると思います。\n(Ashita wa ame ga furu to omoimasu = Saya pikir besok akan turun hujan.)',
          }),
          makeTopic({
            id: 'jp-potential-passive',
            title: 'Bentuk Potensial (Bisa), Pasif & Pemberian (あげる・もらう・くれる)',
            description:
              'Menyatakan kemampuan, kalimat pasif, dan arah pemberian bantuan dalam budaya komunikasi Jepang.',
            level: 'Intermediate',
            resources: [
              {
                title: 'IMABI Japanese Grammar',
                url: 'https://imabi.org/',
                type: 'reference',
              },
            ],
            summary:
              'Dalam bahasa Jepang, kata "memberi" berubah tergantung siapa pemberi dan siapa penerimanya: あげる berarti memberi ke orang lain, くれる berarti orang lain memberi kepada "saya/kelompok saya", dan もらう berarti menerima dari orang lain.\n\nPolanya sering dipasangkan dengan bentuk ~て (~てあげる, ~てくれる, ~てもらう) untuk mengungkapkan rasa terima kasih bahwa seseorang berbaik hati melakukan sesuatu untuk kita.',
            example:
              '友達が日本語を教えてくれました。\n(Teman berbaik hati mengajari saya bahasa Jepang.)',
          }),
          makeTopic({
            id: 'jp-conditionals',
            title: 'Kalimat Pengandaian (~たら, ~ば, ~と, ~なら)',
            description:
              'Membedakan empat jenis kata hubung "jika/kalau" sesuai situasi pasti, kebiasaan, atau saran.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Tae Kim — Conditionals',
                url: 'https://guidetojapanese.org/learn/grammar/conditionals',
                type: 'guide',
              },
            ],
            summary:
              'Bahasa Jepang memiliki empat cara populer mengatakan "kalau", dan masing-masing punya nuansa berbeda. Bentuk ~と (to) menyatakan akibat otomatis/alamiah ("kalau tekan tombol ini, pintu terbuka"). Bentuk ~たら (tara) paling serbaguna untuk kejadian tunggal maupun "setelah selesai nanti".\n\nSementara ~なら (nara) menanggapi topik lawan bicara ("kalau soal Kyoto, musim gugur yang paling bagus"), dan ~ば (ba) menonjolkan syarat logis.',
            example:
              '家に着いたら、連絡してください。\n(Kalau/begitu sudah sampai di rumah, tolong hubungi saya.)',
          }),
        ],
      },
      {
        id: 'jp-n2-keigo',
        title: 'JLPT N2, Membaca Native & Keigo (Bahasa Hormat)',
        topics: [
          makeTopic({
            id: 'jp-keigo',
            title: 'Keigo: Sonkeigo (Meninggikan Lawan) & Kenjougo (Merendahkan Diri)',
            description:
              'Menggunakan ragam bahasa kerja dan layanan pelanggan Jepang secara tepat tanpa terbalik arah.',
            level: 'Advanced',
            resources: [
              {
                title: 'Japan Foundation — Business Japanese',
                url: 'https://www.jpf.go.jp/e/urawa/e_rsrcs/index.html',
                type: 'reference',
              },
            ],
            summary:
              'Keigo terbagi menjadi tiga lapisan: Teineigo (bahasa sopan umum ~ます/です), Sonkeigo (menghormati tindakan orang lain seperti atasan atau klien), dan Kenjougo (merendahkan tindakan diri sendiri saat berbicara kepada orang yang lebih dihormati).\n\nKesalahan paling fatal yang harus dihindari adalah memakai bentuk Sonkeigo untuk diri sendiri—misalnya jangan memakai いらっしゃる (Sonkeigo untuk datang/ada) untuk diri sendiri, melainkan gunakan まいる / おる (Kenjougo).',
            example:
              'Klien melihat: ご覧になる (Sonkeigo)\nSaya melihat: 拝見する (Kenjougo)',
          }),
          makeTopic({
            id: 'jp-reading-native',
            title: 'Strategi Membaca Artikel Berita (NHK Easy → Artikel Asli)',
            description:
              'Memecah kalimat panjang berlapis dengan mencari penanda topik dan predikat akhir terlebih dahulu.',
            level: 'Advanced',
            resources: [
              {
                title: 'NHK News Web Easy',
                url: 'https://www3.nhk.or.jp/news/easy/',
                type: 'interactive',
              },
            ],
            summary:
              'Kalimat artikel Jepang sering memanjang hingga 3 baris sebelum mencapai kata kerja di bagian paling akhir. Membaca kata demi kata dari depan ke belakang tanpa strategi mudah membuat bingung karena penjelas klausa diletakkan SEBELUM kata bendanya.\n\nTeknik efektif: temukan partikel topik utama (は) dan lihat langsung ke predikat paling akhir untuk mengetahui kerangka inti ("Siapa melakukan apa"), lalu isi detail penjelas di tengahnya.',
            example:
              'Pola baca cepat: [Topik は] ... (detail keterangan) ... [Predikat Akhir].',
          }),
          makeTopic({
            id: 'jp-listening-immersion',
            title: 'Immersion Listening & Shadowing Intonasi Alami (Pitch Accent)',
            description:
              'Melatih pendengaran memahami kecepatan bicara penutur asli dan pola tinggi-rendah nada.',
            level: 'Advanced',
            resources: [
              {
                title: 'Forvo Japanese Pronunciation',
                url: 'https://forvo.com/languages/ja/',
                type: 'reference',
              },
            ],
            summary:
              'Berbeda dengan bahasa Indonesia yang bertumpu pada penekanan keras-lembut, bahasa Jepang menggunakan Pitch Accent (perubahan nada tinggi-rendah antar mora). Perbedaan nada membedakan kata yang tulisannya sama seperti はし (hashi: sumpit vs jembatan).\n\nLatihan Shadowing—menirukan audio native 0,5 detik setelah terdengar dengan intonasi dan jeda yang persis sama—mempercepat kelancaran bicara sekaligus mempertajam pendengaran.',
            example:
              'はし: HA-shi (tinggi-rendah = sumpit) vs ha-SHI (rendah-tinggi = jembatan).',
          }),
          makeTopic({
            id: 'jp-kanji-1000',
            title: 'Strategi 1.000+ Kanji & Radikal Semantik (Bushu)',
            description:
              'Mengenali makna kanji baru lewat komponen radikal penyusun dan kata majemuk Jukugo.',
            level: 'Advanced',
            resources: [
              {
                title: 'Kanji Alive Open Study Tool',
                url: 'https://app.kanjialive.com/',
                type: 'interactive',
              },
            ],
            summary:
              'Menghafal ribuan kanji sebagai gambar garis acak tidak akan bertahan lama di ingatan. Hampir setiap kanji kompleks tersusun dari bagian-bagian kecil (radikal) yang memberi petunjuk makna maupun bunyi.\n\nMisalnya radikal air (氵) muncul pada 海 (laut), 泳 (berenang), dan 漢 (Sungai Han), sementara radikal tangan (扌) muncul pada kata kerja aksi. Mengenali radikal membuat Anda mampu menebak arti kosakata baru saat membaca.',
            example:
              '木 (pohon) -> 林 (hutan kecil) -> 森 (hutan lebat). 休 = 人 (orang) + 木 (pohon) = beristirahat.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman pasca JLPT N2: persiapan N1, Korespondensi Bisnis Jepang (Horenso), dan Nuansa Pragmatik Budaya.',
        topics: [
          makeTopic({
            id: 'jp-perdalam-business',
            title: 'Etika Email Bisnis, Horenso & Rapat Perusahaan Jepang',
            description:
              'Menulis email bisnis dengan salam pembuka baku dan menerapkan budaya pelaporan Ho-Ren-So.',
            level: 'Advanced',
            resources: [
              {
                title: 'JETRO Business Japanese Guide',
                url: 'https://www.jetro.go.jp/en/',
                type: 'reference',
              },
            ],
            summary:
              'Di lingkungan kerja Jepang, kemampuan tata bahasa yang benar belum cukup tanpa memahami etika Horenso: Houkoku (melapor cepat hasil kerja), Renraku (menginformasikan perkembangan/keterlambatan), dan Soudan (berkonsultasi lebih awal sebelum masalah membesar).\n\nEmail bisnis hampir selalu dibuka dengan frasa tetap seperti お世話になっております (Terima kasih atas kerja samanya selama ini) dan menggunakan ungkapan tidak langsung agar tidak terkesan konfrontatif.',
            example:
              'いつも大変お世話になっております。(Pembuka standar email bisnis kepada mitra/klien).',
          }),
          makeTopic({
            id: 'jp-perdalam-nuance',
            title: 'Ungkapan Tidak Langsung, Penolakan Halus & 空気を読む',
            description:
              'Menangkap maksud penolakan tersirat (seperti ちょっと...) dalam percakapan alami orang Jepang.',
            level: 'Advanced',
            resources: [
              {
                title: 'Tofugu Japanese Culture & Language',
                url: 'https://www.tofugu.com/japanese/',
                type: 'article',
              },
            ],
            summary:
              'Dalam budaya komunikasi konteks tinggi, penolakan jarang diucapkan dengan kata いいえ (tidak) secara blak-blakan karena dianggap menjaga keharmonisan. Jawaban seperti 「ちょっと難しいかもしれません」 ("mungkin agak sulit") atau 「検討します」 ("akan kami pertimbangkan") dalam banyak situasi sebenarnya berarti "tidak bisa".\n\nMemahami isyarat pragmatik ini mencegah kesalahpahaman serius saat bernegosiasi atau bekerja bersama penutur asli.',
            example:
              '「その日はちょっと…」 ("Hari itu agak...") = penolakan halus karena tidak bisa hadir.',
          }),
          makeTopic({
            id: 'jp-perdalam-n1-reading',
            title: 'Esai Kritis, Sinonim Mirip (Ruigigo) & JLPT N1',
            description:
              'Membedakan nuansa tipis kata bersinonim serta memahami argumen abstrak dalam literatur dan opini koran.',
            level: 'Advanced',
            resources: [
              {
                title: 'JLPT Official Sample Questions',
                url: 'https://www.jlpt.jp/e/samples/sample09.html',
                type: 'reference',
              },
            ],
            summary:
              'Tantangan tingkat mahir (N1) adalah membedakan kosakata yang terjemahan Indonesianya tampak sama—misalnya tiga kata untuk "mencoba" atau perbedaan nuansa antara やはり, さすがに, dan いずれにせよ—dalam konteks esai filsafat, hukum, dan ekonomi.\n\nLatihan terbaik adalah membaca kolom editorial surat kabar Jepang sambil merangkum inti argumen penulis per paragraf menggunakan kata-kata sendiri.',
            example:
              'Bandingkan: 思い切って (berani mengambil langkah) vs 思いのほか (di luar dugaan).',
          }),
          makeTopic({
            id: 'jp-perdalam-interpreting',
            title: 'Dasar Penerjemahan Alami (JA ↔ ID) & Lokalisasi',
            description:
              'Menerjemahkan makna, nada suara, dan konteks budaya agar tidak terdengar kaku seperti terjemahan mesin.',
            level: 'Advanced',
            resources: [
              {
                title: 'Jisho & Corpus Reference',
                url: 'https://jisho.org/',
                type: 'reference',
              },
            ],
            summary:
              'Terjemahan harfiah kata demi kata sering terasa aneh karena bahasa Jepang sering menghilangkan subjek ("Saya/Anda") yang sudah jelas dari konteks dan memakai bentuk pasif tidak langsung.\n\nPenerjemah andal pertama-tama menangkap niat dan tingkat kesopanan kalimat sumber, lalu menyusunnya ulang dalam bahasa Indonesia yang wajar tanpa menambah atau mengurangi informasi faktual.',
            example:
              '「お待たせいたしました」 -> Terjemahan alami: "Terima kasih telah menunggu" (bukan "Saya telah membuat Anda menunggu").',
          }),
        ],
      },
    ],
  },

  {
    id: 'product-management',
    categoryId: 'business-economics',
    title: 'Product Management & Strategy',
    summary:
      'Meriset kebutuhan pengguna, merumuskan strategi produk, menulis PRD yang tajam, memprioritaskan roadmap, dan memimpin eksekusi lintas divisi.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'pm-foundations',
        title: 'Fondasi Product Discovery & Masalah Pengguna',
        topics: [
          makeTopic({
            id: 'pm-outcome-output',
            title: 'Outcomes vs Outputs & Peran Product Manager',
            description:
              'Memahami bahwa tugas PM bukan meluncurkan fitur sebanyak mungkin, melainkan menghasilkan dampak nyata.',
            level: 'Beginner',
            resources: [
              {
                title: 'Silicon Valley Product Group Articles',
                url: 'https://www.svpg.com/articles/',
                type: 'article',
              },
            ],
            summary:
              'Perangkap terbesar tim produk adalah "Feature Factory"—bangga merilis 15 fitur baru tiap kuartal tanpa memeriksa apakah ada yang benar-benar memakainya atau menyelesaikan masalah pelanggan. Rilis fitur hanyalah Output; perubahan perilaku pengguna dan nilai bisnis yang terukur adalah Outcome.\n\nSeorang Product Manager bekerja di persimpangan nilai pengguna (Desirability), kelayakan bisnis (Viability), dan kelayakan teknis (Feasibility).',
            example:
              'Output: "Meluncurkan tombol filter baru."\nOutcome: "Waktu pengguna menemukan produk yang tepat turun 40%."',
          }),
          makeTopic({
            id: 'pm-user-interviews',
            title: 'Wawancara Pengguna (The Mom Test) & Jobs-to-be-Done',
            description:
              'Menggali fakta perilaku masa lalu pelanggan tanpa menanyakan pertanyaan hipotetis yang menjebak.',
            level: 'Beginner',
            resources: [
              {
                title: 'Jobs To Be Done Framework',
                url: 'https://jtbd.info/',
                type: 'guide',
              },
            ],
            summary:
              'Jika Anda bertanya "Apakah Anda mau memakai aplikasi X kalau kami buat?", hampir semua orang akan menjawab "Ya, bagus tuh!" demi bersikap sopan—lalu tidak pernah membukanya saat rilis. Prinsip The Mom Test melarang pertanyaan pujian atau masa depan.\n\nTanyakan perilaku nyata di masa lalu: "Ceritakan kapan terakhir kali masalah itu terjadi, dan apa yang Anda lakukan untuk mengakalinya saat itu?"',
            example:
              'Hindari: "Suka fitur ini tidak?" -> Tanya: "Berapa biaya/waktu yang habis karena cara kerja Anda saat ini?"',
          }),
          makeTopic({
            id: 'pm-problem-framing',
            title: 'Menulis Problem Statement & Pemetaan Peluang',
            description:
              'Merumuskan siapa yang terdampak, apa akar masalahnya, dan bukti datanya sebelum melompat ke solusi.',
            level: 'Beginner',
            resources: [
              {
                title: 'Product Talk — Opportunity Solution Trees',
                url: 'https://www.producttalk.org/2016/08/opportunity-solution-tree/',
                type: 'guide',
              },
            ],
            summary:
              'Manusia secara naluriah gemar langsung menggambar solusi ("Ayo bikin chatbot AI!") sebelum sepakat soal masalahnya. Problem Statement yang baik mengunci siapa segmen penggunanya, hambatan spesifik yang dialami, dan mengapa penyelesaiannya berdampak penting saat ini.\n\nDengan Opportunity Solution Tree, tim membandingkan beberapa kandidat solusi alternatif alih-alih jatuh cinta pada ide pertama.',
            example:
              'Masalah: 62% pengguna baru meninggalkan formulir impor CSV karena pesan error tidak menyebut baris mana yang salah.',
          }),
          makeTopic({
            id: 'pm-prioritization',
            title: 'Prioritisasi Roadmap: RICE, ICE & Cost of Delay',
            description:
              'Mengurutkan daftar permintaan fitur secara objektif berdasarkan jangkauan, dampak, keyakinan, dan upaya.',
            level: 'Beginner',
            resources: [
              {
                title: 'Intercom RICE Prioritization',
                url: 'https://www.intercom.com/blog/rice-simple-prioritization-for-product-managers/',
                type: 'article',
              },
            ],
            summary:
              'Jumlah ide selalu lebih banyak daripada kapasitas tim rekayasa. Mengatakan "iya" pada satu fitur berarti otomatis mengatakan "tidak" pada sepuluh fitur lain. Kerangka RICE menilai Reach (berapa pengguna terdampak), Impact (besar pengaruhnya), Confidence (seberapa kuat bukti kita, bukan tebakan), dibagi Effort (biaya minggu kerja tim).\n\nFramework bukan alat hitung kaku, melainkan bahan diskusi transparan agar keputusan tidak sekadar mengikuti suara paling keras di ruang rapat.',
            example:
              'Skor RICE = (Reach x Impact x Confidence) / Effort.',
          }),
        ],
      },
      {
        id: 'pm-execution',
        title: 'PRD, Validasi MVP & Kolaborasi Desain-Engineering',
        topics: [
          makeTopic({
            id: 'pm-prd',
            title: 'Menulis PRD (Product Requirements Document) yang Tajam',
            description:
              'Menyusun spesifikasi mencakup konteks masalah, alur pengguna, edge cases, dan metrik sukses.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Lenny’s Newsletter PRD Templates',
                url: 'https://www.lennysnewsletter.com/',
                type: 'guide',
              },
            ],
            summary:
              'PRD bukan kitab tebal 40 halaman yang tidak dibaca siapa pun, melainkan dokumen penyelarasan hidup. Bagian terbaik dari sebuah PRD menjelaskan Mengapa masalah ini penting, Ruang Lingkup (apa yang DIBUAT dan apa yang SENGAJA TIDAK dibuat di versi 1), serta skenario tepi seperti kondisi offline, daftar kosong, atau gagal bayar.\n\nBiarkan desainer dan engineer ikut memberi masukan atas "Bagaimana" membangunnya sedini mungkin.',
            example:
              'Struktur PRD ringkas: Latar Belakang & Data -> Tujuan & Metrik -> Non-Goals -> User Flow & Edge Cases -> Rencana Rilis.',
          }),
          makeTopic({
            id: 'pm-mvp-experiments',
            title: 'Merancang MVP & Prototipe Validasi Cepat',
            description:
              'Menguji asumsi paling berisiko dalam hitungan hari sebelum menghabiskan waktu coding berbulan-bulan.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Lean Startup MVP Concepts',
                url: 'https://theleanstartup.com/principles',
                type: 'reference',
              },
            ],
            summary:
              'MVP (Minimum Viable Product) bukanlah versi produk setengah jadi yang penuh bug, melainkan eksperimen terkecil untuk menguji apakah pelanggan benar-benar mau memakai atau membayar nilai inti yang ditawarkan.\n\nTerkadang Anda bisa menguji permintaan menggunakan prototipe klik Figma, pintu palsu yang terukur (fake door test), atau pengerjaan manual di balik layar (Wizard of Oz) sebelum membangun otomasi rumit.',
            example:
              'Sebelum membangun AI otomatis 3 bulan, uji dulu apakah 20 pengguna mau mengunggah berkas dan menunggu hasil manual 1 jam.',
          }),
          makeTopic({
            id: 'pm-metrics-northstar',
            title: 'North Star Metric & Guardrail Metrics',
            description:
              'Memilih satu kompas nilai pelanggan sambil menjaga metrik penyeimbang agar tidak tergelincir.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Amplitude North Star Playbook',
                url: 'https://amplitude.com/north-star',
                type: 'guide',
              },
            ],
            summary:
              'North Star Metric menangkap momen ketika produk benar-benar memberi nilai kepada pengguna sekaligus mendorong pertumbuhan bisnis—misalnya "Malam menginap yang terpesan" di Airbnb atau "Lagu yang diputar selesai" di aplikasi musik.\n\nPasangkan dengan Guardrail Metric agar tim tidak curang mengejar satu angka saja: misalnya menaikkan jumlah notifikasi memang menaikkan klik harian sementara, tetapi memicu tingkat uninstall dan blokir notifikasi melonjak.',
            example:
              'North Star: Jumlah dokumen selesai dibagikan.\nGuardrail: Tingkat error crash & keluhan dukungan pelanggan.',
          }),
          makeTopic({
            id: 'pm-stakeholders',
            title: 'Komunikasi Lintas Tim, Negosiasi & Review Pasca Rilis',
            description:
              'Menjaga keselarasan dengan tim engineering, desain, legal, dan marketing dari awal hingga peluncuran.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Mind the Product Blog',
                url: 'https://www.mindtheproduct.com/',
                type: 'article',
              },
            ],
            summary:
              'Pekerjaan PM tidak selesai saat kode dirilis ke produksi—di sanalah pembelajaran sesungguhnya dimulai. Sebelum rilis, pastikan tim dukungan pelanggan tahu cara menangani masalah fitur baru dan materi pemasaran siap.\n\nSetelah rilis, adakan tinjauan hasil 2–4 minggu kemudian: apakah hipotesis awal terbukti di data, atau fitur tersebut perlu disempurnakan atau bahkan dicabut jika hanya menambah kerumitan?',
            example:
              'Catatan rilis internal: Fitur baru -> Cara kerja -> Risiko yang dipantau -> Siapa yang dihubungi bila ada kendala.',
          }),
        ],
      },
      {
        id: 'pm-strategy',
        title: 'Strategi Produk, Monetisasi & Skala Organisasi',
        topics: [
          makeTopic({
            id: 'pm-pricing',
            title: 'Strategi Monetisasi, Packaging & Pricing Tiers',
            description:
              'Menentukan apa yang gratis, apa yang berbayar, dan metrik nilai (per kursi, pemakaian, atau fitur).',
            level: 'Advanced',
            resources: [
              {
                title: 'Paddle / ProfitWell Pricing Guides',
                url: 'https://www.paddle.com/resources/saas-pricing',
                type: 'guide',
              },
            ],
            summary:
              'Harga bukanlah sekadar angka acak di halaman checkout—harga adalah sinyal posisi nilai produk Anda. Paket yang dirancang baik menumbuhkan pendapatan seiring makin besarnya manfaat yang diterima pelanggan (misalnya berdasarkan jumlah anggota tim atau volume proyek aktif).\n\nHindari menaruh terlalu banyak pilihan paket membingungkan; 3 tingkatan jelas (Gratis untuk coba, Pro untuk individu, Tim untuk kolaborasi) memudahkan pelanggan memilih.',
            example:
              'Value metric baik: Pengguna bayar lebih hanya ketika bisnis/penggunaannya juga ikut bertumbuh sukses.',
          }),
          makeTopic({
            id: 'pm-competitive-moat',
            title: 'Strategi Diferensiasi & Keunggulan Kompetitif (Moats)',
            description:
              'Menghindari perang meniru fitur kompetitor dengan membangun nilai unik yang sulit disalin.',
            level: 'Advanced',
            resources: [
              {
                title: 'Stratechery / Product Strategy Concepts',
                url: 'https://www.reforge.com/blog',
                type: 'article',
              },
            ],
            summary:
              'Sekadar menyalin fitur pesaing hanya membuat produk Anda selalu tertinggal satu langkah di belakang. Strategi produk yang matang menentukan pilihan tegas tentang apa yang ingin dimenangkan—entah alur kerja super sederhana, integrasi ekosistem dalam, efek jaringan data, atau biaya operasional jauh lebih efisien.\n\nStrategi sama pentingnya tentang apa yang Anda TOLAK untuk bangun agar fokus tim tidak terpecah.',
            example:
              'Keunggulan jaringan: Semakin banyak pengguna membuat template, semakin bernilai platform bagi pengguna baru.',
          }),
          makeTopic({
            id: 'pm-platform-api',
            title: 'Platform & API Product Management',
            description:
              'Merancang produk untuk pengembang dan mitra ekosistem dengan kontrak backward-compatibility.',
            level: 'Advanced',
            resources: [
              {
                title: 'Stripe API Design Philosophy',
                url: 'https://stripe.com/blog',
                type: 'article',
              },
            ],
            summary:
              'Mengelola produk API atau platform memiliki tantangan unik karena penggunanya adalah developer lain yang membangun bisnis di atas fondasi Anda. Sekali endpoint API dipakai di aplikasi klien, mengubah format respons secara mendadak akan merusak aplikasi mereka.\n\nVersioning yang sopan, dokumentasi interaktif, serta pesan error yang langsung menyebut cara memperbaiki menjadi fitur produk utama.',
            example:
              'Kontrak API: Umumkan masa transisi (deprecation window) minimal 6 bulan sebelum mematikan versi lama.',
          }),
          makeTopic({
            id: 'pm-ai-product',
            title: 'Merancang Produk Berbasis AI yang Andal & Etis',
            description:
              'Mengelola fitur probabilistik (tidak 100% pasti) melalui UX verifikasi, fallback, dan pengukuran akurasi.',
            level: 'Advanced',
            resources: [
              {
                title: 'Google People + AI Guidebook',
                url: 'https://pair.withgoogle.com/guidebook',
                type: 'guide',
              },
            ],
            summary:
              'Perangkat lunak tradisional bersifat deterministik: tekan tombol simpan, data tersimpan. Fitur AI bersifat probabilistik: hasilnya bisa brilian, tetapi sesekali keliru atau berhalusinasi. PM produk AI wajib mendesain antarmuka yang memudahkan pengguna mengecek sumber rujukan dan mengedit hasil AI dengan cepat.\n\nSelalu sediakan tombol batal atau jalur manual jika hasil prediksi AI kurang tepat.',
            example:
              'UX AI yang baik: Tampilkan sumber kutipan + tombol "Edit" & "Ulangi" alih-alih mengunci jawaban AI.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman eksekutif & Principal PM: Product Portfolio Strategy, Ekspansi Pasar Internasional, dan Mengukur Dampak Finansial Produk.',
        topics: [
          makeTopic({
            id: 'pm-perdalam-portfolio',
            title: 'Manajemen Portofolio Multi-Produk & Horizon Pertumbuhan',
            description:
              'Menyeimbangkan investasi antara merawat produk inti, memperluas fitur baru, dan taruhan inovasi jangka panjang.',
            level: 'Advanced',
            resources: [
              {
                title: 'SVPG Product Vision & Strategy',
                url: 'https://www.svpg.com/product-strategy-overview/',
                type: 'article',
              },
            ],
            summary:
              'Perusahaan yang hanya fokus memerah produk lama akhirnya disalip teknologi baru, sedangkan yang menaruh seluruh tim di proyek eksperimental kehabisan napas pendapatan hari ini. Model Tiga Horizon menyeimbangkan sekitar 70% energi untuk menguatkan produk inti, 20% untuk pengembangan produk pendamping berisiko menengah, dan 10% untuk eksplorasi inovasi masa depan.\n\nSetiap lini wajib memiliki kriteria jelas kapan dihentikan (sunset) bila gagal mencapai kecocokan pasar.',
            example:
              'Aturan portofolio: Eksplorasi 10% harus punya batas waktu uji 3-6 bulan dan syarat bukti traksi nyata.',
          }),
          makeTopic({
            id: 'pm-perdalam-intl',
            title: 'Lokalisasi & Ekspansi Lintas Negara (Bukan Sekadar Terjemahan)',
            description:
              'Menyesuaikan pembayaran lokal, format tanggal, budaya UX, dan regulasi privasi saat masuk pasar baru.',
            level: 'Advanced',
            resources: [
              {
                title: 'Stripe Global Payments Guides',
                url: 'https://stripe.com/guides',
                type: 'guide',
              },
            ],
            summary:
              'Menerjemahkan teks aplikasi ke bahasa lokal hanyalah 20% dari pekerjaan ekspansi internasional. Di Indonesia metode pembayaran QRIS dan transfer bank mendominasi dibanding kartu kredit; di Jepang dan Jerman kepadatan informasi dan jaminan privasi sangat memengaruhi kepercayaan pengguna.\n\nArsitektur produk yang siap global memisahkan teks (i18n), mata uang, zona waktu, serta regulasi data seperti GDPR atau UU PDP sejak awal.',
            example:
              'Ekspansi nyata: Bahasa lokal + metode bayar lokal + dukungan jam kerja lokal + kepatuhan pajak setempat.',
          }),
          makeTopic({
            id: 'pm-perdalam-pnl',
            title: 'Menghubungkan Roadmap ke Laporan Keuangan (P&L) & Margin',
            description:
              'Memahami dampak biaya infrastruktur/AI, margin kotor, dan retensi pendapatan bersih (NRR).',
            level: 'Advanced',
            resources: [
              {
                title: 'Bessemer Cloud Benchmarks & SaaS Metrics',
                url: 'https://www.bvp.com/atlas',
                type: 'reference',
              },
            ],
            summary:
              'Di tingkat pemimpin produk, setiap fitur mahal juga dinilai dari Profit & Loss (P&L). Fitur AI yang sangat disukai pengguna gratis bisa membuat margin perusahaan negatif jika biaya pemanggilan model tidak dibatasi tier atau caching.\n\nNet Revenue Retention (NRR) di atas 100% menunjukkan bahwa pelanggan yang bertahan membelanjakan lebih banyak dari tahun lalu—tanda produk makin lekat dan bernilai.',
            example:
              'Margin Kotor Fitur = (Pendapatan Langganan - Biaya Server/API/Dukungan) / Pendapatan.',
          }),
          makeTopic({
            id: 'pm-perdalam-org',
            title: 'Memimpin Perubahan Organisasi & Budaya Eksperimen',
            description:
              'Membangun tim produk otonom (empowered product teams) tanpa mikromanajemen.',
            level: 'Advanced',
            resources: [
              {
                title: 'SVPG Empowered Product Teams',
                url: 'https://www.svpg.com/empowered-product-teams/',
                type: 'article',
              },
            ],
            summary:
              'Tim tercepat bukanlah yang mendapat daftar perintah fitur paling rinci dari atasan, melainkan tim yang diberi masalah bisnis jelas beserta konteks data lalu dipercaya menemukan solusi terbaiknya. Pemimpin produk bertugas menyediakan kejelasan visi, menghapus hambatan birokrasi, dan merayakan pembelajaran jujur dari eksperimen yang gagal sekalipun.\n\nPsikologi rasa aman membuat anggota tim berani menyuarakan risiko teknis lebih awal.',
            example:
              'Alihkan review mingguan dari "Sudah selesai fitur apa?" ke "Apa yang kita pelajari tentang pelanggan minggu ini?".',
          }),
        ],
      },
    ],
  },

  {
    id: 'system-thinking-research',
    categoryId: 'career-productivity',
    title: 'Berpikir Sistem, Riset & Produktivitas',
    summary:
      'Mengurai masalah kompleks dari prinsip dasar (first principles), memahami umpan balik sistem, melakukan riset berbasis bukti, dan mengelola fokus mendalam.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'st-foundations',
        title: 'Fondasi Berpikir Kritis & Manajemen Pengetahuan',
        topics: [
          makeTopic({
            id: 'st-first-principles',
            title: 'First Principles Thinking & Pembongkaran Asumsi',
            description:
              'Membedakan fakta dasar yang tak terbantahkan dari sekadar kebiasaan industri atau asumsi yang belum diuji.',
            level: 'Beginner',
            resources: [
              {
                title: 'Farnam Street — First Principles',
                url: 'https://fs.blog/first-principles/',
                type: 'article',
              },
            ],
            summary:
              'Sebagian besar keputusan sehari-hari dibuat dengan analogi ("orang lain melakukannya seperti itu, jadi kita tiru saja"). First Principles Thinking memaksa kita memecah masalah ke komponen paling dasar yang pasti benar, lalu merakit solusi baru dari nol.\n\nDengan menuliskan secara eksplisit mana fakta terverifikasi dan mana asumsi sementara, Anda terhindar dari menyalin solusi usang ketika kondisi atau teknologi sudah berubah.',
            example:
              'Alih-alih bertanya "Bagaimana membuat rapat 1 jam lebih menarik?", tanya: "Tujuan rapat ini hanya 3 keputusan—cukupkah diselesaikan lewat dokumen tertulis?".',
          }),
          makeTopic({
            id: 'st-second-order',
            title: 'Berpikir Tingkat Kedua (Second-Order Effects)',
            description:
              'Mengantisipasi konsekuensi lanjutan dari sebuah keputusan, bukan hanya hasil instan jangka pendek.',
            level: 'Beginner',
            resources: [
              {
                title: 'Farnam Street — Second-Order Thinking',
                url: 'https://fs.blog/second-order-thinking/',
                type: 'article',
              },
            ],
            summary:
              'Banyak kebijakan tampak brilian di minggu pertama tetapi menciptakan bencana di bulan keenam. Berpikir tingkat pertama hanya melihat efek langsung ("diskon besar -> penjualan hari ini naik"), sedangkan berpikir tingkat kedua bertanya: "Lalu apa dampaknya setelah itu?" ("pelanggan menunggu diskon berikutnya dan berhenti beli di harga normal").\n\nSelalu uji setiap rencana penting dalam rentang waktu 10 hari, 10 bulan, dan 10 tahun.',
            example:
              'Efek 1: Lembur tiap hari mempercepat fitur minggu ini.\nEfek 2: Tim kelelahan, bug meningkat, dan butuh waktu dua kali lipat untuk memperbaikinya bulan depan.',
          }),
          makeTopic({
            id: 'st-deep-work',
            title: 'Manajemen Energi, Fokus Mendalam & Time Blocking',
            description:
              'Melindungi blok waktu tanpa gangguan untuk menyelesaikan pekerjaan bernilai tinggi.',
            level: 'Beginner',
            resources: [
              {
                title: 'Cal Newport — Deep Work Concepts',
                url: 'https://calnewport.com/blog/',
                type: 'article',
              },
            ],
            summary:
              'Setiap kali Anda melirik notifikasi pesan di tengah pekerjaan analisis atau coding, perhatian Anda tidak langsung kembali penuh—muncul "attention residue" selama 10–20 menit. Bekerja 90 menit tanpa gangguan sering menghasilkan lebih banyak karya bermutu dibanding 5 jam bekerja sambil sesekali mengecek chat.\n\nTime Blocking menjadwalkan jam kerja fokus mendalam di pagi hari dan mengumpulkan balasan pesan ke dua jendela waktu khusus.',
            example:
              'Jadwal blok: 08:30–10:30 Fokus Inti (notifikasi senyap) | 10:30–11:00 Balas pesan & sinkronisasi tim.',
          }),
          makeTopic({
            id: 'st-note-taking',
            title: 'Sistem Catatan Aktif (Zettelkasten & Evergreen Notes)',
            description:
              'Mengubah bacaan menjadi catatan ringkas memakai bahasa sendiri yang saling terhubung.',
            level: 'Beginner',
            resources: [
              {
                title: 'Andy Matuschak — Evergreen Notes',
                url: 'https://notes.andymatuschak.org/Evergreen_notes',
                type: 'guide',
              },
            ],
            summary:
              'Menyorot stabilo 50 kalimat di PDF lalu menyimpannya di folder arsip jarang membuat kita benar-benar paham. Catatan yang berguna bersifat atomik (satu ide inti per catatan), ditulis ulang dengan kalimat Anda sendiri, dan ditautkan ke ide terkait dari bidang lain.\n\nSaat menulis ulang tanpa menyalin mentah, bagian yang belum Anda mengerti langsung terlihat jelas.',
            example:
              '1 Catatan = 1 Konsep Inti (Maksimal 5 kalimat sendiri) + 1 Contoh + Tautan ke catatan terkait.',
          }),
        ],
      },
      {
        id: 'st-systems',
        title: 'Dinamika Sistem, Riset Terstruktur & Pengambilan Keputusan',
        topics: [
          makeTopic({
            id: 'st-feedback-loops',
            title: 'Stocks, Flows, Delays & Loop Umpan Balik',
            description:
              'Memetakan mengapa sistem tumbuh eksponensial, stabil, atau berosilasi liar akibat keterlambatan respons.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Donella Meadows — Leverage Points',
                url: 'https://donellameadows.org/archives/leverage-points-places-to-intervene-in-a-system/',
                type: 'article',
              },
            ],
            summary:
              'Dalam setiap sistem—entah tabungan pribadi, codebase perangkat lunak, atau antrean rumah sakit—terdapat akumulasi (Stock), laju masuk-keluar (Flow), serta umpan balik Penguat (Reinforcing Loop) dan Penyeimbang (Balancing Loop). Waktu tunda (Delay) antara aksi dan hasil sering membuat orang bereaksi berlebihan seperti memutar keran shower terlalu panas lalu terlalu dingin.\n\nMengubah aturan umpan balik dan struktur insentif sistem jauh lebih efektif daripada sekadar menyuruh orang bekerja lebih keras.',
            example:
              'Loop Penguat: Produk makin bagus -> pengguna bertambah -> lebih banyak masukan perbaikan -> produk makin bagus.',
          }),
          makeTopic({
            id: 'st-evidence-research',
            title: 'Evaluasi Sumber Primer, Bias Kognitif & Sintesis Riset',
            description:
              'Memverifikasi klaim dari sumber asli dan mengenali jebakan confirmation bias serta survivorship bias.',
            level: 'Intermediate',
            resources: [
              {
                title: 'The Decision Lab — Cognitive Biases',
                url: 'https://thedecisionlab.com/biases',
                type: 'reference',
              },
            ],
            summary:
              'Confirmation bias membuat kita hanya mencari bukti yang membenarkan pendapat awal kita dan mengabaikan bukti pembanding. Sementara survivorship bias terjadi ketika kita hanya meniru kisah segelintir orang sukses tanpa melihat ribuan orang dengan strategi sama yang gagal.\n\nPeneliti yang teliti selalu memeriksa sumber data asli, membandingkan ukuran sampel, dan secara aktif mencari argumen terkuat yang menentang hipotesisnya.',
            example:
              'Sebelum yakin pada satu kesimpulan, tulis 2 alasan terkuat mengapa kesimpulan itu bisa salah.',
          }),
          makeTopic({
            id: 'st-decision-matrix',
            title: 'Pengambilan Keputusan di Bawah Ketidakpastian & Pre-Mortem',
            description:
              'Menimbang risiko reversibel vs irreversibel dan menemukan potensi kegagalan sebelum proyek dimulai.',
            level: 'Intermediate',
            resources: [
              {
                title: 'HBR — Performing a Project Premortem',
                url: 'https://hbr.org/2007/09/performing-a-project-premortem',
                type: 'article',
              },
            ],
            summary:
              'Keputusan dua arah (mudah dibatalkan bila salah) sebaiknya diputuskan cepat dengan data 70%, sedangkan keputusan satu arah (sulit atau mahal dibatalkan) butuh analisis lebih hati-hati. Teknik Pre-Mortem mengundang tim membayangkan proyek sudah gagal total 6 bulan dari sekarang, lalu menulis penyebab paling mungkinnya.\n\nPendekatan ini melegalkan anggota tim menyuarakan kekhawatiran tersembunyi sebelum terlambat.',
            example:
              'Latihan 15 menit: "Bayangkan rilis ini gagal di hari pertama—tulis 3 penyebab paling masuk akal dan mitigasinya."',
          }),
          makeTopic({
            id: 'st-writing-clarity',
            title: 'Menulis Jelas untuk Berpikir Tajam (Pyramid Principle)',
            description:
              'Menyusun memo, proposal, dan dokumentasi dengan kesimpulan utama di paling depan.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Minto Pyramid Principle Summary',
                url: 'https://www.untapped.com.au/the-pyramid-principle/',
                type: 'guide',
              },
            ],
            summary:
              'Tulisan yang berantakan biasanya mencerminkan pikiran yang masih kabur. Pyramid Principle menyarankan menaruh jawaban atau rekomendasi utama di kalimat pertama, diikuti 2–3 argumen pendukung utama, baru bukti rincinya di bawah.\n\nPembaca sibuk langsung menangkap inti pesan dalam 15 detik pertama tanpa harus membaca cerita pengantar panjang hingga akhir halaman.',
            example:
              'Struktur Memo: Kesimpulan/Rekomendasi -> 3 Alasan Utama -> Data Pendukung & Risiko.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman tingkat lanjut: merancang eksperimen pribadi/tim, model mental lintas disiplin, dan sintesis strategi jangka panjang.',
        topics: [
          makeTopic({
            id: 'st-perdalam-mental-models',
            title: 'Latticework Model Mental Lintas Disiplin',
            description:
              'Meminjam konsep fisika, biologi, ekonomi, dan rekayasa untuk membedah masalah kompleks.',
            level: 'Advanced',
            resources: [
              {
                title: 'Farnam Street Mental Models',
                url: 'https://fs.blog/mental-models/',
                type: 'reference',
              },
            ],
            summary:
              'Orang yang hanya memegang satu palu cenderung menganggap semua masalah adalah paku. Dengan mengumpulkan model mental dari berbagai bidang—seperti Bottleneck dari teknik, Seleksi Alam dari biologi, Opportunity Cost dari ekonomi, dan Inversi dari matematika—Anda memiliki banyak sudut pandang untuk menemukan solusi sederhana atas masalah rumit.',
            example:
              'Inversi: Daripada hanya memikirkan cara membuat aplikasi sukses, daftar 5 hal yang dijamin membuatnya gagal lalu cegah semua itu.',
          }),
          makeTopic({
            id: 'st-perdalam-feedback-culture',
            title: 'Retrospektif Tanpa Menyalahkan (Blameless Post-Mortem)',
            description:
              'Mengubah kegagalan sistem atau kesalahan operasional menjadi perbaikan proses permanen.',
            level: 'Advanced',
            resources: [
              {
                title: 'Google SRE Postmortem Culture',
                url: 'https://sre.google/sre-book/postmortem-culture/',
                type: 'book',
              },
            ],
            summary:
              'Jika reaksi setelah kesalahan adalah mencari kambing hitam dan menghukum individu, karyawan akan menyembunyikan masalah kecil hingga meledak menjadi krisis besar. Blameless Post-Mortem memperlakukan kesalahan manusia sebagai gejala celah sistem: "Mengapa sistem mengizinkan satu tombol salah tekan langsung menghapus data?" lalu menambah pengaman teknisnya.',
            example:
              'Fokus pertanyaan: Bukan "Siapa yang salah?", melainkan "Pengaman apa yang belum ada sehingga kejadian ini lolos?".',
          }),
          makeTopic({
            id: 'st-perdalam-scenario-planning',
            title: 'Scenario Planning & Uji Asumsi Pra-Keputusan (Pre-Mortem)',
            description:
              'Memetakan beberapa skenario masa depan yang masuk akal agar strategi tidak rapuh pada satu ramalan tunggal.',
            level: 'Advanced',
            resources: [
              {
                title: 'HBR — Performing a Project Premortem',
                url: 'https://hbr.org/2007/09/performing-a-project-premortem',
                type: 'article',
              },
            ],
            summary:
              'Rencana yang hanya bagus bila semua berjalan sesuai skenario terbaik sangat rapuh menghadapi guncangan pasar atau perubahan teknologi. Teknik Pre-Mortem mengajak tim membayangkan proyek ini 6 bulan ke depan sudah gagal total, lalu menuliskan penyebab paling masuk akal sebelum proyek dimulai.\n\nDengan cara ini, risiko tersembunyi ditemukan sejak awal ketika biaya memperbaikinya masih sangat murah.',
            example:
              'Pertanyaan Pre-Mortem: "Jika produk ini sepi pengguna 3 bulan setelah rilis, apa 3 penyebab utamanya?"',
          }),
          makeTopic({
            id: 'st-perdalam-leverage-points',
            title: 'Titik Ungkit Sistem (Leverage Points) & Pencegahan Efek Samping',
            description:
              'Mengidentifikasi intervensi kecil bernilai besar dan mengantisipasi dampak lanjutan (second-order effects).',
            level: 'Advanced',
            resources: [
              {
                title: 'Donella Meadows — Leverage Points',
                url: 'https://donellameadows.org/archives/leverage-points-places-to-intervene-in-a-system/',
                type: 'article',
              },
            ],
            summary:
              'Dalam sistem yang kompleks, mendorong lebih keras pada titik yang salah sering kali hanya memindahkan masalah ke bagian lain. Memperbaiki struktur insentif, arus informasi, atau aturan dasar jauh lebih berdampak daripada sekadar menambah target angka.\n\nSelalu tanyakan dampak orde kedua ("lalu setelah kebijakan ini jalan, perilaku baru apa yang muncul?") sebelum mengubah aturan besar.',
            example:
              'Contoh dampak orde kedua: Memberi bonus berdasarkan jumlah baris kode mendorong kode membengkak, bukan lebih efisien.',
          }),
        ],
      },
    ],
  },

  {
    id: 'backend-api-engineer',
    categoryId: 'programming-technology',
    title: 'Backend & API Engineer',
    summary:
      'Merancang REST/GraphQL API yang aman dan cepat, pemodelan SQL/NoSQL, autentikasi JWT/OAuth, caching Redis, antrean latar belakang, dan skalabilitas server.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'be-foundations',
        title: 'Fondasi HTTP, Server & Database Relasional',
        topics: [
          makeTopic({
            id: 'be-http-rest',
            title: 'Anatomi HTTP, Status Code & Desain REST API Bersih',
            description:
              'Memakai metode GET/POST/PUT/DELETE, status 2xx/4xx/5xx, dan struktur endpoint yang konsisten.',
            level: 'Beginner',
            resources: [
              {
                title: 'MDN HTTP Overview',
                url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
                type: 'documentation',
              },
            ],
            summary:
              'Backend berkomunikasi dengan frontend dan aplikasi mobile melalui protokol HTTP. Menggunakan kata benda jamak di URL (seperti `/api/orders`) dipadukan metode standar membuat API mudah ditebak tanpa menghafal ratusan nama rute aneh.\n\nPastikan kode status selalu jujur: 200/201 untuk sukses, 400 untuk input salah, 401/403 untuk masalah login/izin, 404 jika data tidak ada, dan 500 hanya untuk kegagalan server tak terduga.',
            example:
              'GET /api/products?page=1 (200 OK)\nPOST /api/products (201 Created)',
          }),
          makeTopic({
            id: 'be-sql-schema',
            title: 'Pemodelan Skema Database Relasional & Foreign Key',
            description:
              'Merancang tabel ternormalisasi, relasi 1-to-many dan many-to-many, serta migrasi skema yang aman.',
            level: 'Beginner',
            resources: [
              {
                title: 'PostgreSQL Documentation',
                url: 'https://www.postgresql.org/docs/current/',
                type: 'documentation',
              },
            ],
            summary:
              'Database relasional seperti PostgreSQL menjaga integritas data menggunakan tipe kolom ketat, batasan unik, dan Foreign Key agar tidak ada pesanan yang menunjuk ke ID pelanggan yang sudah dihapus.\n\nSimpan setiap perubahan struktur tabel melalui berkas migrasi berversi (Drizzle/Prisma/Flyway) agar database di laptop seluruh tim dan server produksi tetap identik.',
            example:
              'CREATE TABLE orders (\n  id SERIAL PRIMARY KEY,\n  user_id INT NOT NULL REFERENCES users(id),\n  total_cents INT NOT NULL CHECK (total_cents >= 0)\n);',
          }),
          makeTopic({
            id: 'be-validation-errors',
            title: 'Validasi Input Ketat (Zod/Pydantic) & Error Handling Terpusat',
            description:
              'Menolak payload rusak di pintu masuk API sebelum menyentuh logika bisnis maupun database.',
            level: 'Beginner',
            resources: [
              {
                title: 'Zod Schema Validation Docs',
                url: 'https://zod.dev/',
                type: 'documentation',
              },
            ],
            summary:
              'Frontend bisa dimanipulasi atau dilewati menggunakan curl/Postman; karena itu validasi sisi server tidak pernah boleh dilewati. Gunakan skema validasi seperti Zod atau Pydantic untuk memastikan tipe, panjang teks, dan format email/angka benar sebelum diproses.\n\nMiddleware error handler terpusat memastikan pengguna menerima pesan JSON rapi tanpa membocorkan stack trace internal ke publik.',
            example:
              'const CreateUser = z.object({ email: z.string().email(), age: z.number().int().min(13) });',
          }),
          makeTopic({
            id: 'be-auth-hashing',
            title: 'Autentikasi Sesi/JWT, Password Hashing & Otorisasi',
            description:
              'Menyimpan password aman memakai Argon2/bcrypt dan memeriksa kepemilikan data pada setiap endpoint.',
            level: 'Beginner',
            resources: [
              {
                title: 'OWASP Authentication Cheat Sheet',
                url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html',
                type: 'reference',
              },
            ],
            summary:
              'Autentikasi menjawab "Siapa Anda?" sementara Otorisasi menjawab "Apakah Anda boleh mengubah data ini?". Password wajib di-hash dengan salt memakai Argon2id atau bcrypt (bukan MD5/SHA1 yang terlalu cepat ditebak GPU).\n\nUntuk aplikasi web browser, cookie bertanda HttpOnly + Secure + SameSite melindungi token sesi dari pencurian lewat JavaScript.',
            example:
              'Selalu cek `record.ownerId === req.user.id` di server sebelum mengizinkan UPDATE atau DELETE.',
          }),
        ],
      },
      {
        id: 'be-intermediate',
        title: 'Transaksi Database, Caching, Rate Limit & Async Jobs',
        topics: [
          makeTopic({
            id: 'be-acid-transactions',
            title: 'Transaksi Database (ACID) & Pencegahan Race Condition',
            description:
              'Memastikan transfer saldo atau pengurangan stok tidak pernah setengah jalan atau minus akibat request bersamaan.',
            level: 'Intermediate',
            resources: [
              {
                title: 'PostgreSQL Transactions Docs',
                url: 'https://www.postgresql.org/docs/current/tutorial-transactions.html',
                type: 'documentation',
              },
            ],
            summary:
              'Jika dua pengguna membeli barang terakhir secara bersamaan, pengecekan `if (stok > 0)` di kode aplikasi lalu `UPDATE` terpisah bisa membuat stok menjadi -1! Pembaharuan kritis harus dibungkus Transaction (BEGIN ... COMMIT/ROLLBACK) dan pengecekan atomik di SQL (`WHERE stok >= qty`).\n\nJika salah satu langkah gagal di tengah jalan, seluruh transaksi otomatis dibatalkan bersih (Atomicity).',
            example:
              'UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock >= 1 RETURNING stock;',
          }),
          makeTopic({
            id: 'be-caching-redis',
            title: 'Caching dengan Redis & Invalidation Strategy',
            description:
              'Menyimpan hasil query populer di memori agar latensi turun dan database terhindar dari beban berlebih.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Redis Caching Patterns',
                url: 'https://redis.io/docs/latest/develop/',
                type: 'documentation',
              },
            ],
            summary:
              'Pola Cache-Aside memeriksa Redis terlebih dahulu sebelum menyentuh database disk: jika ada (Cache Hit) langsung kembalikan dalam <2ms; jika kosong (Cache Miss) ambil dari DB, simpan ke Redis dengan batas kedaluwarsa (TTL), lalu kirim ke klien.\n\nSelalu pasang TTL pada setiap kunci cache agar data lama tidak menumpuk selamanya atau memakan habis RAM.',
            example:
              'const cached = await redis.get("trending:top20");\nif (cached) return JSON.parse(cached);',
          }),
          makeTopic({
            id: 'be-queues-webhooks',
            title: 'Background Job Queues & Penanganan Webhook Idempoten',
            description:
              'Memindahkan tugas lambat (kirim email, olah video, PDF) ke worker asinkron agar API cepat merespons.',
            level: 'Intermediate',
            resources: [
              {
                title: 'BullMQ Job Queue Guide',
                url: 'https://docs.bullmq.io/',
                type: 'documentation',
              },
            ],
            summary:
              'Endpoint checkout tidak boleh membuat pengguna menunggu 8 detik hanya karena server sedang merender PDF faktur dan menghubungi server email. Masukkan tugas lambat ke antrean latar belakang (BullMQ/Celery) dan langsung kembalikan respons sukses ke pengguna.\n\nUntuk webhook pembayaran eksternal, selalu simpan `event_id` agar pengiriman ulang webhook yang sama tidak memproses pesanan dua kali (Idempotency).',
            example:
              'Simpan idempotency_key unik di DB agar retry jaringan tidak membuat transaksi ganda.',
          }),
          makeTopic({
            id: 'be-ratelimit-pagination',
            title: 'Rate Limiting, Cursor Pagination & API Resilience',
            description:
              'Melindungi server dari spam/DDoS ringan serta mempercepat daftar jutaan baris memakai cursor pagination.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Stripe API Pagination & Rate Limits',
                url: 'https://stripe.com/docs/api/pagination',
                type: 'documentation',
              },
            ],
            summary:
              'Paginasi klasik `OFFSET 100000` memaksa database menghitung dan membuang 100 ribu baris pertama setiap kali halaman dibuka. Cursor Pagination (`WHERE id < last_seen_id LIMIT 20`) memanfaatkan indeks B-Tree secara langsung sehingga halaman ke-10.000 sama cepatnya dengan halaman pertama.\n\nPasangkan Rate Limiter di endpoint sensitif (login, OTP, AI) agar satu klien nakal tidak melumpuhkan pengguna lain.',
            example:
              'SELECT * FROM posts WHERE id < $1 ORDER BY id DESC LIMIT 20;',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman arsitektur backend skala besar: Distributed Systems, Outbox Pattern, Zero-Downtime Migrations, dan OpenTelemetry.',
        topics: [
          makeTopic({
            id: 'be-perdalam-migrations',
            title: 'Zero-Downtime Database Migrations (Expand & Contract)',
            description:
              'Mengubah atau mengganti nama kolom database produksi aktif tanpa menjatuhkan layanan yang sedang berjalan.',
            level: 'Advanced',
            resources: [
              {
                title: 'Prisma / Expand & Contract Pattern',
                url: 'https://www.prisma.io/dataguide/types/relational/expand-and-contract-pattern',
                type: 'guide',
              },
            ],
            summary:
              'Langsung menjalankan `ALTER TABLE RENAME COLUMN` di produksi saat kode versi lama masih berjalan akan memicu error 500 di mana-mana! Pola Expand & Contract memecah perubahan menjadi tiga rilis aman: tambah kolom baru (Expand) -> tulis ke kedua kolom & backfill data lama -> hapus kolom lama setelah semua server menjalankan kode baru (Contract).',
            example:
              'Tahap 1: Tambah kolom baru nullable.\nTahap 2: Dual-write + backfill.\nTahap 3: Hapus kolom lama.',
          }),
          makeTopic({
            id: 'be-perdalam-otel',
            title: 'Distributed Tracing & Structured Observability',
            description:
              'Melacak satu request pengguna melewati API Gateway, worker, dan database memakai Correlation ID.',
            level: 'Advanced',
            resources: [
              {
                title: 'OpenTelemetry Documentation',
                url: 'https://opentelemetry.io/docs/',
                type: 'documentation',
              },
            ],
            summary:
              'Ketika ratusan request masuk setiap detik, log teks biasa bercampur aduk tanpa jelas baris mana milik transaksi siapa. Dengan menyematkan `trace_id` / `request_id` unik di setiap log terstruktur JSON dan OpenTelemetry span, Anda bisa melihat persis query SQL atau layanan eksternal mana yang menyebabkan latensi 3 detik.',
            example:
              'logger.info({ traceId, userId, durationMs: 42 }, "Order created");',
          }),
          makeTopic({
            id: 'be-perdalam-outbox',
            title: 'Transactional Outbox Pattern & Konsistensi Event',
            description:
              'Menjaga agar perubahan database dan pengiriman event ke message broker tidak pernah tidak sinkron.',
            level: 'Advanced',
            resources: [
              {
                title: 'Microservices.io — Transactional Outbox',
                url: 'https://microservices.io/patterns/data/transactional-outbox.html',
                type: 'guide',
              },
            ],
            summary:
              'Jika server memperbarui tabel pesanan lalu gagal mengirim event ke antrean email/pengiriman karena jaringan putus sesaat, sistem menjadi tidak konsisten. Pola Outbox menyimpan catatan event ke tabel `outbox_events` di dalam transaksi database yang sama.\n\nWorker relay terpisah kemudian membaca tabel tersebut dan mengirimkannya ke broker pesan dengan jaminan minimal terkirim sekali (at-least-once delivery).',
            example:
              'BEGIN; INSERT INTO orders ...; INSERT INTO outbox_events ...; COMMIT;',
          }),
          makeTopic({
            id: 'be-perdalam-circuit-breaker',
            title: 'Circuit Breaker, Timeouts & Graceful Degradation',
            description:
              'Mencegah satu layanan pihak ketiga yang melambat meruntuhkan seluruh API utama Anda.',
            level: 'Advanced',
            resources: [
              {
                title: 'Martin Fowler — Circuit Breaker',
                url: 'https://martinfowler.com/bliki/CircuitBreaker.html',
                type: 'article',
              },
            ],
            summary:
              'Tanpa batas waktu (timeout), ketika API mitra eksternal menggantung selama 30 detik, seluruh thread atau koneksi server Anda ikut tersumbat menunggu. Pasang timeout ketat, retry dengan exponential backoff + jitter, dan Circuit Breaker yang memutus sementara panggilan ke layanan bermasalah sambil menampilkan respons cadangan yang anggun.',
            example:
              'fetch(url, { signal: AbortSignal.timeout(3500) }); // Jangan biarkan panggilan eksternal menunggu tanpa batas',
          }),
        ],
      },
    ],
  },

  {
    id: 'biology-genetics',
    categoryId: 'science-mathematics',
    title: 'Biology, Cell & Genetics Foundations',
    summary:
      'Memahami sel sebagai unit kehidupan, DNA dan sintesis protein, genetika pewarisan sifat, evolusi, hingga ekologi dan bioteknologi modern.',
    level: 'Beginner → Advanced',
    phases: [
      {
        id: 'bio-foundations',
        title: 'Fondasi Sel, Biomolekul & Metabolisme',
        topics: [
          makeTopic({
            id: 'bio-cell-structure',
            title: 'Struktur Sel Prokariotik vs Eukariotik & Organel Inti',
            description:
              'Mengenal fungsi membran sel, nukleus, mitokondria, ribosom, dan perbedaan sel hewan serta tumbuhan.',
            level: 'Beginner',
            resources: [
              {
                title: 'Khan Academy — Structure of a Cell',
                url: 'https://www.khanacademy.org/science/biology/structure-of-a-cell',
                type: 'course',
              },
            ],
            summary:
              'Semua makhluk hidup tersusun dari sel. Sel prokariotik (bakteri) berukuran kecil tanpa membran inti, sedangkan sel eukariotik (tumbuhan, hewan, jamur) memiliki ruang-ruang organel khusus: nukleus menyimpan DNA, ribosom merakit protein, dan mitokondria menghasilkan energi ATP.\n\nMembran plasma bersifat selektif permeabel—mengatur zat apa yang boleh masuk dan keluar demi menjaga keseimbangan internal sel (homeostasis).',
            example:
              'Analogi pabrik: Nukleus = ruang cetak biru/CEO, Ribosom = mesin perakit, Mitokondria = pembangkit listrik.',
          }),
          makeTopic({
            id: 'bio-biomolecules',
            title: 'Empat Makromolekul Kehidupan & Enzim',
            description:
              'Memahami peran karbohidrat, lipid, protein, asam nukleat, serta cara kerja enzim mempercepat reaksi biokimia.',
            level: 'Beginner',
            resources: [
              {
                title: 'Khan Academy — Macromolecules',
                url: 'https://www.khanacademy.org/science/biology/macromolecules',
                type: 'course',
              },
            ],
            summary:
              'Tubuh dibangun dari empat kelompok molekul besar: karbohidrat (sumber energi cepat), lipid (penyusun membran sel dan cadangan energi), protein (struktur, sinyal, dan enzim katalisator), serta asam nukleat DNA/RNA (penyimpan cetak biru genetik).\n\nEnzim mempercepat reaksi kimia di suhu tubuh tanpa ikut habis bereaksi, namun bentuk 3D-nya sensitif terhadap suhu ekstrem dan perubahan pH.',
            example:
              'Suhu demam terlalu tinggi (>41°C) berbahaya karena dapat merusak bentuk 3D protein enzim (denaturasi).',
          }),
          makeTopic({
            id: 'bio-metabolism',
            title: 'Respirasi Seluler (ATP) & Fotosintesis',
            description:
              'Memahami alur energi dari cahaya matahari menjadi glukosa hingga bahan bakar ATP bagi seluruh sel.',
            level: 'Beginner',
            resources: [
              {
                title: 'Khan Academy — Cellular Respiration',
                url: 'https://www.khanacademy.org/science/biology/cellular-respiration-and-fermentation',
                type: 'course',
              },
            ],
            summary:
              'Tumbuhan menangkap energi matahari lewat fotosintesis untuk merangkai CO₂ dan air menjadi glukosa dan oksigen. Sebaliknya, sel hewan dan tumbuhan memecah glukosa di dalam mitokondria (respirasi aerobik) untuk mengisi ulang molekul energi universal bernama ATP.\n\nSaat otot kehabisan pasokan oksigen ketika sprint cepat, sel melakukan fermentasi sementara menghasilkan ATP lebih sedikit disertai asam laktat.',
            example:
              'Fotosintesis: 6CO₂ + 6H₂O + Cahaya -> C₆H₁₂O₆ + 6O₂ (berlawanan arah dengan respirasi aerobik).',
          }),
          makeTopic({
            id: 'bio-cell-division',
            title: 'Siklus Sel: Mitosis (Pertumbuhan) vs Meiosis (Reproduksi)',
            description:
              'Memahami bagaimana satu sel membelah menghasilkan sel identik atau sel gamet dengan setengah jumlah kromosom.',
            level: 'Beginner',
            resources: [
              {
                title: 'Khan Academy — Cell Division',
                url: 'https://www.khanacademy.org/science/biology/cellular-molecular-biology',
                type: 'course',
              },
            ],
            summary:
              'Luka di kulit sembuh dan tubuh tumbuh besar melalui Mitosis: satu sel induk menyalin DNA-nya lalu membelah menjadi dua sel anak identik secara genetik (2n -> 2n).\n\nSebaliknya, pembelahan Meiosis khusus membentuk sel sperma dan ovum dengan jumlah kromosom separuhnya (2n -> n) serta menukar segmen kromosom (crossing over) sehingga setiap individu memiliki kombinasi sifat unik.',
            example:
              'Manusia: Sel tubuh 46 kromosom (mitosis menjaga tetap 46), sel gamet 23 kromosom (meiosis membagi dua).',
          }),
        ],
      },
      {
        id: 'bio-genetics',
        title: 'Genetika Molekuler, Pewarisan Sifat & Evolusi',
        topics: [
          makeTopic({
            id: 'bio-central-dogma',
            title: 'Dogma Sentral Biologi: Replikasi DNA, Transkripsi & Translasi',
            description:
              'Menelusuri bagaimana urutan basa A-T-C-G di DNA diterjemahkan oleh mRNA dan ribosom menjadi protein.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Nature Scitable — Central Dogma',
                url: 'https://www.nature.com/scitable/topic/gene-expression-and-regulation-15/',
                type: 'reference',
              },
            ],
            summary:
              'Informasi genetik mengalir satu arah utama: DNA di dalam inti sel disalin menjadi pesan sementara bernama mRNA (Transkripsi), lalu mRNA keluar menuju ribosom untuk dibaca tiga huruf demi tiga huruf (kodon) guna merangkai asam amino menjadi rantai protein fungsional (Translasi).\n\nMeski setiap sel di tubuh Anda punya DNA yang persis sama, sel mata dan sel otot tampak berbeda karena perbedaan gen mana yang "dinyalakan" (ekspresi gen).',
            example:
              'DNA (TAC) -> transkripsi ke mRNA (AUG) -> translasi di ribosom menjadi asam amino Metionin (Start).',
          }),
          makeTopic({
            id: 'bio-mendel',
            title: 'Hukum Mendel, Alel Dominan-Resesif & Kotak Punnett',
            description:
              'Menghitung peluang pewarisan sifat genetik dari induk kepada keturunan.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Khan Academy — Classical Genetics',
                url: 'https://www.khanacademy.org/science/biology/classical-genetics',
                type: 'course',
              },
            ],
            summary:
              'Setiap gen memiliki dua salinan (alel) yang diwariskan satu dari ibu dan satu dari ayah. Alel dominan (misal B) menutupi penampakan alel resesif (b) pada individu heterozigot (Bb), namun alel resesif tetap bisa diwariskan tersembunyi ke generasi berikutnya.\n\nDengan diagram Punnett Square, kita memprediksi rasio genotipe dan fenotipe keturunan dari persilangan tertentu.',
            example:
              'Persilangan Bb x Bb -> peluang genotipe: 25% BB, 50% Bb, 25% bb (rasio fenotipe dominan:resesif = 3:1).',
          }),
          makeTopic({
            id: 'bio-evolution',
            title: 'Variasi Genetik, Mutasi & Seleksi Alam',
            description:
              'Memahami mekanisme adaptasi populasi terhadap perubahan lingkungan dari generasi ke generasi.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Understanding Evolution (UC Berkeley)',
                url: 'https://evolution.berkeley.edu/evolution-101/',
                type: 'guide',
              },
            ],
            summary:
              'Individu tidak berevolusi selama hidupnya karena "ingin beradaptasi"—melainkan populasi yang berubah seiring generasi karena seleksi alam. Mutasi acak dan rekombinasi menciptakan variasi sifat; individu yang sifatnya paling cocok menghadapi tantangan lingkungan (seperti bakteri yang kebal antibiotik) lebih banyak bertahan hidup dan mewariskan gennya.\n\nPemahaman ini menjelaskan mengapa penggunaan antibiotik yang tidak tuntas mempercepat munculnya kuman kebal obat.',
            example:
              'Resistensi antibiotik: Kuman yang kebetulan memiliki mutasi kebal bertahan hidup -> berkembang biak mendominasi populasi.',
          }),
          makeTopic({
            id: 'bio-ecology',
            title: 'Ekologi, Aliran Energi Trofik & Siklus Biogeokimia',
            description:
              'Memahami saling ketergantungan produsen, konsumen, dekomposer, serta siklus karbon dan nitrogen.',
            level: 'Intermediate',
            resources: [
              {
                title: 'Khan Academy — Ecology',
                url: 'https://www.khanacademy.org/science/biology/ecology',
                type: 'course',
              },
            ],
            summary:
              'Dalam rantai makanan, hanya sekitar 10% energi yang diteruskan dari satu tingkat trofik ke tingkat di atasnya (sisanya terpakai untuk gerak dan dilepas sebagai panas), itulah sebabnya jumlah predator puncak selalu jauh lebih sedikit daripada tumbuhan.\n\nMikroorganisme pengurai (dekomposer) dan bakteri penambat nitrogen menjaga agar unsur hara tidak habis terjebak di sisa organisme mati.',
            example:
              'Aturan 10%: 10.000 kkal di tumbuhan -> ~1.000 kkal di herbivora -> ~100 kkal di karnivora tingkat 1.',
          }),
        ],
      },
      {
        id: 'perdalam',
        title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
        isPerdalam: true,
        description:
          'Pendalaman biologi modern: Bioteknologi CRISPR, Bioinformatika Sekuens DNA, dan Ekspresi Gen Epigenetik.',
        topics: [
          makeTopic({
            id: 'bio-perdalam-crispr',
            title: 'Rekayasa Genetika Modern: PCR & Penyuntingan Gen CRISPR-Cas9',
            description:
              'Memahami cara memperbanyak DNA di lab (PCR) dan memotong urutan DNA spesifik memakai panduan RNA.',
            level: 'Advanced',
            resources: [
              {
                title: 'Broad Institute CRISPR Overview',
                url: 'https://www.broadinstitute.org/what-broad/areas-focus/project-spotlight/questions-and-answers-about-crispr',
                type: 'reference',
              },
            ],
            summary:
              'Teknik PCR (Polymerase Chain Reaction) menyalin satu fragmen DNA menjadi miliaran salinan hanya dalam beberapa jam lewat siklus pemanasan-pendinginan, menjadi tulang punggung tes diagnostik genetik. Sementara sistem CRISPR-Cas9 meminjam mekanisme pertahanan alami bakteri terhadap virus sebagai "gunting molekuler" yang dipandu RNA pencocok untuk menyunting gen sasaran dengan presisi tinggi.',
            example:
              '3 langkah PCR per siklus: Denaturasi (~95°C) -> Annealing primer (~55°C) -> Elongasi polimerase (~72°C).',
          }),
          makeTopic({
            id: 'bio-perdalam-bioinfo',
            title: 'Pengantar Bioinformatika & Penyelarasan Sekuens (BLAST)',
            description:
              'Menggunakan komputasi untuk membandingkan gen antar spesies dan menafsirkan fungsi protein.',
            level: 'Advanced',
            resources: [
              {
                title: 'NCBI BLAST Portal',
                url: 'https://blast.ncbi.nlm.nih.gov/Blast.cgi',
                type: 'interactive',
              },
            ],
            summary:
              'Sekuens genom modern menghasilkan miliaran huruf basa yang tidak mungkin dibaca manual dengan mata. Bioinformatika memakai algoritma pencocokan sekuens seperti BLAST dan basis data terbuka (NCBI, UniProt, Ensembl) untuk menemukan kesamaan gen antar organisme—misalnya menemukan versi gen manusia pada lalat buah atau tikus guna riset penyakit.',
            example:
              'Anda bisa mencoba mencari gen langsung di tool BioScope milik Trove!',
          }),
          makeTopic({
            id: 'bio-perdalam-epigenetics',
            title: 'Regulasi Epigenetik & Ekspresi Gen Tanpa Mengubah Urutan DNA',
            description:
              'Memahami bagaimana metilasi DNA dan modifikasi histon menyalakan atau mematikan gen sesuai kondisi lingkungan.',
            level: 'Advanced',
            resources: [
              {
                title: 'Learn.Genetics — Epigenetics (Utah)',
                url: 'https://learn.genetics.utah.edu/content/epigenetics/',
                type: 'guide',
              },
            ],
            summary:
              'Walaupun urutan huruf DNA di sel saraf dan sel hati identik, bentuk serta tugas kedua sel jauh berbeda. Epigenetika mengatur gen mana yang mudah dibaca oleh mesin transkripsi lewat penanda kimia pada histon dan metilasi DNA.\n\nFaktor gaya hidup, nutrisi, dan stres dapat memengaruhi penanda epigenetik tanpa mengubah satu huruf pun pada kode DNA dasar.',
            example:
              'DNA = buku resep lengkap; Epigenetika = pembatas halaman & klip yang menentukan resep mana yang dibuka di sel tertentu.',
          }),
          makeTopic({
            id: 'bio-perdalam-synthetic-bio',
            title: 'Bioteknologi Terapan: Insulin Rekombinan & Vaksin mRNA',
            description:
              'Melihat penerapan langsung dogma sentral dan rekayasa plasmid di industri medis modern.',
            level: 'Advanced',
            resources: [
              {
                title: 'Khan Academy — Biotechnology',
                url: 'https://www.khanacademy.org/science/biology/biotech-dna-technology',
                type: 'course',
              },
            ],
            summary:
              'Di masa lalu, insulin medis harus diekstrak dari pankreas hewan dalam jumlah terbatas. Dengan menyisipkan gen insulin manusia ke plasmid bakteri E. coli yang dibiakkan dalam bioreaktor steril, bakteri memproduksi insulin identik manusia dalam skala massal.\n\nPrinsip serupa mendasari vaksin mRNA yang menitipkan instruksi sementara pembuatan satu bagian protein virus agar sistem imun berlatih mengenali ancaman dengan aman.',
            example:
              'Alur Insulin Rekombinan: Gen Insulin Manusia + Plasmid -> Masuk ke Bakteri -> Fermentasi -> Pemurnian Insulin.',
          }),
        ],
      },
    ],
  },
];


/**
 * Konten Ringkasan, Contoh, & Latihan Soal tambahan untuk roadmap bawaan API
 * yang belum memiliki ringkasan panjang bawaan.
 */
export const ENRICHED_TOPIC_CONTENT = {
  'python-setup': {
    summary:
      'Sebelum menulis program Python, Anda perlu memasang interpreter Python 3 resmi di sistem operasi (Windows, macOS, atau Linux) lalu memastikan perintah `python` atau `python3` dikenali oleh terminal. Di Windows, penting mencentang opsi "Add Python to PATH" saat instalasi agar terminal bisa memanggil Python dari folder mana saja.\n\nSelain mode interaktif (REPL) untuk mencoba satu-dua baris kode secara cepat, pengembang menulis program di berkas berekstensi `.py` memakai editor seperti VS Code dan memisahkan pustaka proyek menggunakan virtual environment (`venv`) agar proyek berbeda tidak saling bentrok versinya.',
    example:
      '# Membuat lingkungan terisolasi per proyek (terminal)\npython -m venv .venv\n# Menjalankan file program utama\npython main.py',
    quizzes: [
      {
        question: 'Apa fungsi utama Virtual Environment (`venv`) saat membangun proyek Python?',
        options: [
          'Mempercepat prosesor komputer dua kali lipat',
          'Mengisolasi versi pustaka/paket per proyek agar proyek berbeda tidak saling bentrok',
          'Mengubah kode Python menjadi aplikasi Android otomatis',
          'Menghapus kebutuhan menginstal Python di komputer',
        ],
        correctIndex: 1,
        correctExplanation:
          'Benar! Setiap proyek bisa memakai versi pustaka berbeda tanpa merusak proyek lain karena paket dipasang terpisah di dalam folder `.venv` milik proyek tersebut.',
        wrongExplanations: [
          'Kurang tepat. `venv` mengatur isolasi direktori paket, bukan mempercepat hardware CPU.',
          '',
          'Kurang tepat. `venv` bukan alat kompilasi ke platform mobile.',
          'Kurang tepat. Interpreter Python tetap harus terpasang terlebih dahulu untuk membuat `venv`.',
        ],
      },
    ],
  },
  'python-syntax': {
    summary:
      'Variabel di Python bekerja seperti label nama yang menunjuk ke sebuah nilai di memori—Anda tidak perlu mendeklarasikan tipe datanya secara manual karena Python menggunakan pengetikan dinamis (`dynamic typing`). Empat tipe data paling dasar adalah `int` (bilangan bulat seperti 42), `float` (desimal seperti 3.14), `str` (teks di dalam kutip), dan `bool` (`True` atau `False`).\n\nBerbeda dengan bahasa lain yang memakai kurung kurawal `{ }`, Python memakai indentasi (spasi di awal baris, umumnya 4 spasi) untuk menentukan struktur blok kode, sehingga kerapian penulisan langsung menjadi bagian dari sintaks bahasa.',
    example:
      'nama_produk = "Keyboard Mekanik"   # str\nharga = 450000                    # int\ndiskon = 0.15                     # float\ntersedia = True                   # bool\nharga_akhir = int(harga * (1 - diskon))',
    quizzes: [
      {
        question: 'Apa hasil ekspresi Python `int("15") + 5`?',
        options: ['"155"', '20', 'TypeError', '15.5'],
        correctIndex: 1,
        correctExplanation:
          'Tepat! `int("15")` mengonversi teks `"15"` menjadi bilangan bulat `15`, lalu dijumlahkan dengan `5` menghasilkan `20`.',
        wrongExplanations: [
          'Kurang tepat. Penggabungan string `"155"` terjadi jika `"15" + "5"`, bukan setelah dikonversi ke `int`.',
          '',
          'Kurang tepat. TypeError baru muncul jika kita menjumlahkan `"15" + 5` tanpa mengonversinya lebih dulu.',
          'Kurang tepat. Keduanya bilangan bulat (`int`), sehingga hasilnya juga `int`.',
        ],
      },
    ],
  },
  'python-control-flow': {
    summary:
      'Program jarang berjalan lurus dari baris pertama sampai terakhir tanpa membuat keputusan. Percabangan `if`, `elif`, dan `else` mengevaluasi kondisi logika untuk memilih jalur eksekusi yang tepat. Pastikan urutan kondisi dari yang paling spesifik/tinggi lebih dulu agar tidak tertangkap kondisi umum lebih awal.\n\nUntuk tugas berulang, perulangan `for` dipakai saat kita menyusuri kumpulan item (list, teks, atau `range`), sedangkan `while` terus mengulang selama syarat tertentu masih bernilai benar. Kata kunci `break` menghentikan loop lebih cepat saat target ditemukan, sementara `continue` melompati sisa iterasi saat ini ke putaran berikutnya.',
    example:
      'nilai_ujian = [85, 42, 90, 67]\nfor nilai in nilai_ujian:\n    if nilai >= 75:\n        print(f"Lulus ({nilai})")\n    else:\n        print(f"Remedial ({nilai})")',
    quizzes: [
      {
        question: 'Apa perbedaan utama `break` dan `continue` di dalam perulangan `for` / `while`?',
        options: [
          '`break` menghentikan seluruh loop, sedangkan `continue` melompati sisa putaran saat ini ke iterasi berikutnya',
          '`break` melompati satu iterasi, sedangkan `continue` menghentikan program total',
          'Keduanya memiliki fungsi yang persis sama',
          '`continue` hanya bisa dipakai di luar perulangan',
        ],
        correctIndex: 0,
        correctExplanation:
          'Benar! `break` keluar sepenuhnya dari blok loop, sedangkan `continue` langsung melompat ke putaran loop selanjutnya.',
        wrongExplanations: [
          '',
          'Terbalik! Justru `break` yang menghentikan loop, dan `continue` yang melompat ke iterasi berikutnya.',
          'Kurang tepat. Keduanya mengendalikan alur loop dengan cara berbeda.',
          'Kurang tepat. Baik `break` maupun `continue` hanya valid di dalam blok perulangan.',
        ],
      },
    ],
  },
  'python-functions': {
    summary:
      'Menulis kode berulang kali dengan copy-paste membuat perbaikan bug menjadi mimpi buruk karena kita harus mengedit di sepuluh tempat berbeda. Fungsi (`def`) membungkus satu tugas logis ke dalam unit terpisah yang dapat dipanggil ulang dengan masukan berbeda melalui parameter dan mengembalikan hasil memakai `return`.\n\nPahami perbedaan penting antara `print()` (hanya mencetak teks ke layar agar terlihat manusia) dan `return` (mengembalikan nilai hasil ke kode pemanggil agar bisa diolah atau disimpan ke variabel). Variabel yang dibuat di dalam fungsi bersifat lokal (local scope) sehingga tidak mengotori bagian program lain.',
    example:
      'def hitung_diskon(harga: float, persen: float = 10) -> float:\n    potongan = harga * (persen / 100)\n    return harga - potongan\n\ntotal = hitung_diskon(200000, 20)  # 160000.0',
    quizzes: [
      {
        question: 'Jika sebuah fungsi hanya memanggil `print(a + b)` tanpa perintah `return`, apa yang dikembalikannya saat disimpan ke variabel `x = tambah(2, 3)`?',
        options: ['Angka 5', 'String "5"', 'None', 'Error sintaks'],
        correctIndex: 2,
        correctExplanation:
          'Tepat! Di Python, fungsi tanpa statement `return` secara otomatis mengembalikan nilai khusus `None`, walaupun hasil `5` sempat tercetak di layar.',
        wrongExplanations: [
          'Kurang tepat. `print()` hanya menampilkan teks ke konsol dan tidak mengirimkan angka `5` kembali ke pemanggil.',
          'Kurang tepat. `print()` tidak mengembalikan string apa pun.',
          '',
          'Kurang tepat. Sintaksnya valid; Python mengembalikan `None` secara default.',
        ],
      },
    ],
  },
  'python-collections': {
    summary:
      'Memilih struktur data yang tepat membuat kode lebih ringkas dan jauh lebih cepat. Python menyediakan empat koleksi inti: `list` (berurutan, bisa diubah, boleh duplikat — cocok untuk daftar antrean/item), `tuple` (berurutan tetapi tidak bisa diubah setelah dibuat — cocok untuk koordinat atau data tetap), `set` (himpunan tanpa duplikat dan pencarian keanggotaan sangat cepat), serta `dict` (pasangan kunci-nilai untuk mencari data berdasarkan ID atau nama secara instan).\n\nMengerti kapan memakai `set` atau `dict` dibanding memindai `list` panjang dengan loop menghemat waktu eksekusi dari detik menjadi milidetik.',
    example:
      'stok_gudang = {"laptop": 12, "mouse": 45}\ntags_unik = {"python", "api", "python"}  # otomatis hanya 2 item unik\nkoordinat = (-6.2088, 106.8456)       # tuple tetap',
    quizzes: [
      {
        question: 'Struktur data Python mana yang paling tepat untuk menyimpan daftar ID unik dan mengecek apakah suatu ID sudah ada dalam O(1)?',
        options: ['tuple', 'list', 'set', 'string'],
        correctIndex: 2,
        correctExplanation:
          'Benar! `set` secara otomatis membuang elemen duplikat dan memakai tabel hash sehingga pengecekan `id in my_set` berlangsung dalam waktu konstan O(1).',
        wrongExplanations: [
          'Kurang tepat. `tuple` mengizinkan duplikat dan pencariannya memindai elemen satu per satu.',
          'Kurang tepat. `list` mengizinkan duplikat dan pencarian `in` pada list besar memakan waktu linear O(n).',
          '',
          'Kurang tepat. `string` hanya menyimpan urutan karakter teks.',
        ],
      },
    ],
  },
  'python-files': {
    summary:
      'Data program akan hilang begitu aplikasi ditutup jika tidak disimpan ke berkas atau database. Di Python, pembukaan berkas selalu disarankan menggunakan blok `with open(...) as f:` (context manager) karena berkas akan otomatis ditutup aman meskipun terjadi error di tengah proses.\n\nUntuk pertukaran data terstruktur dengan web API atau spreadsheet, Python menyediakan modul bawaan `json` (untuk objek bersarang layaknya dictionary/list) dan `csv` (untuk data tabel datar). Selalu tentukan `encoding="utf-8"` agar karakter non-ASCII dan emoji tidak rusak di Windows.',
    example:
      'import json\ndata = {"pengguna": "Raka", "level": 3}\nwith open("profil.json", "w", encoding="utf-8") as f:\n    json.dump(data, f, indent=2)',
    quizzes: [
      {
        question: 'Mengapa disarankan membuka berkas memakai blok `with open(...) as f:` daripada hanya `f = open(...)`?',
        options: [
          'Agar file otomatis tertutup rapi begitu blok selesai, bahkan jika terjadi error',
          'Agar ukuran file di harddisk menyusut setengahnya',
          'Karena `open()` tanpa `with` tidak bisa membaca file JSON',
          'Agar file terkunci menjadi hanya-baca selamanya',
        ],
        correctIndex: 0,
        correctExplanation:
          'Benar! Context manager `with` menjamin metode `.close()` selalu dipanggil saat keluar blok, mencegah kebocoran file handle atau data yang belum sempat tersimpan sempurna.',
        wrongExplanations: [
          '',
          'Kurang tepat. `with` tidak melakukan kompresi ukuran berkas.',
          'Kurang tepat. Bisa saja, namun berisiko lupa menutup file ketika muncul exception.',
          'Kurang tepat. Mode akses bergantung pada argumen `"r"`, `"w"`, atau `"a"`, bukan kata kunci `with`.',
        ],
      },
    ],
  },
};
