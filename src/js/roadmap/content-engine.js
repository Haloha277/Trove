import {
  EXTRA_CATEGORIES,
  EXTRA_ROADMAPS,
  API_PHASE_EXPANSIONS,
  PERDALAM_PHASES_BY_ROADMAP,
  ENRICHED_TOPIC_CONTENT,
} from './catalog-data.js';
import { API_STEM_TOPIC_DETAILS } from './api-details-stem.js';
import { API_HUM_TOPIC_DETAILS } from './api-details-hum.js';

const PUTER_SDK_URL = 'https://js.puter.com/v2/';
const sourceSummaryCache = new Map();

/**
 * Kamus istilah inti lintas bidang untuk menjelaskan kata/istilah yang dipilih
 * lewat tombol "Select" di setiap Ringkasan secara instan tanpa perlu login.
 */
const DOMAIN_GLOSSARY = {
  variabel: {
    term: 'Variabel',
    definition: 'Wadah bernama di memori komputer untuk menyimpan nilai (angka, teks, atau objek) agar dapat dipakai ulang atau diubah selama program berjalan.',
    analogy: 'Bayangkan kotak penyimpanan berlabel "harga" yang isinya bisa Anda ganti kapan saja.',
  },
  sintaks: {
    term: 'Sintaks',
    definition: 'Aturan penulisan kata kunci, tanda baca, dan struktur kode agar dimengerti oleh interpreter atau compiler bahasa pemrograman.',
    analogy: 'Seperti tata bahasa dan ejaan baku agar kalimat tidak membingungkan pembaca.',
  },
  fungsi: {
    term: 'Fungsi (Function)',
    definition: 'Blok kode terpisah yang diberi nama untuk menjalankan satu tugas spesifik, menerima input (parameter), dan mengembalikan hasil (return).',
    analogy: 'Mesin pembuat jus: Anda masukkan buah (parameter), mesin bekerja, lalu mengeluarkan segelas jus (return value).',
  },
  parameter: {
    term: 'Parameter',
    definition: 'Variabel masukan yang didefinisikan pada sebuah fungsi agar fungsi tersebut dapat bekerja secara fleksibel dengan data berbeda.',
    analogy: 'Slot bahan pada resep masakan yang diisi takaran nyata saat Anda mulai memasak.',
  },
  return: {
    term: 'Return Value',
    definition: 'Nilai keluaran yang dikirim kembali oleh sebuah fungsi ke bagian kode yang memanggilnya untuk diproses lebih lanjut.',
    analogy: 'Kembalian atau struk hasil dari mesin kasir, bukan sekadar ucapan di layar.',
  },
  loop: {
    term: 'Perulangan (Loop)',
    definition: 'Struktur kendali untuk mengeksekusi blok kode berulang kali secara otomatis selama syarat masih terpenuhi atau untuk setiap elemen daftar.',
    analogy: 'Menyiram setiap pot tanaman di barisan dari pot pertama sampai pot terakhir secara berurutan.',
  },
  perulangan: {
    term: 'Perulangan (Loop)',
    definition: 'Mekanisme mengulang instruksi yang sama secara otomatis menggunakan `for` atau `while` tanpa menulis kode berulang-ulang.',
    analogy: 'Daftar putar lagu yang otomatis memutar track dari awal sampai habis.',
  },
  percabangan: {
    term: 'Percabangan (Conditional)',
    definition: 'Pengambilan keputusan dalam program menggunakan `if`, `elif/else if`, dan `else` untuk memilih jalur kode berdasarkan syarat bernilai benar atau salah.',
    analogy: 'Persimpangan jalan dengan rambu: jika hujan bawa payung, jika cerah pakai kacamata.',
  },
  array: {
    term: 'Array / List',
    definition: 'Struktur data berurutan yang menyimpan banyak item dalam satu variabel dengan indeks posisi mulai dari 0.',
    analogy: 'Rak loker bernomor 0, 1, 2, 3 yang masing-masing bisa menyimpan satu barang.',
  },
  list: {
    term: 'List',
    definition: 'Kumpulan elemen terurut yang dapat diubah isinya (mutable) dan mengizinkan elemen duplikat.',
    analogy: 'Daftar belanja yang bisa ditambah, dicoret, atau diurutkan ulang kapan saja.',
  },
  dictionary: {
    term: 'Dictionary / Map / Object',
    definition: 'Struktur data pasangan kunci-nilai (key-value) untuk mencari data secara instan berdasarkan nama kuncinya.',
    analogy: 'Kamus sungguhan: Anda langsung membuka kata kunci untuk melihat artinya tanpa membaca halaman satu per satu.',
  },
  asinkron: {
    term: 'Asinkron (Asynchronous)',
    definition: 'Pola eksekusi di mana program tidak menunggu proses lambat (seperti panggilan jaringan/API) selesai sambil membekukan layar, melainkan lanjut bekerja lalu menangani hasilnya saat siap.',
    analogy: 'Memesan kopi di kafe lalu duduk membaca buku sambil menunggu nomor antrean dipanggil, alih-alih mematung di depan kasir.',
  },
  api: {
    term: 'API (Application Programming Interface)',
    definition: 'Kontrak antarmuka dan kumpulan endpoint resmi yang memungkinkan satu aplikasi meminta data atau layanan dari aplikasi/server lain.',
    analogy: 'Pelayan restoran yang membawa pesanan Anda ke dapur (server) dan mengantar hasilnya kembali ke meja Anda (client).',
  },
  json: {
    term: 'JSON (JavaScript Object Notation)',
    definition: 'Format pertukaran data teks ringan berbasis pasangan kunci-nilai dan daftar yang mudah dibaca manusia maupun mesin.',
    analogy: 'Formulir standar berisi label dan isian yang dipahami semua bahasa pemrograman.',
  },
  dom: {
    term: 'DOM (Document Object Model)',
    definition: 'Representasi struktur pohon dari elemen HTML halaman web di memori browser yang dapat dibaca dan diubah oleh JavaScript secara langsung.',
    analogy: 'Peta susunan balok bangunan halaman web yang bisa digeser atau diganti warnanya lewat skrip.',
  },
  semantik: {
    term: 'Semantik (Semantic HTML)',
    definition: 'Pemilihan tag HTML berdasarkan makna dan perannya (seperti `<nav>`, `<main>`, `<button>`) bukan sekadar kotak `<div>`, agar dipahami browser dan screen reader.',
    analogy: 'Memberi label jelas pada setiap ruangan gedung ("Pintu Keluar", "Tangga") dibanding pintu polos tanpa tanda.',
  },
  aksesibilitas: {
    term: 'Aksesibilitas (a11y)',
    definition: 'Praktik merancang situs dan aplikasi agar dapat digunakan nyaman oleh semua orang termasuk pengguna keyboard dan pembaca layar.',
    analogy: 'Membuat gedung memiliki tangga sekaligus jalur landai (ramp) dan papan braille.',
  },
  docker: {
    term: 'Docker Container',
    definition: 'Unit terisolasi ringan yang membungkus aplikasi beserta seluruh dependensi sistemnya agar berjalan konsisten di laptop maupun server.',
    analogy: 'Kontainer pengiriman standar yang bisa diangkut kapal, truk, atau kereta tanpa membongkar isi barang di dalamnya.',
  },
  kubernetes: {
    term: 'Kubernetes',
    definition: 'Platform orkestrasi container untuk menjalankan, menskalakan otomatis, dan memulihkan aplikasi di banyak server sekaligus.',
    analogy: 'Manajer pelabuhan otomatis yang mengatur ribuan kontainer dan mengganti kapal rusak seketika.',
  },
  enkripsi: {
    term: 'Enkripsi',
    definition: 'Proses mengacak data asli menjadi kode tak terbaca menggunakan kunci kriptografi sehingga hanya pemilik kunci yang sah dapat membukanya kembali.',
    analogy: 'Mengirim surat di dalam brankas terkunci yang hanya bisa dibuka oleh kunci milik penerima.',
  },
  hashing: {
    term: 'Hashing',
    definition: 'Transformasi satu arah yang mengubah teks panjang apa pun menjadi sidik jari tetap dan tidak bisa dikembalikan ke teks aslinya—dipakai untuk verifikasi password dan integritas file.',
    analogy: 'Mengubah buah menjadi selai: mudah mengecek apakah bahan yang sama menghasilkan selai yang sama, tetapi mustahil mengembalikan selai menjadi buah utuh.',
  },
  sql: {
    term: 'SQL (Structured Query Language)',
    definition: 'Bahasa standar untuk mengambil, menyaring, menggabungkan, dan memodifikasi data di database relasional seperti PostgreSQL atau MySQL.',
    analogy: 'Perintah terstruktur kepada petugas arsip untuk mencari dan merangkum dokumen di lemari tabel.',
  },
  overfitting: {
    term: 'Overfitting',
    definition: 'Kondisi ketika model Machine Learning terlalu menghafal detail dan noise data latih sehingga tampil hebat saat latihan namun buruk pada data baru.',
    analogy: 'Siswa yang menghafal urutan jawaban tryout persis, lalu bingung saat angka soal ujian diganti.',
  },
  vektor: {
    term: 'Vektor',
    definition: 'Besaran atau daftar angka terurut yang memiliki nilai dan arah (dalam fisika) atau mewakili fitur data/makna (dalam AI & aljabar linear).',
    analogy: 'Koordinat arah langkah (3 langkah ke timur, 4 langkah ke utara) atau daftar skor ciri sebuah benda.',
  },
  matriks: {
    term: 'Matriks',
    definition: 'Susunan angka berbentuk tabel dua dimensi (baris dan kolom) yang menjadi inti komputasi grafik 3D, fisika, dan jaringan saraf tiruan.',
    analogy: 'Lembar Excel terstruktur tempat seluruh kolom dapat dikalikan dan ditransformasikan sekaligus.',
  },
  turunan: {
    term: 'Turunan (Derivative)',
    definition: 'Ukuran laju perubahan sesaat dari suatu fungsi—misalnya kecepatan adalah turunan jarak terhadap waktu.',
    analogy: 'Angka pada speedometer mobil Anda pada detik tertentu, bukan kecepatan rata-rata sepanjang perjalanan.',
  },
  integral: {
    term: 'Integral',
    definition: 'Akumulasi atau penjumlahan total perubahan kecil secara kontinu—secara geometri setara menghitung luas di bawah kurva.',
    analogy: 'Menjumlahkan jarak tempuh dari bacaan kecepatan tiap detik untuk mengetahui total kilometer perjalanan.',
  },
  probabilitas: {
    term: 'Probabilitas',
    definition: 'Ukuran matematis antara 0 dan 1 (atau 0%–100%) mengenai seberapa besar peluang suatu peristiwa terjadi.',
    analogy: 'Peluang muncul sisi angka saat melempar koin seimbang adalah 0,5 atau 50%.',
  },
  energi: {
    term: 'Energi',
    definition: 'Kemampuan suatu sistem untuk melakukan usaha atau menghasilkan perubahan (kinetik dari gerak, potensial dari posisi, termal dari panas).',
    analogy: 'Saldo tenaga di alam semesta yang tidak dapat diciptakan atau dimusnahkan, hanya berubah bentuk.',
  },
  tegangan: {
    term: 'Tegangan Listrik (Voltage)',
    definition: 'Beda potensial listrik antara dua titik yang mendorong elektron mengalir dalam rangkaian, diukur dalam satuan Volt (V).',
    analogy: 'Tekanan air dari tangki tinggi yang mendorong air mengalir melalui selang.',
  },
  arus: {
    term: 'Arus Listrik (Current)',
    definition: 'Laju aliran muatan listrik yang melewati penghantar setiap detik, diukur dalam Ampere (A).',
    analogy: 'Debit air (liter per detik) yang mengalir melalui pipa selang.',
  },
  hambatan: {
    term: 'Hambatan / Resistor',
    definition: 'Komponen atau sifat bahan yang membatasi besar aliran arus listrik, diukur dalam Ohm (Ω) sesuai Hukum Ohm V = I × R.',
    analogy: 'Penyempitan di dalam selang air yang menahan derasnya aliran air.',
  },
  prototipe: {
    term: 'Prototipe (Prototype)',
    definition: 'Model awal interaktif atau simulasi produk yang dibuat cepat untuk diuji ke pengguna sebelum investasi pembangunan penuh.',
    analogy: 'Maket atau sketsa uji coba bangunan sebelum tukang mulai mengecor beton permanen.',
  },
  persona: {
    term: 'User Persona',
    definition: 'Profil ringkas berbasis riset nyata yang merangkum tujuan, kebiasaan, dan hambatan tipe pengguna utama produk.',
    analogy: 'Potret pelanggan nyata agar seluruh tim desain merancang untuk manusia sesungguhnya, bukan asumsi pribadi.',
  },
  wireframe: {
    term: 'Wireframe',
    definition: 'Sketsa kerangka tata letak antarmuka bernuansa sederhana (hitam-putih) untuk menguji struktur informasi dan alur navigasi sebelum memilih warna.',
    analogy: 'Denah arsitek sebelum memilih warna cat dinding dan sofa.',
  },
  validasi: {
    term: 'Validasi',
    definition: 'Proses membuktikan asumsi ide, data masukan, atau hipotesis produk dengan bukti nyata dan pengujian di dunia sesungguhnya.',
    analogy: 'Mencicipi kuah masakan sebelum disajikan ke tamu, alih-alih menebak rasanya sudah pas.',
  },
  inflasi: {
    term: 'Inflasi',
    definition: 'Kenaikan harga barang dan jasa secara umum dan terus-menerus yang menurunkan daya beli uang dari waktu ke waktu.',
    analogy: 'Uang Rp50.000 sepuluh tahun lalu bisa membeli lebih banyak belanjaan dibanding Rp50.000 hari ini.',
  },
  diversifikasi: {
    term: 'Diversifikasi',
    definition: 'Strategi menyebar dana investasi atau sumber pendapatan ke beberapa aset berbeda agar kegagalan satu instrumen tidak menghancurkan seluruh portofolio.',
    analogy: 'Tidak menaruh seluruh telur di dalam satu keranjang.',
  },
  keigo: {
    term: 'Keigo (Bahasa Hormat Jepang)',
    definition: 'Sistem ragam bahasa Jepang yang menyesuaikan pilihan kata kerja untuk menunjukkan rasa hormat sesuai posisi sosial atau situasi bisnis.',
    analogy: 'Memilih gaya bahasa formal dan santun saat berbicara kepada klien atau pimpinan perusahaan.',
  },
  partikel: {
    term: 'Partikel Tata Bahasa',
    definition: 'Kata tugas pendek (seperti `は`, `が`, `を`, `に`, `で` di bahasa Jepang) yang menandai peran kata di depannya sebagai topik, objek, atau lokasi.',
    analogy: 'Label penunjuk peran ("Siapa", "Ke mana", "Di mana") yang menempel di belakang kata benda.',
  },
  konjugasi: {
    term: 'Konjugasi',
    definition: 'Perubahan bentuk kata kerja untuk menunjukkan waktu (lampau/sekarang), negasi, kesopanan, atau kemungkinan.',
    analogy: 'Mengubah "makan" menjadi "sedang makan", "tidak makan", atau "telah makan" lewat perubahan akhiran kata.',
  },
  silogisme: {
    term: 'Silogisme',
    definition: 'Bentuk penalaran logika deduktif yang menarik kesimpulan pasti dari dua premis atau pernyataan sebelumnya.',
    analogy: 'Jika semua manusia fana, dan Budi adalah manusia, maka pasti Budi fana.',
  },
  argumen: {
    term: 'Argumen',
    definition: 'Rangkaian alasan (premis) yang disusun secara logis untuk mendukung sebuah kesimpulan—atau dalam pemrograman, nilai nyata yang dikirim ke fungsi.',
    analogy: 'Bukti pendukung saat mempertahankan pendapat dalam diskusi, atau bahan yang dimasukkan ke fungsi.',
  },
  testing: {
    term: 'Testing (Pengujian)',
    definition: 'Proses memeriksa kode atau produk secara otomatis maupun manual untuk memastikan hasilnya sesuai harapan dan bebas regresi.',
    analogy: 'Pemeriksaan rem dan lampu sebelum mobil baru keluar dari pabrik.',
  },
  pipeline: {
    term: 'Pipeline (CI/CD)',
    definition: 'Rangkaian langkah otomatis berurutan (uji kode, bangun aplikasi, rilis ke server) yang berjalan setiap kali ada pembaruan kode.',
    analogy: 'Ban berjalan pabrik yang otomatis mengecat, mengecek kualitas, dan mengemas produk.',
  },
  cache: {
    term: 'Cache',
    definition: 'Penyimpanan sementara berkecepatan tinggi agar data yang sering diminta tidak perlu dihitung atau diunduh ulang terus-menerus.',
    analogy: 'Menaruh buku favorit di meja kerja agar tidak perlu bolak-balik ke gudang perpustakaan.',
  },
  latency: {
    term: 'Latensi (Latency)',
    definition: 'Waktu jeda tunda sejak permintaan dikirim hingga respons pertama diterima oleh pengguna.',
    analogy: 'Lama waktu menunggu sejak Anda melempar bola sampai bola memantul kembali.',
  },
  index: {
    term: 'Index / Indeks',
    definition: 'Struktur pencari terurut di database yang mempercepat pencarian baris tertentu tanpa memindai jutaan baris dari awal.',
    analogy: 'Daftar isi dan indeks kata di halaman belakang buku tebal.',
  },
  framework: {
    term: 'Framework',
    definition: 'Kerangka kerja siap pakai berisi pola arsitektur, perkakas, dan aturan baku agar tim membangun aplikasi jauh lebih cepat dan konsisten.',
    analogy: 'Rangka bangunan modular siap pasang dibandingkan mencetak batu bata satu per satu dari tanah liat.',
  },
  refactoring: {
    term: 'Refactoring',
    definition: 'Merapikan dan menyederhanakan struktur kode internal agar lebih mudah dipahami dan dirawat tanpa mengubah perilaku luarnya.',
    analogy: 'Merapikan kabel ruwet di belakang meja kerja sehingga komputer tetap berjalan sama tetapi mudah diperbaiki.',
  },
  sensor: {
    term: 'Sensor',
    definition: 'Komponen perangkat keras yang mendeteksi besaran fisik lingkungan (jarak, suhu, cahaya, percepatan) lalu mengubahnya menjadi sinyal listrik untuk mikrokontroler.',
    analogy: 'Mata, telinga, dan kulit bagi sebuah sistem robotika.',
  },
  aktuator: {
    term: 'Aktuator',
    definition: 'Komponen penggerak (seperti motor DC, servo, atau solenoid) yang mengubah perintah listrik menjadi gerakan fisik.',
    analogy: 'Otot tubuh yang bergerak setelah menerima sinyal perintah dari otak.',
  },
  cefr: {
    term: 'CEFR (Common European Framework)',
    definition: 'Standar internasional enam tingkat (A1 hingga C2) untuk memetakan kemampuan nyata berbahasa asing dalam menyimak, membaca, berbicara, dan menulis.',
    analogy: 'Tangga ukur resmi kemampuan bahasa agar pembelajar memilih materi pas dengan levelnya.',
  },
  kolokasi: {
    term: 'Kolokasi (Collocation)',
    definition: 'Pasangan kata yang secara alami biasa muncul bersama menurut penutur asli (misalnya "heavy rain" atau "make a mistake").',
    analogy: 'Pasangan kunci dan gembok kata yang terdengar pas di telinga penutur asli.',
  },
  nominativ: {
    term: 'Nominativ',
    definition: 'Kasus gramatikal bahasa Jerman untuk menandai subjek pelaku atau kata benda utama yang menjadi topik kalimat.',
    analogy: 'Pemeran utama yang melakukan aksi pada kalimat aktif.',
  },
  akusatif: {
    term: 'Akkusativ',
    definition: 'Kasus bahasa Jerman bagi objek langsung yang dikenai tindakan—pada gender maskulin artikel `der/ein` berubah menjadi `den/einen`.',
    analogy: 'Sasaran langsung dari kata kerja, misalnya bola yang ditendang.',
  },
  dativ: {
    term: 'Dativ',
    definition: 'Kasus bahasa Jerman bagi objek tak langsung atau pihak penerima manfaat tindakan, serta wajib setelah preposisi tertentu seperti `mit`, `zu`, `bei`, `aus`.',
    analogy: 'Penerima bingkisan dalam kalimat "Saya memberi teman saya buku".',
  },
  topologi: {
    term: 'Topology (3D Mesh)',
    definition: 'Susunan aliran titik (vertex), garis (edge), dan bidang (face) yang membentuk permukaan model 3D agar mulus saat dihaluskan atau dianimasikan.',
    analogy: 'Pola jahitan kain pakaian yang menentukan apakah baju melentur rapi saat tubuh bergerak.',
  },
  uv: {
    term: 'UV Mapping',
    definition: 'Proses membentangkan permukaan objek 3D menjadi koordinat datar 2D (U dan V) agar gambar tekstur menempel akurat tanpa melar.',
    analogy: 'Membuka kemasan kardus di garis lipatannya hingga rata di meja sebelum dicetak gambar.',
  },
  roughness: {
    term: 'Roughness (PBR)',
    definition: 'Nilai tingkat kekasaran mikro permukaan material 3D: nilai 0 memantul tajam bak cermin, nilai 1 menyebarkan cahaya buram dan kesat.',
    analogy: 'Perbedaan pantulan lantai marmer baru dipoles (roughness rendah) vs aspal kasar (roughness tinggi).',
  },
  keyframe: {
    term: 'Keyframe',
    definition: 'Penanda nilai posisi, rotasi, atau skala objek pada titik waktu tertentu di timeline yang menjadi patokan animasi.',
    analogy: 'Titik awal dan titik akhir pose gambar kunci sebelum komputer mengisi gerakan di antaranya.',
  },
  rigging: {
    term: 'Rigging',
    definition: 'Proses memasang kerangka tulang (armature) dan kendali gerak pada model 3D supaya karakter atau mesin mudah digerakkan animator.',
    analogy: 'Memasang engsel dan benang kendali pada boneka kayu sebelum pertunjukan.',
  },
  margin: {
    term: 'Margin Kontribusi',
    definition: 'Selisih antara harga jual satu unit produk dan biaya variabel untuk memproduksinya, yang dipakai menutup biaya tetap lalu menghasilkan laba.',
    analogy: 'Sisa uang bersih dari satu porsi terjual setelah dikurangi harga bahan dan kemasannya.',
  },
  runway: {
    term: 'Runway (Arus Kas)',
    definition: 'Berapa bulan sebuah usaha dapat terus beroperasi memakai saldo kas yang tersisa sebelum kehabisan uang tunai.',
    analogy: 'Sisa kilometer yang masih bisa ditempuh mobil dengan bensin di tangki saat ini.',
  },
  likuid: {
    term: 'Likuid / Likuiditas',
    definition: 'Seberapa cepat dan mudah sebuah aset diubah menjadi uang tunai siap pakai tanpa kehilangan nilai pasar secara tajam.',
    analogy: 'Saldo tabungan bank sangat likuid dibanding tanah yang butuh berbulan-bulan mencari pembeli.',
  },
  premis: {
    term: 'Premis',
    definition: 'Pernyataan alasan atau bukti awal yang diajukan untuk menopang sebuah kesimpulan dalam argumen.',
    analogy: 'Tiang penyangga jembatan yang menopang dek kesimpulan di atasnya.',
  },
  validitas: {
    term: 'Validitas Logis',
    definition: 'Sifat struktur argumen deduktif di mana jika semua premisnya benar, maka kesimpulannya secara logis mustahil salah.',
    analogy: 'Rumus mesin hitung yang benar—bila bahan masukannya benar, keluarannya pasti benar.',
  },
  deontologi: {
    term: 'Deontologi',
    definition: 'Aliran etika yang menilai tindakan benar atau salah berdasarkan kewajiban moral dan penghormatan hak, bukan semata hasil akhirnya.',
    analogy: 'Berpegang pada aturan integritas ("jangan menipu") meski berbohong tampak menguntungkan sesaat.',
  },
  epistemologi: {
    term: 'Epistemologi',
    definition: 'Cabang filsafat yang menelaah hakikat, sumber, batasan, serta bukti pembenaran (*justification*) pengetahuan manusia.',
    analogy: 'Pemeriksaan "dari mana kamu tahu itu benar?" sebelum memercayai sebuah klaim.',
  },
  primer: {
    term: 'Sumber Primer',
    definition: 'Bukti atau kesaksian langsung yang berasal dari era peristiwa sejarah terjadi (surat, arsip asli, foto sezaman, artefak).',
    analogy: 'Rekaman saksi mata langsung di lokasi kejadian dibanding cerita ulang dari orang ketiga.',
  },
  sekunder: {
    term: 'Sumber Sekunder',
    definition: 'Karya peneliti, sejarawan, atau buku pelajaran masa kini yang menganalisis dan menafsirkan berbagai sumber primer.',
    analogy: 'Laporan investigasi jurnalis yang merangkum puluhan bukti dan wawancara saksi.',
  },
  periodisasi: {
    term: 'Periodisasi Sejarah',
    definition: 'Pembagian rentang waktu panjang sejarah ke dalam babak-babak tematik untuk mempermudah studi perubahan masyarakat.',
    analogy: 'Pembagian bab pada buku tebal agar alur perubahannya lebih mudah dipahami.',
  },
};

