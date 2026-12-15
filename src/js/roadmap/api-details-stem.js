/**
 * Konten Ringkasan Inti (detail, spesifik, dijelaskan menyeluruh), Contoh Nyata,
 * dan Soal Latihan spesifik untuk roadmap STEM bawaan API Trove Roadmap.
 */

function makeQuiz(question, options, correctIndex, correctExplanation, wrongExplanations) {
  return {
    question,
    options,
    correctIndex,
    correctExplanation,
    wrongExplanations,
  };
}

export const API_STEM_TOPIC_DETAILS = {
  // ============================================================================
  // PYTHON DEVELOPER (6 topik tersisa)
  // ============================================================================
  'python-errors': {
    summary:
      'Error di Python dibagi dua kelompok besar: SyntaxError (kesalahan penulisan kode sebelum dijalankan, seperti lupa tanda titik dua `:` atau kurang tanda kurung) dan Exception (error saat program sedang berjalan, misalnya `ZeroDivisionError`, `ValueError`, `KeyError`, `FileNotFoundError`, atau `TypeError`). Saat Exception terjadi, Python mencetak Traceback dari urutan pemanggilan fungsi terbaru ke terlama agar Anda bisa menemukan baris penyebab pastinya.\n\nUntuk menangani kondisi gagal yang wajar (seperti file belum ada atau input pengguna bukan angka) tanpa membuat program langsung crash, gunakan blok `try ... except JenisExceptionSpesifik`. Hindari menulis `except:` kosong (bare except) karena hal itu menyembunyikan bug fatal seperti `KeyboardInterrupt` atau typo nama variabel.\n\nAnda juga dapat memakai blok `else` (berjalan hanya jika `try` sukses tanpa error), `finally` (selalu berjalan baik sukses maupun gagal, ideal untuk menutup koneksi file/database), serta melempar error sengaja dengan `raise ValueError("pesan jelas")` saat validasi gagal.',
    exampleTitle: 'Penanganan Exception Spesifik dengan try / except / else / finally',
    example:
      'def bagi_tagihan(total_str, orang):\n    try:\n        total = float(total_str)\n        if orang <= 0:\n            raise ValueError("Jumlah orang harus minimal 1")\n        hasil = total / orang\n    except ValueError as err:\n        return f"Input tidak valid: {err}"\n    except ZeroDivisionError:\n        return "Tidak bisa membagi dengan nol"\n    else:\n        return f"Patungan per orang: Rp{hasil:,.0f}"\n\nprint(bagi_tagihan("150000", 3))',
    quizzes: [
      makeQuiz(
        'Mengapa penggunaan `except:` tanpa menyebutkan jenis error (bare except) sebaiknya dihindari di Python?',
        [
          'Karena `except:` membuat kode tidak bisa dikompilasi oleh Python',
          'Karena akan menangkap semua error termasuk bug typo atau Ctrl+C sehingga menyulitkan pelacakan masalah',
          'Karena `except:` otomatis menghapus isi file yang sedang dibuka',
          'Karena Python hanya mengizinkan blok `try` tanpa `except`',
        ],
        1,
        'Benar! Menangkap hanya exception spesifik (misalnya `ValueError`, `KeyError`) memastikan bug tak terduga tetap terlihat saat pengembangan.',
        [
          'Salah. Secara sintaks `except:` tetap valid di Python, namun buruk secara praktik rekayasa.',
          '',
          'Salah. `except:` tidak menghapus file; masalah utamanya adalah menyembunyikan bug lain.',
          'Salah. Blok `try` wajib berpasangan dengan minimal satu `except` atau `finally`.',
        ]
      ),
      makeQuiz(
        'Kapan blok `finally` di dalam struktur `try ... except ... finally` dieksekusi?',
        [
          'Hanya ketika terjadi error pada blok `try`',
          'Hanya jika tidak ada error sama sekali',
          'Selalu dijalankan baik blok `try` berhasil maupun memicu exception',
          'Hanya saat kata kunci `raise` dipanggil',
        ],
        2,
        'Tepat! Blok `finally` selalu dieksekusi di akhir, sehingga cocok untuk membersihkan sumber daya seperti menutup file atau koneksi jaringan.',
        [
          'Kurang tepat. Itu tugas blok `except`, bukan `finally`.',
          'Kurang tepat. Itu perilaku blok `else`, sedangkan `finally` tetap jalan meski ada error.',
          '',
          'Kurang tepat. `finally` tidak bergantung pada `raise`.',
        ]
      ),
    ],
  },
  'python-oop': {
    summary:
      'Object-Oriented Programming (OOP) mengelompokkan data (atribut) dan perilaku yang mengolah data tersebut (method) ke dalam satu cetak biru bernama `class`. Dari satu `class`, Anda dapat menciptakan banyak objek nyata (`instance`) yang masing-masing menyimpan nilainya sendiri. Method khusus `__init__(self, ...)` otomatis berjalan saat objek dibuat untuk menginisialisasi atribut awal.\n\nParameter pertama `self` merujuk pada instance spesifik yang sedang memanggil method tersebut. OOP mengenal dua cara utama membangun relasi antar kelas: Inheritance (`class Anjing(Hewan)` — hubungan "is-a" untuk mewarisi sifat induk dan menimpa/override perilaku tertentu) serta Composition (sebuah kelas menyimpan objek kelas lain sebagai atributnya — hubungan "has-a", seperti `Mobil` memiliki objek `Mesin`).\n\nDalam praktik modern, Composition sering lebih fleksibel dibanding hierarki Inheritance yang terlalu dalam karena setiap komponen mudah diganti dan diuji terpisah. Memahami dunder methods seperti `__repr__` juga membantu objek dicetak rapi saat debugging.',
    exampleTitle: 'Class, __init__, Method & Composition di Python',
    example:
      'class Produk:\n    def __init__(self, nama, harga):\n        self.nama = nama\n        self.harga = harga\n\nclass Keranjang:\n    def __init__(self):\n        self.items = []  # Composition: Keranjang memiliki daftar Produk\n\n    def tambah(self, produk):\n        self.items.append(produk)\n\n    def total(self):\n        return sum(p.harga for p in self.items)',
    quizzes: [
      makeQuiz(
        'Apa peran parameter `self` pada method di dalam sebuah `class` Python?',
        [
          'Mengacu pada modul file `.py` tempat class ditulis',
          'Merujuk pada instance objek spesifik yang sedang memanggil method tersebut',
          'Membuat variabel menjadi global ke seluruh program',
          'Menghapus objek setelah method selesai dijalankan',
        ],
        1,
        'Benar! `self` memungkinkan setiap objek mengakses dan mengubah atribut miliknya sendiri tanpa tertukar dengan objek lain dari class yang sama.',
        [
          'Salah. `self` merujuk pada objek instance, bukan nama file modul.',
          '',
          'Salah. Atribut pada `self` melekat pada instance objek, bukan ruang lingkup global.',
          'Salah. Pengelolaan memori objek ditangani garbage collector Python.',
        ]
      ),
      makeQuiz(
        'Kapan pendekatan Composition ("has-a") lebih disarankan dibanding Inheritance ("is-a")?',
        [
          'Saat sebuah objek tersusun dari komponen-komponen independen yang ingin mudah diganti tanpa pewarisan kaku',
          'Hanya ketika program tidak memiliki class sama sekali',
          'Saat ingin memaksa semua kelas berbagi satu fungsi global',
          'Karena Python tidak mendukung pewarisan antar class',
        ],
        0,
        'Tepat! Composition menjaga kode tetap modular, longgar keterikatannya (loose coupling), dan menghindari hierarki pewarisan berlapis yang rapuh.',
        [
          '',
          'Salah. Composition justru teknik hubungan antar class di OOP.',
          'Salah. Composition bukan tentang fungsi global melainkan menyusun objek dari objek lain.',
          'Salah. Python mendukung single dan multiple inheritance.',
        ]
      ),
    ],
  },
  'python-packages': {
    summary:
      'Seiring proyek membesar, menaruh seluruh kode di satu file menjadi sulit dirawat. File `.py` apa pun dapat diimpor sebagai modul (`import math`, `from utils import format_rupiah`), sementara folder berisi sekumpulan modul (umumnya memiliki `__init__.py`) disebut package. Selalu jaga agar impor tidak saling melingkar (circular import).\n\nUntuk memakai pustaka pihak ketiga seperti `requests`, `fastapi`, atau `pandas`, Anda menginstalnya lewat `pip`. Namun jika semua proyek memakai Python global yang sama, proyek A yang butuh versi pustaka v1 bisa bentrok dengan proyek B yang butuh v2.\n\nSolusinya adalah Virtual Environment (`python -m venv .venv`). Setelah diaktifkan (`source .venv/bin/activate` di Linux/Mac atau `.venv\\Scripts\\activate` di Windows), semua instalasi `pip install` terisolasi bersih di folder proyek tersebut, lalu dicatat dengan `pip freeze > requirements.txt` agar rekan tim bisa mereproduksi lingkungan yang identik.',
    exampleTitle: 'Membuat Virtual Environment & Mengelola Dependensi',
    example:
      '# 1. Buat virtual environment terisolasi di folder proyek\npython -m venv .venv\n\n# 2. Aktifkan (.venv) lalu pasang library\npip install requests\n\n# 3. Simpan daftar paket ke requirements.txt\npip freeze > requirements.txt',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama membuat Virtual Environment (`venv`) pada setiap proyek Python?',
        [
          'Mempercepat prosesor komputer hingga dua kali lipat',
          'Mengisolasi versi Python dan pustaka tiap proyek agar tidak saling bentrok',
          'Mengubah kode Python menjadi file `.exe` secara otomatis',
          'Menghapus kebutuhan koneksi internet saat menjalankan `pip install`',
        ],
        1,
        'Benar! Dengan `venv`, setiap proyek memiliki ruang dependensi sendiri sehingga pembaruan paket di satu proyek tidak merusak proyek lain.',
        [
          'Salah. `venv` mengelola isolasi paket, bukan kecepatan CPU.',
          '',
          'Salah. Untuk memaketkan binary dipakai alat seperti PyInstaller, bukan `venv`.',
          'Salah. `pip install` tetap mengunduh paket dari PyPI jika belum ada di cache lokal.',
        ]
      ),
      makeQuiz(
        'Untuk apa file `requirements.txt` biasa dibuat menggunakan `pip freeze > requirements.txt`?',
        [
          'Menyimpan password database aplikasi secara terenkripsi',
          'Mencatat daftar pustaka beserta versinya agar lingkungan proyek bisa dipasang ulang persis di mesin lain',
          'Menjalankan pengujian otomatis setiap malam',
          'Menggantikan seluruh kode Python utama',
        ],
        1,
        'Tepat! Rekan tim atau server deployment cukup menjalankan `pip install -r requirements.txt` untuk mendapat versi paket yang sama persis.',
        [
          'Salah. Jangan pernah menyimpan rahasia/password di `requirements.txt`.',
          '',
          'Salah. Pengujian otomatis dijalankan oleh test runner seperti `pytest`.',
          'Salah. File ini hanya manifes daftar dependensi.',
        ]
      ),
    ],
  },
  'python-testing': {
    summary:
      'Menguji program hanya dengan mengetik ulang input manual setiap kali mengubah satu baris kode sangat melelahkan dan rawan lupa. Automated Testing dengan modul bawaan `unittest` atau pustaka populer `pytest` memungkinkan Anda menulis fungsi uji (misal `test_hitung_diskon()`) yang memverifikasi nilai keluaran nyata memakai pernyataan `assert`.\n\nUnit test yang baik menguji tiga hal: kasus normal (happy path), kasus batas (edge cases seperti list kosong, angka 0, nilai negatif), dan kondisi error yang diharapkan (`pytest.raises(ValueError)`). Menjalankan seluruh suite test butuh kurang dari satu detik sebelum kode dikirim ke produksi.\n\nSaat menemukan bug, lakukan debugging terstruktur: baca pesan Traceback dari bawah ke atas, perkecil ruang lingkup masalah dengan inspeksi nilai variabel memakai debugger (`breakpoint()` di Python atau VS Code debugger) alih-alih menebak-nebak membabi buta.',
    exampleTitle: 'Menulis Unit Test Bersih Menggunakan pytest',
    example:
      '# file: hitung.py\ndef diskon(harga, persen):\n    if persen < 0 or persen > 100:\n        raise ValueError("Persen harus 0-100")\n    return harga * (1 - persen / 100)\n\n# file: test_hitung.py\ndef test_diskon_normal():\n    assert diskon(100000, 20) == 80000\n\ndef test_diskon_nol():\n    assert diskon(50000, 0) == 50000',
    quizzes: [
      makeQuiz(
        'Selain jalur normal (happy path), skenario apa yang wajib diuji dalam unit test?',
        [
          'Hanya warna tema editor kode',
          'Kasus batas (edge cases) seperti input kosong/nol dan kondisi error yang semestinya ditolak',
          'Hanya kode komentar yang tidak dieksekusi',
          'Kecepatan ketik programmer saat membuat file',
        ],
        1,
        'Benar! Bug paling sering bersembunyi di nilai batas seperti list kosong, pembagian nol, atau input di luar rentang wajar.',
        [
          'Salah. Tema editor tidak memengaruhi logika fungsi.',
          '',
          'Salah. Komentar diabaikan interpreter sehingga tidak bisa diuji.',
          'Salah. Unit test memverifikasi kebenaran perilaku program.',
        ]
      ),
      makeQuiz(
        'Apa kegunaan fungsi bawaan `breakpoint()` saat debugging di Python 3.7+?',
        [
          'Menghapus seluruh variabel global secara permanen',
          'Menghentikan sementara eksekusi di baris tersebut agar Anda dapat memeriksa nilai variabel langkah demi langkah',
          'Memperbaiki sintaks yang salah secara otomatis',
          'Mengunggah kode langsung ke GitHub',
        ],
        1,
        'Tepat! `breakpoint()` membuka debugger interaktif (`pdb` atau debugger IDE) tepat di titik eksekusi untuk melihat kondisi memori secara langsung.',
        [
          'Salah. Debugger menginspeksi state, bukan menghapus variabel.',
          '',
          'Salah. Debugger membantu mencari akar bug agar Anda bisa memperbaikinya.',
          'Salah. Itu fungsi Git, bukan debugger Python.',
        ]
      ),
    ],
  },
  'python-api': {
    summary:
      'Hampir semua aplikasi modern bertukar data lewat HTTP API—seperti mengambil kurs mata uang, data cuaca, atau mengirim formulir ke server lain. Di Python, pustaka `requests` (sinkron) atau `httpx` (mendukung sinkron & asinkron) memudahkan pengiriman request `GET` (ambil data), `POST` (kirim/buat data), `PUT/PATCH` (ubah), dan `DELETE`.\n\nSetiap respons HTTP membawa Status Code (`200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `404 Not Found`, `500 Server Error`), Headers (metadata seperti `Content-Type: application/json`), dan Body yang langsung dapat diubah ke dictionary Python memakai `response.json()`.\n\nAturan wajib konsumsi API di dunia nyata: selalu pasang `timeout` (misalnya `timeout=10`) agar aplikasi tidak menggantung selamanya saat server mitra bermasalah, panggil `response.raise_for_status()` dalam blok `try/except`, dan simpan API key di environment variable (`.env`), jangan ditulis keras di dalam kode.',
    exampleTitle: 'Konsumsi REST API Aman dengan Timeout & Cek Status',
    example:
      'import requests\n\ntry:\n    res = requests.get(\n        "https://api.github.com/repos/python/cpython",\n        headers={"Accept": "application/json"},\n        timeout=10,\n    )\n    res.raise_for_status()\n    data = res.json()\n    print("Bintang:", data["stargazers_count"])\nexcept requests.RequestException as err:\n    print("Gagal mengambil data API:", err)',
    quizzes: [
      makeQuiz(
        'Mengapa wajib menyertakan argumen `timeout` saat memanggil API eksternal memakai `requests.get(...)`?',
        [
          'Agar server eksternal memberi diskon kuota API',
          'Agar program tidak macet/hang selamanya bila server tujuan lambat atau tidak merespons',
          'Supaya format respons otomatis berubah dari XML menjadi CSV',
          'Karena `requests.get` akan error sintaks jika tanpa `timeout`',
        ],
        1,
        'Benar! Secara default `requests` tidak memiliki batas waktu; jika koneksi menggantung, thread aplikasi ikut membeku tanpa batas.',
        [
          'Salah. `timeout` adalah batas waktu tunggu di sisi klien.',
          '',
          'Salah. Format respons ditentukan server/header `Accept`.',
          'Salah. Secara sintaks opsional, namun sangat berbahaya di produksi jika diabaikan.',
        ]
      ),
      makeQuiz(
        'Apa yang dilakukan pemanggilan `res.raise_for_status()` setelah menerima respons HTTP?',
        [
          'Menaikkan skor rating API menjadi 200 OK',
          'Melempar exception `HTTPError` otomatis bila status code respons adalah 4xx atau 5xx',
          'Mengubah seluruh huruf di body JSON menjadi huruf kapital',
          'Mengulang request sebanyak 10 kali otomatis',
        ],
        1,
        'Tepat! Tanpa `raise_for_status()`, respons error seperti 404 atau 500 tidak langsung memicu `except`, sehingga kode bisa gagal saat memproses JSON error.',
        [
          'Salah. Status code berasal dari server dan tidak bisa dinaikkan oleh klien.',
          '',
          'Salah. Tidak mengubah isi teks respons.',
          'Salah. Logika retry harus dikonfigurasi terpisah jika dibutuhkan.',
        ]
      ),
    ],
  },
  'python-specialization': {
    summary:
      'Setelah fondasi bahasa Python, struktur data, OOP, lingkungan virtual, testing, dan konsumsi API dikuasai, saatnya memilih fokus spesialisasi agar portofolio Anda tajam dan mendalam alih-alih hanya mengulang tutorial dasar.\n\nEmpat jalur utama ekosistem Python adalah: (1) Backend & API Engineering memakai FastAPI atau Django plus PostgreSQL; (2) Data Analytics & Machine Learning memakai Pandas, NumPy, Scikit-Learn, dan PyTorch; (3) Automation & Scripting untuk mengotomatisasi laporan Excel, web scraping etis, dan orkestrasi berkas; serta (4) DevOps / Cloud Tooling untuk skrip infrastruktur dan CLI.\n\nPilih satu jalur sesuai masalah yang ingin Anda pecahkan, bangun 2 proyek teruji dengan README jelas, test otomatis, dan penanganan error yang rapi, lalu lanjutkan ke tahap Perdalam di bawah.',
    exampleTitle: 'Peta Cepat Memilih Jalur Spesialisasi Python',
    example:
      '• Suka bangun server & database -> FastAPI / Django + PostgreSQL\n• Suka angka, grafik & AI -> Pandas + Scikit-Learn / PyTorch\n• Suka efisiensi kerja harian -> Automasi PDF/Excel/Email & CLI (Typer)',
    quizzes: [
      makeQuiz(
        'Langkah terbaik setelah menguasai fondasi dasar Python adalah...',
        [
          'Mengulang tutorial sintaks `for` loop yang sama selama setahun penuh',
          'Memilih satu jalur spesialisasi dan membangun proyek nyata lengkap dengan test serta dokumentasi',
          'Menghafalkan seluruh nama library di PyPI tanpa pernah menulis kode',
          'Menghapus semua proyek latihan sebelumnya',
        ],
        1,
        'Benar! Pengetahuan sintaks baru benar-benar matang saat dipakai menyelesaikan masalah nyata di jalur spesialisasi pilihan Anda.',
        [
          'Kurang tepat. Terjebak tutorial dasar terus-menerus memperlambat perkembangan skill.',
          '',
          'Salah. Dokumentasi selalu bisa dirujuk; pemahaman datang dari praktik membangun.',
          'Salah. Catatan & proyek lama berguna sebagai referensi dan portofolio.',
        ]
      ),
      makeQuiz(
        'Kombinasi framework yang paling umum dipakai pada jalur Backend Web Python modern adalah...',
        [
          'Blender dan Figma',
          'FastAPI atau Django bersama database relasional seperti PostgreSQL',
          'Microsoft Paint dan Notepad',
          'Arduino IDE dan Multimeter',
        ],
        1,
        'Tepat! FastAPI unggul untuk API cepat berbasis type hints modern, sedangkan Django menyediakan baterai lengkap termasuk admin & ORM.',
        [
          'Salah. Itu aplikasi desain 3D dan UI/UX.',
          '',
          'Salah. Bukan framework backend web.',
          'Salah. Itu perangkat pengembangan elektronika.',
        ]
      ),
    ],
  },

  // ============================================================================
  // WEB DEVELOPER (12 topik)
  // ============================================================================
  'web-internet': {
    summary:
      'Setiap kali Anda mengetik alamat seperti `https://trove.app/tools`, browser memulai rantai komunikasi Client-Server. Pertama, sistem DNS (Domain Name System) menerjemahkan nama domain yang mudah dibaca manusia menjadi alamat IP server tujuan. Setelah itu, browser membuka koneksi TCP dan melakukan jabat tangan enkripsi TLS (untuk HTTPS) demi menjaga kerahasiaan data di perjalanan.\n\nBrowser (Client) kemudian mengirimkan HTTP Request berisi metode (`GET` untuk mengambil halaman, `POST` untuk mengirim data), path URL, dan Headers. Server memproses permintaan tersebut lalu membalas dengan HTTP Response berisi Status Code (`200` sukses, `404` tidak ditemukan, `500` error server) dan isi dokumen HTML, CSS, JavaScript, atau JSON.\n\nTerakhir, mesin browser mengurai HTML menjadi pohon DOM, CSS menjadi CSSOM, lalu menggambar piksel halaman ke layar pengguna.',
    exampleTitle: 'Anatomi Siklus HTTP Request & Response',
    example:
      '1. DNS Lookup: example.com -> 93.184.216.34\n2. Request: GET /artikel HTTP/1.1 | Host: example.com\n3. Response: HTTP/1.1 200 OK | Content-Type: text/html\n4. Browser merender HTML + CSS + JS menjadi halaman interaktif.',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama DNS (Domain Name System) saat Anda membuka sebuah situs web?',
        [
          'Mengubah kode CSS menjadi animasi warna',
          'Menerjemahkan nama domain yang mudah diingat menjadi alamat IP server tujuan',
          'Menyimpan seluruh video YouTube di komputer pengguna',
          'Mengganti metode HTTP GET menjadi DELETE',
        ],
        1,
        'Benar! DNS bekerja seperti buku kontak internet yang memetakan domain (mis. `example.com`) ke alamat IP numerik server.',
        [
          'Salah. Rendering CSS dilakukan oleh engine browser.',
          '',
          'Salah. Video disimpan di server CDN penyedia layanan.',
          'Salah. DNS hanya mengurus resolusi alamat, bukan metode HTTP.',
        ]
      ),
      makeQuiz(
        'Perbedaan paling mendasar antara HTTP dan HTTPS adalah...',
        [
          'HTTPS mengenkripsi lalu lintas data antara browser dan server memakai TLS/SSL',
          'HTTP hanya bisa menampilkan gambar, sedangkan HTTPS hanya teks',
          'HTTPS tidak membutuhkan alamat IP maupun DNS',
          'HTTP lebih aman untuk mengirim kata sandi perbankan',
        ],
        0,
        'Tepat! HTTPS membungkus komunikasi HTTP di dalam lapisan enkripsi TLS agar pihak di tengah jaringan tidak dapat mengintip atau memodifikasi data.',
        [
          '',
          'Salah. Keduanya dapat mengirim HTML, gambar, video, dan JSON.',
          'Salah. HTTPS tetap berjalan di atas TCP/IP dan DNS.',
          'Salah. HTTP mengirim teks polos tanpa enkripsi sehingga sangat berisiko untuk data sensitif.',
        ]
      ),
    ],
  },
  'web-html': {
    summary:
      'HTML (HyperText Markup Language) membentuk kerangka isi dan makna sebuah halaman web. HTML Semantik berarti memilih tag berdasarkan fungsi maknanya—seperti `<header>`, `<nav>`, `<main>`, `<article>`, `<section>`, `<footer>`, serta `<button>` untuk aksi dan `<a href="...">` untuk pindah halaman—bukan menumpuk tag polos `<div>` dan `<span>` untuk segalanya.\n\nStruktur heading harus berurutan secara logis (`<h1>` satu per halaman untuk judul utama, diikuti `<h2>`, `<h3>`, tanpa melompat level hanya demi memperkecil ukuran huruf). Pada formulir, setiap `<input>` wajib dipasangkan dengan `<label for="...">` dan tipe yang akurat (`email`, `number`, `date`) serta atribut `alt` deskriptif pada `<img>`.\n\nHTML semantik yang rapi langsung memberi tiga keuntungan sekaligus: mesin pencari (SEO) memahami struktur konten Anda, pembaca layar (screen reader) dapat bernavigasi antar bagian, dan kode jauh lebih mudah dibaca developer lain.',
    exampleTitle: 'Struktur Halaman Menggunakan HTML Semantik yang Tepat',
    example:
      '<header>\n  <nav aria-label="Menu Utama"><a href="#/">Beranda</a></nav>\n</header>\n<main>\n  <article>\n    <h1>Panduan HTML Semantik</h1>\n    <p>Gunakan tag sesuai maknanya.</p>\n    <button type="button">Simpan Catatan</button>\n  </article>\n</main>',
    quizzes: [
      makeQuiz(
        'Mengapa untuk tombol aksi di dalam halaman sebaiknya memakai `<button>` daripada `<div onclick="...">`?',
        [
          'Karena `<div>` tidak bisa diberi warna background oleh CSS',
          'Karena `<button>` otomatis mendukung fokus keyboard (Tab/Enter/Space) dan dikenali sebagai tombol oleh pembaca layar',
          'Karena `<button>` membuat halaman tidak perlu memuat CSS',
          'Karena `<div>` hanya boleh digunakan di dalam `<footer>`',
        ],
        1,
        'Benar! Elemen semantik `<button>` membawa perilaku aksesibilitas bawaan yang tidak dimiliki `<div>` polos.',
        [
          'Salah. `<div>` tetap bisa diberi style CSS, tetapi tidak punya semantik tombol bawaan.',
          '',
          'Salah. Tampilan `<button>` tetap diatur lewat CSS.',
          'Salah. `<div>` boleh dipakai sebagai wadah tata letak murni, bukan pengganti kontrol interaktif.',
        ]
      ),
      makeQuiz(
        'Apa fungsi atribut `alt` pada elemen gambar `<img src="grafik.png" alt="...">`?',
        [
          'Memperbesar resolusi gambar dua kali lipat',
          'Menyediakan teks deskripsi alternatif bagi pembaca layar maupun saat gambar gagal dimuat',
          'Mengubah gambar PNG menjadi video MP4',
          'Menyembunyikan gambar dari semua pengguna',
        ],
        1,
        'Tepat! Teks `alt` memastikan informasi gambar tetap tersampaikan kepada pengguna disabilitas netra dan muncul bila koneksi gagal memuat gambar.',
        [
          'Salah. Resolusi gambar ditentukan ukuran file dan dimensi CSS.',
          '',
          'Salah. Atribut `alt` adalah metadata teks deskriptif.',
          'Salah. `alt` tidak menyembunyikan gambar.',
        ]
      ),
    ],
  },
  'web-css': {
    summary:
      'CSS mengatur tata letak, warna, jarak, dan tipografi halaman web. Fondasi terpentingnya adalah Box Model: setiap elemen merupakan kotak berlapis dari dalam ke luar—Content, Padding (ruang di dalam batas), Border (garis tepi), dan Margin (jarak luar antar elemen). Mengatur `box-sizing: border-box` mencegah lebar elemen membengkak tak terduga saat padding ditambah.\n\nUntuk menyusun tata letak modern tanpa trik rapuh, gunakan Flexbox (`display: flex`) untuk susunan satu dimensi (baris atau kolom, sejajar rata tengah/samping) dan CSS Grid (`display: grid`) untuk tata letak dua dimensi (baris dan kolom sekaligus seperti galeri kartu).\n\nAgar nyaman di ponsel maupun monitor lebar, terapkan prinsip Mobile-First dengan satuan relatif (`rem`, `%`, `clamp()`) serta Media Queries (`@media (min-width: 768px)`) sehingga kartu otomatis berubah dari 1 kolom di HP menjadi multi-kolom di desktop.',
    exampleTitle: 'Box Model Aman + Grid Responsif Modern',
    example:
      '*, *::before, *::after { box-sizing: border-box; }\n\n.kartu-grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 1rem;\n  padding: 1.25rem;\n}',
    quizzes: [
      makeQuiz(
        'Apa manfaat utama menerapkan `box-sizing: border-box;` di CSS?',
        [
          'Membuat semua elemen otomatis memiliki bayangan hitam',
          'Menjadikan `width` dan `height` sudah mencakup `padding` dan `border`, sehingga ukuran kotak tidak melebar tak terduga',
          'Menghapus seluruh jarak `margin` di halaman',
          'Mengubah tata letak Flexbox menjadi tabel HTML',
        ],
        1,
        'Benar! Dengan `border-box`, jika lebar diatur 300px lalu ditambah padding 20px, total lebar kotak tetap 300px (bukan 340px).',
        [
          'Salah. Bayangan diatur memakai `box-shadow`.',
          '',
          'Salah. `margin` tetap berfungsi normal untuk jarak antar kotak.',
          'Salah. `box-sizing` tidak mengubah mode display elemen.',
        ]
      ),
      makeQuiz(
        'Kapan sebaiknya memilih CSS Grid dibanding Flexbox?',
        [
          'Ketika menyusun tata letak dua dimensi (mengatur baris dan kolom secara bersamaan)',
          'Saat hanya ingin mengubah warna satu kata di paragraf',
          'Saat ingin memutar audio latar belakang',
          'Karena Flexbox sudah dihapus dari browser modern',
        ],
        0,
        'Tepat! Flexbox unggul untuk satu sumbu (baris/kolom), sedangkan CSS Grid sangat kuat untuk layout dua dimensi yang sejajar di kedua sumbu.',
        [
          '',
          'Salah. Warna teks diatur dengan properti `color`.',
          'Salah. Audio dikelola oleh tag `<audio>` / Web Audio API.',
          'Salah. Flexbox dan Grid sama-sama standar CSS modern dan sering dipadukan.',
        ]
      ),
    ],
  },
  'web-accessibility': {
    summary:
      'Aksesibilitas Web (disingkat a11y) memastikan situs dapat digunakan secara nyaman oleh semua orang—termasuk pengguna keyboard tanpa mouse, penyandang gangguan penglihatan yang memakai screen reader, maupun pengguna di layar kecil di bawah sinar matahari.\n\nEmpat aturan praktis yang langsung berdampak besar: (1) Semua fitur harus bisa dijangkau tombol `Tab`, `Enter`, `Space`, dan `Escape` dengan garis fokus (`focus-visible`) yang terlihat jelas, bukan dihapus lewat `outline: none`; (2) Kontras warna teks terhadap latar belakang memenuhi rasio minimal WCAG (4.5:1 untuk teks normal); (3) Kontrol ikon tanpa teks wajib diberi `aria-label`; (4) Formulir memiliki pesan error yang jelas dengan `role="alert"` atau teks pendamping.\n\nTambahkan atribut ARIA (`aria-expanded`, `aria-live`, `aria-modal`) hanya saat HTML semantik bawaan belum cukup menggambarkan status dinamis komponen.',
    exampleTitle: 'Kontrol Ikon Aksesibel & Fokus Keyboard yang Jelas',
    example:
      '<button type="button" aria-label="Tutup jendela pencarian" class="focus-visible:ring-2">\n  <svg aria-hidden="true">...</svg>\n</button>\n<p role="alert">Email wajib diisi dengan format yang benar.</p>',
    quizzes: [
      makeQuiz(
        'Mengapa menghapus `outline` fokus pada elemen interaktif tanpa memberi gaya fokus pengganti merupakan kesalahan aksesibilitas?',
        [
          'Membuat halaman gagal dimuat di Safari',
          'Pengguna keyboard (tombol Tab) tidak bisa melihat elemen mana yang sedang aktif dipilih',
          'Menghilangkan semua gambar di halaman',
          'Membuat file CSS menjadi terlalu besar',
        ],
        1,
        'Benar! Indikator fokus (`:focus-visible`) sangat krusial bagi pengguna yang menavigasi halaman memakai keyboard atau switch device.',
        [
          'Salah. Halaman tetap dimuat, tetapi pengalaman pengguna keyboard menjadi rusak.',
          '',
          'Salah. Tidak memengaruhi tampilan gambar.',
          'Salah. Ukuran CSS tidak bermasalah; masalahnya adalah hilangnya penunjuk navigasi.',
        ]
      ),
      makeQuiz(
        'Apa fungsi atribut `aria-label` pada tombol yang hanya berisi ikon kaca pembesar?',
        [
          'Mengubah warna ikon menjadi kuning otomatis',
          'Memberikan nama deskriptif yang dibacakan screen reader agar fungsi tombol jelas bagi pengguna tunanetra',
          'Mempercepat pengunduhan gambar',
          'Menjalankan pencarian secara otomatis tanpa diklik',
        ],
        1,
        'Tepat! Tanpa teks maupun `aria-label`, pembaca layar hanya mengumumkan "tombol" tanpa memberi tahu apa fungsi tombol tersebut.',
        [
          'Salah. `aria-label` tidak memengaruhi warna visual.',
          '',
          'Salah. Atribut ARIA hanya memberi informasi semantik ke teknologi bantu.',
          'Salah. Interaksi tetap menunggu aksi klik atau tekan Enter.',
        ]
      ),
    ],
  },
  'web-js-basics': {
    summary:
      'JavaScript memberi logika dan interaktivitas pada halaman web. Gunakan `const` secara default untuk variabel yang referensinya tidak diganti ulang, dan `let` jika nilainya perlu berubah (hindari `var` karena aturan scope-nya membingungkan). Pahami perbedaan nilai primitif (`string`, `number`, `boolean`, `null`, `undefined`) dengan nilai referensi (`Object` dan `Array`).\n\nDi JavaScript modern (ES6+), hampir setiap olahan data mengandalkan method array seperti `.map()` (mengubah tiap item ke bentuk baru), `.filter()` (menyaring item yang lolos syarat), `.find()` (mencari satu item pertama), serta destructuring dan arrow function.\n\nSelalu gunakan perbandingan ketat `===` dan `!==` agar JavaScript tidak melakukan konversi tipe diam-diam yang menjebak (misalnya `"5" == 5` bernilai `true`, sedangkan `"5" === 5` bernilai `false`).',
    exampleTitle: 'const/let, Perbandingan Ketat ===, map & filter',
    example:
      'const produk = [\n  { nama: "Buku", harga: 50000, stok: 4 },\n  { nama: "Pena", harga: 10000, stok: 0 },\n];\nconst tersedia = produk\n  .filter((item) => item.stok > 0)\n  .map((item) => `${item.nama} (Rp${item.harga})`);\nconsole.log(tersedia);',
    quizzes: [
      makeQuiz(
        'Mengapa operator perbandingan `===` lebih aman daripada `==` di JavaScript?',
        [
          'Karena `===` memeriksa kesamaan nilai sekaligus tipe datanya tanpa konversi tipe otomatis',
          'Karena `==` hanya bisa membandingkan angka bulat saja',
          'Karena `===` otomatis mengurutkan array terlebih dahulu',
          'Karena `==` sudah tidak didukung di browser modern',
        ],
        0,
        'Benar! `===` mencegah kejutan seperti `0 == ""` atau `"5" == 5` dianggap sama saat memvalidasi data.',
        [
          '',
          'Salah. `==` membandingkan semua tipe tetapi melakukan type coercion yang sering mengecoh.',
          'Salah. Keduanya operator perbandingan, bukan pengurut.',
          'Salah. `==` masih ada demi kompatibilitas lama, namun `===` menjadi standar praktik terbaik.',
        ]
      ),
      makeQuiz(
        'Method array mana yang paling tepat dipakai untuk mengambil hanya item yang memenuhi syarat tertentu menjadi array baru?',
        ['.forEach()', '.filter()', '.push()', '.join()'],
        1,
        'Tepat! `.filter()` mengembalikan array baru berisi elemen-elemen yang callback-nya mengembalikan nilai truthy.',
        [
          'Salah. `.forEach()` mengembalikan `undefined`, bukan array hasil saringan.',
          '',
          'Salah. `.push()` menambah elemen ke akhir array yang sudah ada.',
          'Salah. `.join()` menggabungkan seluruh elemen menjadi satu string.',
        ]
      ),
    ],
  },
  'web-dom': {
    summary:
      'DOM (Document Object Model) adalah representasi pohon dari seluruh tag HTML di memori browser. JavaScript dapat memilih elemen memakai `document.querySelector(...)`, mengubah teks secara aman memakai `.textContent` (lebih aman dari `.innerHTML` untuk data pengguna karena mencegah celah XSS), serta menambah atau menghapus kelas CSS lewat `element.classList.toggle(...)`.\n\nInteraksi pengguna ditangani oleh Event Listener (`button.addEventListener("click", handler)` atau `form.addEventListener("submit", e => { e.preventDefault(); ... })`).\n\nSaat merender daftar kartu dalam jumlah banyak, Event Delegation (memasang satu listener di container induk lalu mengecek `e.target.closest(...)`) menghemat memori sekaligus bekerja otomatis pada elemen yang baru ditambahkan secara dinamis.',
    exampleTitle: 'Memilih Elemen, Aman dengan textContent & Event Listener',
    example:
      'const tombol = document.querySelector("#btn-tambah");\nconst daftar = document.querySelector("#daftar-tugas");\n\ntombol.addEventListener("click", () => {\n  const li = document.createElement("li");\n  li.textContent = "Tugas baru selesai dicatat";\n  daftar.appendChild(li);\n});',
    quizzes: [
      makeQuiz(
        'Mengapa `.textContent` lebih aman digunakan daripada `.innerHTML` ketika menampilkan teks input dari pengguna ke DOM?',
        [
          'Karena `.textContent` otomatis menerjemahkan teks ke bahasa Inggris',
          'Karena `.textContent` memperlakukan isi sebagai teks murni sehingga tag `<script>` berbahaya tidak dieksekusi (mencegah XSS)',
          'Karena `.innerHTML` tidak bisa menampilkan huruf kapital',
          'Karena `.textContent` otomatis menyimpan teks ke database',
        ],
        1,
        'Benar! Menetapkan input mentah ke `.innerHTML` membuka celah Cross-Site Scripting (XSS), sedangkan `.textContent` aman menampilkan teks apa adanya.',
        [
          'Salah. `.textContent` tidak menerjemahkan bahasa.',
          '',
          'Salah. Keduanya bisa menampilkan huruf kapital; perbedaannya ada pada parsing HTML.',
          'Salah. Keduanya hanya memanipulasi tampilan DOM di memori browser.',
        ]
      ),
      makeQuiz(
        'Apa fungsi `e.preventDefault()` di dalam event handler `submit` pada `<form>`?',
        [
          'Menghapus seluruh data yang diketik pengguna',
          'Mencegah browser memuat ulang (reload) halaman secara bawaan agar JavaScript bisa memproses form secara halus',
          'Menonaktifkan seluruh tombol di halaman',
          'Menutup tab browser seketika',
        ],
        1,
        'Tepat! Secara bawaan submit form HTML memuat ulang halaman; `e.preventDefault()` memungkinkan kita mengirim data memakai `fetch` tanpa kedip reload.',
        [
          'Salah. Nilai input di form tetap utuh.',
          '',
          'Salah. Hanya perilaku bawaan submit form yang ditahan.',
          'Salah. Tidak menutup tab browser.',
        ]
      ),
    ],
  },
  'web-async': {
    summary:
      'JavaScript berjalan di satu thread utama (single-threaded) untuk menangani tampilan UI dan klik pengguna. Jika permintaan ke server (network request) memblokir thread selama 2 detik, seluruh halaman akan membeku. Karena itu JavaScript menggunakan pola Asinkron.\n\nOperasi asinkron modern direpresentasikan oleh `Promise` (objek yang kelak bernilai `fulfilled` atau `rejected`) dan ditulis dengan sintaks bersih `async` / `await`. Saat memanggil `fetch(url)`, selalu cek `res.ok` sebelum membaca `await res.json()` karena `fetch` hanya melempar error jika jaringan putus, bukan pada HTTP 404 atau 500!\n\nBungkus prosesnya dalam `try / catch` untuk menampilkan pesan error ramah di UI, gunakan `Promise.all([...])` bila ingin mengambil beberapa API sekaligus secara paralel, dan gunakan `AbortController` untuk membatalkan request lama ketika pengguna berpindah halaman atau mengetik pencarian baru.',
    exampleTitle: 'Fetch Aman dengan async/await, Cek res.ok & AbortController',
    example:
      'async function muatProfil(userId, signal) {\n  try {\n    const res = await fetch(`/api/users/${userId}`, { signal });\n    if (!res.ok) throw new Error(`HTTP ${res.status}`);\n    return await res.json();\n  } catch (err) {\n    if (err.name === "AbortError") return null;\n    throw err;\n  }\n}',
    quizzes: [
      makeQuiz(
        'Mengapa kita tetap wajib memeriksa `if (!res.ok)` setelah `await fetch(url)`?',
        [
          'Karena `fetch` tidak otomatis melempar error saat server membalas status HTTP 404 atau 500',
          'Karena `res.ok` memformat hasil JSON agar berwarna',
          'Karena tanpa `res.ok` request tidak pernah dikirim ke server',
          'Karena `await` hanya bekerja pada angka ganjil',
        ],
        0,
        'Benar! Promise dari `fetch()` hanya reject saat terjadi gangguan jaringan/CORS; balasan HTTP 404/500 tetap dianggap resolved sehingga perlu dicek lewat `res.ok`.',
        [
          '',
          'Salah. `res.ok` adalah boolean yang bernilai `true` hanya untuk status 200–299.',
          'Salah. Request tetap terkirim saat `fetch()` dipanggil.',
          'Salah. `await` bekerja untuk Promise apa pun.',
        ]
      ),
      makeQuiz(
        'Kapan `Promise.all([req1, req2])` sangat berguna dibanding memanggil `await req1` lalu `await req2` berurutan?',
        [
          'Ketika dua permintaan API tersebut saling tidak bergantung dan ingin dijalankan paralel agar lebih cepat selesai',
          'Saat `req2` membutuhkan nilai balasan dari `req1` terlebih dahulu',
          'Ketika ingin menghentikan browser selama 10 detik',
          'Hanya saat mengirim form HTML tanpa JavaScript',
        ],
        0,
        'Tepat! Jika `req1` dan `req2` independen dan masing-masing makan 1 detik, `Promise.all` menyelesaikannya dalam ~1 detik total alih-alih 2 detik.',
        [
          '',
          'Salah. Jika `req2` butuh data `req1`, keduanya harus dijalankan berurutan.',
          'Salah. `Promise.all` justru mempercepat waktu tunggu total.',
          'Salah. `Promise.all` adalah fitur JavaScript asinkron.',
        ]
      ),
    ],
  },
  'web-git': {
    summary:
      'Git mencatat sejarah perubahan kode proyek sehingga Anda selalu bisa melihat siapa mengubah apa, membandingkan versi, dan kembali ke kondisi aman bila terjadi kesalahan. Alur kerja inti di lokal terdiri dari tiga tahap: Working Directory (file yang diedit) -> Staging Area (`git add`) -> Commit History (`git commit -m "pesan jelas"`).\n\nJangan bekerja langsung di branch `main` untuk fitur besar; buat branch baru (`git switch -c fitur-login`) agar kode utama tetap stabil. Setelah fitur selesai dan diuji, dorong branch tersebut ke remote repository (`git push -u origin fitur-login`) lalu buat Pull Request untuk ditinjau.\n\nSelalu tambahkan file `.gitignore` berisi `node_modules/`, `.env`, dan folder `dist/` agar paket besar dan rahasia API key tidak ikut terkirim ke GitHub.',
    exampleTitle: 'Alur Kerja Git Sehari-hari yang Aman',
    example:
      'git switch -c feat/filter-katalog\n# ... edit dan uji kode ...\ngit status\ngit add src/js/roadmap/\ngit commit -m "feat(roadmap): tambah filter kategori"\ngit push -u origin feat/filter-katalog',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama file `.gitignore` dalam proyek web?',
        [
          'Menghapus kode komentar secara otomatis sebelum commit',
          'Memberi tahu Git file atau folder mana (seperti `node_modules` dan `.env`) yang tidak boleh dilacak atau dikirim ke repository',
          'Mempercepat eksekusi JavaScript di browser pengguna',
          'Mengganti pesan commit yang typo secara otomatis',
        ],
        1,
        'Benar! `.gitignore` mencegah ribuan file library `node_modules` dan berkas rahasia `.env` masuk ke riwayat Git.',
        [
          'Salah. Git tetap menyimpan komentar pada file yang dilacak.',
          '',
          'Salah. `.gitignore` hanya memengaruhi pelacakan Git, bukan runtime browser.',
          'Salah. Untuk memperbaiki commit terakhir dipakai `git commit --amend`.',
        ]
      ),
      makeQuiz(
        'Mengapa tim developer menggunakan `branch` terpisah sebelum menggabungkan kode ke `main`?',
        [
          'Agar pekerjaan fitur baru atau perbaikan bug dapat dikembangkan dan diuji terisolasi tanpa merusak versi stabil di `main`',
          'Karena Git melarang melakukan lebih dari satu commit di branch `main`',
          'Supaya ukuran hard disk menjadi dua kali lebih besar',
          'Agar tidak perlu menulis kode HTML sama sekali',
        ],
        0,
        'Tepat! Branch menjaga `main` selalu dalam keadaan siap rilis sembari beberapa orang mengerjakan fitur berbeda secara bersamaan.',
        [
          '',
          'Salah. Secara teknis bisa, namun berbahaya untuk proyek kolaboratif atau produksi.',
          'Salah. Branch Git hanyalah pointer ringan ke snapshot commit.',
          'Salah. Branch berkaitan dengan manajemen versi seluruh proyek.',
        ]
      ),
    ],
  },
  'web-tooling': {
    summary:
      'Pada proyek web skala nyata, Anda jarang mengimpor puluhan pustaka lewat `<script>` manual. Package manager seperti `npm` atau `pnpm` mengelola pustaka pihak ketiga dalam berkas `package.json` (daftar dependensi & skrip) dan `package-lock.json` (pengunci versi persis agar semua komputer menginstal paket identik).\n\nBuild tools modern seperti Vite menggabungkan modul JavaScript, mengompilasi TypeScript/JSX, memproses CSS (seperti Tailwind CSS), serta melakukan tree-shaking (membuang kode yang tidak terpakai) dan minifikasi untuk menghasilkan folder `dist/` yang sangat ringan di produksi.\n\nSementara itu, Linter (`ESLint`) dan Type Checker (`tsc --noEmit`) memeriksa kesalahan penulisan dan ketidakcocokan tipe sebelum aplikasi sempat dijalankan pengguna.',
    exampleTitle: 'Struktur Skrip Standar di package.json',
    example:
      '{\n  "scripts": {\n    "dev": "vite",\n    "build": "vite build",\n    "lint": "tsc --noEmit"\n  }\n}',
    quizzes: [
      makeQuiz(
        'Apa perbedaan peran `package.json` dan `package-lock.json`?',
        [
          '`package.json` mencatat kebutuhan rentang versi & skrip proyek, sedangkan `package-lock.json` mengunci versi persis seluruh pohon dependensi yang terinstal',
          '`package-lock.json` berfungsi mengunci layar laptop agar tidak dibuka orang lain',
          'Keduanya file video tutorial instalasi',
          '`package.json` hanya dipakai di bahasa Python',
        ],
        0,
        'Benar! Mengunci versi di `package-lock.json` memastikan instalasi di server produksi persis sama dengan di komputer developer.',
        [
          '',
          'Salah. Lockfile mengunci versi paket npm, bukan perangkat keras.',
          'Salah. Keduanya adalah berkas konfigurasi JSON.',
          'Salah. Di Python peran serupa dipegang `pyproject.toml` / `requirements.txt`.',
        ]
      ),
      makeQuiz(
        'Apa yang dilakukan proses *tree-shaking* oleh bundler seperti Vite saat `npm run build`?',
        [
          'Menambahkan animasi daun berguguran ke seluruh tombol',
          'Membuang kode atau fungsi modul yang diimpor tapi tidak pernah dipakai sehingga ukuran bundle lebih kecil',
          'Menghapus seluruh file gambar di folder `public`',
          'Mengubah kode JavaScript menjadi database SQL',
        ],
        1,
        'Tepat! Tree-shaking memangkas kode mati agar browser pengguna mengunduh lebih sedikit byte dan halaman terbuka lebih cepat.',
        [
          'Salah. Ini istilah optimasi kompilasi kode.',
          '',
          'Salah. Aset yang dipakai tetap dipertahankan.',
          'Salah. Bundler mengemas aset frontend, bukan membuat database.',
        ]
      ),
    ],
  },
  'web-framework': {
    summary:
      'Memperbarui puluhan bagian DOM secara manual setiap kali data berubah menjadi rumit dan rawan tidak sinkron. Framework frontend (seperti React, Vue, atau Svelte) menyederhanakannya lewat konsep UI sebagai fungsi dari State: Anda memecah antarmuka menjadi komponen reusable (`KartuProduk`, `Navbar`, `Modal`), menyimpan data dinamis sebagai `state`, dan framework otomatis memperbarui bagian DOM yang berubah.\n\nEmpat pilar penting dalam framework frontend modern: (1) Props (data satu arah dari komponen induk ke anak); (2) State & Hooks/Reactivity (data internal yang memicu render ulang saat diperbarui); (3) Client-Side Routing (berpindah tampilan antar halaman tanpa reload penuh); serta (4) Data Fetching terkelola (status loading, error, dan pembatalan saat komponen dilepas).\n\nIngat: pilih framework sesuai skala kebutuhan—komponen modular yang bersih tetap jauh lebih penting daripada sekadar mengejar tren.',
    exampleTitle: 'Pola Komponen + State + Props (Konsep React)',
    example:
      'function Penghitung({ judul }) {\n  const [angka, setAngka] = useState(0);\n  return (\n    <button onClick={() => setAngka(angka + 1)}>\n      {judul}: {angka}\n    </button>\n  );\n}',
    quizzes: [
      makeQuiz(
        'Apa perbedaan mendasar antara `Props` dan `State` pada arsitektur komponen frontend?',
        [
          '`Props` dikirim dari komponen induk (read-only bagi penerima), sedangkan `State` adalah data internal yang dikelola komponen itu sendiri dan dapat berubah',
          '`State` hanya boleh berupa angka, sedangkan `Props` hanya berupa warna CSS',
          '`Props` otomatis tersimpan selamanya di server Google',
          'Tidak ada perbedaan, keduanya kata sinonim',
        ],
        0,
        'Benar! Aliran `Props` yang satu arah (top-down) membuat alur data aplikasi mudah dilacak saat terjadi bug.',
        [
          '',
          'Salah. Baik Props maupun State dapat menyimpan teks, angka, array, objek, maupun fungsi.',
          'Salah. Keduanya hidup di memori runtime klien.',
          'Salah. Memisahkan kepemilikan State dari Props adalah inti desain komponen.',
        ]
      ),
      makeQuiz(
        'Mengapa UI berbasis framework disebut bersifat *declarative* dibanding manipulasi DOM manual (*imperative*)?',
        [
          'Karena Anda mendeskripsikan bentuk UI yang diinginkan berdasarkan state saat ini, dan framework mengurus pembaruan DOM-nya',
          'Karena Anda harus menulis perintah `document.getElementById` di setiap baris komponen',
          'Karena framework melarang penggunaan event klik',
          'Karena file HTML ditulis tanpa tag penutup',
        ],
        0,
        'Tepat! Pendekatan deklaratif mengurangi bug lupa memperbarui elemen tertentu ketika state berubah.',
        [
          '',
          'Salah. Memanggil `getElementById` dan memanipulasi node satu-satu justru gaya imperatif.',
          'Salah. Event tetap ditangani deklaratif seperti `onClick`.',
          'Salah. Sintaks template/JSX tetap menuntut struktur tag yang valid.',
        ]
      ),
    ],
  },
  'web-backend': {
    summary:
      'Frontend berjalan di perangkat pengguna yang kode dan datanya dapat dilihat atau dimodifikasi bebas lewat DevTools. Karena itu, segala urusan keamanan dan kebenaran data wajib ditangani di Backend.\n\nEmpat tanggung jawab inti backend adalah: (1) Menyediakan API terstruktur dan menyaring validasi skema input dari klien; (2) Menjaga integritas penyimpanan data di Database (SQL/PostgreSQL atau NoSQL) menggunakan parameterized query guna mencegah SQL Injection; (3) Mengurus Autentikasi (verifikasi identitas lewat password hash Argon2/bcrypt & sesi/JWT) dan Otorisasi (mengecek izin kepemilikan sebelum mengubah data); serta (4) Menjaga rahasia API key pihak ketiga agar tidak pernah bocor ke browser.\n\nMeskipun fokus utama Anda kelak di frontend, memahami kontrak request-response, status code, dan aturan otorisasi backend membuat kolaborasi tim berjalan mulus.',
    exampleTitle: 'Validasi & Otorisasi Wajib di Sisi Server',
    example:
      '// Di endpoint backend: JANGAN percaya userId dari body semata\nconst catatan = await db.findNoteById(req.params.id);\nif (!catatan || catatan.ownerId !== req.session.userId) {\n  return res.status(403).json({ error: "Tidak punya izin akses" });\n}',
    quizzes: [
      makeQuiz(
        'Mengapa validasi formulir di frontend saja TIDAK PERNAH cukup untuk keamanan aplikasi web?',
        [
          'Karena validasi frontend membuat warna input berubah merah',
          'Karena penyerang dapat melewati browser dan mengirim request langsung ke server backend memakai curl atau Postman',
          'Karena JavaScript frontend tidak bisa mengecek panjang teks',
          'Karena database hanya menerima data dari CSS',
        ],
        1,
        'Benar! Validasi frontend berguna demi kenyamanan pengguna (UX), namun validasi dan otorisasi sisi server adalah pertahanan keamanan mutlak.',
        [
          'Salah. Umpan balik visual itu justru nilai tambah UX validasi frontend.',
          '',
          'Salah. JavaScript bisa mengecek panjang teks, tetapi pengguna mana pun bisa mematikan atau memalsukan skrip di sisi klien.',
          'Salah. Database berkomunikasi dengan kode backend.',
        ]
      ),
      makeQuiz(
        'Status HTTP mana yang paling tepat dikembalikan server ketika pengguna sudah login tetapi mencoba menghapus data milik pengguna lain?',
        ['200 OK', '403 Forbidden', '404 Redirect', '201 Created'],
        1,
        'Tepat! `401 Unauthorized` berarti belum terautentikasi (belum login), sedangkan `403 Forbidden` berarti identitas diketahui tetapi tidak memiliki hak akses.',
        [
          'Salah. 200 OK menandakan operasi berhasil diizinkan.',
          '',
          'Salah. 404 berarti resource tidak ditemukan (Not Found).',
          'Salah. 201 menandakan data baru berhasil dibuat.',
        ]
      ),
    ],
  },
  'web-deploy': {
    summary:
      'Aplikasi web yang bagus di localhost belum bernilai sebelum berhasil dirilis stabil ke internet (Deployment). Langkah persiapan sebelum rilis meliputi: menjalankan test otomatis (unit test & integration test) untuk memastikan perubahan baru tidak merusak fitur lama, memverifikasi `npm run build` bebas error, dan memisahkan konfigurasi per lingkungan lewat Environment Variables (API URL, kunci rahasia).\n\nUntuk aplikasi static/SPA, platform seperti Vercel, Cloudflare Pages, atau Netlify otomatis menjalankan build dari repository Git dan menyebarkan aset melalui jaringan CDN global dengan sertifikat HTTPS gratis. Untuk backend atau full-stack, layanan seperti Railway, Render, Fly.io, atau VPS menjalankan proses Node/Python dan memantau healthcheck `/api/health`.\n\nSetelah rilis, pasang error tracking dan log server agar masalah di perangkat pengguna segera terdeteksi.',
    exampleTitle: 'Checklist Pre-Deploy Praktis',
    example:
      '1. Jalankan lint & build: npm run lint && npm run build\n2. Pastikan tidak ada secret/API key tertanam di kode frontend\n3. Atur Environment Variables di dashboard hosting\n4. Uji halaman utama, rute dinamis, & respons mobile setelah live.',
    quizzes: [
      makeQuiz(
        'Mengapa variabel konfigurasi rahasia (seperti secret API key) harus disimpan di Environment Variables server hosting alih-alih ditulis langsung di kode?',
        [
          'Agar tidak ikut terekspos di riwayat Git publik dan mudah diganti antara mode staging dan produksi',
          'Karena JavaScript melarang penggunaan string panjang di file `.js`',
          'Supaya website otomatis masuk peringkat 1 Google',
          'Karena file kode tidak bisa disimpan jika ada simbol huruf besar',
        ],
        0,
        'Benar! Memisahkan rahasia ke Environment Variables menjaga keamanan repository dan memudahkan rotasi kunci tanpa mengubah kode sumber.',
        [
          '',
          'Salah. JavaScript tidak membatasi panjang string; alasannya murni keamanan dan fleksibilitas konfigurasi.',
          'Salah. SEO bergantung pada konten, struktur HTML semantik, dan kecepatan situs.',
          'Salah. Penamaan variabel bebas memakai huruf besar.',
        ]
      ),
      makeQuiz(
        'Apa tujuan utama menjalankan `npm run build` sebelum memublikasikan aplikasi Vite/React ke hosting?',
        [
          'Menghapus seluruh dependensi di `package.json`',
          'Mengompilasi, mengecek bundel, dan mengoptimalkan aset produksi ke folder `dist/` agar siap disajikan cepat ke pengguna',
          'Membuat akun hosting baru secara otomatis',
          'Menjalankan server pengembangan HMR selamanya',
        ],
        1,
        'Tepat! Tahap build mengonversi modul development menjadi berkas JS/CSS teroptimasi dan menangkap error sintaks sebelum menyentuh pengguna.',
        [
          'Salah. `package.json` tetap utuh sebagai manifes proyek.',
          '',
          'Salah. Build hanya menghasilkan artefak file siap deploy.',
          'Salah. Server dev hanya untuk lokal, sedangkan produksi menyajikan hasil build.',
        ]
      ),
    ],
  },

  // ============================================================================
  // MATHEMATICS FOUNDATIONS (12 topik)
  // ============================================================================
  'math-arithmetic': {
    summary:
      'Aritmetika adalah pondasi seluruh cabang matematika: operasi dasar pada bilangan bulat (positif, nol, negatif), pecahan, desimal, rasio, dan persentase. Menguasai urutan operasi (PEMDAS/BODMAS: tanda kurung -> pangkat -> kali/bagi dari kiri ke kanan -> tambah/kurang dari kiri ke kanan) mencegah kesalahan hitung sederhana yang sering menjebak.\n\nPahami juga hubungan kesetaraan antara pecahan, desimal, dan persen—misalnya `1/4 = 0,25 = 25%` dan `3/5 = 0,6 = 60%`. Saat menjumlahkan pecahan berbeda penyebut, samakan penyebutnya terlebih dahulu; saat membagi dengan pecahan, kalikan dengan kebalikannya (`a/b ÷ c/d = a/b × d/c`).\n\nRasio dan proporsi dipakai luas sehari-hari untuk menghitung skala peta, resep masakan, diskon beruntun, hingga konversi satuan.',
    exampleTitle: 'Urutan Operasi & Konversi Pecahan-Persen',
    example:
      'Hitung: 20 - 3 × (2 + 4)\n1. Kurung dulu: 2 + 4 = 6\n2. Kali dulu: 3 × 6 = 18\n3. Kurang: 20 - 18 = 2\n\nDiskon 25% dari Rp200.000 = 0,25 × 200.000 = Rp50.000 -> Bayar Rp150.000.',
    quizzes: [
      makeQuiz(
        'Berapakah hasil dari `8 + 12 ÷ 4 × 2` sesuai aturan urutan operasi matematika?',
        ['10', '14', '9,5', '40'],
        1,
        'Benar! Pembagian dan perkalian setara dan dikerjakan dari kiri ke kanan: `12 ÷ 4 = 3`, lalu `3 × 2 = 6`, baru `8 + 6 = 14`.',
        [
          'Salah. Itu hasil jika Anda menjumlahkan `8 + 12` dulu (20 ÷ 4 × 2 = 10), melanggar urutan kali/bagi sebelum tambah.',
          '',
          'Salah. Menghitung `4 × 2 = 8` dulu lalu `12 ÷ 8` melanggar aturan kiri-ke-kanan untuk operator setara.',
          'Salah. Tidak sesuai urutan operasi.',
        ]
      ),
      makeQuiz(
        'Jika harga barang Rp100.000 naik 20%, lalu kemudian diturunkan 20% dari harga baru, berapa harga akhirnya?',
        ['Rp100.000 (kembali sama)', 'Rp96.000', 'Rp104.000', 'Rp80.000'],
        1,
        'Tepat! Naik 20% menjadi Rp120.000. Lalu turun 20% dari Rp120.000 (yaitu Rp24.000) menghasilkan Rp96.000—persentase selalu bergantung pada basisnya!',
        [
          'Salah! Kesalahan klasik persentase: basis kenaikan (100rb) berbeda dengan basis penurunan (120rb).',
          '',
          'Salah. Penurunan dihitung 20% dari 120rb, bukan menambah.',
          'Salah. Anda belum menghitung kenaikan 20% di langkah pertama.',
        ]
      ),
    ],
  },
  'math-prealgebra': {
    summary:
      'Pra-aljabar menjembatani perhitungan angka konkret menuju pemikiran simbolik. Alih-alih hanya menghitung `3 + 5`, kita mulai memakai huruf bernama variabel (seperti `x` atau `n`) untuk mewakili nilai yang belum diketahui atau dapat berubah—misalnya "biaya total = 15.000 × jumlah tiket + 5.000 biaya admin".\n\nDalam ekspresi aljabar, Anda hanya dapat menggabungkan suku-suku sejenis (`3x + 2x = 5x`, sedangkan `3x + 2y` tidak bisa disatukan karena variabelnya berbeda). Sifat distributif `a(b + c) = ab + ac` sangat sering dipakai untuk membuka tanda kurung maupun memfaktorkan bentuk sederhana.\n\nPersamaan linear satu langkah seperti `x + 7 = 19` atau `4x = 28` diselesaikan dengan prinsip timbangan: operasi apa pun yang dilakukan di ruas kiri wajib dilakukan identik di ruas kanan.',
    exampleTitle: 'Menyederhanakan Suku Sejenis & Prinsip Timbangan',
    example:
      'Sederhanakan: 2(x + 3) + 4x = 26\n-> Buka kurung (distributif): 2x + 6 + 4x = 26\n-> Gabung suku sejenis: 6x + 6 = 26\n-> Kurangi 6 di kedua ruas: 6x = 20 -> x = 20/6 = 10/3.',
    quizzes: [
      makeQuiz(
        'Bentuk paling sederhana dari ekspresi `5x + 3y - 2x + 7y` adalah...',
        ['13xy', '3x + 10y', '7x + 4y', '3x - 4y'],
        1,
        'Benar! Gabungkan suku sejenis: `(5x - 2x) = 3x` dan `(3y + 7y) = 10y`, menghasilkan `3x + 10y`.',
        [
          'Salah. Variabel `x` dan `y` yang berbeda tidak bisa dijumlahkan menjadi `xy`.',
          '',
          'Salah. `5x - 2x` adalah `3x`, bukan `7x`, dan `+3y + 7y` adalah `10y`.',
          'Salah. Tanda pada `3y` dan `7y` sama-sama positif.',
        ]
      ),
      makeQuiz(
        'Berapakah nilai `x` jika `3(x - 2) = 15`?',
        ['x = 3', 'x = 7', 'x = 5', 'x = 17/3'],
        1,
        'Tepat! Bagi kedua ruas dengan 3 menjadi `x - 2 = 5`, lalu tambah 2 di kedua ruas sehingga `x = 7`.',
        [
          'Salah. Jika `x = 3`, maka `3(3 - 2) = 3`, bukan 15.',
          '',
          'Salah. `x - 2 = 5`, sehingga perlu menambah 2 lagi untuk mendapat `x`.',
          'Salah. `3(x - 2)` dikalikan menjadi `3x - 6`, bukan `3x - 2`.',
        ]
      ),
    ],
  },
  'math-algebra': {
    summary:
      'Aljabar memperluas pemecahan persamaan menjadi garis lurus (persamaan linear `y = mx + c`), pertidaksamaan (`<`, `>`, `<=`, `>=` — ingat: saat mengali atau membagi kedua ruas dengan bilangan negatif, tanda pertidaksamaan WAJIB berbalik arah!), sistem dua persamaan linear (eliminasi atau substitusi), dan persamaan kuadrat `ax² + bx + c = 0`.\n\nPada garis lurus `y = mx + c`, nilai `m` adalah gradien (kemiringan: kenaikan `Δy` dibagi pergeseran `Δx`) dan `c` adalah titik potong terhadap sumbu-y. Pada persamaan kuadrat, akar-akarnya dapat dicari lewat pemfaktoran, melengkapkan kuadrat, atau rumus ABC `x = (-b ± √(b² - 4ac)) / (2a)`.\n\nNilai diskriminan `D = b² - 4ac` langsung memberi tahu sifat akar: `D > 0` ada 2 akar real berbeda, `D = 0` ada 1 akar kembar, dan `D < 0` tidak memotong sumbu-x real.',
    exampleTitle: 'Menyelesaikan Sistem Linear & Memfaktorkan Kuadrat',
    example:
      'Sistem: x + y = 10 dan x - y = 2\nJumlahkan keduanya: 2x = 12 -> x = 6, maka y = 4.\n\nKuadrat: x² - 5x + 6 = 0\nCari 2 angka dikali = +6 dan ditambah = -5 (-2 dan -3):\n(x - 2)(x - 3) = 0 -> x = 2 atau x = 3.',
    quizzes: [
      makeQuiz(
        'Apa yang wajib terjadi pada tanda pertidaksamaan ketika kedua ruas dari `-2x > 8` dibagi dengan `-2`?',
        [
          'Tanda tetap `>` sehingga menjadi `x > -4`',
          'Tanda berbalik arah menjadi `x < -4`',
          'Tanda berubah menjadi `=`',
          'Angka 8 berubah menjadi +8 tanpa membagi',
        ],
        1,
        'Benar! Mengalikan atau membagi kedua ruas pertidaksamaan dengan bilangan negatif selalu membalik arah tanda (`>` menjadi `<`).',
        [
          'Salah. Coba uji `x = 0`: `-2(0) = 0`, tidak lebih besar dari 8! Sedangkan `x = -5` memberi `-2(-5) = 10 > 8`.',
          '',
          'Salah. Pertidaksamaan tidak otomatis berubah menjadi persamaan.',
          'Salah. Kedua ruas harus dibagi `-2`.',
        ]
      ),
      makeQuiz(
        'Jika garis lurus memiliki persamaan `y = 3x - 4`, berapakah kemiringan (gradien) dan titik potong sumbu-y nya?',
        [
          'Gradien = -4, titik potong sumbu-y = (0, 3)',
          'Gradien = 3, titik potong sumbu-y = (0, -4)',
          'Gradien = 3, titik potong sumbu-y = (-4, 0)',
          'Gradien = 1, titik potong sumbu-y = (0, 3)',
        ],
        1,
        'Tepat! Dalam bentuk `y = mx + c`, koefisien `m = 3` adalah gradien garis dan konstanta `c = -4` adalah nilai `y` saat `x = 0`.',
        [
          'Salah. Nilai `m` (di depan `x`) dan `c` (konstanta) tertukar.',
          '',
          'Salah. Titik potong sumbu-y terjadi ketika `x = 0`, sehingga koordinatnya `(0, -4)`.',
          'Salah. Koefisien `x` adalah 3, bukan 1.',
        ]
      ),
    ],
  },
  'math-functions': {
    summary:
      'Fungsi matematika `f(x)` adalah aturan yang memetakan setiap nilai masukan `x` ke TEPAT SATU nilai keluaran `y`. Himpunan semua nilai input yang sah disebut Domain (misalnya pada `f(x) = 1/(x - 2)`, domain melarang `x = 2` karena pembagian nol; pada `√x`, domain untuk bilangan real menuntut `x >= 0`), sedangkan himpunan seluruh keluaran yang mungkin dihasilkan disebut Range.\n\nSecara visual di bidang Kartesius, suatu kurva adalah fungsi jika memenuhi Vertical Line Test: setiap garis vertikal hanya memotong grafik paling banyak satu kali. Anda juga perlu mengenali bentuk fungsi komposisi `(f ∘ g)(x) = f(g(x))` dan fungsi invers `f⁻¹` yang membalik peran input dan output.\n\nMenguasai pergeseran grafik (`f(x - h) + k` menggeser grafik `h` ke kanan dan `k` ke atas) membantu Anda membaca tren data dengan sangat cepat.',
    exampleTitle: 'Menentukan Domain & Komposisi Fungsi',
    example:
      'Diketahui f(x) = √(x - 3) dan g(x) = 2x + 1.\n- Domain f(x): x - 3 >= 0 -> x >= 3.\n- Komposisi f(g(4)): hitung g(4) = 2(4)+1 = 9, lalu f(9) = √(9-3) = √6.',
    quizzes: [
      makeQuiz(
        'Nilai `x` manakah yang TIDAK boleh masuk ke dalam Domain fungsi real `f(x) = 5 / (x - 4)`?',
        ['x = 0', 'x = 4', 'x = -4', 'x = 5'],
        1,
        'Benar! Saat `x = 4`, penyebut menjadi `4 - 4 = 0`, sedangkan pembagian dengan nol tidak terdefinisi.',
        [
          'Salah. Saat `x = 0`, `f(0) = 5 / -4 = -1,25`, masih sah.',
          '',
          'Salah. Saat `x = -4`, penyebut bernilai `-8`, bukan nol.',
          'Salah. Saat `x = 5`, `f(5) = 5 / 1 = 5`.',
        ]
      ),
      makeQuiz(
        'Jika `f(x) = x + 3` dan `g(x) = 2x`, berapakah hasil komposisi `f(g(5))`?',
        ['16', '13', '25', '10'],
        1,
        'Tepat! Kerjakan fungsi dalam dulu: `g(5) = 2(5) = 10`, lalu masukkan ke `f`: `f(10) = 10 + 3 = 13`.',
        [
          'Salah. Itu hasil dari `g(f(5)) = 2(5 + 3) = 16` (urutan terbalik).',
          '',
          'Salah. Tidak sesuai definisi fungsi.',
          'Salah. Itu baru nilai `g(5)` sebelum dimasukkan ke `f`.',
        ]
      ),
    ],
  },
  'math-geometry': {
    summary:
      'Geometri mempelajari ukuran, sudut, dan sifat bangun dua dimensi serta tiga dimensi. Pada garis sejajar yang dipotong garis transversal, sudut sehadap dan sudut dalam berseberangan sama besar, sementara jumlah sudut dalam segitiga selalu `180°` dan segi-n adalah `(n - 2) × 180°`.\n\nPada segitiga siku-siku berlaku Teorema Pythagoras `a² + b² = c²` dengan `c` sebagai sisi miring terpanjang. Untuk lingkaran berjari-jari `r`, kelilingnya `2πr` dan luasnya `πr²`. Ingat perbedaan konsep Luas (ukuran permukaan 2D dalam satuan persegi) vs Volume (isi ruang 3D dalam satuan kubik, misalnya tabung `πr²t` dan kerucut `(1/3)πr²t`).\n\nPrinsip kesebangunan (sudut-sudut sama dan perbandingan sisi tetap) sering dipakai menghitung tinggi gedung atau pohon secara tidak langsung dari bayangannya.',
    exampleTitle: 'Pythagoras & Volume Tabung vs Kerucut',
    example:
      '- Segitiga siku-siku dengan sisi siku 6 cm & 8 cm:\n  Sisi miring c = √(6² + 8²) = √(36 + 64) = √100 = 10 cm.\n- Kerucut dengan jari-jari & tinggi sama dengan tabung punya volume tepat 1/3 volume tabung.',
    quizzes: [
      makeQuiz(
        'Dua sudut dalam sebuah segitiga masing-masing berukuran `45°` dan `75°`. Berapakah ukuran sudut ketiga?',
        ['50°', '60°', '70°', '90°'],
        1,
        'Benar! Jumlah seluruh sudut dalam segitiga datar selalu `180°`, sehingga sudut ketiga = `180° - (45° + 75°) = 60°`.',
        [
          'Salah. `45 + 75 + 50 = 170°`, kurang 10 derajat.',
          '',
          'Salah. `45 + 75 + 70 = 190°`, melebihi 180 derajat.',
          'Salah. `45 + 75 + 90 = 210°`.',
        ]
      ),
      makeQuiz(
        'Jika jari-jari sebuah lingkaran diperbesar 2 kali lipat, berapa kali lipat luas lingkaran tersebut bertambah?',
        ['2 kali lipat', '4 kali lipat', '8 kali lipat', 'Tetap sama'],
        1,
        'Tepat! Karena rumus luas adalah `πr²`, menggandakan `r` menjadi `2r` menghasilkan `π(2r)² = 4πr²`, atau 4 kali lebih luas.',
        [
          'Salah. Kelilingnya (`2πr`) yang bertambah 2 kali lipat, bukan luasnya.',
          '',
          'Salah. 8 kali lipat terjadi pada volume bola (`r³`).',
          'Salah. Luas bergantung kuadratik terhadap jari-jari.',
        ]
      ),
    ],
  },
  'math-trigonometry': {
    summary:
      'Trigonometri menghubungkan ukuran sudut dengan perbandingan panjang sisi pada segitiga dan gerak melingkar. Pada segitiga siku-siku dengan sudut lancip `θ`, tiga rasio utamanya mudah diingat lewat SOH-CAH-TOA: `sin(θ) = Depan / Miring`, `cos(θ) = Samping / Miring`, dan `tan(θ) = Depan / Samping = sin(θ) / cos(θ)`.\n\nSaat sudut melebihi `90°`, konsep segitiga diperluas memakai Lingkaran Satuan (Unit Circle berjari-jari 1), di mana koordinat titik pada sudut `θ` tepat sama dengan `(cos θ, sin θ)` dan sudut sering diukur dalam radian (`180° = π rad`). Dari teorema Pythagoras di lingkaran satuan lahirlah identitas emas `sin²(θ) + cos²(θ) = 1`.\n\nTrigonometri menjadi dasar navigasi GPS, analisis gelombang suara & listrik AC, serta rotasi kamera dan pencahayaan di game 3D.',
    exampleTitle: 'Menghitung Tinggi Menara Memakai tan(θ)',
    example:
      'Anda berdiri 20 meter dari kaki menara dan melihat puncak dengan sudut elevasi 45°:\ntan(45°) = tinggi / jarak = 1 -> tinggi menara di atas tinggi mata = 20 × tan(45°) = 20 meter.',
    quizzes: [
      makeQuiz(
        'Pada segitiga siku-siku, rasio `cos(θ)` didefinisikan sebagai...',
        ['Sisi Depan ÷ Sisi Miring', 'Sisi Samping ÷ Sisi Miring', 'Sisi Depan ÷ Sisi Samping', 'Sisi Miring ÷ Sisi Samping'],
        1,
        'Benar! Ingat CAH (Cos = Adjacent/Samping dibagi Hypotenuse/Miring).',
        [
          'Salah. Depan ÷ Miring adalah definisi dari `sin(θ)`.',
          '',
          'Salah. Depan ÷ Samping adalah definisi dari `tan(θ)`.',
          'Salah. Miring ÷ Samping adalah kebalikan cosinus, yaitu `sec(θ)`.',
        ]
      ),
      makeQuiz(
        'Berapakah nilai dari `sin²(37°) + cos²(37°)`?',
        ['0', '1', '0,5', '37'],
        1,
        'Tepat! Menurut identitas fundamental trigonometri dari lingkaran satuan, `sin²(θ) + cos²(θ)` selalu sama dengan `1` untuk sudut `θ` berapa pun.',
        [
          'Salah. Nilainya tidak pernah nol untuk sudut real.',
          '',
          'Salah. Penjumlahan kuadrat cos dan sin pada sudut yang sama selalu 1.',
          'Salah. Besar sudut tidak keluar langsung sebagai hasil penjumlahan rasio.',
        ]
      ),
    ],
  },
  'math-precalculus': {
    summary:
      'Pra-kalkulus memperdalam keluarga fungsi non-linear yang sering muncul di sains dan komputasi: fungsi eksponen `aˣ` (pertumbuhan majemuk, peluruhan radioaktif, penyebaran virus), fungsi logaritma `log_a(x)` sebagai invers eksponen (mengubah perkalian besar menjadi penjumlahan pada skala Richter gempa, desibel suara, dan kompleksitas algoritma `O(log n)`), serta fungsi rasional dan vektor.\n\nAturan kunci logaritma yang wajib dikuasai: `log(ab) = log(a) + log(b)`, `log(a/b) = log(a) - log(b)`, dan `log(aⁿ) = n·log(a)` (dengan `log_a(x) = y` berarti `aʸ = x`).\n\nDi akhir pra-kalkulus, Anda juga dikenalkan konsep Limit secara intuitif: mengamati nilai yang didekati fungsi `f(x)` ketika `x` mendekat sedekat mungkin ke suatu titik—jembatan langsung menuju kalkulus.',
    exampleTitle: 'Hubungan Eksponen dan Logaritma',
    example:
      '2³ = 8  <==>  ²log(8) = 3\nBerapa kali kita membagi 1024 dengan 2 agar tersisa 1? -> ²log(1024) = 10 langkah (alasan Binary Search sangat cepat!).',
    quizzes: [
      makeQuiz(
        'Jika `10³ = 1000`, maka pernyataan logaritma yang setara adalah...',
        ['¹⁰log(3) = 1000', '¹⁰log(1000) = 3', '³log(1000) = 10', '¹⁰⁰⁰log(10) = 3'],
        1,
        'Benar! `ᵃlog(b) = c` berarti "pangkat berapa yang harus diberikan ke basis `a` agar menghasilkan `b`?" — yaitu `10³ = 1000`, sehingga `¹⁰log(1000) = 3`.',
        [
          'Salah. 10 pangkat 1000 bukan 3.',
          '',
          'Salah. 3 pangkat 10 jauh lebih besar dari 1000.',
          'Salah. 1000 pangkat 3 adalah 1 miliar, bukan 10.',
        ]
      ),
      makeQuiz(
        'Mengapa kurva pertumbuhan eksponensial `2ˣ` jauh melampaui fungsi kuadrat `x²` untuk nilai `x` besar?',
        [
          'Karena pada pertumbuhan eksponensial, nilainya dikalikan berlipat di setiap langkah sehingga laju pertambahannya ikut membesar terus',
          'Karena `x²` selalu bernilai negatif untuk `x > 5`',
          'Karena `2ˣ` merupakan garis lurus horizontal',
          'Karena logaritma lebih besar dari eksponen',
        ],
        0,
        'Tepat! Pada `2ˣ`, pertambahan berikutnya selalu sebanding dengan ukuran saat ini (contoh: `2¹⁰ = 1024` vs `10² = 100`; `2²⁰ > 1 juta` vs `20² = 400`).',
        [
          '',
          'Salah. `x²` selalu positif untuk setiap bilangan real bukan nol.',
          'Salah. Garis horizontal adalah fungsi konstan.',
          'Salah. Logaritma tumbuh jauh lebih lambat daripada polinomial maupun eksponen.',
        ]
      ),
    ],
  },
  'math-calculus': {
    summary:
      'Kalkulus adalah matematika tentang perubahan kontinu dan akumulasi. Ada tiga pilar utamanya: (1) Limit — memeriksa perilaku fungsi `lim(x->a) f(x)` saat mendekati nilai tertentu meski titik itu berlubang (`0/0`); (2) Turunan (Derivative, `f\'(x)` atau `dy/dx`) — mengukur laju perubahan sesaat atau kemiringan garis singgung di satu titik (aturan pangkat dasar: turunan dari `xⁿ` adalah `n·xⁿ⁻¹`, dan aturan rantai untuk fungsi bersarang);\n\n(3) Integral (`∫ f(x) dx`) — kebalikan dari turunan (antiturunan) yang menjumlahkan irisan-irisan sangat tipis untuk menghitung luas daerah di bawah kurva, jarak tempuh dari grafik kecepatan, atau volume bangun lengkung.\n\nTeorema Fundamental Kalkulus menyatukan turunan dan integral sebagai dua sisi mata uang yang sama—menjadi mesin penggerak fisika, ekonomi optimasi, hingga backpropagation di Neural Network.',
    exampleTitle: 'Aturan Pangkat Turunan & Integral Sederhana',
    example:
      'Jika posisi benda s(t) = 3t² + 2t meter:\n- Kecepatan sesaat (turunan pertama): v(t) = s\'(t) = 6t + 2 m/s.\n- Pada t = 4 detik, kecepatannya tepat 6(4) + 2 = 26 m/s.\n- Sebaliknya, integral ∫(6t + 2) dt mengembalikan 3t² + 2t + C.',
    quizzes: [
      makeQuiz(
        'Menurut aturan pangkat turunan, berapakah turunan pertama dari `f(x) = 4x³`?',
        ['4x²', '12x²', 'x⁴', '12x³'],
        1,
        'Benar! Turunkan pangkat 3 ke depan dikalikan 4 (`4 × 3 = 12`), lalu kurangi pangkat dengan 1 (`3 - 1 = 2`) menjadi `12x²`.',
        [
          'Salah. Anda belum mengalikan koefisien 4 dengan pangkat 3.',
          '',
          'Salah. `x⁴` adalah antiturunan (integral) dari `4x³`, bukan turunannya.',
          'Salah. Pangkat harus berkurang 1 setelah diturunkan.',
        ]
      ),
      makeQuiz(
        'Secara geometri pada grafik fungsi `f(x)`, apa makna dari Integral Tentu `∫ₐᵇ f(x) dx` (untuk `f(x) >= 0`)?',
        [
          'Kemiringan garis singgung di titik `x = a`',
          'Luas daerah bersih di bawah kurva `f(x)` antara batas `x = a` sampai `x = b`',
          'Titik tertinggi dari kurva tersebut',
          'Panjang sumbu y seluruhnya',
        ],
        1,
        'Tepat! Integral tentu menjumlahkan tak terhingga persegi panjang tipis dari `a` hingga `b`, sehingga menghasilkan luas di bawah kurva.',
        [
          'Salah. Kemiringan garis singgung adalah makna geometri dari Turunan.',
          '',
          'Salah. Titik puncak dicari ketika turunan pertama bernilai 0.',
          'Salah. Sumbu y memanjang tak hingga.',
        ]
      ),
    ],
  },
  'math-statistics': {
    summary:
      'Statistika deskriptif merangkum kumpulan data besar menjadi angka yang mudah dimengerti tanpa menipu pembaca. Tiga ukuran pemusatan utama adalah Mean (rata-rata hitung), Median (nilai tengah setelah data diurutkan), dan Modus (nilai yang paling sering muncul). Bila data mengandung outlier ekstrem (misal satu miliarder di antara sembilan karyawan biasa), Median jauh lebih jujur daripada Mean!\n\nSelain nilai tengah, kita wajib melihat ukuran sebaran data: Range (selisih maksimum dan minimum), Varians, dan Standar Deviasi (seberapa jauh rata-rata titik data menyimpang dari Mean), serta Kuartil/IQR (Interquartile Range) pada Boxplot.\n\nSelalu periksa sumbu grafik sebelum percaya pada visualisasi—sumbu Y yang dipotong tidak mulai dari 0 sering dipakai untuk membesar-besarkan perbedaan kecil.',
    exampleTitle: 'Mengapa Median Lebih Tahan Outlier daripada Mean',
    example:
      'Gaji (juta): [5, 5, 6, 6, 80]\n- Mean = (5+5+6+6+80) / 5 = 20,4 juta (terkesan tinggi padahal 4 dari 5 orang bergaji <=6 juta!)\n- Median (nilai tengah) = 6 juta -> jauh lebih mencerminkan kondisi mayoritas.',
    quizzes: [
      makeQuiz(
        'Ukuran pemusatan mana yang paling tahan terhadap keberadaan satu angka sangat ekstrem (outlier) pada data pendapatan?',
        ['Mean (rata-rata)', 'Median (nilai tengah)', 'Range (jangkauan)', 'Total penjumlahan'],
        1,
        'Benar! Median hanya bergantung pada urutan posisi tengah sehingga satu nilai ekstrem di ujung tidak menggeser hasilnya drastis.',
        [
          'Salah. Mean menjumlahkan semua angka sehingga satu angka raksasa langsung menarik rata-rata ke atas.',
          '',
          'Salah. Range (`max - min`) adalah ukuran sebaran yang justru paling sensitif terhadap outlier.',
          'Salah. Total penjumlahan ikut melonjak oleh outlier.',
        ]
      ),
      makeQuiz(
        'Dua kelas memiliki nilai rata-rata ujian sama persis (75), tetapi Standar Deviasi kelas A = 3 dan kelas B = 18. Apa artinya?',
        [
          'Siswa kelas B memiliki nilai yang jauh lebih seragam daripada kelas A',
          'Nilai siswa di kelas A sangat seragam berkumpul di sekitar 75, sedangkan di kelas B sangat beragam (ada yang jauh lebih tinggi/rendah)',
          'Rata-rata kelas B pasti salah hitung',
          'Kelas B memiliki jumlah siswa 6 kali lebih banyak',
        ],
        1,
        'Tepat! Standar deviasi kecil menandakan sebaran data rapat dekat mean; standar deviasi besar menandakan variasi nilai sangat lebar.',
        [
          'Salah. Kebalikannya—standar deviasi lebih kecil berarti lebih seragam.',
          '',
          'Salah. Dua dataset bisa punya mean sama namun penyebaran sangat berbeda.',
          'Salah. Standar deviasi mengukur penyebaran nilai, bukan jumlah sampel.',
        ]
      ),
    ],
  },
  'math-probability': {
    summary:
      'Probabilitas mengukur tingkat ketidakpastian suatu kejadian dengan nilai dari `0` (mustahil) sampai `1` (pasti). Pada ruang sampel dengan hasil sama-rata, `P(A) = jumlah hasil yang mendukung A / total semua hasil yang mungkin`. Peluang komplemennya adalah `P(bukan A) = 1 - P(A)`.\n\nPahami beda dua kejadian saling bebas (independent, seperti dua lemparan dadu: `P(A dan B) = P(A) × P(B)`) dengan kejadian bersyarat (conditional probability `P(A | B)`, yaitu peluang A terjadi JIKA B sudah diketahui terjadi, misalnya mengambil kartu kedua tanpa dikembalikan).\n\nTeorema Bayes memperbarui keyakinan awal (prior) setelah melihat bukti baru—sangat penting dalam tes medis, filter spam, dan pengambilan keputusan di bawah ketidakpastian.',
    exampleTitle: 'Peluang Komplemen "Minimal Satu Kali" & Peluang Bersyarat',
    example:
      'Peluang muncul angka minimal sekali dari 2 kali lempar koin:\n- Lebih mudah hitung komplemennya (keduanya gambar) = 1/2 × 1/2 = 1/4.\n- Jadi P(minimal 1 angka) = 1 - 1/4 = 3/4 (75%).',
    quizzes: [
      makeQuiz(
        'Jika peluang turun hujan besok adalah `0,35`, berapakah peluang TIDAK turun hujan besok?',
        ['0,35', '0,65', '0,75', '1,35'],
        1,
        'Benar! Total peluang kejadian dan komplemennya selalu 1: `1 - 0,35 = 0,65`.',
        [
          'Salah. Itu peluang hujan itu sendiri.',
          '',
          'Salah. `0,35 + 0,75 = 1,10`, melebihi batas maksimal probabilitas 1.',
          'Salah. Nilai probabilitas tidak pernah lebih besar dari 1.',
        ]
      ),
      makeQuiz(
        'Dari dua dadu seimbang yang dilempar bersamaan, berapakah peluang kedua dadu sama-sama memunculkan mata angka 6?',
        ['1/6', '1/12', '1/36', '2/6'],
        2,
        'Tepat! Kedua lemparan saling bebas: `P(dadu 1 = 6) × P(dadu 2 = 6) = (1/6) × (1/6) = 1/36`.',
        [
          'Salah. `1/6` adalah peluang untuk satu dadu saja.',
          'Salah. Peluang kejadian independen ganda dikalikan (`6 × 6`), bukan dijumlahkan (`6 + 6`).',
          '',
          'Salah. `2/6` terlalu besar; hanya 1 dari 36 pasangan yang bernilai `(6, 6)`.',
        ]
      ),
    ],
  },
  'math-proof': {
    summary:
      'Di tingkat lanjut, matematika tidak cukup dengan "sudah dicoba untuk 100 angka dan cocok"—satu contoh penyangkal (counterexample) saja cukup meruntuhkan klaim umum! Pembuktian matematis membuktikan kebenaran pernyataan berlaku untuk TAK TERHINGGA kasus memakai deduksi logis.\n\nKenali struktur pernyataan implikasi `Jika P maka Q` (`P => Q`): pernyataan ini ekuivalen dengan kontrapositifnya (`Jika bukan Q maka bukan P`), namun TIDAK otomatis sama dengan konversnya (`Jika Q maka P`).\n\nEmpat teknik pembuktian klasik yang sering dipakai adalah: (1) Bukti Langsung (`P => ... => Q`); (2) Bukti via Kontrapositif; (3) Bukti dengan Kontradiksi (andaikan negasinya benar lalu tunjukkan mustahil); serta (4) Induksi Matematika (buktikan basis `n=1`, lalu buktikan bila benar untuk `k` pasti benar untuk `k+1`).',
    exampleTitle: 'Contoh Kontrapositif vs Konvers yang Sering Tertukar',
    example:
      'Pernyataan: "Jika bilangan habis dibagi 4, maka bilangan itu genap." (BENAR)\n- Kontrapositif: "Jika bilangan TIDAK genap (ganjil), maka TIDAK habis dibagi 4." (SELALU BENAR)\n- Konvers: "Jika bilangan genap, maka habis dibagi 4." (SALAH! Contoh penyangkal: 6).',
    quizzes: [
      makeQuiz(
        'Untuk membuktikan bahwa pernyataan umum "Semua bilangan prima adalah ganjil" bernilai SALAH, apa yang cukup Anda tunjukkan?',
        [
          'Menguji 1000 bilangan prima acak',
          'Menunjukkan satu saja contoh penyangkal (counterexample), yaitu angka 2 yang prima tetapi genap',
          'Menulis ulang kalimat tersebut dengan huruf tebal',
          'Mengatakan bahwa angka ganjil jumlahnya banyak',
        ],
        1,
        'Benar! Klaim "untuk semua X" langsung gugur jika ditemukan minimal satu contoh penyangkal sah.',
        [
          'Salah. Menguji ribuan kasus lain tidak membantah maupun membuktikan; satu pengecualian saja sudah cukup menggugurkan klaim universal.',
          '',
          'Salah. Penegasan gaya teks bukan pembuktian logika.',
          'Salah. Banyaknya angka ganjil tidak membantah keberadaan angka 2.',
        ]
      ),
      makeQuiz(
        'Pernyataan mana yang secara logika SELALU memiliki nilai kebenaran sama dengan "Jika hujan turun (`P`), maka halaman basah (`Q`)"?',
        [
          'Jika halaman basah, maka hujan turun',
          'Jika halaman tidak basah, maka hujan tidak turun',
          'Jika hujan tidak turun, maka halaman tidak basah',
          'Halaman basah dan hujan tidak turun',
        ],
        1,
        'Tepat! Itu adalah bentuk Kontrapositif (`¬Q => ¬P`), yang secara logika selalu ekuivalen dengan implikasi aslinya (`P => Q`).',
        [
          'Salah. Itu Konvers (`Q => P`); halaman bisa basah karena disiram selang meski tidak hujan.',
          '',
          'Salah. Itu Invers (`¬P => ¬Q`); tidak otomatis benar.',
          'Salah. Kontradiksi dengan implikasi asli.',
        ]
      ),
    ],
  },
  'math-modeling': {
    summary:
      'Pemodelan matematika menerjemahkan persoalan dunia nyata (bisnis, lalu lintas, penyebaran wabah, jadwal produksi) ke dalam persamaan atau simulasi matematis, menyelesaikannya, lalu menerjemahkan angkanya kembali ke keputusan nyata.\n\nLangkah sistematis pemodelan: (1) Definisikan tujuan dan variabel keputusan; (2) Tetapkan asumsi penyederhanaan (misal mengabaikan gesekan angin sementara); (3) Susun persamaan hubungan dan kendala/batasan (constraints); (4) Hitung solusi serta uji sensitivitasnya bila parameter berubah; (5) Validasi hasil terhadap akal sehat dan data nyata.\n\nSelalu ingat kutipan terkenal George Box: "Semua model pada dasarnya salah (karena menyederhanakan realitas), tetapi beberapa sangat berguna"—karena itu pahami selalu batas berlakunya asumsi model Anda.',
    exampleTitle: 'Model Optimasi Biaya & Titik Impas (Break-Even)',
    example:
      'Biaya tetap sewa stan = Rp600.000, modal per gelas = Rp8.000, harga jual = Rp20.000/gelas.\nLaba L(x) = 20.000x - (600.000 + 8.000x) = 12.000x - 600.000.\nTitik impas (L=0): 12.000x = 600.000 -> wajib terjual 50 gelas untuk balik modal.',
    quizzes: [
      makeQuiz(
        'Mengapa langkah mencatat asumsi dan menguji kewajaran hasil wajib dilakukan dalam pemodelan matematika?',
        [
          'Karena jawaban model bisa keliru atau tidak relevan bila kondisi nyata melanggar asumsi penyederhanaan model tersebut',
          'Karena semua model matematika hanya boleh memakai angka bulat',
          'Agar hasil model tidak pernah bisa dibandingkan dengan realitas',
          'Karena rumus matematika selalu salah pada hari Senin',
        ],
        0,
        'Benar! Model yang memprediksi jumlah pekerja bernilai -4 orang atau kecepatan mobil 5000 km/jam menandakan kendala/asumsi model perlu diperbaiki.',
        [
          '',
          'Salah. Model kontinu justru sering menghasilkan bilangan pecahan/desimal.',
          'Salah. Validasi dengan data realitas adalah syarat mutlak agar model dapat dipercaya.',
          'Salah. Model bersifat matematis, tidak bergantung pada hari.',
        ]
      ),
      makeQuiz(
        'Pada contoh usaha dengan biaya tetap Rp500.000 dan keuntungan bersih Rp10.000 per produk terjual, berapa unit minimum agar mencapai titik impas (break-even)?',
        ['5 unit', '50 unit', '500 unit', '100 unit'],
        1,
        'Tepat! `500.000 ÷ 10.000 = 50` unit terjual agar total pemasukan tepat menutup seluruh biaya tetap dan biaya variabel.',
        [
          'Salah. 5 unit baru menghasilkan margin Rp50.000.',
          '',
          'Salah. Kelebihan nol; 500 unit menghasilkan laba besar.',
          'Salah. 100 unit sudah memberi laba bersih Rp500.000 di atas impas.',
        ]
      ),
    ],
  },

  // ============================================================================
  // PHYSICS FOUNDATIONS (12 topik)
  // ============================================================================
  'physics-units': {
    summary:
      'Fisika selalu berangkat dari pengukuran kuantitatif, bukan sekadar perkiraan kata-kata. Agar ilmuwan sedunia memakai bahasa sama, digunakan Satuan Internasional (SI): meter (m) untuk panjang, kilogram (kg) untuk massa, sekon/detik (s) untuk waktu, Ampere (A) untuk arus listrik, dan Kelvin (K) untuk suhu.\n\nSelalu periksa konsistensi satuan sebelum memasukkan angka ke rumus (Analisis Dimensi): kecepatan `km/jam` wajib dikonversi ke `m/s` (`÷ 3,6`) sebelum dicampur dengan percepatan dalam `m/s²`. Gunakan notasi ilmiah (`3,0 × 10⁸ m/s`) untuk angka sangat besar atau sangat kecil.\n\nTidak ada pengukuran alat fisik yang sempurna; setiap alat ukur memiliki ketidakpastian dan angka penting (significant figures) yang membatasi ketelitian hasil perhitungan akhir.',
    exampleTitle: 'Konversi Satuan Konsisten & Analisis Dimensi',
    example:
      'Mobil melaju 72 km/jam selama 10 detik. Jangan langsung kalikan 72 × 10!\nKonversi: 72 km/jam = 72.000 m / 3.600 s = 20 m/s.\nJarak tempuh = 20 m/s × 10 s = 200 meter.',
    quizzes: [
      makeQuiz(
        'Berapakah kecepatan `90 km/jam` jika dikonversi ke satuan SI `m/s`?',
        ['9 m/s', '25 m/s', '90 m/s', '324 m/s'],
        1,
        'Benar! `90.000 m ÷ 3.600 s = 25 m/s` (cara cepat: bagi `km/jam` dengan `3,6`).',
        [
          'Salah. Membagi dengan 10 tidak setara mengubah km ke m dan jam ke detik.',
          '',
          'Salah. Satuan `km/jam` dan `m/s` tidak sama nilainya.',
          'Salah. Itu hasil mengali `90 × 3,6` (kebalikan konversi).',
        ]
      ),
      makeQuiz(
        'Apa manfaat melakukan Analisis Dimensi saat menurunkan atau mengecek sebuah rumus fisika?',
        [
          'Memastikan satuan ruas kiri dan ruas kanan cocok sehingga kesalahan rumus segera terdeteksi',
          'Mengganti alat ukur jangka sorong dengan penggaris biasa',
          'Menghilangkan kebutuhan melakukan eksperimen di laboratorium',
          'Mengubah besaran skalar menjadi vektor secara otomatis',
        ],
        0,
        'Tepat! Jika rumus jarak menghasilkan satuan `m/s` alih-alih `m`, analisis dimensi langsung memperingatkan adanya faktor waktu yang hilang.',
        [
          '',
          'Salah. Dimensi memeriksa kesesuaian aljabar satuan, bukan jenis alat ukur.',
          'Salah. Fisika tetap bertumpu pada eksperimen nyata.',
          'Salah. Dimensi tidak menentukan sifat vektor.',
        ]
      ),
    ],
  },
  'physics-vectors': {
    summary:
      'Fisika membedakan besaran Skalar (hanya punya nilai besar, seperti massa 5 kg, suhu 30°C, waktu 10 s, dan kelajuan) dengan besaran Vektor (memiliki besar SEKALIGUS arah, seperti perpindahan, kecepatan, gaya, dan momentum). Dua gaya 10 N ke kanan dan 10 N ke kiri menghasilkan resultan 0 N, bukan 20 N!\n\nVektor diwakili anak panah berarah atau komponen koordinatnya `(Fx, Fy)`. Untuk menjumlahkan vektor yang membentuk sudut (misal `Fx = F cos θ` dan `Fy = F sin θ`), uraikan masing-masing ke sumbu X dan sumbu Y, jumlahkan komponen sejajarnya secara terpisah (`ΣFx`, `ΣFy`), lalu gabungkan lagi memakai Pythagoras `R = √(ΣFx² + ΣFy²)`.',
    exampleTitle: 'Menguraikan & Menjumlahkan Vektor Saling Tegak Lurus',
    example:
      'Perahu bergerak 3 m/s ke timur (sumbu X) sambil terbawa arus sungai 4 m/s ke utara (sumbu Y):\nResultan kecepatan = √(3² + 4²) = √25 = 5 m/s ke arah timur laut.',
    quizzes: [
      makeQuiz(
        'Manakah pasangan besaran di bawah ini yang KEDUANYA merupakan besaran Vektor (memiliki nilai dan arah)?',
        [
          'Massa dan Suhu',
          'Gaya dan Kecepatan',
          'Jarak tempuh dan Kelajuan',
          'Waktu dan Energi kinetik',
        ],
        1,
        'Benar! Gaya (tarikan/dorongan) dan Kecepatan (laju beserta arah gerak) selalu membutuhkan informasi arah.',
        [
          'Salah. Massa dan suhu hanya memiliki nilai skalar tanpa arah ruang.',
          '',
          'Salah. Jarak dan kelajuan (speed) adalah skalar; pasangannya yang vektor adalah perpindahan dan kecepatan (velocity).',
          'Salah. Waktu dan energi adalah skalar.',
        ]
      ),
      makeQuiz(
        'Seseorang berjalan 6 meter ke timur lalu berbelok 8 meter ke utara. Berapa besar perpindahan (vektor) totalnya dari titik awal?',
        ['14 meter', '2 meter', '10 meter', '48 meter'],
        2,
        'Tepat! Perpindahan adalah garis lurus dari awal ke akhir: `√(6² + 8²) = √(36 + 64) = 10 meter` (sedangkan 14 meter adalah jarak tempuh skalarnya).',
        [
          'Salah. 14 meter adalah total jarak lintasan (skalar), bukan besar vektor perpindahan lurusnya.',
          'Salah. Itu selisih `8 - 6` yang hanya berlaku jika arah berlawanan 180°.',
          '',
          'Salah. `6 × 8 = 48` bukan penjumlahan vektor.',
        ]
      ),
    ],
  },
  'physics-kinematics': {
    summary:
      'Kinematika mendeskripsikan BAGAIMANA benda bergerak tanpa memusingkan penyebab gayanya terlebih dahulu. Tiga variabel utamanya: posisi/perpindahan `Δx` (m), kecepatan `v = Δx/Δt` (m/s), dan percepatan `a = Δv/Δt` (m/s² — seberapa cepat kecepatan berubah).\n\nPada gerak dengan percepatan konstan (GLBB, termasuk gerak jatuh bebas dengan `a = g ≈ 9,8 m/s²`), berlaku tiga persamaan kunci: `v = v₀ + a·t`, `Δx = v₀·t + ½·a·t²`, dan `v² = v₀² + 2·a·Δx`.\n\nKemampuan membaca grafik gerak sangat penting: kemiringan grafik posisi-waktu (`x-t`) adalah kecepatan, kemiringan grafik kecepatan-waktu (`v-t`) adalah percepatan, dan luas di bawah kurva `v-t` tepat sama dengan perpindahan benda.',
    exampleTitle: 'Gerak Jatuh Bebas dengan Percepatan Gravitasi g ≈ 10 m/s²',
    example:
      'Bola dilepas dari atap tanpa kecepatan awal (v₀ = 0) selama t = 3 detik:\n- Kecepatan setelah 3s: v = 0 + 10(3) = 30 m/s\n- Jarak jatuh: h = ½(10)(3²) = 45 meter.',
    quizzes: [
      makeQuiz(
        'Sebuah mobil bergerak ke kanan dengan kecepatan awal `20 m/s` lalu direm sehingga mengalami percepatan konstan `-4 m/s²`. Berapa waktu hingga mobil berhenti total (`v = 0`)?',
        ['4 detik', '5 detik', '16 detik', '80 detik'],
        1,
        'Benar! Pakai `v = v₀ + a·t` -> `0 = 20 + (-4)t` -> `4t = 20` -> `t = 5 detik`.',
        [
          'Salah. `20 ÷ 4 = 5`, bukan 4.',
          '',
          'Salah. Anda mengurangkan `20 - 4` alih-alih membagi.',
          'Salah. Anda mengalikan `20 × 4`.',
        ]
      ),
      makeQuiz(
        'Pada grafik Kecepatan terhadap Waktu (`v-t`), apa yang ditunjukkan oleh luas daerah di bawah kurva?',
        [
          'Massa benda',
          'Perpindahan benda dalam selang waktu tersebut',
          'Gaya gesek udara',
          'Suhu ruangan',
        ],
        1,
        'Tepat! Karena `perpindahan = kecepatan × waktu`, menjumlahkan luas di bawah kurva `v-t` menghasilkan perpindahan totalnya.',
        [
          'Salah. Massa tidak bisa dibaca dari grafik `v-t` saja.',
          '',
          'Salah. Gaya membutuhkan informasi massa.',
          'Salah. Tidak berkaitan dengan suhu.',
        ]
      ),
    ],
  },
  'physics-dynamics': {
    summary:
      'Dinamika menjelaskan MENGAPA gerak berubah akibat gaya (`F`, satuan Newton). Tiga Hukum Newton menjadi pilar mekanika klasik: (1) Hukum I (Inersia): benda diam tetap diam dan benda bergerak lurus beraturan tetap demikian kecuali ada resultan gaya tak nol (`ΣF = 0`); (2) Hukum II: percepatan sebanding dengan resultan gaya dan berbanding terbalik dengan massa (`ΣF = m·a`); (3) Hukum III (Aksi-Reaksi): jika benda A mendorong B sebesar `F`, benda B mendorong balik A sama besar namun berlawanan arah (bekerja pada dua benda berbeda!).\n\nKunci memecahkan soal dinamika adalah selalu menggambar Diagram Benda Bebas (Free-Body Diagram): pisahkan satu benda lalu gambar semua gaya yang bekerja padanya (berat `W = m·g` ke bawah, gaya normal tegak lurus bidang, tegangan tali, dan gaya gesek melawan arah gerak).',
    exampleTitle: 'Hukum II Newton & Gaya Gesek pada Bidang Datar',
    example:
      'Kotak bermassa 5 kg didorong gaya 30 N dan ditahan gaya gesek 10 N:\nResultan gaya ΣF = 30 - 10 = 20 N.\nPercepatan kotak: a = ΣF / m = 20 / 5 = 4 m/s².',
    quizzes: [
      makeQuiz(
        'Menurut Hukum I Newton, jika resultan gaya yang bekerja pada sebuah benda bernilai nol (`ΣF = 0`), kondisi mana yang mungkin terjadi?',
        [
          'Benda pasti diam dan tidak mungkin bergerak sama sekali',
          'Benda bisa diam ATAU terus bergerak dengan kecepatan konstan pada garis lurus',
          'Benda pasti mengalami percepatan terus-menerus',
          'Massa benda langsung berubah menjadi nol',
        ],
        1,
        'Benar! Keadaan `ΣF = 0` disebut kesetimbangan dinamis maupun statis: tidak ada perubahan kecepatan (`a = 0`), bisa diam atau melaju konstan.',
        [
          'Salah. Pesawat atau mobil yang melaju kecepatan konstan juga memiliki resultan gaya nol (gaya dorong = gaya hambat).',
          '',
          'Salah. Percepatan hanya muncul bila `ΣF ≠ 0`.',
          'Salah. Massa adalah ukuran kelembaman yang tetap.',
        ]
      ),
      makeQuiz(
        'Sebuah benda bermassa 4 kg dipercepat sebesar `3 m/s²`. Berapa besar resultan gaya yang bekerja padanya?',
        ['0,75 N', '7 N', '12 N', '1,33 N'],
        2,
        'Tepat! Sesuai Hukum II Newton, `ΣF = m × a = 4 kg × 3 m/s² = 12 Newton`.',
        [
          'Salah. Anda membagi `a / m`.',
          'Salah. Anda menjumlahkan `4 + 3`.',
          '',
          'Salah. Anda membagi `m / a`.',
        ]
      ),
    ],
  },
  'physics-work-energy': {
    summary:
      'Usaha (`W = F·s·cos θ`, dalam Joule) adalah energi yang dipindahkan oleh gaya yang menyebabkan perpindahan searah gaya—mengangkat beban 20 kg sambil berdiri diam tidak melakukan usaha fisika karena `s = 0`! Dua bentuk energi mekanik utama adalah Energi Kinetik (`EK = ½·m·v²`, akibat gerak) dan Energi Potensial Gravitasi (`EP = m·g·h`, akibat ketinggian).\n\nHukum Kekekalan Energi Mekanik menyatakan bahwa bila hanya gaya konservatif (seperti gravitasi) yang bekerja tanpa gesekan, jumlah `EK + EP` selalu tetap: saat roller coaster meluncur turun, `EP` berkurang berubah menjadi `EK` sehingga melaju kencang.\n\nDaya (`P = W / t`, dalam Watt) mengukur seberapa cepat usaha dilakukan; mesin berdaya besar menyelesaikan pekerjaan sama dalam waktu jauh lebih singkat.',
    exampleTitle: 'Kekekalan Energi Mekanik pada Benda Jatuh',
    example:
      'Bola 2 kg dijatuhkan dari ketinggian h = 5 m (g = 10 m/s²):\nEP awal = m·g·h = 2 × 10 × 5 = 100 Joule.\nTepat menyentuh tanah (h=0): seluruh EP berubah menjadi EK = ½·m·v² = 100 -> v² = 100 -> v = 10 m/s!',
    quizzes: [
      makeQuiz(
        'Jika kecepatan sebuah mobil digandakan menjadi 2 kali lipat, berapa kali lipat Energi Kinetik mobil tersebut bertambah?',
        ['2 kali lipat', '4 kali lipat', '8 kali lipat', 'Tetap sama'],
        1,
        'Benar! Karena `EK = ½·m·v²` bergantung pada kuadrat kecepatan, kecepatan 2× berarti energi kinetik (dan jarak pengereman!) naik `2² = 4` kali lipat.',
        [
          'Salah. Kecepatan berada dalam pangkat dua (`v²`), bukan linear.',
          '',
          'Salah. Pangkatnya kuadrat (2), bukan kubik (3).',
          'Salah. Energi kinetik berubah drastis saat kecepatan berubah.',
        ]
      ),
      makeQuiz(
        'Seorang pekerja menahan kardus berat 30 kg diam di tempat selama 1 menit. Berapakah usaha fisika (`W`) yang dilakukan gaya penahan terhadap kardus tersebut?',
        ['1800 Joule', '300 Joule', '0 Joule', '30 Joule'],
        2,
        'Tepat! Secara definisi mekanika `W = F·s`, karena kardus tidak mengalami perpindahan (`s = 0`), usaha mekaniknya adalah 0 Joule (walau otot tetap lelah secara biologis).',
        [
          'Salah. Anda mengalikan dengan waktu, bukan perpindahan.',
          'Salah. Itu berat kardus dalam Newton (`30 × 10`), belum dikali perpindahan.',
          '',
          'Salah. Tidak ada perpindahan.',
        ]
      ),
    ],
  },
  'physics-momentum': {
    summary:
      'Momentum linear (`p = m·v`, satuan `kg·m/s`) mengukur "kesulitan menghentikan" benda yang sedang bergerak—truk berat pelan dan peluru ringan cepat sama-sama bisa memiliki momentum besar. Perubahan momentum sama dengan Impuls yang diberikan gaya dalam selang waktu tertentu (`I = F·Δt = Δp`).\n\nInilah alasan helm empuk, airbag mobil, dan menekuk lutut saat mendarat menyelamatkan tubuh: dengan memperpanjang waktu tumbukan `Δt` untuk menghentikan momentum `Δp` yang sama, gaya benturan maksimum `F = Δp / Δt` turun drastis!\n\nPada sistem terisolasi tanpa gaya luar, Hukum Kekekalan Momentum selalu berlaku saat dua benda bertumbukan atau melontarkan roket: `m₁v₁ + m₂v₂ (sebelum) = m₁v₁\' + m₂v₂\' (sesudah)`.',
    exampleTitle: 'Prinsip Airbag Memakai Impuls & Kekekalan Momentum',
    example:
      '1. Impuls tetap Δp = 1.000 kg·m/s:\n   - Benturan keras Δt = 0,01 s -> Gaya F = 100.000 N (fatal!)\n   - Pakai airbag Δt = 0,20 s -> Gaya F = 5.000 N (20× lebih aman!).\n2. Dua pemain es saling dorong dari diam: momentum ke kiri = momentum ke kanan.',
    quizzes: [
      makeQuiz(
        'Mengapa fungsi utama airbag dan zona remuk (crumple zone) mobil adalah memperpanjang durasi benturan (`Δt`) saat kecelakaan?',
        [
          'Agar mobil melaju lebih kencang setelah menabrak',
          'Karena perubahan momentum yang sama dibagi waktu lebih lama menghasilkan gaya benturan `F` jauh lebih kecil',
          'Untuk memperbesar massa penumpang saat tabrakan',
          'Agar momentum total mobil menjadi tidak kekal',
        ],
        1,
        'Benar! Dari `F = Δp / Δt`, memperbesar `Δt` langsung mengurangi gaya puncak yang menghantam tubuh penumpang.',
        [
          'Salah. Mobil justru berhenti hingga kecepatan nol.',
          '',
          'Salah. Massa penumpang tidak berubah.',
          'Salah. Hukum momentum tetap berlaku.',
        ]
      ),
      makeQuiz(
        'Sebuah bola 2 kg melaju 6 m/s menumbuk dan menempel pada balok diam bermassa 4 kg di lantai es licin. Berapa kecepatan keduanya setelah menempel bersama?',
        ['2 m/s', '3 m/s', '6 m/s', '12 m/s'],
        0,
        'Tepat! Momentum awal = `2×6 + 4×0 = 12 kg·m/s`. Setelah menempel massa gabungan `2+4 = 6 kg`, sehingga `v\' = 12 ÷ 6 = 2 m/s`.',
        [
          '',
          'Salah. Itu jika massa gabungannya 4 kg, padahal massa bola + balok adalah 6 kg.',
          'Salah. Kecepatan pasti turun setelah bergabung mendorong massa tambahan.',
          'Salah. 12 adalah momentum awal (`kg·m/s`), bukan kecepatannya.',
        ]
      ),
    ],
  },
  'physics-waves': {
    summary:
      'Gelombang memindahkan energi dan informasi tanpa memindahkan materi mediumnya secara permanen—seperti goyangan ombak di stadion. Pahami besaran dasarnya: Frekuensi `f` (jumlah getaran per detik dalam Hertz), Periode `T = 1/f` (waktu satu getaran), Panjang Gelombang `λ` (jarak satu puncak ke puncak berikutnya), dan Amplitudo (tinggi simpangan yang menentukan energi/kenyaringan).\n\nHubungan emas seluruh gelombang adalah `v = f · λ`. Pada gelombang transversal (tali, cahaya) arah getar tegak lurus arah rambat; pada gelombang longitudinal (bunyi di udara) arah getar sejajar arah rambat berupa rapatan dan renggangan.\n\nSaat dua gelombang bertemu di tempat yang sama, keduanya mengalami Superposisi (saling menguatkan secara konstruktif atau saling meniadakan secara destruktif—prinsip di balik headphone Noise Cancelling).',
    exampleTitle: 'Menghitung Panjang Gelombang Bunyi & Frekuensi',
    example:
      'Bunyi di udara merambat dengan cepat rambat v = 340 m/s pada nada A4 (f = 440 Hz).\nPanjang gelombangnya: λ = v / f = 340 / 440 ≈ 0,77 meter.',
    quizzes: [
      makeQuiz(
        'Jika sebuah gelombang memiliki kecepatan rambat tetap `300 m/s` dan frekuensinya dinaikkan 2 kali lipat, apa yang terjadi pada panjang gelombangnya (`λ`)?',
        [
          'Panjang gelombang menjadi setengahnya',
          'Panjang gelombang ikut menjadi 2 kali lipat',
          'Panjang gelombang tetap sama',
          'Gelombang berhenti merambat',
        ],
        0,
        'Benar! Dari `v = f · λ`, bila `v` konstan maka `f` dan `λ` berbanding terbalik: frekuensi naik 2× membuat `λ` turun menjadi ½×.',
        [
          '',
          'Salah. Jika keduanya naik 2×, kecepatannya akan menjadi 4× lipat.',
          'Salah. `λ` harus berubah menyeimbangkan `f` ketika `v` tetap.',
          'Salah. Gelombang tetap merambat dengan nada/frekuensi lebih tinggi.',
        ]
      ),
      makeQuiz(
        'Mengapa suara ledakan di luar angkasa yang hampa udara tidak dapat terdengar langsung oleh telinga manusia tanpa radio?',
        [
          'Karena bunyi adalah gelombang mekanik longitudinal yang membutuhkan medium materi (udara/cair/padat) untuk merambat',
          'Karena gelombang radio lebih lambat daripada bunyi',
          'Karena luar angkasa terlalu gelap',
          'Karena frekuensi bunyi menjadi tak terhingga di ruang hampa',
        ],
        0,
        'Tepat! Berbeda dari cahaya dan gelombang radio (elektromagnetik), bunyi memerlukan partikel medium yang saling bertumbukan meneruskan getaran.',
        [
          '',
          'Salah. Gelombang radio bergerak secepat cahaya (~300.000 km/s), jauh lebih cepat dari bunyi.',
          'Salah. Kegelapan terkait cahaya, bukan bunyi.',
          'Salah. Tidak ada medium berarti gelombang mekanik tidak dapat terbentuk sama sekali.',
        ]
      ),
    ],
  },
  'physics-optics': {
    summary:
      'Optika mempelajari perilaku cahaya—gelombang elektromagnetik yang bergerak ~`3×10⁸ m/s` di ruang hampa dan tampak melambat di medium seperti air atau kaca (indeks bias `n = c/v`).\n\nDua fenomena kunci optika geometri adalah Pemantulan (hukum pemantulan: sudut datang = sudut pantul terhadap garis normal) dan Pembiasan (cahaya membelok saat berpindah medium berbeda indeks bias sesuai Hukum Snell `n₁ sin θ₁ = n₂ sin θ₂`—alasan sendok di gelas air tampak patah).\n\nCermin lengkung dan lensa memanfaatkan pembelokan ini untuk memfokuskan sinar: lensa cembung (konvergen) mengumpulkan sinar untuk kaca pembesar, kamera, dan kacamata rabun dekat, sementara lensa cekung (divergen) menyebarkan sinar untuk mengatasi rabun jauh (miopi).',
    exampleTitle: 'Persamaan Lensa Tipis & Pembesaran Bayangan',
    example:
      'Rumus fokus lensa: 1/f = 1/s + 1/s\'\nJika benda diletakkan s = 30 cm di depan lensa cembung berfokus f = 10 cm:\n1/s\' = 1/10 - 1/30 = 2/30 -> jarak bayangan s\' = 15 cm (bayangan nyata terbalik).',
    quizzes: [
      makeQuiz(
        'Mengapa dasar kolam renang yang jernih terlihat lebih dangkal daripada kedalaman aslinya saat dilihat dari atas permukaan air?',
        [
          'Karena pemuaian air kolam di siang hari',
          'Karena peristiwa Pembiasan (refraksi) cahaya saat keluar dari air ke udara membelokkan sinar menjauhi garis normal',
          'Karena air menyerap seluruh warna merah',
          'Karena gravitasi menarik sinar cahaya ke atas',
        ],
        1,
        'Benar! Sinar dari dasar kolam membelok saat melewati batas air-udara sehingga mata kita menelusuri garis lurus semu yang tampak lebih dangkal.',
        [
          'Salah. Fenomena ini bersifat optis, bukan termal.',
          '',
          'Salah. Penyerapan warna memengaruhi rona kebiruan, bukan ilusi kedalaman.',
          'Salah. Efek gravitasi pada cahaya sangat kecil di Bumi dan mengarah ke bawah, bukan menciptakan efek pembiasan kolam.',
        ]
      ),
      makeQuiz(
        'Lensa jenis apa yang digunakan pada kacamata penderita rabun jauh (miopi) agar bayangan benda jauh jatuh tepat di retina?',
        ['Lensa cembung (konvergen)', 'Lensa cekung (divergen)', 'Cermin datar', 'Prisma segitiga'],
        1,
        'Tepat! Pada miopi, bayangan jatuh di depan retina karena lensa mata terlalu kuat mengumpulkan cahaya; lensa cekung menyebarkan sinar sedikit sebelum masuk mata.',
        [
          'Salah. Lensa cembung dipakai untuk rabun dekat (hipermetropi) karena mempercepat titik fokus.',
          '',
          'Salah. Cermin memantulkan cahaya, tidak bisa dipakai untuk melihat menembus kacamata.',
          'Salah. Prisma membelokkan dan mengurai spektrum warna, bukan mengoreksi miopi.',
        ]
      ),
    ],
  },
  'physics-electricity': {
    summary:
      'Listrik berawal dari muatan listrik (`q`, Coulomb): muatan sejenis tolak-menolak, berlawanan tarik-menarik (Hukum Coulomb). Dalam penghantar logam, aliran muatan disebut Arus Listrik `I` (Ampere), didorong oleh beda potensial atau Tegangan `V` (Volt), dan ditahan oleh Hambatan `R` (Ohm).\n\nHubungan ketiganya diringkas dalam Hukum Ohm: `V = I · R`, sedangkan laju energi listriknya adalah Daya `P = V · I = I²·R` (dalam Watt). Pada rangkaian Seri (satu jalur berurutan), arus sama di semua komponen dan hambatan total dijumlah (`R_tot = R₁ + R₂`); pada rangkaian Paralel (bercabang), tegangan sama di setiap cabang dan hambatan total justru mengecil (`1/R_tot = 1/R₁ + 1/R₂`).\n\nItulah sebabnya stopkontak dan lampu di rumah dipasang paralel: agar tiap alat mendapat tegangan penuh yang sama dan mematikan satu lampu tidak memadamkan seluruh rumah.',
    exampleTitle: 'Menghitung Arus & Daya Alat Memakai Hukum Ohm',
    example:
      'Lampu berhambatan R = 240 Ω dipasang pada tegangan V = 120 V:\n- Arus I = V / R = 120 / 240 = 0,5 Ampere.\n- Daya lampu P = V × I = 120 × 0,5 = 60 Watt.',
    quizzes: [
      makeQuiz(
        'Mengapa lampu-lampu di dalam rumah selalu dirangkai secara PARALEL terhadap sumber listrik, bukan Seri?',
        [
          'Agar setiap lampu mendapat tegangan penuh yang sama dan tetap menyala meski salah satu lampu putus',
          'Agar kabel yang digunakan menjadi lebih panas',
          'Supaya semua lampu otomatis redup bersamaan saat satu lampu dinyalakan',
          'Karena rangkaian paralel tidak membutuhkan sumber tegangan sama sekali',
        ],
        0,
        'Benar! Di rangkaian paralel, setiap cabang terhubung langsung ke beda potensial sumber sehingga bekerja independen.',
        [
          '',
          'Salah. Kabel panas justru tanda bahaya kelebihan arus.',
          'Salah. Tegangan tiap cabang paralel tetap sama.',
          'Salah. Setiap rangkaian tetap memerlukan sumber EMF/tegangan.',
        ]
      ),
      makeQuiz(
        'Jika tegangan tetap 12 Volt dan hambatan diperbesar dari 3 Ω menjadi 6 Ω, bagaimana perubahan arus listrik `I`?',
        ['Naik dari 4 A menjadi 8 A', 'Turun dari 4 A menjadi 2 A', 'Tetap 4 A', 'Menjadi 72 A'],
        1,
        'Tepat! Menurut `I = V / R`: awalnya `12/3 = 4 A`, setelah hambatan digandakan menjadi `12/6 = 2 A`.',
        [
          'Salah. Hambatan lebih besar justru menghambat arus sehingga arus mengecil.',
          '',
          'Salah. Arus berubah berbanding terbalik terhadap hambatan saat tegangan tetap.',
          'Salah. Anda mengalikan `12 × 6` alih-alih membagi.',
        ]
      ),
    ],
  },
  'physics-magnetism': {
    summary:
      'Magnet selalu memiliki dua kutub (Utara dan Selatan) yang tidak pernah terpisah sendiri; memotong magnet hanya menciptakan dua magnet baru dengan masing-masing sepasang kutub. Di sekitar magnet dan di sekitar kawat berarus listrik terdapat Medan Magnet `B` (Tesla).\n\nPenemuan besar abad ke-19 (Oersted, Ampere, Faraday) membuktikan listrik dan magnet adalah dua sisi dari satu fenomena bernama Elektromagnetisme: (1) Arus listrik menghasilkan medan magnet (prinsip elektromagnet dan motor listrik yang memakai Gaya Lorentz pada kawat berarus di dalam medan magnet); (2) Sebaliknya, PERUBAHAN fluks medan magnet melalui kumparan menginduksi tegangan/arus listrik (Hukum Induksi Faraday—jantung generator pembangkit listrik dan transformator penaik/penurun tegangan AC!).\n\nGabungan medan listrik dan magnet yang saling berosilasi menghasilkan Gelombang Elektromagnetik dari gelombang radio hingga cahaya tampak.',
    exampleTitle: 'Motor Listrik vs Generator Listrik (Dua Arah Elektromagnetisme)',
    example:
      '- Motor Listrik: Listrik masuk -> Medan magnet memutar kumparan -> Gerak mekanik (kipas, mobil listrik).\n- Generator Listrik: Turbin memutar magnet di dekat kumparan -> Perubahan medan magnet -> Listrik dihasilkan!',
    quizzes: [
      makeQuiz(
        'Menurut Hukum Induksi Faraday, syarat agar kumparan kawat menghasilkan arus listrik induksi dari sebuah magnet adalah...',
        [
          'Magnet harus diletakkan diam tak bergerak di samping kumparan selamanya',
          'Harus terjadi PERUBAHAN fluks medan magnet yang menembus kumparan (misalnya magnet digerakkan keluar-masuk atau kumparan diputar)',
          'Kumparan harus terbuat dari plastik isolator',
          'Suhu ruangan harus di bawah 0°C',
        ],
        1,
        'Benar! Medan magnet yang diam tidak menginduksi tegangan; perubahan medan magnet terhadap waktu yang mendorong elektron mengalir.',
        [
          'Salah. Jika magnet dan kumparan sama-sama diam, tidak ada perubahan fluks sehingga arusnya nol.',
          '',
          'Salah. Kawat kumparan harus konduktor (seperti tembaga) agar arus dapat mengalir.',
          'Salah. Suhu tidak menggantikan syarat perubahan fluks magnetik.',
        ]
      ),
      makeQuiz(
        'Perangkat apa yang bekerja menaikkan atau menurunkan tegangan listrik AC dengan memanfaatkan induksi magnet antara dua kumparan?',
        ['Resistor tetap', 'Transformator (Trafo)', 'Kapasitor keramik', 'Sakelar manual'],
        1,
        'Tepat! Transformator mengubah tegangan AC berdasarkan rasio jumlah lilitan kumparan primer dan sekunder.',
        [
          'Salah. Resistor hanya mendisipasikan energi menjadi panas.',
          '',
          'Salah. Kapasitor menyimpan muatan di medan listrik.',
          'Salah. Sakelar hanya menyambung atau memutus rangkaian.',
        ]
      ),
    ],
  },
  'physics-thermo': {
    summary:
      'Termodinamika mempelajari kalor (panas), suhu, dan konversinya menjadi kerja mekanik. Bedakan Suhu (ukuran energi kinetik rata-rata partikel dalam Kelvin `K = °C + 273`) dengan Kalor `Q` (energi yang berpindah akibat beda suhu: `Q = m·c·ΔT` untuk naik suhu dan `Q = m·L` saat berubah wujud seperti es mencair pada suhu konstan 0°C).\n\nKalor berpindah melalui tiga cara: Konduksi (rambatan lewat sentuhan padat), Konveksi (aliran fluida panas naik, dingin turun), dan Radiasi (gelombang inframerah tanpa butuh medium, seperti panas matahari ke Bumi).\n\nDua hukum utamanya: Hukum I (`ΔU = Q - W`: energi kekal, panas masuk dapat menambah energi dalam atau menjadi usaha) dan Hukum II (kalor mengalir spontan dari panas ke dingin, serta entropi total alam semesta cenderung meningkat—alasan tidak ada mesin kalor yang efisiensinya 100%).',
    exampleTitle: 'Mengapa Mesin Tidak Bisa 100% Mengubah Panas Jadi Gerak',
    example:
      'Mesin mobil menyerap Q_masuk = 1.000 J dari pembakaran bensin.\nKerja gerak yang dihasilkan W = 300 J, sisanya 700 J wajib dibuang ke knalpot/radiator -> Efisiensi = 300 / 1000 = 30%.',
    quizzes: [
      makeQuiz(
        'Mengapa suhu panci berisi campuran es dan air yang sedang dipanaskan tetap bertahan di `0°C` hingga seluruh es habis mencair?',
        [
          'Karena kompor otomatis mati setiap mencapai 0°C',
          'Karena kalor yang masuk dipakai untuk memutus ikatan wujud padat menjadi cair (kalor laten), bukan menaikkan suhu',
          'Karena es menyerap dingin dari udara',
          'Karena termometer rusak pada angka nol',
        ],
        1,
        'Benar! Saat perubahan fase (`Q = m·L`), energi dipakai mengubah struktur fase materi sehingga temperatur tetap konstan sampai fase selesai.',
        [
          'Salah. Api tetap menyala memindahkan energi panas.',
          '',
          'Salah. "Dingin" bukan zat yang berpindah; energi kalor-lah yang mengalir ke es.',
          'Salah. Ini fenomena fisika nyata pada setiap perubahan wujud murni.',
        ]
      ),
      makeQuiz(
        'Melalui mekanisme apakah panas matahari sampai ke Bumi melintasi ruang angkasa yang hampa udara?',
        ['Konduksi', 'Konveksi', 'Radiasi', 'Kondensasi'],
        2,
        'Tepat! Radiasi memancarkan energi melalui gelombang elektromagnetik tanpa memerlukan medium partikel sama sekali.',
        [
          'Salah. Konduksi membutuhkan sentuhan antar partikel padat/diam.',
          'Salah. Konveksi memerlukan pergerakan fluida cair atau gas.',
          '',
          'Salah. Kondensasi adalah perubahan uap menjadi cair.',
        ]
      ),
    ],
  },
  'physics-modern': {
    summary:
      'Di awal abad ke-20, dua penemuan besar mengguncang fisika klasik karena fisika Newton gagal menjelaskan benda yang sangat cepat maupun sangat kecil. Pertama, Relativitas Khusus Einstein (1905) berangkat dari fakta bahwa kecepatan cahaya `c` selalu sama bagi semua pengamat: akibatnya waktu berjalan lebih lambat bagi benda berkecepatan mendekati cahaya (dilatasi waktu, dipakai pada koreksi jam satelit GPS!) dan massa menyimpan energi raksasa `E = m·c²`.\n\nKedua, Mekanika Kuantum menjelaskan skala atom: energi dan cahaya terpaket dalam kuanta diskret (foton, `E = h·f` — dasar efek fotolistrik pada panel surya!), elektron memiliki sifat gelombang sekaligus partikel (dualitas gelombang-partikel), serta Prinsip Ketidakpastian Heisenberg yang membatasi ketepatan mengukur posisi dan momentum secara bersamaan.\n\nFisika modern inilah yang melahirkan semikonduktor transistor, laser, MRI rumah sakit, dan chip komputer Anda saat ini.',
    exampleTitle: 'Efek Fotolistrik (Panel Surya) & Energi Foton',
    example:
      'Cahaya merah berfrekuensi rendah tidak sanggup melepas elektron logam meski sangat terang.\nNamun cahaya biru/UV berfrekuensi tinggi (energi per foton E = h·f cukup besar) langsung melontarkan elektron menghasilkan listrik!',
    quizzes: [
      makeQuiz(
        'Apa makna praktis paling terkenal dari persamaan Einstein `E = m·c²`?',
        [
          'Kecepatan cahaya selalu berubah setiap jam',
          'Massa dan energi pada dasarnya setara: sedikit massa dapat terkonversi menjadi energi yang amat besar karena dikali `c²`',
          'Benda tidak memiliki massa saat malam hari',
          'Energi hanya berasal dari listrik PLN',
        ],
        1,
        'Benar! Reaksi fusi di Matahari dan pembangkit nuklir mengubah selisih massa amat kecil menjadi energi raksasa karena `c ≈ 3×10⁸ m/s` dikuadratkan.',
        [
          'Salah. Postulat relativitas justru menyatakan `c` konstan di ruang hampa.',
          '',
          'Salah. Massa tidak bergantung pada siang atau malam.',
          'Salah. Persamaan berlaku universal untuk seluruh alam semesta.',
        ]
      ),
      makeQuiz(
        'Pada fenomena Efek Fotolistrik yang mendasari panel surya, faktor apakah yang menentukan apakah satu foton cahaya sanggup melepaskan elektron dari permukaan logam?',
        [
          'Warna lampu ruangan di luar panel',
          'Frekuensi (energi `E = h·f`) masing-masing foton cahaya tersebut',
          'Berat total seluruh panel surya',
          'Bentuk bingkai aluminiumnya',
        ],
        1,
        'Tepat! Jika frekuensi foton di bawah frekuensi ambang logam, menambah intensitas cahaya pun tidak akan melepas elektron.',
        [
          'Salah. Yang dihitung adalah frekuensi cahaya yang mengenai sel surya.',
          '',
          'Salah. Efek fotolistrik terjadi pada interaksi mikroskopik foton-elektron.',
          'Salah. Bingkai hanya pelindung mekanis.',
        ]
      ),
    ],
  },

  // ============================================================================
  // ELECTRONICS FOUNDATIONS (12 topik)
  // ============================================================================
  'elec-safety': {
    summary:
      'Sebelum menyentuh komponen elektronika, keselamatan adalah prioritas mutlak. Pelajari di tegangan berapa arus mulai berbahaya: proyek pemula memakai DC tegangan rendah (3,3V–12V dari USB atau baterai) yang aman disentuh, sedangkan listrik rumah tangga AC 220V berisiko fatal dan tidak boleh dikutak-katik tanpa sertifikasi!\n\nBahaya tersering di lab pemula adalah hubungan singkat (short circuit: menghubungkan VCC dan GND langsung tanpa beban sehingga baterai panas meledak) dan polaritas terbalik yang langsung membakar IC. Gunakan Multimeter dengan benar: ukur Tegangan (Volt) secara PARALEL terhadap komponen, ukur Arus (Ampere) secara SERI memutus jalur dengan probe di soket `mA/10A`, dan ukur Hambatan (`Ω` / Continuity beep) HANYA saat daya mati!\n\nBiasakan memeriksa rangkaian dua kali sebelum mencolokkan catu daya dan pasang sekring atau pembatas arus power supply bila tersedia.',
    exampleTitle: 'Aturan Emas Multimeter (Jangan Salah Soket!)',
    example:
      '- Ukur Tegangan (V): Paralel pada kedua kaki komponen (listrik nyala).\n- Ukur Hambatan / Continuity (Ω): Pastikan catu daya MATI total.\n- Ukur Arus (A): Seri memutus jalur; selalu kembalikan kabel probe merah ke soket V/Ω setelah selesai!',
    quizzes: [
      makeQuiz(
        'Bagaimana posisi probe multimeter yang benar saat mengukur TEGANGAN sebuah baterai atau LED dalam rangkaian?',
        [
          'Secara seri dengan memutus jalur baterai',
          'Secara paralel menyentuh kedua kutub/kaki komponen saat rangkaian menyala',
          'Saat rangkaian dimatikan total dan baterai dilepas',
          'Dengan memasukkan kedua probe ke satu titik yang sama',
        ],
        1,
        'Benar! Voltmeter memiliki hambatan dalam sangat besar sehingga dipasang paralel mengukur beda potensial antara dua titik.',
        [
          'Salah. Pemasangan seri dipakai untuk mengukur arus listrik (Amperemeter).',
          '',
          'Salah. Jika baterai dilepas dan rangkaian mati, tegangannya terbaca 0V.',
          'Salah. Beda potensial antara titik yang sama selalu 0 Volt.',
        ]
      ),
      makeQuiz(
        'Mengapa mengukur hambatan (Ohm) atau continuity pada rangkaian yang masih dialiri listrik sangat dilarang?',
        [
          'Karena tegangan rangkaian membuat pembacaan ngaco dan berisiko merusak sirkuit internal multimeter',
          'Karena multimeter hanya bekerja di ruangan gelap',
          'Karena nilai resistor berubah menjadi nol jika disentuh',
          'Karena baterai otomatis terisi penuh',
        ],
        0,
        'Tepat! Mode Ohmmeter memakai baterai internal multimeter sendiri; tegangan eksternal mengganggu pengukuran dan dapat membakar fuse/meter.',
        [
          '',
          'Salah. Cahaya ruangan tidak memengaruhi pengukuran hambatan.',
          'Salah. Nilai resistor fisik tetap sama.',
          'Salah. Tidak mengisi daya baterai.',
        ]
      ),
    ],
  },
  'elec-components': {
    summary:
      'Setiap papan sirkuit tersusun dari beberapa keluarga komponen dasar: (1) Resistor (`Ω`, pembacaan kode gelang warna atau angka SMD) membatasi arus agar LED dan pin mikrokontroler tidak terbakar; (2) Kapasitor (Farad/µF/nF) menyimpan energi listrik sesaat untuk menstabilkan tegangan riak (decoupling) dan menyaring sinyal;\n\n(3) Diode hanya mengizinkan arus mengalir satu arah (dari Anoda ke Katoda bergaris cincin), melindungi rangkaian dari baterai terbalik; (4) LED (Light Emitting Diode) memancarkan cahaya jika dipasang sesuai polaritas kaki panjang(+) dan pendek(-) DAN wajib diberi resistor seri; serta (5) Transistor (BJT/MOSFET) yang bekerja sebagai sakelar elektronik atau penguat sinyal kecil untuk menggerakkan beban besar.',
    exampleTitle: 'Memilih Resistor Pembatas Arus untuk LED',
    example:
      'Sumber Vs = 5V, LED merah punya jatuh tegangan Vf = 2V, target arus I = 15 mA (0,015 A):\nR = (Vs - Vf) / I = (5 - 2) / 0,015 = 200 Ω -> pakai nilai standar terdekat 220 Ω.',
    quizzes: [
      makeQuiz(
        'Mengapa LED tidak boleh dihubungkan langsung ke baterai 5V tanpa resistor seri?',
        [
          'Karena LED akan berubah menjadi suara bising',
          'Karena arus akan melonjak tak terkendali setelah melewati tegangan ambang LED sehingga LED langsung terbakar',
          'Karena resistor berfungsi sebagai sumber baterai tambahan',
          'Karena LED membutuhkan arus AC 220V',
        ],
        1,
        'Benar! Diode/LED bukan komponen linear seperti resistor; begitu tegangan melampaui ~2V, hambatannya nyaris nol sehingga wajib ada resistor pembatas arus.',
        [
          'Salah. LED adalah komponen cahaya, bukan speaker.',
          '',
          'Salah. Resistor membatasi arus dan mendisipasikan kelebihan tegangan, bukan menghasilkan daya.',
          'Salah. LED bekerja pada tegangan DC rendah (sekitar 1,8V–3,3V).',
        ]
      ),
      makeQuiz(
        'Komponen pasif apa yang paling sering dipasang dekat pin daya mikrokontroler untuk meredam gejolak tegangan cepat (noise decoupling)?',
        ['Sekring kaca', 'Kapasitor keramik (misalnya 100 nF)', 'Potensiometer geser', 'Lampu pijar'],
        1,
        'Tepat! Kapasitor 100 nF berperan sebagai tangki air cadangan mini tepat di sebelah chip agar suplai daya tetap mulus saat chip berpindah logika cepat.',
        [
          'Salah. Sekring memutus arus berlebih jangka panjang.',
          '',
          'Salah. Potensiometer adalah resistor variabel untuk pengaturan manual.',
          'Salah. Lampu pijar adalah beban pemanas/cahaya.',
        ]
      ),
    ],
  },
  'elec-ohm': {
    summary:
      'Hukum Ohm (`V = I × R`) dan rumus Daya (`P = V × I = I² × R = V² / R`) adalah kalkulator harian setiap perancang rangkaian. Sebelum membeli resistor, Anda tidak hanya menghitung nilai Ohm-nya, tetapi juga Daya panas yang akan dilepaskan resistor (`P`) agar tidak hangus berasap!\n\nContoh praktis: resistor standar berlabel `1/4 Watt` (0,25 W) hanya aman menahan disipasi panas di bawah ~0,15 W agar tetap awet dingin. Jika sebuah resistor 10 Ω dilewati arus 0,5 A, daya panasnya `I²R = (0,5)² × 10 = 2,5 Watt`—resistor ¼ Watt pasti langsung terbakar dalam hitungan detik!\n\nSelain itu, kombinasi dua resistor dapat membentuk Voltage Divider (Pembagi Tegangan): `V_out = V_in × R₂ / (R₁ + R₂)` yang berguna untuk menurunkan sinyal sensor 5V agar aman dibaca pin ADC 3,3V.',
    exampleTitle: 'Cek Watt Resistor & Rangkaian Pembagi Tegangan',
    example:
      '1. Pembagi Tegangan 5V -> 3,3V:\n   Pakai R₁ = 1 kΩ, R₂ = 2 kΩ -> V_out = 5 × 2000 / (1000 + 2000) = 3,33 V!\n2. Cek Daya: I = 5 / 3000 = 1,67 mA -> P = I²R = 0,005 W (jauh di bawah batas 0,25 W -> sangat aman!).',
    quizzes: [
      makeQuiz(
        'Resistor `100 Ω` dialiri arus konstan `0,2 A`. Berapakah daya panas yang harus ditahan resistor tersebut (`P = I² × R`)?',
        ['20 Watt', '4 Watt', '0,04 Watt', '500 Watt'],
        1,
        'Benar! `P = (0,2)² × 100 = 0,04 × 100 = 4 Watt`! Memakai resistor ¼ Watt biasa di sini pasti akan membuat resistor terbakar.',
        [
          'Salah. Anda lupa mengkuadratkan arus `0,2` (`0,2 × 100 = 20`).',
          '',
          'Salah. `0,04` baru hasil `0,2²` sebelum dikalikan 100 Ω.',
          'Salah. Itu hasil pembagian `100 / 0,2`.',
        ]
      ),
      makeQuiz(
        'Pada rangkaian pembagi tegangan dengan `R₁ = 10 kΩ` dan `R₂ = 10 kΩ` serta input `V_in = 10 V`, berapakah `V_out` di atas `R₂`?',
        ['10 V', '5 V', '2,5 V', '20 V'],
        1,
        'Tepat! Karena `R₁ = R₂`, tegangan terbagi dua sama rata: `10 V × 10 / (10 + 10) = 5 V`.',
        [
          'Salah. Tegangan terbagi melewati dua resistor seri.',
          '',
          'Salah. `2,5 V` terjadi jika `R₁` tiga kali lebih besar dari `R₂`.',
          'Salah. Rangkaian pasif tidak bisa menaikkan tegangan melampaui inputnya.',
        ]
      ),
    ],
  },
  'elec-series-parallel': {
    summary:
      'Mengenali apakah dua komponen tersambung Seri (berbagi satu node tanpa percabangan lain di antaranya) atau Paralel (kedua kaki komponen tersambung ke pasangan node yang sama persis) adalah langkah pertama menganalisis skematik.\n\nPada komponen Seri: arus `I` yang mengalir sama besar di semua titik, sedangkan tegangan sumber terbagi di antara tiap komponen, dan hambatan total naik (`R_eq = R₁ + R₂ + ...`). Pada komponen Paralel: tegangan `V` sama di setiap cabang, sedangkan arus total terbagi sesuai besar hambatan cabang (cabang berhambatan kecil dilalui arus lebih besar), dan hambatan total selalu LEBIH KECIL daripada resistor terkecil (`1/R_eq = 1/R₁ + 1/R₂`).\n\nDi rangkaian campuran, sederhanakan dahulu blok paralel/seri terkecil selangkah demi selangkah menjadi satu nilai ekuivalen hingga seluruh arus utama dapat dihitung.',
    exampleTitle: 'Menghitung Hambatan Pengganti Seri & Paralel',
    example:
      '- Dua resistor 100 Ω disusun SERI: R_eq = 100 + 100 = 200 Ω.\n- Dua resistor 100 Ω disusun PARALEL: R_eq = (100 × 100) / (100 + 100) = 50 Ω (separuhnya!).',
    quizzes: [
      makeQuiz(
        'Jika tiga buah resistor identik bernilai `30 Ω` dirangkai secara PARALEL, berapakah hambatan total penggantinya?',
        ['90 Ω', '30 Ω', '10 Ω', '3 Ω'],
        2,
        'Benar! `1/R_eq = 1/30 + 1/30 + 1/30 = 3/30 = 1/10`, sehingga `R_eq = 10 Ω` (membuka lebih banyak jalur paralel memperkecil hambatan total).',
        [
          'Salah. `90 Ω` adalah hasil jika ketiganya dirangkai secara seri.',
          'Salah. Hambatan paralel pasti lebih kecil dari satu cabang tunggal.',
          '',
          'Salah. `30 / 3 = 10`, bukan 3.',
        ]
      ),
      makeQuiz(
        'Dalam rangkaian SERI yang terdiri dari resistor `20 Ω` dan `40 Ω` pada baterai 12V, besaran manakah yang SAMA NILAINYA di kedua resistor?',
        ['Tegangan jatuh (`V`)', 'Arus listrik (`I`)', 'Daya panas (`P`)', 'Nilai hambatan (`R`)'],
        1,
        'Tepat! Di satu lintasan seri tanpa percabangan, elektron yang keluar dari resistor pertama seluruhnya harus melewati resistor kedua sehingga arusnya sama (`12V / 60Ω = 0,2 A`).',
        [
          'Salah. Tegangan jatuh berbeda: `0,2×20 = 4V` dan `0,2×40 = 8V`.',
          '',
          'Salah. Daya panas sebanding dengan `R` saat `I` sama, sehingga resistor 40 Ω lebih panas dua kali lipat.',
          'Salah. Nilai hambatannya memang berbeda (20 Ω dan 40 Ω).',
        ]
      ),
    ],
  },
  'elec-kirchhoff': {
    summary:
      'Ketika rangkaian memiliki lebih dari satu sumber daya atau jembatan bercabang yang tidak bisa disederhanakan hanya lewat seri-paralel, kita memakai dua Hukum Kirchhoff: (1) KCL (Kirchhoff\'s Current Law): total arus yang masuk ke sebuah titik simpul (node) harus sama persis dengan total arus yang keluar dari simpul tersebut (`ΣI_masuk = ΣI_keluar`, karena muatan tidak menumpuk atau lenyap di kabel);\n\n(2) KVL (Kirchhoff\'s Voltage Law): mengelilingi satu putaran tertutup (loop) mana pun, jumlah seluruh kenaikan dan penurunan tegangan harus sama dengan nol (`ΣV = 0`, mirip berjalan memutari bukit dan kembali ke ketinggian awal).\n\nDengan menggabungkan KCL, KVL, dan Hukum Ohm, seluruh arus dan tegangan di rangkaian kompleks mana pun berubah menjadi sistem persamaan aljabar linear yang pasti bisa dipecahkan.',
    exampleTitle: 'Menerapkan KCL di Simpul & KVL di Loop Tertutup',
    example:
      '- KCL di simpul A: Jika 500 mA masuk dan terbagi ke cabang 1 (200 mA), cabang 2 wajib = 500 - 200 = 300 mA.\n- KVL di loop 9V dengan dua beban: +9V - V_LED(2V) - V_resistor = 0 -> V_resistor = 7V.',
    quizzes: [
      makeQuiz(
        'Pada sebuah titik simpul kabel, arus masuk dari jalur utama adalah `1,2 A`, lalu keluar lewat jalur atas `0,4 A` dan jalur tengah `0,5 A`. Berapakah arus di jalur keluar ketiga?',
        ['2,1 A', '0,3 A', '0,9 A', '0 A'],
        1,
        'Benar! Menurut KCL: `ΣI_masuk = ΣI_keluar` -> `1,2 = 0,4 + 0,5 + I₃` -> `I₃ = 1,2 - 0,9 = 0,3 A`.',
        [
          'Salah. Anda menjumlahkan semua angka, bukan menyeimbangkan masuk dan keluar.',
          '',
          'Salah. `0,9 A` adalah gabungan dua cabang pertama saja.',
          'Salah. Masih ada sisa arus 0,3 A yang harus keluar.',
        ]
      ),
      makeQuiz(
        'Apa prinsip dasar yang dinyatakan oleh Hukum Tegangan Kirchhoff (KVL)?',
        [
          'Total hambatan di setiap cabang selalu nol',
          'Jumlah aljabar seluruh tegangan mengelilingi satu lintasan tertutup (loop) selalu sama dengan nol',
          'Arus listrik tidak pernah mengalir dalam rangkaian tertutup',
          'Semua baterai harus memiliki tegangan 12 Volt',
        ],
        1,
        'Tepat! KVL mencerminkan hukum kekekalan energi per satuan muatan sepanjang loop tertutup.',
        [
          'Salah. Hambatan komponen tetap positif.',
          '',
          'Salah. Arus justru membutuhkan loop tertutup agar dapat mengalir.',
          'Salah. Tegangan sumber bisa bervariasi dan tetap memenuhi KVL.',
        ]
      ),
    ],
  },
  'elec-capacitors': {
    summary:
      'Kapasitor (Farad) menyimpan energi di dalam medan listrik antara dua pelat konduktor yang dipisahkan isolator: tegangannya TIDAK bisa berubah secara mendadak seketika! Pada arus DC tunak, kapasitor penuh bertindak seperti sakelar terbuka (memblokir DC), sementara sinyal AC yang berubah cepat dapat melewatinya—menjadikannya bahan utama filter audio, timer `RC` (konstanta waktu `τ = R × C` untuk mencapai ~63% pengisian), dan penstabil power supply.\n\nSebaliknya, Induktor (Henry, berbentuk gulungan kawat/kumparan) menyimpan energi di dalam medan magnet: arusnya TIDAK bisa berubah mendadak! Karena sifat melawan perubahan arus cepat (`V = L·dI/dt`), induktor meloloskan arus DC dengan mudah namun menahan sinyal AC berfrekuensi tinggi—sangat krusial dalam konverter daya efisiensi tinggi (buck/boost converter) untuk menghasilkan 5V atau 3,3V dari baterai.',
    exampleTitle: 'Menghitung Konstanta Waktu Timer RC',
    example:
      'Dengan R = 10 kΩ (10.000 Ω) dan C = 100 µF (0,0001 F):\nKonstanta waktu τ = R × C = 10.000 × 0,0001 = 1 detik.\nKapasitor terisi penuh ~99% setelah sekitar 5τ = 5 detik.',
    quizzes: [
      makeQuiz(
        'Dalam rangkaian pewaktu RC sederhana, jika nilai resistor `R` digandakan 2× dan kapasitor `C` tetap, bagaimana waktu pengisian (`τ = R × C`) berubah?',
        ['Menjadi setengah kali lebih cepat', 'Menjadi 2 kali lebih lama', 'Tetap sama', 'Kapasitor tidak pernah terisi'],
        1,
        'Benar! Hambatan lebih besar membatasi arus pengisian sehingga kapasitor butuh waktu 2× lebih lama (`2τ`) mencapai tegangan yang sama.',
        [
          'Salah. Memperbesar `R` memperlambat arus pengisian, bukan mempercepat.',
          '',
          'Salah. Konstanta waktu berbanding lurus dengan `R` dan `C`.',
          'Salah. Kapasitor tetap terisi penuh, hanya lebih lambat.',
        ]
      ),
      makeQuiz(
        'Sifat kunci apa yang membedakan perilaku Induktor dari Kapasitor saat arus listrik tiba-tiba diputus?',
        [
          'Induktor menentang perubahan ARUS secara mendadak dan bisa memunculkan lonjakan tegangan balik jika tanpa diode pelindung (flyback diode)',
          'Induktor menyimpan muatan hanya saat rangkaian terbuka',
          'Induktor berfungsi persis sama seperti LED biru',
          'Induktor tidak memiliki medan magnet sama sekali',
        ],
        0,
        'Tepat! Karena kumparan motor/relay bersifat induktif, memutus arusnya tiba-tiba menghasilkan lonjakan tegangan (`V = L dI/dt`) yang dapat merusak transistor jika tidak dipasang flyback diode.',
        [
          '',
          'Salah. Induktor menyimpan energi di medan magnet selama ada arus mengalir.',
          'Salah. LED adalah semikonduktor pemancar cahaya.',
          'Salah. Induktor justru bekerja berdasar medan magnet di sekitar lilitan.',
        ]
      ),
    ],
  },
  'elec-transistors': {
    summary:
      'Pin mikrokontroler seperti Arduino atau ESP32 hanya sanggup mengeluarkan arus sangat kecil (~20–40 mA pada 3,3V/5V)—tidak cukup untuk menyalakan motor, pompa air, atau strip LED panjang. Transistor memecahkan masalah ini sebagai sakelar elektronik super cepat yang dikendalikan sinyal listrik kecil.\n\nDua jenis terpopuler adalah BJT (seperti `2N2222` / `BC547`, dikendalikan oleh arus kecil di kaki Base untuk mengatur arus besar Collector-Emitter, wajib diberi resistor seri di kaki Base) dan MOSFET N-Channel logic-level (seperti `IRLZ44N`, dikendalikan oleh tegangan di kaki Gate untuk mengalirkan arus sangat besar Drain-Source dengan panas amat minim).\n\nSelalu perhatikan tipe beban induktif (motor/solenoid/relay): pasang Flyback Diode secara paralel terbalik di beban untuk melindungi transistor dari lonjakan tegangan balik saat sakelar dimatikan.',
    exampleTitle: 'Skema Sakelar Low-Side Memakai MOSFET N-Channel',
    example:
      'Pin ESP32 (3,3V) -> Resistor 220Ω -> Gate MOSFET\nSource MOSFET -> GND | Drain MOSFET -> Kaki (-) Motor -> Kaki (+) Motor -> Baterai 12V\n+ Pasang resistor pull-down 10kΩ dari Gate ke GND agar motor tidak nyala tak sengaja saat booting!',
    quizzes: [
      makeQuiz(
        'Mengapa kita menambahkan resistor pull-down (mis. 10 kΩ ke GND) pada kaki Gate sebuah MOSFET ketika dikendalikan mikrokontroler?',
        [
          'Untuk menaikkan tegangan baterai dari 5V menjadi 24V',
          'Agar saat mikrokontroler baru menyala (pin masih mengambang/floating), MOSFET dipastikan tetap MATI dan tidak menyalakan motor tak sengaja',
          'Agar MOSFET berubah menjadi speaker',
          'Untuk membalik kutub positif dan negatif baterai',
        ],
        1,
        'Benar! Gate MOSFET sangat sensitif terhadap muatan liar; resistor pull-down menarik tegangan Gate ke 0V ketika pin kontrol belum aktif.',
        [
          'Salah. Resistor tidak menaikkan tegangan.',
          '',
          'Salah. Tidak berkaitan dengan audio.',
          'Salah. Tidak mengubah polaritas sumber.',
        ]
      ),
      makeQuiz(
        'Apa fungsi Diode yang dipasang terbalik paralel (Flyback Diode) pada motor DC atau relay yang digerakkan transistor?',
        [
          'Membuat motor berputar ke dua arah sekaligus',
          'Menyalurkan aman lonjakan tegangan balik induktif saat transistor memutus arus motor sehingga transistor tidak jebol',
          'Menambah kecepatan putaran motor hingga 500%',
          'Mengukur suhu ruangan otomatis',
        ],
        1,
        'Tepat! Saat arus di kumparan motor/relay putus mendadak, energi magnetiknya berubah menjadi tegangan tinggi yang dibuang aman berputar melalui flyback diode.',
        [
          'Salah. Untuk membalik arah motor dipakai rangkaian H-Bridge (4 sakelar).',
          '',
          'Salah. Diode pelindung hanya aktif saat sakelar dimatikan.',
          'Salah. Itu fungsi sensor suhu seperti NTC/DS18B20.',
        ]
      ),
    ],
  },
  'elec-datasheets': {
    summary:
      'Datasheet adalah dokumen spesifikasi resmi dari pabrikan komponen—membacanya menghindarkan Anda dari menebak-nebak urutan kaki atau batas daya hingga komponen meletup. Anda tidak perlu membaca seluruh 80 halaman; cukup cari empat bagian krusial:\n\n(1) Pinout / Pin Configuration: diagram kaki mana yang VCC, GND, Data, Gate/Drain/Source (perhatikan titik/lekukan penanda pin 1); (2) Absolute Maximum Ratings: batas maut yang jika terlewati sesaat saja komponen dapat rusak permanen; (3) Recommended Operating Conditions: rentang tegangan & suhu kerja aman yang sesungguhnya; serta (4) Typical Application Circuit: contoh skematik resmi dari pabrik beserta nilai resistor/kapasitor pendukungnya.',
    exampleTitle: 'Membaca Poin Inti Datasheet Regulator LM7805',
    example:
      '- Pinout (tampak depan): 1 = Input, 2 = Ground, 3 = Output (+5V)\n- Max Input: 35V (disarankan 7V–12V agar tidak terlalu panas)\n- Typical Application: butuh kapasitor 0,33 µF di input & 0,1 µF di output agar tegangan tidak berosilasi.',
    quizzes: [
      makeQuiz(
        'Apa perbedaan antara bagian "Absolute Maximum Ratings" dan "Recommended Operating Conditions" pada datasheet komponen?',
        [
          'Absolute Maximum adalah batas kerusakan mutlak yang tidak boleh dilampaui; Recommended Operating adalah rentang nilai aman untuk operasi normal jangka panjang',
          'Keduanya hanya daftar harga grosir komponen',
          'Absolute Maximum adalah saran suhu ruangan yang nyaman',
          'Recommended Operating hanya berlaku di negara Eropa',
        ],
        0,
        'Benar! Merancang rangkaian tepat di angka Absolute Maximum berisiko besar merusak chip; selalu rancang dalam batas Recommended Operating Conditions.',
        [
          '',
          'Salah. Harga berada di situs distributor, bukan datasheet teknis.',
          'Salah. Keduanya berisi parameter listrik dan termal kritis chip.',
          'Salah. Spesifikasi fisika chip berlaku universal.',
        ]
      ),
      makeQuiz(
        'Mengapa selalu mengecek diagram Pinout di datasheet saat pertama kali memakai transistor atau sensor baru?',
        [
          'Karena komponen berbentuk fisik sama (mis. kemasan TO-92) dari seri berbeda sering memiliki urutan posisi kaki yang berbeda',
          'Karena datasheet memuat kunci jawaban ujian',
          'Agar warna plastiknya berubah menjadi hijau',
          'Karena urutan pin selalu otomatis menyesuaikan sendiri di breadboard',
        ],
        0,
        'Tepat! Menukar urutan kaki Emitter-Base-Collector atau VCC-GND akibat asumsi bisa langsung membakar komponen begitu baterai dicolokkan.',
        [
          '',
          'Salah. Datasheet adalah manual rekayasa resmi komponen.',
          'Salah. Warna kemasan fisik tidak berubah.',
          'Salah. Kaki perangkat keras bersifat tetap secara fisik.',
        ]
      ),
    ],
  },
  'elec-logic': {
    summary:
      'Elektronika digital menyederhanakan sinyal tegangan kontinu menjadi dua keadaan biner yang tegas terhadap gangguan: `0` (LOW / 0V) dan `1` (HIGH / 3,3V atau 5V). Angka, huruf, gambar, hingga perintah prosesor semuanya direpresentasikan dalam bilangan basis-2 (Binary: `1011₂ = 1×8 + 0×4 + 1×2 + 1×1 = 11₁₀`).\n\nSinyal biner diolah oleh Gerbang Logika dasar dan Tabel Kebenarannya: `AND` (keluar 1 hanya jika semua input 1), `OR` (keluar 1 jika minimal satu input 1), `NOT` (membalik 0 menjadi 1), `NAND`/`NOR` (gerbang universal yang bisa membentuk seluruh sirkuit komputer!), serta `XOR` (keluar 1 jika kedua input BERBEDA — inti penjumlahan biner).\n\nMenggabungkan gerbang logika dengan Flip-Flop melahirkan memori (RAM/Register) dan timer berdetak (Clock).',
    exampleTitle: 'Tabel Kebenaran Gerbang AND, OR & XOR',
    example:
      'Input A=1, B=0:\n- A AND B = 0 (butuh keduanya 1)\n- A OR B  = 1 (cukup salah satu 1)\n- A XOR B = 1 (karena A dan B berbeda)\n- Jika A=1, B=1 -> A XOR B = 0!',
    quizzes: [
      makeQuiz(
        'Sebuah gerbang logika menerima input `A = 1` dan `B = 1`, lalu menghasilkan output `0`. Gerbang manakah yang menghasilkan perilaku tersebut?',
        ['Gerbang AND', 'Gerbang OR', 'Gerbang NAND atau XOR', 'Buffer'],
        2,
        'Benar! Baik `NAND` (kebalikan dari `1 AND 1 = 1`, menjadi `0`) maupun `XOR` (`1` dan `1` sama, sehingga keluar `0`) menghasilkan output `0`.',
        [
          'Salah. `1 AND 1` menghasilkan `1`.',
          'Salah. `1 OR 1` menghasilkan `1`.',
          '',
          'Salah. Buffer meneruskan nilai input apa adanya.',
        ]
      ),
      makeQuiz(
        'Berapakah nilai desimal dari bilangan biner 4-bit `1101₂`?',
        ['11', '13', '14', '9'],
        1,
        'Tepat! Bobot posisi dari kiri ke kanan adalah `8, 4, 2, 1`: `(1×8) + (1×4) + (0×2) + (1×1) = 8 + 4 + 0 + 1 = 13`.',
        [
          'Salah. `11` dalam biner adalah `1011₂`.',
          '',
          'Salah. `14` dalam biner adalah `1110₂`.',
          'Salah. `9` dalam biner adalah `1001₂`.',
        ]
      ),
    ],
  },
  'elec-microcontroller': {
    summary:
      'Mikrokontroler (seperti Arduino Uno, ESP32, atau Raspberry Pi Pico) adalah komputer mini di dalam satu chip yang punya prosesor, memori program, dan deretan pin GPIO (General-Purpose Input/Output) untuk berinteraksi langsung dengan dunia fisik.\n\nEmpat mode komunikasi pin wajib dikuasai: (1) Digital Output (`HIGH`/`LOW` menyalakan LED/relay); (2) Digital Input (membaca tombol tekan—aktifkan `INPUT_PULLUP` internal dan lakukan debouncing agar 1 tekanan tombol tidak terbaca 10 kali); (3) PWM (Pulse Width Modulation — menyala-matikan pin sangat cepat untuk mengatur terang LED atau sudut servo seolah analog); serta (4) ADC (Analog-to-Digital Converter — membaca sensor tegangan variabel seperti potensiometer atau sensor cahaya).\n\nHindari `delay(5000)` terlalu lama di loop utama karena membekukan respon tombol lain; gunakan teknik pewaktu non-blocking memakai `millis()`.',
    exampleTitle: 'Pembacaan Tombol Aman dengan INPUT_PULLUP & millis()',
    example:
      'pinMode(PIN_TOMBOL, INPUT_PULLUP); // Tidak butuh resistor eksternal\n// Catatan: dengan INPUT_PULLUP, tombol ditekan terbaca LOW (aktif-rendah)!\nint nilaiAnalog = analogRead(A0);  // Membaca sensor 0..1023',
    quizzes: [
      makeQuiz(
        'Ketika sebuah tombol tekan dihubungkan antara pin GPIO (mode `INPUT_PULLUP`) dan `GND`, nilai apa yang dibaca mikrokontroler saat tombol DITEKAN?',
        ['HIGH (1)', 'LOW (0)', '220 Volt', 'Acak tidak menentu'],
        1,
        'Benar! Resistor pull-up menjaga pin tetap `HIGH` saat dilepas; ketika tombol ditekan, jalur tersambung langsung ke `GND` sehingga terbaca `LOW` (aktif-rendah).',
        [
          'Salah. Saat tombol dilepas-lah pin terbaca `HIGH` berkat pull-up.',
          '',
          'Salah. Tegangan logika mikrokontroler berkisar 3,3V atau 5V.',
          'Salah. Pull-up justru dipasang agar pin tidak mengambang (floating) acak.',
        ]
      ),
      makeQuiz(
        'Bagaimana cara kerja PWM (Pulse Width Modulation) meredupkan nyala LED dari pin digital yang hanya bisa mengeluarkan 0V atau 5V?',
        [
          'Dengan memanaskan kabel agar tegangannya turun',
          'Dengan menyalakan dan mematikan pin ratusan hingga ribuan kali per detik serta mengatur persentase waktu nyalanya (duty cycle)',
          'Dengan mengubah LED menjadi resistor',
          'Dengan memutus koneksi ground secara acak',
        ],
        1,
        'Tepat! Mata manusia melihat nyala rata-rata yang halus—duty cycle 25% tampak redup, 75% tampak terang.',
        [
          'Salah. PWM justru menjaga efisiensi tinggi tanpa membuang daya menjadi panas.',
          '',
          'Salah. Sifat komponen tidak berubah.',
          'Salah. Ground tetap terhubung; sinyal dikontrol lewat pulsa lebar waktu.',
        ]
      ),
    ],
  },
  'elec-sensors': {
    summary:
      'Sensor bertindak sebagai panca indra rangkaian (mengubah suhu, jarak, cahaya, kelembapan, atau kemiringan menjadi sinyal listrik), sedangkan Aktuator bertindak sebagai otot penggerak (motor DC, servo, stepper, relay, buzzer). Sensor modern berkomunikasi dengan mikrokontroler lewat sinyal analog maupun protokol bus serial digital seperti I2C (hanya butuh 2 kabel data `SDA` & `SCL` untuk banyak sensor!) atau SPI.\n\nAturan keselamatan paling vital saat menggabungkan sensor dan aktuator: pisahkan jalur daya motor/aktuator dari daya chip logika! Motor menyedot arus lonjakan besar yang dapat menjatuhkan tegangan 5V mikrokontroler sehingga board terus-menerus restart (brownout).\n\nSelalu hubungkan semua kabel GND dari baterai motor dan mikrokontroler menjadi satu referensi bersama (Common Ground) agar sinyal PWM/kontrol tetap terbaca akurat.',
    exampleTitle: 'Aturan Daya Terpisah + Common Ground pada Proyek Motor',
    example:
      '- ESP32 / Arduino diberi daya via USB atau regulator 5V stabil.\n- Motor DC / Servo diberi daya baterai terpisah via Driver L298N / TB6612.\n- Kabel GND baterai motor <-> GND driver <-> GND Arduino WAJIB tersambung bersama!',
    quizzes: [
      makeQuiz(
        'Mengapa menyalakan motor DC besar langsung dari pin daya 5V Arduino sering membuat Arduino tiba-tiba mati atau restart berulang?',
        [
          'Karena motor menyedot arus start yang besar sehingga tegangan pin Arduino anjlok di bawah batas operasi minimumnya (brownout)',
          'Karena motor hanya bisa berputar jika diwarnai hitam',
          'Karena Arduino otomatis mematikan dirinya setiap melihat gerakan',
          'Karena motor mengirim pesan I2C untuk mematikan CPU',
        ],
        0,
        'Benar! Motor harus diberi daya dari baterai/catu terpisah lewat driver motor, bukan mengambil arus dari pin atau regulator kecil mikrokontroler.',
        [
          '',
          'Salah. Warna motor tidak memengaruhi listrik.',
          'Salah. Ini murni masalah jatuh tegangan (voltage drop) pada suplai daya.',
          'Salah. Motor DC biasa tidak berkomunikasi memakai I2C.',
        ]
      ),
      makeQuiz(
        'Berapa jumlah jalur kabel sinyal utama yang dibutuhkan bus komunikasi I2C untuk menghubungkan beberapa sensor ke mikrokontroler?',
        [
          '16 kabel paralel per sensor',
          '2 jalur data bersama (SDA untuk data dan SCL untuk clock) ditambah daya & ground',
          '1 kabel tegangan tinggi 220V',
          'Tidak membutuhkan kabel maupun sinyal sama sekali',
        ],
        1,
        'Tepat! Setiap sensor I2C memiliki alamat unik (misal `0x76`, `0x3C`) sehingga bisa berbagi bus dua kabel `SDA`/`SCL` yang sama.',
        [
          'Salah. Keunggulan utama I2C adalah sangat hemat pin.',
          '',
          'Salah. I2C memakai tegangan logika rendah 3,3V atau 5V.',
          'Salah. Koneksi kabel daya, GND, SDA, dan SCL wajib tersambung.',
        ]
      ),
    ],
  },
  'elec-project': {
    summary:
      'Proyek integrasi menyatukan seluruh pembelajaran elektronika menjadi satu alat nyata (misal stasiun pemantau suhu ruangan berlayar OLED dengan alarm otomatis). Jangan langsung menyolder semua kabel sekaligus!\n\nBangun secara modular dan bertahap: (1) Gambar diagram blok sistem beserta batas tegangan & arus tiap bagian; (2) Uji satu subsistem di breadboard (uji sensor suhu dulu sampai nilai masuk akal di Serial Monitor, baru uji buzzer/relay secara terpisah); (3) Gabungkan perlahan sambil memverifikasi suhu komponen dan kestabilan tegangan catu daya; (4) Pindahkan ke papan solder/PCB serta wadah mekanis bila sudah stabil.\n\nDokumentasikan skematik final, daftar bahan (BOM), kode firmware, serta hasil uji batas agar proyek mudah diperbaiki ulang enam bulan kemudian.',
    exampleTitle: 'Urutan Uji Integrasi Anti-Gagal',
    example:
      '1. Cek catu daya kosong (tegangan tepat? tidak ada short VCC-GND?)\n2. Uji sensor sendiri di Serial Monitor\n3. Uji aktuator sendiri dengan kode uji sederhana\n4. Gabungkan logika kontrol + beri batas pengaman jika sensor putus (NaN)!',
    quizzes: [
      makeQuiz(
        'Pendekatan terbaik saat merakit proyek elektronika dengan beberapa sensor dan aktuator adalah...',
        [
          'Langsung menyolder permanen semua komponen sebelum satu pun pernah diuji coba',
          'Menguji setiap modul/subsistem secara terpisah di breadboard terlebih dahulu sebelum mengintegrasikan semuanya',
          'Menghilangkan tahap pemeriksaan korsleting VCC-GND agar lebih cepat',
          'Tidak pernah menyimpan diagram kabel atau skematik',
        ],
        1,
        'Benar! Jika semua langsung disolder tanpa uji per modul dan muncul masalah, mencari penyebab di antara puluhan kabel menjadi sangat sulit.',
        [
          '',
          'Salah. Menguji per modul jauh lebih hemat waktu debugging dan mencegah kerusakan massal.',
          'Salah. Satu short circuit kecil dapat merusak seluruh board seketika.',
          'Salah. Skematik dan catatan pin sangat penting saat perawatan.',
        ]
      ),
      makeQuiz(
        'Mengapa firmware mikrokontroler sebaiknya menangani kondisi ketika pembacaan sensor menghasilkan nilai aneh atau `NaN` (sensor lepas)?',
        [
          'Agar sistem masuk ke mode aman (fail-safe) dan tidak salah menyalakan pemanas/pompa terus-menerus',
          'Agar konsumsi listrik bertambah tiga kali lipat',
          'Supaya layar OLED pecah',
          'Karena sensor tidak boleh dibaca lebih dari sekali sehari',
        ],
        0,
        'Tepat! Fail-safe mencegah aktuator berbahaya berjalan liar akibat kabel sensor longgar di dunia nyata.',
        [
          '',
          'Salah. Fail-safe justru menghemat dan mengamankan sistem.',
          'Salah. Ini untuk menjaga keamanan operasional perangkat keras.',
          'Salah. Sensor umumnya dibaca berkala tiap milidetik hingga detik.',
        ]
      ),
    ],
  },

  // ============================================================================
  // ROBOTICS FOUNDATIONS (12 topik)
  // ============================================================================
  'robot-what': {
    summary:
      'Apa bedanya robot dengan mesin cuci atau kipas angin biasa? Sebuah robot sejati menjalankan siklus terus-menerus bernama Sense → Plan/Compute → Act: (1) Sense: membaca keadaan lingkungan lewat sensor (jarak ultrasonik, kamera, IMU); (2) Plan/Compute: otak kontroler memproses pembacaan sensor menggunakan algoritma kontrol untuk memutuskan tindakan; (3) Act: menggerakkan aktuator (roda, lengan, gripper) yang kembali mengubah hubungan robot terhadap lingkungannya.\n\nDi balik tiga fungsi itu berdiri subsistem Power (baterai & distribusi tegangan) dan Mekanik (rangka yang menopang beban sekaligus melindungi elektronik). Memahami robotika sebagai sistem tertutup terpadu membantu Anda melihat bahwa kode cerdas pun gagal jika rangka goyang atau baterai drop.',
    exampleTitle: 'Siklus Sense -> Plan -> Act pada Robot Penghindar Rintangan',
    example:
      '1. Sense: Sensor depan membaca jarak dinding = 12 cm (< batas 20 cm)\n2. Plan: Kontroler memutuskan "berhenti lalu belok kanan 500 ms"\n3. Act: Driver motor memutar roda kiri maju & roda kanan mundur.',
    quizzes: [
      makeQuiz(
        'Tiga tahapan siklus inti yang mendefinisikan sistem robotika otonom adalah...',
        [
          'Beli → Lem → Cat',
          'Sense (indera) → Plan/Compute (olah keputusan) → Act (aksi fisik)',
          'Ketik → Hapus → Simpan',
          'Power → Panas → Padam',
        ],
        1,
        'Benar! Siklus Sense-Plan-Act berulang puluhan hingga ratusan kali per detik agar robot mampu beradaptasi dengan perubahan lingkungannya.',
        [
          'Salah. Itu tahap perakitan rangka.',
          '',
          'Salah. Itu alur teks biasa.',
          'Salah. Itu gejala kegagalan daya.',
        ]
      ),
      makeQuiz(
        'Mengapa desain perangkat lunak robot tidak bisa dipisahkan dari batasan fisika dan mekaniknya?',
        [
          'Karena kendala nyata seperti selip roda, kelonggaran gear, bobot rangka, dan penurunan baterai langsung memengaruhi hasil gerak di dunia fisik',
          'Karena kode C++/Python hanya jalan di atas roda karet',
          'Karena baterai tidak memengaruhi kecepatan motor sama sekali',
          'Karena robot tidak memakai sensor di dunia nyata',
        ],
        0,
        'Tepat! Di layar monitor perintah "maju 1 meter" selalu tepat, tetapi di lantai licin atau baterai lemah hasilnya meleset—itu sebabnya robotika butuh integrasi mekanik, listrik, dan kontrol.',
        [
          '',
          'Salah. Kode dijalankan di kontroler; maksudnya perilaku fisiknya dipengaruhi struktur mekanik.',
          'Salah. Tegangan baterai yang turun langsung menurunkan kecepatan puncak motor DC.',
          'Salah. Robot sangat bergantung pada umpan balik sensor.',
        ]
      ),
    ],
  },
  'robot-mechanics': {
    summary:
      'Mekanika robot mengatur bagaimana gaya dan gerak diteruskan dari motor ke lingkungan. Dua besaran yang selalu saling tukar adalah Kecepatan Putar (RPM) dan Torsi (kekuatan puntir `τ = F × lengan momen`). Motor kecil berputar 10.000 RPM tidak sanggup mendorong robot berat dari diam—karena itu dipakai Gearbox!\n\nDengan Rasio Gear (gear kecil penggerak memutar gear besar 10× jumlah giginya), kecepatan turun 10× tetapi Torsi naik hampir 10× lipat! Pada robot beroda, perhatikan pusat massa (Center of Gravity): posisikan baterai berat rendah dan dekat pusat sumbu roda penggerak agar robot stabil saat belok maupun menanjak dan tidak mudah terbalik.\n\nUntuk lengan robot, semakin panjang lengan, semakin besar beban torsi pada motor pangkal—jaga bobot ujung lengan seringan mungkin.',
    exampleTitle: 'Menghitung Trade-off Gear Ratio (Torsi vs Kecepatan)',
    example:
      'Motor berkecepatan 1200 RPM dan torsi 0,2 N·m dipasang gearbox rasio 10:1:\n- Kecepatan output turun = 1200 / 10 = 120 RPM.\n- Torsi output naik (dengan efisiensi ~85%) ≈ 0,2 × 10 × 0,85 = 1,7 N·m.',
    quizzes: [
      makeQuiz(
        'Apa fungsi memasang Gearbox penurun kecepatan (reduction gear, misal 20:1) pada roda robot berat?',
        [
          'Menurunkan torsi agar roda semakin licin',
          'Meningkatkan Torsi dorong secara besar-besaran dengan menukar sebagian kecepatan putar motor yang terlalu tinggi',
          'Mengubah arus AC menjadi sinyal Wi-Fi',
          'Menghilangkan kebutuhan baterai pada robot',
        ],
        1,
        'Benar! Gearbox menukar RPM berlebih motor menjadi torsi kuat agar robot mampu berakselerasi dan menanjak.',
        [
          'Salah. Justru memperbesar torsi.',
          '',
          'Salah. Gearbox bekerja secara mekanis.',
          'Salah. Hukum kekekalan energi tetap berlaku; motor tetap butuh baterai.',
        ]
      ),
      makeQuiz(
        'Di mana posisi terbaik meletakkan baterai paling berat pada rangka robot beroda empat atau dua?',
        [
          'Di ujung tiang paling tinggi di atas kepala robot',
          'Serendah mungkin di dekat sumbu pusat roda penggerak agar pusat massa stabil dan traksi roda baik',
          'Menjuntai di luar bodi belakang tanpa penyangga',
          'Menempel langsung di bagian dalam ban karet',
        ],
        1,
        'Tepat! Pusat massa yang rendah mencegah robot terguling saat berbelok cepat atau mengerem mendadak.',
        [
          'Salah. Titik berat tinggi membuat robot mudah terjungkal saat akselerasi.',
          '',
          'Salah. Mengganggu keseimbangan dan rawan patah.',
          'Salah. Menambah inersia putar roda tidak efisien dan merusak keseimbangan rotasi.',
        ]
      ),
    ],
  },
  'robot-electronics': {
    summary:
      'Elektronika robot harus mampu menyalurkan arus tinggi untuk motor sekaligus menjaga sinyal kontroler tetap bersih bebas gangguan (noise). Baterai LiPo atau Li-Ion banyak dipilih karena padat energi dan sanggup mengeluarkan arus besar sekaligus, namun wajib dipantau tegangannya agar tidak turun di bawah batas aman (`~3,2V` per sel) yang dapat merusak baterai secara permanen.\n\nDari baterai utama, daya dibagi menjadi dua cabang lewat Buck Converter (penurun tegangan efisien): cabang 5V/3,3V khusus menyuplai otak mikrokontroler dan sensor yang sensitif, serta cabang tegangan penuh ke Motor Driver (seperti L298N, TB6612FNG, atau BTS7960).\n\nSelalu pasang sakelar pemutus daya darurat (Emergency Stop) yang mudah dijangkau di bagian luar bodi robot—sangat menolong saat kode kontrol mengalami bug dan robot meluncur ke arah meja!',
    exampleTitle: 'Arsitektur Distribusi Daya Robot yang Bersih',
    example:
      'Baterai LiPo 3S (11,1V) -> Sakelar Utama & Sekring\n  ├── Jalur Daya Besar -> Motor Driver -> Motor Kiri & Kanan\n  └── Buck Converter (11,1V -> 5V) -> Mikrokontroler & Sensor\n(Kedua jalur tetap berbagi satu titik GND bersama).',
    quizzes: [
      makeQuiz(
        'Mengapa disarankan memakai Buck Converter (switching regulator) alih-alih linear regulator biasa (`7805`) untuk menurunkan tegangan baterai 12V ke 5V bagi otak robot dan sensor?',
        [
          'Karena Buck Converter jauh lebih efisien (~85-95%) dan tidak membuang selisih tegangan menjadi panas berlebih seperti regulator linear',
          'Karena Buck Converter bisa menaikkan arus hingga tak terbatas tanpa baterai',
          'Karena linear regulator tidak bisa mengeluarkan tegangan 5V',
          'Karena Buck Converter sekaligus berfungsi sebagai sensor kamera',
        ],
        0,
        'Benar! Regulator linear membuang selisih `(12V - 5V) × I` sebagai panas, cepat menguras baterai dan membuat chip sangat panas.',
        [
          '',
          'Salah. Daya keluar tetap berasal dari baterai sesuai hukum kekekalan energi.',
          'Salah. 7805 mengeluarkan 5V, hanya efisiensinya buruk saat selisih tegangan besar.',
          'Salah. Ini murni modul pengubah daya DC-DC.',
        ]
      ),
      makeQuiz(
        'Apa alasan memasang sakelar pemutus daya fisik (Kill Switch / E-Stop) yang mudah dijangkau pada rangka luar robot?',
        [
          'Untuk memutus seluruh daya motor secara instan apabila program kontrol error dan robot bergerak berbahaya',
          'Untuk menambah bobot robot agar lebih berat',
          'Untuk menghapus kode di mikrokontroler',
          'Supaya baterai tidak perlu diisi ulang lagi',
        ],
        0,
        'Tepat! Bug logika atau sensor error pada robot fisik bisa membuat motor berputar liar; sakelar darurat fisik adalah pengaman wajib sebelum uji jalan.',
        [
          '',
          'Salah. Fungsi utamanya keselamatan operasional.',
          'Salah. Memori flash program tetap tersimpan saat listrik mati.',
          'Salah. Baterai tetap habis saat dipakai.',
        ]
      ),
    ],
  },
  'robot-programming': {
    summary:
      'Pemrograman robot berbeda dengan membuat skrip teks satu kali selesai: program robot adalah Loop Kontrol Waktu-Nyata (real-time control loop) yang harus berjalan terus secara konsisten setiap 10–50 milidetik tanpa pernah macet!\n\nAturan paling penting: JANGAN gunakan `delay()` panjang di dalam loop robot—saat CPU berhenti di `delay(1000)`, robot tetap melaju buta menabrak tembok selama 1 detik! Gunakan pewaktuan non-blocking (`millis()`) dan pecah perilaku robot ke dalam State Machine yang rapi (`IDLE`, `EXPLORE`, `AVOID_OBSTACLE`, `STOP`).\n\nGunakan fungsi kecil yang jelas (`bacaJarak()`, `aturMotor(kiri, kanan)`) serta cetak log telemetri lewat Serial/Wi-Fi agar Anda tahu persis kondisi pikiran robot saat sedang bergerak.',
    exampleTitle: 'Pola State Machine & Loop Non-Blocking untuk Robot',
    example:
      'enum State { JALAN, HINDARI, BERHENTI };\nState status = JALAN;\n// Setiap 20 ms tanpa delay panjang:\nif (jarakDepan < 20) status = HINDARI;\nelse status = JALAN;',
    quizzes: [
      makeQuiz(
        'Mengapa penggunaan `delay(2000)` sangat berbahaya di dalam loop utama pemrograman kontrol robot bergerak?',
        [
          'Karena selama 2 detik penuh mikrokontroler membeku dan tidak membaca sensor apa pun sementara roda tetap berputar',
          'Karena `delay(2000)` membuat roda langsung berubah arah mundur otomatis',
          'Karena `delay` menghapus seluruh variabel di RAM',
          'Karena baterai langsung meledak jika ada fungsi `delay`',
        ],
        0,
        'Benar! Jika rintangan muncul di depan robot 0,1 detik setelah `delay(2000)` dimulai, robot baru menyadarinya 1,9 detik kemudian setelah terlambat menabrak.',
        [
          '',
          'Salah. Roda tetap menjalankan perintah terakhir sebelum `delay`.',
          'Salah. Variabel tetap ada, hanya eksekusi CPU terhenti menunggu.',
          'Salah. Tidak memengaruhi baterai secara langsung, melainkan kebutaan kontrol sementara.',
        ]
      ),
      makeQuiz(
        'Apa keuntungan menerapkan pola Finite State Machine (`IDLE`, `MENCARI`, `MENGHINDAR`) pada program robot?',
        [
          'Perilaku robot terstruktur rapi dengan transisi jelas sehingga tidak ada dua perintah motor yang saling bertabrakan',
          'Membuat jumlah motor bertambah menjadi dua kali lipat',
          'Menghilangkan kebutuhan membaca nilai sensor',
          'Membuat kode tidak perlu diuji di robot fisik',
        ],
        0,
        'Tepat! State Machine mencegah kondisi kacau seperti fungsi ikuti-garis menyuruh belok kiri sementara fungsi anti-tabrak menyuruh mundur di saat bersamaan.',
        [
          '',
          'Salah. State Machine adalah arsitektur perangkat lunak.',
          'Salah. Justru pembacaan sensor memicu transisi antar state.',
          'Salah. Pengujian di robot fisik tetap wajib.',
        ]
      ),
    ],
  },
  'robot-sensors': {
    summary:
      'Sensor robot di dunia nyata tidak pernah memberikan angka sebersih simulasi—sensor ultrasonik (HC-SR04) bisa memantul salah pada permukaan miring/berbulu, sensor garis inframerah berubah bacaannya tergantung terik cahaya lampu ruangan, dan IMU (akselerometer/giroskop) perlahan melenceng (drift).\n\nKarena itu, ada dua teknik wajib sebelum angka sensor dipakai mengambil keputusan: (1) Kalibrasi: rekam nilai minimum (hitam/diam) dan maksimum (putih/batas gerak) di lingkungan operasi nyata agar ambang batas tidak ditebak mentah; (2) Filtering: haluskan lonjakan acak (noise spike) dengan mengambil Median dari 3–5 pembacaan atau memakai Exponential Moving Average (`filtered = 0.7 * filtered + 0.3 * raw`).\n\nMenggabungkan dua jenis sensor saling melengkapi (Sensor Fusion, misal encoder roda + giroskop IMU) menghasilkan estimasi posisi jauh lebih akurat.',
    exampleTitle: 'Smoothing Nilai Sensor Bising Memakai Moving Average',
    example:
      '// Meredam lonjakan angka acak dari sensor ultrasonik atau IR:\nfloat nilaiHalus = 0;\nvoid updateSensor(float bacaanBaru) {\n  nilaiHalus = (0.7 * nilaiHalus) + (0.3 * bacaanBaru);\n}',
    quizzes: [
      makeQuiz(
        'Mengapa angka mentah dari sensor jarak atau garis perlu disaring (misal memakai Median atau Moving Average) sebelum dipakai mengendalikan robot?',
        [
          'Untuk meredam lonjakan gangguan acak sesaat (noise) agar robot tidak tersentak-sentak salah belok',
          'Agar sensor tidak perlu dihubungkan ke kabel daya',
          'Untuk memperlambat kecepatan cahaya',
          'Supaya baterai tidak berkurang dayanya',
        ],
        0,
        'Benar! Satu pembacaan nyasar `2 cm` akibat pantulan sesaat bisa membuat robot mengerem mendadak jika tidak difilter.',
        [
          '',
          'Salah. Sensor tetap butuh catu daya.',
          'Salah. Filtering adalah olahan angka di perangkat lunak.',
          'Salah. Tidak menghentikan pemakaian daya baterai.',
        ]
      ),
      makeQuiz(
        'Apa tujuan melakukan KALIBRASI pada sensor garis (line follower) sebelum robot dilombakan di arena baru?',
        [
          'Menyesuaikan nilai ambang batas hitam vs putih terhadap kondisi pencahayaan dan bahan permukaan lantai arena saat itu',
          'Menghapus seluruh program mikrokontroler',
          'Mengubah warna sensor inframerah menjadi biru',
          'Membuat roda robot menjadi lebih besar',
        ],
        0,
        'Tepat! Lantai mengilap di bawah lampu sorot menghasilkan angka pantulan sangat berbeda dibanding lantai kusam di rumah.',
        [
          '',
          'Salah. Kalibrasi hanya memperbarui parameter referensi di memori.',
          'Salah. Warna komponen fisik tidak berubah.',
          'Salah. Tidak memengaruhi dimensi roda.',
        ]
      ),
    ],
  },
  'robot-motors': {
    summary:
      'Motor DC biasa berputar terus saat dialiri listrik: arah putar ditentukan oleh polaritas tegangan (+ dan -), sedangkan kecepatannya diatur oleh sinyal PWM. Agar mikrokontroler bisa memutar motor maju, mundur, maupun mengerem ke dua arah tanpa membalik kabel manual, digunakan rangkaian 4 sakelar bernama H-Bridge (dikemas praktis dalam chip driver seperti TB6612FNG atau L298N).\n\nBerbeda dengan motor DC roda, Motor Servo (seperti SG90 atau MG996R) memiliki gearbox, sensor posisi potensio, dan papan kontrol di dalamnya: kita cukup mengirim pulsa PWM standar untuk memerintahkan sudut target spesifik (misal `0°` sampai `180°` untuk membuka capit/gripper).\n\nSementara Stepper Motor bergerak presisi per langkah sudut kecil tanpa sensor tambahan (dipakai di printer 3D dan CNC), selama torsinya tidak terlampaui.',
    exampleTitle: 'Perbedaan Cepat Memilih Jenis Motor Robot',
    example:
      '- Roda melaju cepat -> Motor DC + Gearbox + Driver H-Bridge\n- Lengan capit sudut tetap (0°-180°) -> Motor Servo\n- Gerak presisi milimeter (Printer 3D/CNC) -> Stepper Motor',
    quizzes: [
      makeQuiz(
        'Komponen/rangkaian apa yang memungkinkan mikrokontroler memutar satu motor DC ke arah MAJU sekaligus MUNDUR hanya lewat sinyal logika?',
        ['Voltage Divider', 'Driver H-Bridge', 'Resistor tunggal', 'Kapasitor keramik'],
        1,
        'Benar! H-Bridge mengaktifkan pasangan sakelar diagonal berbeda untuk membalik arah aliran arus yang melewati motor.',
        [
          'Salah. Pembagi tegangan hanya menurunkan level sinyal.',
          '',
          'Salah. Resistor tidak bisa membalik polaritas tegangan.',
          'Salah. Kapasitor tidak membalik arah putar motor.',
        ]
      ),
      makeQuiz(
        'Jenis motor manakah yang paling tepat dipakai untuk menggerakkan penjepit (gripper) robot ke sudut presisi `45°` atau `90°` lalu menahannya di sana?',
        ['Motor Servo', 'Motor DC kipas angin tanpa sensor', 'Buzzer piezoelektrik', 'Solenoid bel pintu'],
        0,
        'Tepat! Motor servo sudah memiliki umpan balik posisi internal sehingga otomatis mencari dan menahan sudut yang diperintahkan.',
        [
          '',
          'Salah. Motor DC biasa tidak tahu di sudut berapa porosnya berada.',
          'Salah. Buzzer menghasilkan suara.',
          'Salah. Solenoid hanya bergerak penuh maju-mundur (on/off), bukan sudut bebas.',
        ]
      ),
    ],
  },
  'robot-feedback': {
    summary:
      'Kontrol Open-Loop memerintahkan "putar roda kanan 2 detik" tanpa mengecek apakah robot benar-benar belok 90°—jika lantai agak licin atau baterai mulai lemah, robot langsung meleset. Kontrol Closed-Loop (Umpan Balik) terus mengukur kondisi aktual lewat sensor, membandingkannya dengan target (`Setpoint`), lalu menghitung selisih kesalahan: `Error = Setpoint - Aktual`.\n\nAlgoritma umpan balik paling terkenal di industri dan robotika adalah Kontroler PID: (1) P (Proportional) mendorong koreksi sebanding dengan besarnya Error saat ini—semakin melenceng, semakin kuat dibelokkan balik; (2) I (Integral) menjumlahkan sisa error kecil dari waktu ke waktu agar target tercapai akurat tanpa selisih menetap; dan (3) D (Derivative) meredam laju perubahan error agar gerak robot mulus tidak kebablasan bergetar (overshoot/oscillation).',
    exampleTitle: 'Konsep P-I-D pada Robot Line Follower',
    example:
      'Error = posisi_garis_terbaca - posisi_tengah_target\nKoreksi = Kp * Error + Kd * (Error - Error_Sebelumnya)\nKecepatan Kiri  = BaseSpeed + Koreksi\nKecepatan Kanan = BaseSpeed - Koreksi',
    quizzes: [
      makeQuiz(
        'Apa definisi dari `Error` di dalam sistem kontrol umpan balik (Closed-Loop / PID)?',
        [
          'Kerusakan permanen pada kabel mikrokontroler',
          'Selisih antara nilai target yang diinginkan (Setpoint) dengan kondisi aktual yang terbaca sensor',
          'Jumlah baris komentar yang lupa ditulis',
          'Tegangan baterai ketika penuh 100%',
        ],
        1,
        'Benar! Kontroler menggunakan nilai `Error = Setpoint - Sensor` sebagai kompas untuk memutuskan arah dan besar koreksi.',
        [
          'Salah. Dalam teori kontrol, "Error" adalah selisih pelacakan target, bukan kerusakan perangkat keras.',
          '',
          'Salah. Tidak berkaitan dengan komentar kode.',
          'Salah. Tegangan penuh tidak mendefinisikan error pelacakan.',
        ]
      ),
      makeQuiz(
        'Jika nilai penguatan Proportional (`Kp`) pada kontroler PID disetel TERLALU BESAR, gejala apa yang biasanya terlihat pada gerak robot?',
        [
          'Robot bergerak sangat lambat dan tidak pernah mencapai garis',
          'Robot bereaksi terlalu agresif, melewati target bolak-balik dan bergetar (overshoot & osilasi)',
          'Semua sensor otomatis terkalibrasi menjadi sempurna',
          'Motor tidak menerima tegangan sama sekali',
        ],
        1,
        'Tepat! `Kp` terlalu besar membuat koreksi melampaui titik tengah lalu mengoreksi balik terlalu keras secara terus-menerus—komponen `D` bertugas meredam ayunan ini.',
        [
          'Salah. Gerak terlalu lambat justru akibat `Kp` terlalu kecil.',
          '',
          'Salah. Osilasi justru tanda tuning belum stabil.',
          'Salah. Motor justru bekerja ekstra keras bolak-balik.',
        ]
      ),
    ],
  },
  'robot-kinematics': {
    summary:
      'Kinematika robot menjabarkan hubungan matematika antara gerak aktuator (sudut putar setiap sendi lengan atau putaran kedua roda) dengan posisi dan orientasi ujung robot di ruang nyata `(x, y, z, sudut)`.\n\nAda dua arah perhitungan: (1) Forward Kinematics (Kinematika Maju): "Jika sendi bahu 30° dan siku 45°, di koordinat `(x, y)` mana ujung capit berada sekarang?" — ini selalu memiliki satu jawaban pasti memakai trigonometri `cos/sin`;\n\n(2) Inverse Kinematics (Kinematika Terbalik): "Saya ingin capit mengambil gelas di `(x = 25 cm, y = 10 cm)`—berapa derajat sudut yang harus diperintahkan ke tiap motor sendi?" — jauh lebih menantang karena satu posisi target bisa punya lebih dari satu postur siku (atas/bawah) atau mustahil dijangkau bila di luar panjang lengan.',
    exampleTitle: 'Forward Kinematics Lengan 2-Sendi Sederhana (L₁, L₂)',
    example:
      'Dengan sudut sendi pertama θ₁ dan sudut total segmen kedua (θ₁ + θ₂):\nx = L₁·cos(θ₁) + L₂·cos(θ₁ + θ₂)\ny = L₁·sin(θ₁) + L₂·sin(θ₁ + θ₂)',
    quizzes: [
      makeQuiz(
        'Pertanyaan manakah yang termasuk masalah **Inverse Kinematics** (Kinematika Terbalik) pada lengan robot?',
        [
          'Menghitung posisi koordinat `(x, y)` ujung capit jika sudut motor sendi sudah diketahui',
          'Menentukan sudut-sudut motor sendi agar ujung capit bergerak menuju titik koordinat target `(x, y)` tertentu',
          'Menghitung kapasitas baterai dalam mAh',
          'Mengukur warna kubus memakai sensor RGB',
        ],
        1,
        'Benar! Inverse Kinematics bekerja mundur dari posisi target di ruang kerja menuju sudut sendi yang perlu digerakkan.',
        [
          'Salah. Itu adalah Forward Kinematics (dari sudut sendi -> posisi ujung).',
          '',
          'Salah. Itu perhitungan energi daya.',
          'Salah. Itu pemrosesan persepsi warna.',
        ]
      ),
      makeQuiz(
        'Pada robot beroda diferensial (dua roda independen kiri-kanan), bagaimana cara membuat robot berputar di tempat ke kanan?',
        [
          'Kedua roda diputar maju dengan kecepatan sama persis',
          'Roda kiri berputar maju dan roda kanan berputar mundur dengan laju sama besar',
          'Kedua roda dimatikan total',
          'Roda kiri mundur sementara roda kanan lebih cepat mundur',
        ],
        1,
        'Tepat! Kecepatan berlawanan dengan besar sama membuat titik tengah poros tetap diam sementara badan robot berotasi di tempat.',
        [
          'Salah. Itu membuat robot melaju lurus ke depan.',
          '',
          'Salah. Robot hanya diam.',
          'Salah. Robot akan bergerak mundur sambil berbelok.',
        ]
      ),
    ],
  },
  'robot-simulation': {
    summary:
      'Menguji algoritma navigasi atau kontrol tabrakan langsung di robot fisik ratusan kali sangat memakan waktu, menguras baterai, dan berisiko mematahkan gear/rangka jika ada bug. Simulator robotika (seperti Gazebo, Webots, CoppeliaSim, atau Isaac Sim) menciptakan kembaran virtual lengkap dengan fisika gravitasi, gesekan lantai, dan model sensor buatan.\n\nDengan simulasi, Anda dapat menguji ratusan skenario ekstrem otomatis (misal muncul rintangan mendadak dari samping) dalam hitungan menit. Namun ingat kesenjangan bernama **Sim-to-Real Gap**: simulator jarang meniru sempurna selip lantai berdebu, kabel tersangkut, dan delay sensor nyata.\n\nPraktik terbaik: kembangkan & verifikasi logika inti di simulator terlebih dahulu, lalu tambahkan variasi noise acak (domain randomization) sebelum memindahkannya dan melakukan kalibrasi akhir di robot fisik.',
    exampleTitle: 'Alur Sim-to-Real yang Efisien',
    example:
      '1. Buat deskripsi bentuk robot (URDF) -> uji kontrol di Gazebo/Webots\n2. Uji skenario gagal (sensor noisy, lantai agak licin)\n3. Deploy kode sama ke robot asli -> sesuaikan parameter PID/kalibrasi akhir.',
    quizzes: [
      makeQuiz(
        'Apa yang dimaksud dengan istilah *Sim-to-Real Gap* dalam pengembangan robotika?',
        [
          'Jarak kabel USB antara laptop dan robot',
          'Perbedaan perilaku saat algoritma yang mulus di simulator diuji pada robot fisik akibat gesekan, selip, dan noise nyata yang tak sepenuhnya akurat disimulasikan',
          'Nama tipe baterai lithium berkapasitas tinggi',
          'Waktu jeda saat menyalakan monitor komputer',
        ],
        1,
        'Benar! Memahami Sim-to-Real Gap menjaga agar kita tetap menguji kalibrasi dan batas keamanan langsung di perangkat keras nyata.',
        [
          'Salah. Itu hanya panjang kabel fisik.',
          '',
          'Salah. Tidak berkaitan dengan jenis baterai.',
          'Salah. Berkaitan dengan perbedaan fisika dunia maya vs nyata.',
        ]
      ),
      makeQuiz(
        'Keuntungan terbesar menguji kode kontrol baru di simulator sebelum ke robot fisik adalah...',
        [
          'Bug logika fatal yang membuat robot menabrak atau berputar liar dapat ditemukan tanpa merusak komponen fisik maupun menguras baterai',
          'Simulator otomatis mencetak rangka plastik 3D di meja Anda',
          'Kode di simulator tidak membutuhkan algoritma kontrol sama sekali',
          'Robot fisik tidak perlu dirakit sama sekali untuk aplikasi dunia nyata',
        ],
        0,
        'Tepat! Iterasi cepat dan aman di simulasi menghemat biaya perbaikan perangkat keras dan mempercepat debugging logika.',
        [
          '',
          'Salah. Pencetakan fisik dilakukan oleh printer 3D.',
          'Salah. Kode logika kontrol yang sama tetap ditulis dan diuji.',
          'Salah. Robot dunia nyata tetap harus diuji langsung di lapangan.',
        ]
      ),
    ],
  },
  'robot-ros': {
    summary:
      'Saat robot tumbuh memiliki kamera, LiDAR, roda, lengan, dan perencana rute sekaligus, menaruh semua kode dalam satu skrip raksasa menjadi mimpi buruk. ROS 2 (Robot Operating System 2) adalah kerangka middleware standar industri yang memecah otak robot menjadi proses-proses kecil independen bernama **Node** (misal node kamera, node LiDAR, node penggerak roda).\n\nAntar Node berkomunikasi tanpa saling terikat erat melalui tiga mekanisme: (1) **Topic** (Publish/Subscribe asinkron berkesinambungan—misal node LiDAR menerbitkan pesan jarak ke topic `/scan`, sementara node navigasi dan visualisasi berlangganan membacanya); (2) **Service** (Request/Response cepat untuk perintah sesekali seperti `/reset_odom`); dan (3) **Action** (tugas jangka panjang seperti "navigasi ke ruang tamu" lengkap dengan laporan progres dan kemampuan batal).\n\nDengan ROS 2, kode simulasi dan robot nyata memakai kontrak pesan yang persis sama!',
    exampleTitle: 'Arsitektur Node & Topic di ROS 2',
    example:
      '[Node Kamera] --(Publish ke topic /image_raw)--> [Node Deteksi Objek]\n[Node Deteksi] --(Publish ke topic /cmd_vel)--> [Node Driver Roda]\nKeunggulan: Node Kamera bisa diganti model baru tanpa menyentuh kode Driver Roda!',
    quizzes: [
      makeQuiz(
        'Di dalam ROS 2, pola komunikasi apa yang tepat untuk mengalirkan data sensor LiDAR atau perintah kecepatan roda (`/cmd_vel`) secara terus-menerus?',
        ['Topic (Publish / Subscribe)', 'Service satu kali pakai', 'Komentar kode statis', 'Manual tombol restart'],
        0,
        'Benar! Topic dirancang untuk aliran data berkelanjutan satu-ke-banyak secara real-time tanpa saling menunggu.',
        [
          '',
          'Salah. Service cocok untuk permintaan singkat yang butuh balasan langsung, bukan aliran sensor 30 Hz.',
          'Salah. Komentar tidak mengirim pesan antar proses.',
          'Salah. Bukan mekanisme komunikasi ROS 2.',
        ]
      ),
      makeQuiz(
        'Mengapa arsitektur modular berbasis Node di ROS 2 sangat memudahkan tim robotika?',
        [
          'Karena node kamera (Python) dan node penggerak motor (C++) bisa dikembangkan, diganti, atau diulang-jalankan terpisah selama kontrak pesan Topic-nya sama',
          'Karena ROS 2 menghapus seluruh komponen mekanik robot',
          'Karena semua node wajib ditulis di dalam satu file tunggal',
          'Karena ROS 2 menggantikan baterai dengan sinyal Wi-Fi',
        ],
        0,
        'Tepat! Pemisahan Node memungkinkan kolaborasi lintas bahasa pemrograman dan mempermudah isolasi saat satu modul bermasalah.',
        [
          '',
          'Salah. ROS 2 adalah perangkat lunak middleware untuk mengendalikan perangkat keras.',
          'Salah. Justru memecah sistem menjadi banyak node terpisah.',
          'Salah. Tidak berkaitan dengan suplai energi.',
        ]
      ),
    ],
  },
  'robot-autonomy': {
    summary:
      'Agar robot benar-benar otonom bergerak dari ruang A ke ruang B tanpa menabrak kursi yang baru dipindahkan, ia harus menjawab tiga pertanyaan berturut-turut: (1) **"Di mana saya sekarang?" (Localization)**: mengestimasi posisi dari putaran roda (odometry) ditambah pencocokan fitur lingkungan;\n\n(2) **"Seperti apa bentuk ruangannya?" (Mapping / SLAM)**: Simultaneous Localization and Mapping membangun peta rintangan memakai LiDAR atau kamera sambil melacak posisi robot sendiri secara bersamaan; serta (3) **"Rute mana yang harus ditempuh?" (Path Planning)**: Global Planner (seperti A* atau Dijkstra) mencari jalur terpendek di peta, sementara Local Planner menghindari rintangan dinamis seperti manusia yang lewat mendadak.\n\nMengintegrasikan persepsi, SLAM, dan perencanaan gerak inilah puncak transformasi dari robot kendali-remote menjadi robot otonom sejati.',
    exampleTitle: 'Tiga Lapisan Navigasi Robot Otonom',
    example:
      '1. SLAM / Peta: Mengetahui posisi dinding & posisi robot saat ini\n2. Global Planner (A*): Menghitung garis rute utama dari Dapur ke Meja Kerja\n3. Local Planner: Membelokkan roda sementara menghindari kucing yang lewat!',
    quizzes: [
      makeQuiz(
        'Apa arti dan tujuan utama algoritma **SLAM** (Simultaneous Localization and Mapping) pada robot bergerak?',
        [
          'Mengecat dinding ruangan dengan warna seragam',
          'Membangun peta lingkungan yang belum dikenal SEKALIGUS melacak posisi robot itu sendiri di dalam peta tersebut secara bersamaan',
          'Menyalakan sirine bahaya secara acak',
          'Mematikan seluruh sensor kamera agar hemat daya',
        ],
        1,
        'Benar! Robot membutuhkan peta untuk tahu posisinya, dan butuh posisi akurat untuk menyusun peta—SLAM memecahkan kedua masalah itu bersamaan.',
        [
          'Salah. SLAM adalah algoritma persepsi dan pemetaan digital.',
          '',
          'Salah. Tidak berhubungan dengan audio.',
          'Salah. SLAM justru sangat mengandalkan data sensor seperti LiDAR atau kamera.',
        ]
      ),
      makeQuiz(
        'Mengapa robot otonom memisahkan *Global Planner* dan *Local Planner* saat bernavigasi?',
        [
          'Global Planner menghitung rute keseluruhan berdasarkan peta, sedangkan Local Planner bereaksi cepat menghindari rintangan dinamis mendadak di sekitar robot',
          'Global Planner hanya bekerja di luar negeri, sedangkan Local Planner hanya di rumah',
          'Karena robot tidak boleh bergerak lurus lebih dari 10 cm',
          'Supaya peta ruangan dihapus setiap detik',
        ],
        0,
        'Tepat! Kombinasi perencana rute jauh dan penghindar tabrakan jarak dekat menjaga robot sampai ke tujuan secara aman dan adaptif.',
        [
          '',
          'Salah. "Global" dan "Local" merujuk pada cakupan peta keseluruhan vs area sekitar robot saat itu.',
          'Salah. Keduanya bekerja sama di jarak berapa pun.',
          'Salah. Peta tetap dipertahankan dan diperbarui seperlunya.',
        ]
      ),
    ],
  },
  'robot-project': {
    summary:
      'Proyek robot terintegrasi menguji seluruh siklus rekayasa dari konsep hingga demonstrasi nyata (misalnya robot pengikut garis PID atau robot penghindar rintangan otonom dengan telemetri). Mulai dengan mendefinisikan spesifikasi terukur: ukuran maksimal, kecepatan target, jenis medan lantai, dan estimasi durasi baterai.\n\nLakukan integrasi bertahap: uji rangka & motor dulu dengan kabel daya terbatas -> verifikasi pembacaan seluruh sensor -> jalankan logika kontrol sederhana di arena uji -> baru lakukan tuning PID dan skenario tepi (rintangan di sudut sempit atau garis putus-putus).\n\nAkhiri proyek dengan laporan dokumentasi ringkas: arsitektur sistem, daftar pin & skematik daya, cara kalibrasi, serta catatan keterbatasan yang jujur sebagai modal peningkatan generasi berikutnya.',
    exampleTitle: 'Template Checklist Uji Lapangan Robot Proyek Akhir',
    example:
      '- Cek baterai >= tegangan minimal aman sebelum uji jalan\n- Cek semua roda bebas gesekan & tidak ada kabel terseret menyentuh roda\n- Uji sakelar darurat (E-Stop) berfungsi seketika\n- Catat hasil 5 kali percobaan & perbaiki kelemahan paling konsisten.',
    quizzes: [
      makeQuiz(
        'Jika dalam 5 kali uji jalan sebuah robot selalu gagal pada kondisi yang sama (misal berbelok di tikungan tajam), langkah rekayasa terbaik adalah...',
        [
          'Langsung mengganti bahasa pemrograman tanpa memeriksa penyebabnya',
          'Mengisolasi penyebabnya melalui log telemetri sensor & posisi roda di tikungan tersebut, lalu menyempurnakan logika/tuning',
          'Menutupi lintasan tikungan agar robot tidak melewatinya saat demo',
          'Menyalahkan warna lantai tanpa mengecek kalibrasi sensor',
        ],
        1,
        'Benar! Pengujian terukur berbasis data telemetri menunjukkan persis apakah sensor kehilangan garis, kecepatan terlalu tinggi, atau selip mekanik.',
        [
          'Salah. Mengganti bahasa tidak memperbaiki kesalahan logika atau mekanik.',
          '',
          'Salah. Masalah nyata harus diselesaikan, bukan disembunyikan.',
          'Salah. Kalibrasi adalah tugas sistem robot untuk beradaptasi pada lingkungannya.',
        ]
      ),
      makeQuiz(
        'Mengapa mencatat daftar koneksi pin (pinout) dan keterbatasan proyek wajib menjadi bagian akhir dokumentasi robot?',
        [
          'Agar beberapa bulan kemudian Anda atau anggota tim lain dapat memperbaiki, mengulang kalibrasi, atau mengembangkan proyek tanpa membongkar ulang seluruh rangka',
          'Karena kode tidak bisa dicompile tanpa file Word',
          'Agar baterai bertahan lebih lama 10 tahun',
          'Karena mikrokontroler membaca dokumen PDF saat menyala',
        ],
        0,
        'Tepat! Dokumentasi arsitektur adalah ciri engineer profesional yang membuat karya dapat dipelihara dan dikembangkan berkelanjutan.',
        [
          '',
          'Salah. Compiler hanya membaca kode sumber, tetapi manusia membutuhkan dokumentasi.',
          'Salah. Umur baterai bergantung pada siklus pengisian dan kimia sel.',
          'Salah. Mikrokontroler menjalankan kode firmware biner.',
        ]
      ),
    ],
  },
};