function normalizeLookupToken(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();
}

function findGlossaryMatch(rawWord) {
  const clean = normalizeLookupToken(rawWord);
  if (!clean) return null;
  if (DOMAIN_GLOSSARY[clean]) return DOMAIN_GLOSSARY[clean];

  // Hilangkan imbuhan umum bahasa Indonesia / Inggris agar kata berimbuhan tetap ketemu
  const candidates = [
    clean.replace(/^(meng|meny|mem|men|me|ber|ter|per|peng|pen|pe|di|ke|se)/, ''),
    clean.replace(/(nya|kan|an|i|s|es|ing|ed)$/, ''),
    clean
      .replace(/^(meng|meny|mem|men|me|ber|ter|per|di)/, '')
      .replace(/(nya|kan|an)$/, ''),
  ];

  for (const cand of candidates) {
    if (cand.length >= 3 && DOMAIN_GLOSSARY[cand]) {
      return DOMAIN_GLOSSARY[cand];
    }
  }

  for (const [key, entry] of Object.entries(DOMAIN_GLOSSARY)) {
    if (clean.length >= 4 && (key === clean || clean.includes(key) || (key.length >= 5 && key.includes(clean)))) {
      return entry;
    }
  }
  return null;
}

/**
 * Menghasilkan ringkasan inti yang substantial (>2 paragraf) untuk topik yang belum
 * memiliki ringkasan panjang bawaan dari API eksternal.
 */
function synthesizeRichSummary(topic, roadmap, phase) {
  const title = topic?.title || 'Materi';
  const desc = (topic?.description || '').trim();
  const rmTitle = roadmap?.title || 'bidang ini';
  const phaseTitle = phase?.title || 'Tahap pembelajaran';
  const level = topic?.level || 'Beginner';
  const resNames = (Array.isArray(topic?.resources) ? topic.resources : [])
    .map((r) => r?.title)
    .filter(Boolean);
  const resSuffix = resNames.length
    ? ` Merujuk pada dokumentasi resmi seperti ${resNames.slice(0, 2).join(' dan ')}, materi ini merupakan fondasi wajib sebelum melangkah ke modul berikutnya.`
    : '';

  const p1 = `${title} merupakan salah satu kompetensi inti dalam ${phaseTitle} pada jalur ${rmTitle} (level ${level}). ${
    desc
      ? `${desc.replace(/\.$/, '')}.`
      : `Topik ini membekali Anda pemahaman konseptual sekaligus keterampilan praktik yang langsung dipakai di proyek nyata.`
  }${resSuffix}`;

  const p2 = `Mengapa materi ini penting? Dalam praktik ${rmTitle}, menguasai ${title} mencegah kesalahan mendasar yang sering menghambat pemahaman konsep lanjutan. Fokus utama Anda saat mempelajari topik ini adalah memahami cara kerja intinya terlebih dahulu, mengenali istilah kunci di dalamnya, lalu memverifikasi pemahaman melalui contoh penerapan dan latihan soal di bawah ini.`;

  return `${p1}\n\n${p2}`;
}

/**
 * Menghasilkan contoh penerapan spesifik domain bila topik API belum membawa contoh manual.
 */
function synthesizeRichExample(topic, roadmap) {
  const cat = String(roadmap?.categoryId || '').toLowerCase();
  const rmId = String(roadmap?.id || '').toLowerCase();
  const title = topic?.title || 'Materi';
  const desc = topic?.description || '';

  if (cat.includes('programming') || rmId.includes('python') || rmId.includes('web')) {
    if (rmId.includes('python')) {
      return `# Penerapan: ${title}\n# Deskripsi: ${desc || 'Latihan konsep inti'}\ndef jalankan_contoh(data):\n    hasil = [item for item in data if item]\n    return {"topik": "${title}", "jumlah": len(hasil)}\n\nprint(jalankan_contoh(["dasar", "praktik", "proyek"]))`;
    }
    return `// Penerapan: ${title}\n// ${desc || 'Latihan konsep inti web'}\nconst materi = {\n  judul: "${title}",\n  status: "dipahami",\n  ringkas() {\n    return \`\${this.judul} -> \${this.status}\`;\n  }\n};\nconsole.log(materi.ringkas());`;
  }

  if (cat.includes('science') || rmId.includes('math') || rmId.includes('physics')) {
    return `Studi Kasus (${title}):\n1. Identifikasi besaran atau variabel yang diketahui pada soal.\n2. Tuliskan hubungan rumus/model matematis yang relevan dengan "${title}".\n3. Substitusi nilai satuan yang konsisten, lalu periksa kewajaran hasil akhir.`;
  }

  if (cat.includes('languages')) {
    return `Pola Latihan (${title}):\n- Langkah 1: Dengarkan contoh kalimat pendek berulang kali (shadowing).\n- Langkah 2: Susun 3 kalimat buatan sendiri menggunakan kosakata harian.\n- Langkah 3: Uji kembali keesokan hari tanpa melihat catatan.`;
  }

  if (cat.includes('design')) {
    return `Alur Praktik (${title}):\n1. Tentukan tujuan pengguna utama di layar ini.\n2. Buat sketsa/komponen sederhana untuk menguji hierarki visual dan keterbacaan.\n3. Kumpulkan umpan balik dari 2–3 orang lalu perbaiki bagian yang membingungkan.`;
  }

  if (cat.includes('business')) {
    return `Skenario Praktik (${title}):\n• Masalah: Catat kendala nyata yang paling sering muncul.\n• Ukuran Keberhasilan: Tetapkan angka target yang terukur (waktu/biaya/konversi).\n• Evaluasi: Uji langkah kecil dulu selama 1 minggu sebelum ekspansi penuh.`;
  }

  if (cat.includes('engineering')) {
    return `Langkah Eksperimen (${title}):\n1. Gambar skema blok input -> proses -> output sebelum merangkai komponen.\n2. Cek batas tegangan, arus, atau toleransi mekanis komponen di datasheet.\n3. Uji bertahap per subsistem dengan multimeter/log serial sebelum integrasi penuh.`;
  }

  return `Contoh Penerapan (${title}):\n1. Hubungkan konsep "${title}" dengan satu kasus nyata sehari-hari.\n2. Jelaskan ulang alur sebab-akibatnya dalam 3 kalimat sederhana.\n3. Uji pemahaman memakai soal latihan interaktif di bawah.`;
}

/**
 * Menghasilkan minimal 2 soal latihan interaktif lengkap dengan alasan Benar & Salah
 * untuk setiap topik (baik bawaan API maupun baru).
 */
function synthesizeQuizzesForTopic(topic, roadmap, phase) {
  const title = topic?.title || 'Topik ini';
  const desc = (topic?.description || 'konsep inti pada materi ini').replace(/\.$/, '');
  const rmTitle = roadmap?.title || 'jalur belajar ini';
  const phaseTitle = phase?.title || 'fase belajar';
  const prereqs = Array.isArray(topic?.prerequisites) ? topic.prerequisites : [];

  const q1 = {
    question: `Apa fokus inti yang dipelajari pada materi "${title}" di jalur ${rmTitle}?`,
    options: [
      `${desc.charAt(0).toUpperCase() + desc.slice(1)} sebagai fondasi praktik yang terstruktur`,
      'Menghafal nama istilah tanpa memahami cara penerapannya pada kasus nyata',
      'Melewati seluruh dasar materi dan langsung menyalin proyek akhir tanpa uji coba',
      'Menghindari evaluasi atau pengukuran hasil setelah belajar',
    ],
    correctIndex: 0,
    correctExplanation: `Tepat! Inti dari "${title}" adalah memahami dan menerapkan "${desc}" secara terarah pada ${phaseTitle} agar siap melangkah ke tahap berikutnya.`,
    wrongExplanations: [
      '',
      'Kurang tepat. Menghafal istilah tanpa memahami prinsip kerja dan contohnya membuat pemahaman mudah runtuh saat menghadapi kasus baru.',
      'Kurang tepat. Menyalin proyek tanpa memahami komponen penyusunnya akan menyulitkan saat terjadi masalah atau perlu modifikasi.',
      'Kurang tepat. Evaluasi melalui latihan dan uji coba sangat penting untuk memastikan konsep benar-benar dikuasai.',
    ],
  };

  const q2 = prereqs.length > 0
    ? {
        question: `Mengapa materi "${title}" menempatkan prasyarat sebelumnya sebelum dipelajari?`,
        options: [
          'Hanya sebagai aturan formal tanpa keterkaitan konsep',
          'Karena konsep pada topik ini membangun langsung di atas pemahaman dan kosakata topik prasyaratnya',
          'Supaya pelajar harus mengulang semua materi dari awal setiap hari',
          'Agar tidak perlu membaca contoh maupun ringkasan materi',
        ],
        correctIndex: 1,
        correctExplanation:
          'Benar! Setiap fase disusun berjenjang (scaffolding): menguasai topik prasyarat membuat pola dan istilah di topik lanjutan terasa logis dan jauh lebih mudah dipahami.',
        wrongExplanations: [
          'Kurang tepat. Prasyarat disusun karena ketergantungan konseptual nyata, bukan sekadar formalitas.',
          '',
          'Kurang tepat. Prasyarat bertujuan mempercepat pemahaman materi baru, bukan mengulang tanpa tujuan.',
          'Kurang tepat. Membaca ringkasan dan mencoba contoh tetap menjadi inti belajar efektif.',
        ],
      }
    : {
        question: `Pendekatan belajar paling efektif setelah membaca ringkasan "${title}" adalah...`,
        options: [
          'Langsung berpindah bidang lain tanpa mencoba satu pun contoh',
          'Mempelajari contoh penerapan, menandai istilah yang belum jelas lewat Select, lalu menguji diri dengan latihan soal',
          'Membaca judulnya saja lalu menandai seluruh roadmap selesai',
          'Menghindari praktik karena teori saja sudah cukup selamanya',
        ],
        correctIndex: 1,
        correctExplanation:
          'Tepat! Kombinasi membaca ringkasan inti, membedah istilah asing, mencoba contoh nyata, dan menguji pemahaman lewat soal latihan terbukti memperkuat ingatan jangka panjang (active recall).',
        wrongExplanations: [
          'Kurang tepat. Berpindah topik sebelum menguji penerapan membuat informasi cepat menguap.',
          '',
          'Kurang tepat. Menandai selesai tanpa menguji pemahaman hanya memberi ilusi kompetensi.',
          'Kurang tepat. Pemahaman konseptual perlu diuji lewat contoh konkret dan soal latihan.',
        ],
      };

  return [q1, q2];
}

/**
 * Membuat fase "Perdalam (Jika Tahap 1 Sudah Selesai)" otomatis bagi roadmap API
 * yang belum memiliki definisi khusus di PERDALAM_PHASES_BY_ROADMAP.
 */
function buildFallbackPerdalamPhase(roadmap) {
  const title = roadmap?.title || 'Bidang Ini';
  const baseId = roadmap?.id || 'roadmap';
  const sampleResource = roadmap?.phases?.[0]?.topics?.[0]?.resources || [];

  return {
    id: 'perdalam',
    title: 'Perdalam (Jika Tahap 1 Sudah Selesai)',
    isPerdalam: true,
    description: `Tahap 1 (Dasar hingga Lanjutan) memberi pondasi lengkap ${title}. Setelah selesai, gunakan tahap Perdalam ini untuk menguasai penerapan sistem nyata, optimasi, dan pemecahan masalah kompleks.`,
    topics: [
      {
        id: `${baseId}-perdalam-architecture`,
        title: `Arsitektur & Pendalaman Konsep Tingkat Lanjut (${title})`,
        description: `Menghubungkan seluruh konsep Tahap 1 menjadi satu kerangka berpikir utuh untuk kasus berskala nyata.`,
        level: 'Advanced',
        prerequisites: [],
        resources: sampleResource,
        summary: `Setelah menyelesaikan materi Dasar, Menengah, dan Lanjutan pada Tahap 1 ${title}, tantangan berikutnya bukan lagi sekadar mengenal definisi konsep satu per satu, melainkan memahami bagaimana seluruh bagian tersebut saling berinteraksi dan memiliki trade-off di dunia nyata.\n\nPada tahap Perdalam ini, Anda dilatih membandingkan beberapa pendekatan penyelesaian, memilih struktur atau metode paling tepat sesuai batasan sumber daya, serta mengidentifikasi asumsi tersembunyi sebelum mengambil keputusan.`,
        example: `Checklist Pendalaman ${title}:\n1. Gabungkan minimal 3 konsep Tahap 1 ke dalam satu proyek/studi kasus utuh.\n2. Dokumentasikan alasan pemilihan metode A dibanding metode B (trade-off).\n3. Uji ketahanan hasil Anda terhadap skenario ekstrem (edge cases).`,
      },
      {
        id: `${baseId}-perdalam-casestudy`,
        title: `Studi Kasus Dunia Nyata & Analisis Kesalahan Umum`,
        description: `Membedah kesalahan klasik di ${title} beserta teknik diagnostik untuk menemukan akar masalah dengan cepat.`,
        level: 'Advanced',
        prerequisites: [`${baseId}-perdalam-architecture`],
        resources: sampleResource,
        summary: `Perbedaan paling mencolok antara pembelajar Tahap 1 dan praktisi berpengalaman adalah cara menghadapi kegagalan. Pemula sering menebak secara acak ketika hasil tidak sesuai harapan, sedangkan praktisi menerapkan metode eliminasi berbasis hipotesis.\n\nPelajari pola kesalahan yang paling sering terjadi di ${title}, catat gejala awalnya, dan biasakan melakukan pemeriksaan sistematis dari hulu ke hilir agar akar masalah ditemukan dalam hitungan menit.`,
        example: `Pola Diagnostik Masalah:\nGejala terlihat -> Isolasi satu variabel -> Bandingkan kondisi aktual vs ekspektasi -> Perbaiki akar masalah (bukan gejalanya).`,
      },
      {
        id: `${baseId}-perdalam-optimization`,
        title: `Efisiensi, Kualitas & Standar Profesional di ${title}`,
        description: `Meningkatkan keandalan, ketelitian, serta keterbacaan hasil kerja agar siap diaudit dan dipakai orang lain.`,
        level: 'Advanced',
        prerequisites: [`${baseId}-perdalam-casestudy`],
        resources: sampleResource,
        summary: `Karya yang sekadar "berhasil jalan" sering rapuh ketika digunakan orang lain atau diperiksa ulang beberapa bulan kemudian. Standar profesional menuntut dokumentasi ringkas yang jelas, konsistensi penamaan, ketelitian terhadap kualitas masukan, serta efisiensi waktu dan sumber daya.\n\nBiasakan meninjau ulang hasil kerja Anda memakai perspektif pihak kedua: apakah orang lain dapat memahami alurnya tanpa perlu bertanya langsung kepada Anda?`,
        example: `Audit Kualitas Mandiri:\n- Apakah asumsi & batasannya tertulis jelas?\n- Apakah sudah diuji pada kondisi normal dan kondisi gagal?\n- Apakah ada langkah rumit yang bisa disederhanakan?`,
      },
      {
        id: `${baseId}-perdalam-capstone`,
        title: `Proyek Terpadu & Rencana Spesialisasi Lanjutan`,
        description: `Membangun portofolio nyata sebagai bukti penguasaan ${title} dan memilih sub-bidang keahlian berikutnya.`,
        level: 'Advanced',
        prerequisites: [`${baseId}-perdalam-optimization`],
        resources: sampleResource,
        summary: `Cara terbaik mengunci seluruh ilmu dari Tahap 1 hingga fase Perdalam adalah membangun satu proyek terpadu (capstone) dari awal sampai selesai—lengkap dengan perumusan masalah, eksekusi terukur, uji coba, dan evaluasi hasil akhir.\n\nSetelah proyek selesai, pilih satu sub-spesialisasi yang paling relevan dengan tujuan karier atau riset Anda dan terus perbarui pemahaman lewat sumber primer terbaru.`,
        example: `Output Capstone ${title}:\n1. Rumusan masalah nyata\n2. Implementasi teruji\n3. Catatan pembelajaran & perbaikan berikutnya.`,
      },
    ],
  };
}

/**
 * Menggabungkan katalog live API dengan perluasan bidang, topik per level,
 * fase "Perdalam (Jika Tahap 1 Sudah Selesai)", ringkasan, contoh, dan soal latihan.
 */
export function mergeAndEnrichCatalog(apiCatalog) {
  const baseCats = Array.isArray(apiCatalog?.categories) ? [...apiCatalog.categories] : [];
  const catSeen = new Set(baseCats.map((c) => c.id));
  for (const extraCat of EXTRA_CATEGORIES) {
    if (!catSeen.has(extraCat.id)) {
      baseCats.push({ ...extraCat });
      catSeen.add(extraCat.id);
    }
  }

  const baseRoadmaps = Array.isArray(apiCatalog?.roadmaps) ? [...apiCatalog.roadmaps] : [];
  const rmSeen = new Set(baseRoadmaps.map((r) => r.id));
  for (const extraRm of EXTRA_ROADMAPS) {
    if (!rmSeen.has(extraRm.id)) {
      baseRoadmaps.push(structuredClone(extraRm));
      rmSeen.add(extraRm.id);
    }
  }

  const enrichedRoadmaps = baseRoadmaps.map((rawRm) => {
    const rm = {
      ...rawRm,
      phases: Array.isArray(rawRm.phases) ? rawRm.phases.map((p) => ({ ...p })) : [],
    };

    // 1. Perluas topik di fase-fase Tahap 1 jika ada tambahan di API_PHASE_EXPANSIONS
    const phaseExp = API_PHASE_EXPANSIONS[rm.id];
    rm.phases = rm.phases.map((phase) => {
      const existingTopics = Array.isArray(phase.topics) ? [...phase.topics] : [];
      const extraTopics = phaseExp?.[phase.id] || [];
      const existingIds = new Set(existingTopics.map((t) => t.id));
      for (const et of extraTopics) {
        if (!existingIds.has(et.id)) {
          existingTopics.push({ ...et });
          existingIds.add(et.id);
        }
      }
      return {
        ...phase,
        isPerdalam: Boolean(phase.isPerdalam),
        topics: existingTopics,
      };
    });

    // 2. Pastikan SETIAP roadmap memiliki fase "Perdalam (Jika Tahap 1 Sudah Selesai)"
    const hasPerdalam = rm.phases.some(
      (p) => p.isPerdalam || String(p.id).toLowerCase() === 'perdalam'
    );
    if (!hasPerdalam) {
      const customPerdalam = PERDALAM_PHASES_BY_ROADMAP[rm.id];
      rm.phases.push(
        customPerdalam ? structuredClone(customPerdalam) : buildFallbackPerdalamPhase(rm)
      );
    }

    // 3. Lengkapi Ringkasan Inti, Contoh, & Soal Latihan (+ pembahasan benar/salah) di setiap topik
    rm.phases = rm.phases.map((phase) => ({
      ...phase,
      topics: (phase.topics || []).map((rawTopic) => {
        const curated =
          ENRICHED_TOPIC_CONTENT[rawTopic.id] ||
          API_STEM_TOPIC_DETAILS[rawTopic.id] ||
          API_HUM_TOPIC_DETAILS[rawTopic.id] ||
          {};
        const summary =
          (rawTopic.summary && rawTopic.summary.trim().length >= 90
            ? rawTopic.summary.trim()
            : '') ||
          curated.summary ||
          synthesizeRichSummary(rawTopic, rm, phase);

        const example =
          (rawTopic.example && rawTopic.example.trim()) ||
          curated.example ||
          synthesizeRichExample(rawTopic, rm);

        const existingQuizzes = Array.isArray(rawTopic.quizzes) ? rawTopic.quizzes : [];
        const curatedQuizzes = Array.isArray(curated.quizzes) ? curated.quizzes : [];
        const baseQuizzes = existingQuizzes.length > 0 ? existingQuizzes : curatedQuizzes;
        const rawCombinedQuizzes =
          baseQuizzes.length >= 2
            ? baseQuizzes
            : [...baseQuizzes, ...synthesizeQuizzesForTopic(rawTopic, rm, phase).slice(0, 2 - baseQuizzes.length)];

        const quizzes = rawCombinedQuizzes.map((q) => {
          const opts = Array.isArray(q?.options) ? q.options : [];
          const cIdx = typeof q?.correctIndex === 'number' ? q.correctIndex : 0;
          const wrongArr = Array.isArray(q?.wrongExplanations) ? q.wrongExplanations : [];
          const normalizedWrong = opts.map((_, oIdx) => {
            if (oIdx === cIdx) return '';
            return (
              wrongArr[oIdx] ||
              `Pilihan tersebut belum tepat karena tidak mencerminkan konsep inti "${rawTopic.title}".`
            );
          });
          return {
            ...q,
            options: opts,
            correctIndex: cIdx,
            correctExplanation:
              q?.correctExplanation ||
              `Benar! Konsep ini merupakan bagian inti dari materi "${rawTopic.title}".`,
            wrongExplanations: normalizedWrong,
          };
        });

        return {
          ...rawTopic,
          summary,
          exampleTitle: rawTopic.exampleTitle || curated.exampleTitle || 'Contoh Penerapan',
          example,
          quizzes,
          sourceQuery: rawTopic.sourceQuery || rawTopic.title,
        };
      }),
    }));

    return rm;
  });

  return {
    ...(apiCatalog || {}),
    categories: baseCats,
    roadmaps: enrichedRoadmaps,
  };
}

/**
 * Penjelasan kontekstual instan saat pengguna menekan tombol "Select" pada Ringkasan
 * dan memilih 1 kata, beberapa kata, 1 kalimat, atau seluruh paragraf.
 */
export function explainSelectedText({ selectedText, fullSummary, topic, roadmap }) {
  const cleanText = String(selectedText || '').replace(/\s+/g, ' ').trim();
  if (!cleanText) return null;

  const words = cleanText.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const fullWordCount = String(fullSummary || '').trim().split(/\s+/).filter(Boolean).length;
  const isAll = fullWordCount > 0 && wordCount >= Math.max(8, Math.floor(fullWordCount * 0.85));
  const isSentenceLike = /[.!?]/.test(cleanText) || wordCount >= 7;

  let kindLabel = 'Istilah / Kata';
  if (isAll) kindLabel = 'Seluruh Ringkasan';
  else if (isSentenceLike) kindLabel = words.length > 18 ? 'Paragraf / Bagian Panjang' : 'Kalimat / Gagasan';
  else if (wordCount > 1) kindLabel = 'Frasa / Beberapa Kata';

  // Temukan seluruh istilah teknis yang muncul dalam teks terpilih
  const matchedMap = new Map();
  for (const w of words) {
    const match = findGlossaryMatch(w);
    if (match && !matchedMap.has(match.term)) {
      matchedMap.set(match.term, match);
    }
  }
  const matchedTerms = Array.from(matchedMap.values());

  // Cari kalimat utuh dari ringkasan asli yang memuat pilihan kata agar konteksnya akurat
  const summarySentences = String(fullSummary || '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const lowerClean = cleanText.toLowerCase();
  const containingSentence =
    summarySentences.find((s) => s.toLowerCase().includes(lowerClean)) ||
    summarySentences[0] ||
    '';

  let meaning = '';
  let practicalTip = '';

  if (wordCount === 1) {
    if (matchedTerms.length > 0) {
      const m = matchedTerms[0];
      meaning = `${m.term} adalah ${m.definition.charAt(0).toLowerCase() + m.definition.slice(1)}`;
      practicalTip = `Analogi sederhana: ${m.analogy}`;
    } else {
      meaning = `Dalam konteks materi "${topic?.title || 'ini'}", kata "${cleanText}" merujuk pada bagian penting dari penjelasan konsep: "${containingSentence || topic?.description || cleanText}".`;
      practicalTip =
        'Tip: Coba pilih frasa atau satu kalimat lengkap di sekitar kata ini (atau klik "Jelaskan Lebih Dalam dengan AI") bila ingin membedah alurnya lebih detail.';
    }
  } else if (isAll) {
    const firstSentence = summarySentences[0] || cleanText;
    const keyNames = matchedTerms.map((t) => t.term).slice(0, 5);
    meaning = `Inti dari seluruh ringkasan "${topic?.title || ''}": ${firstSentence}${
      keyNames.length
        ? ` Konsep kunci yang saling berkaitan di dalamnya meliputi: ${keyNames.join(', ')}.`
        : ''
    }`;
    practicalTip =
      'Cara cepat menguasainya: pahami dulu hubungan antara masalah yang diselesaikan topik ini, lihat contoh penerapannya, lalu uji diri Anda pada soal latihan di bawah.';
  } else if (isSentenceLike && words.length > 18) {
    const selectedSentences = cleanText
      .split(/(?<=[.!?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const leadSentence = selectedSentences[0] || cleanText;
    const keyNames = matchedTerms.map((t) => t.term).slice(0, 4);
    meaning = `Ringkasan paragraf terpilih pada "${topic?.title || 'materi'}": gagasan utamanya menyatakan bahwa ${leadSentence.replace(/\.$/, '')}.${
      selectedSentences.length > 1
        ? ` Kalimat berikutnya memperjelas penerapan dan konsekuensi nyatanya.`
        : ''
    }${
      keyNames.length > 0
        ? ` Istilah penting yang dibahas di bagian ini: ${keyNames.join(', ')}.`
        : ''
    }`;
    practicalTip = matchedTerms[0]
      ? `Analogi inti — ${matchedTerms[0].analogy}`
      : `Setelah memahami paragraf ini, cek contoh penerapan di bawah agar langsung terbayang bentuk nyatanya.`;
  } else if (isSentenceLike) {
    const keyNames = matchedTerms.map((t) => `${t.term} (${t.definition.split('.')[0].toLowerCase()})`);
    meaning = `Maksud kalimat ini dalam "${topic?.title || 'materi'}": penulis menekankan poin kunci bahwa ${cleanText.replace(/\.$/, '')}. ${
      keyNames.length > 0
        ? `Di dalamnya terdapat konsep penting: ${keyNames.slice(0, 3).join('; ')}.`
        : `Bagian ini berkaitan langsung dengan tujuan utama topik yaitu ${(topic?.description || 'membangun pemahaman praktis').toLowerCase()}.`
    }`;
    practicalTip = matchedTerms[0]
      ? `Gambaran mudahnya — ${matchedTerms[0].analogy}`
      : `Kaitan dengan jalur ${roadmap?.title || 'ini'}: jadikan poin ini patokan saat membaca contoh penerapan.`;
  } else {
    // Frasa 2-6 kata
    if (matchedTerms.length > 0) {
      meaning = `Frasa "${cleanText}" mengacu pada ${matchedTerms
        .map((m) => `${m.term}: ${m.definition}`)
        .join(' ')}`;
      practicalTip = `Analogi: ${matchedTerms[0].analogy}`;
    } else {
      meaning = `Frasa "${cleanText}" merupakan bagian dari gagasan utama pada kalimat: "${containingSentence || topic?.description || cleanText}".`;
      practicalTip =
        'Gunakan "Pilih Kalimat" atau tekan "Jelaskan Lebih Dalam (AI)" jika ingin penjelasan khusus untuk kombinasi kata ini.';
    }
  }

  return {
    selectedText: cleanText,
    kindLabel,
    wordCount,
    meaning,
    matchedTerms,
    contextSentence: !isAll && containingSentence && containingSentence !== cleanText ? containingSentence : '',
    practicalTip,
  };
}

/**
 * Mengambil kutipan referensi langsung dari Wikipedia REST API (ID -> EN fallback)
 * sebagai pelengkap sumber asli materi bila pengguna ingin memperdalam bacaan.
 */
export async function fetchLiveSourceExcerpt(topic) {
  const rawQuery = (topic?.sourceQuery || topic?.title || '').trim();
  if (!rawQuery) {
    throw new Error('Topik tidak memiliki kata kunci rujukan.');
  }

  const cacheKey = `${topic.id || rawQuery}`;
  if (sourceSummaryCache.has(cacheKey)) {
    return sourceSummaryCache.get(cacheKey);
  }

  // Bersihkan teks dalam kurung / simbol agar pencarian Wikipedia akurat
  const cleaned = rawQuery
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[—–:/]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const candidates = [cleaned, cleaned.split(' ').slice(0, 3).join(' ')].filter(Boolean);
  const langs = ['id', 'en'];

  for (const lang of langs) {
    for (const term of candidates) {
      try {
        const searchUrl = `https://${lang}.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
          term
        )}&limit=1&namespace=0&format=json&origin=*`;
        const sRes = await fetch(searchUrl);
        if (!sRes.ok) continue;
        const sJson = await sRes.json();
        const foundTitle = Array.isArray(sJson?.[1]) ? sJson[1][0] : '';
        if (!foundTitle) continue;

        const sumUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
          foundTitle
        )}`;
        const sumRes = await fetch(sumUrl);
        if (!sumRes.ok) continue;
        const sumJson = await sumRes.json();
        if (sumJson?.extract && sumJson.extract.trim().length > 40) {
          const result = {
            title: sumJson.title || foundTitle,
            extract: sumJson.extract.trim(),
            url: sumJson.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(foundTitle)}`,
            lang: lang.toUpperCase(),
          };
          sourceSummaryCache.set(cacheKey, result);
          return result;
        }
      } catch {
        // Lanjut coba kandidat/bahasa berikutnya
      }
    }
  }

  throw new Error(
    'Ringkasan ensiklopedia tambahan belum ditemukan untuk judul topik ini. Ringkasan inti & sumber resmi tetap tersedia di kartu ini.'
  );
}

/**
 * Memastikan Puter.js SDK tersedia untuk fitur pengayaan AI opsional.
 */
function ensurePuterSdk() {
  if (typeof window !== 'undefined' && window.puter?.ai?.chat) {
    return Promise.resolve(window.puter);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${PUTER_SDK_URL}"]`);
    if (existing) {
      if (window.puter?.ai?.chat) {
        resolve(window.puter);
        return;
      }
      existing.addEventListener(
        'load',
        () => {
          if (window.puter?.ai?.chat) resolve(window.puter);
          else reject(new Error('Puter.js belum siap.'));
        },
        { once: true }
      );
      existing.addEventListener(
        'error',
        () => reject(new Error('Gagal memuat SDK Puter.js.')),
        { once: true }
      );
      setTimeout(() => {
        if (window.puter?.ai?.chat) resolve(window.puter);
        else reject(new Error('Waktu tunggu Puter.js habis.'));
      }, 6500);
      return;
    }

    const script = document.createElement('script');
    script.src = PUTER_SDK_URL;
    script.async = true;
    script.onload = () => {
      if (window.puter?.ai?.chat) resolve(window.puter);
      else reject(new Error('SDK Puter.js tidak menginisialisasi puter.ai.chat.'));
    };
    script.onerror = () => reject(new Error('Gagal mengunduh Puter.js.'));
    document.head.appendChild(script);
  });
}

function extractAiText(res) {
  if (typeof res === 'string') return res.trim();
  if (!res || typeof res !== 'object') return '';
  if (typeof res.message?.content === 'string') return res.message.content.trim();
  if (Array.isArray(res.message?.content)) {
    return res.message.content.map((p) => (typeof p === 'string' ? p : p?.text || '')).join('').trim();
  }
  if (typeof res.choices?.[0]?.message?.content === 'string') {
    return res.choices[0].message.content.trim();
  }
  if (typeof res.text === 'string') return res.text.trim();
  return '';
}

function isPuterAuthError(err) {
  const msg = String(err?.message || err?.error?.message || err || '').toLowerCase();
  return (
    err?.status === 401 ||
    msg.includes('auth') ||
    msg.includes('sign in') ||
    msg.includes('login') ||
    msg.includes('unauthorized')
  );
}

/**
 * Pengayaan AI opsional lewat Puter.js untuk:
 * - 'deepen-summary': memperdalam ringkasan dengan analogi & jebakan pemula
 * - 'explain-selection': menjelaskan teks yang diseleksi user
 * - 'extra-quiz': membuat 1 soal latihan baru lengkap dengan pembahasan benar & salah
 */
export async function enrichTopicWithPuterAi({ mode, topic, roadmap, selectedText = '' }) {
  try {
    const puter = await ensurePuterSdk();
    let prompt = '';
    if (mode === 'explain-selection') {
      prompt = `Kamu adalah mentor pembelajaran yang jelas dan ramah berbahasa Indonesia.\nKonteks Roadmap: ${roadmap?.title || '-'}\nMateri: ${topic?.title || '-'}\nRingkasan Materi: ${topic?.summary || ''}\n\nPengguna menyeleksi teks berikut dari ringkasan:\n"${selectedText}"\n\nJelaskan dengan bahasa Indonesia yang mudah dipahami:\n1. Apa maksud kata/istilah/kalimat/paragraf yang dipilih ini.\n2. Analogi sederhana di kehidupan sehari-hari.\n3. Bagaimana kaitannya dengan materi "${topic?.title || ''}".\nBuat ringkas namun jelas (maksimal 2 paragraf pendek + 1 contoh singkat).`;
    } else if (mode === 'extra-quiz') {
      prompt = `Buat 1 soal latihan pilihan ganda berbahasa Indonesia tentang materi "${topic?.title}" (jalur ${roadmap?.title}).\nDeskripsi: ${topic?.description || ''}\nKembalikan HANYA JSON valid tanpa markdown fence dengan struktur persis:\n{"question":"...","options":["...","...","...","..."],"correctIndex":0,"correctExplanation":"...","wrongExplanations":["...","...","...","..."]}\nPastikan pada wrongExplanations indeks yang benar berisi "" dan 3 indeks salah menjelaskan secara spesifik mengapa pilihan tersebut keliru.`;
    } else {
      prompt = `Kamu adalah mentor ahli di bidang ${roadmap?.title || 'teknologi & sains'}.\nBerikan pendalaman ringkasan yang mudah dipahami dalam bahasa Indonesia untuk materi "${topic?.title}".\nRingkasan dasar yang sudah ada: ${topic?.summary || topic?.description || ''}\n\nTambahkan:\n- Penjelasan intuitif / analogi sederhana\n- 2 kesalahan umum yang sering dilakukan pemula dan cara menghindarinya\n- 1 tips praktik langsung.\nTulis padat, terstruktur, dan mudah dicerna tanpa basa-basi.`;
    }

    const reply = await puter.ai.chat(prompt, { model: 'gpt-4o' });
    const text = extractAiText(reply);
    if (!text) throw new Error('AI tidak mengembalikan jawaban.');

    if (mode === 'extra-quiz') {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (!jsonMatch) throw new Error('Format soal AI tidak valid.');
      const parsed = JSON.parse(jsonMatch[0]);
      if (
        !parsed.question ||
        !Array.isArray(parsed.options) ||
        parsed.options.length < 2 ||
        typeof parsed.correctIndex !== 'number'
      ) {
        throw new Error('Struktur soal AI tidak lengkap.');
      }
      return { ok: true, quiz: parsed };
    }

    return { ok: true, text };
  } catch (err) {
    if (isPuterAuthError(err)) {
      return {
        ok: false,
        needsAuth: true,
        error: 'Login akun Puter gratis diperlukan untuk fitur pendalaman AI.',
      };
    }
    return {
      ok: false,
      needsAuth: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi Puter AI.',
    };
  }
}

export async function signInPuterForRoadmap() {
  const puter = await ensurePuterSdk();
  if (!puter.auth?.signIn) throw new Error('Login Puter belum tersedia.');
  await puter.auth.signIn();
  return true;
}
