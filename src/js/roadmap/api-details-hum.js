/**
 * Konten Ringkasan Inti (detail, spesifik, dijelaskan menyeluruh), Contoh Nyata,
 * dan Soal Latihan spesifik untuk roadmap Bahasa, Desain, Bisnis, Keuangan, Filsafat, & Sejarah.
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

export const API_HUM_TOPIC_DETAILS = {
  // ============================================================================
  // ENGLISH LANGUAGE (12 topik)
  // ============================================================================
  'english-levels': {
    summary:
      'CEFR (Common European Framework of Reference for Languages) adalah standar internasional untuk memetakan kemampuan bahasa menjadi enam tingkat: A1–A2 (Basic User / Pemula), B1–B2 (Independent User / Menengah-Mandiri), dan C1–C2 (Proficient User / Mahir). Sistem ini mengukur apa yang benar-benar bisa Anda lakukan (Can-Do Statements) dalam menyimak, membaca, berbicara, dan menulis—bukan sekadar berapa banyak rumus tata bahasa yang dihafalkan.\n\nPada level A1–A2, pembelajar memahami frasa harian, memperkenalkan diri, dan berkomunikasi soal rutinitas sederhana. Memasuki B1–B2, Anda mampu menyampaikan opini, menjelaskan alasan, memahami ide pokok teks kompleks atau diskusi teknis, serta berinteraksi cukup spontan dengan penutur asli.\n\nMengenali level awal secara jujur lewat tes penempatan mencegah frustrasi karena materi terlalu sulit (misalnya langsung membaca jurnal C1 saat kosakata masih A2) sekaligus membantu menetapkan target realistis, misalnya naik satu sub-level dalam 3–6 bulan.',
    exampleTitle: 'Contoh Pemetaan Can-Do CEFR (A1 → C1)',
    example:
      'A1: "My name is Rina. I live in Bandung and work as a student."\nB1: "I prefer working in the morning because my focus is sharper before noon."\nC1: "While remote collaboration boosts flexibility, teams must deliberately design asynchronous rituals to prevent alignment drift."',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama kerangka CEFR dalam belajar bahasa Inggris?',
        [
          'Mengukur kemampuan berdasarkan jumlah buku kamus yang dimiliki',
          'Memetakan keterampilan nyata dari A1 hingga C2 sehingga target belajar lebih terukur',
          'Mengganti seluruh aturan pelafalan dengan ejaan fonetik baru',
          'Membatasi pelajar agar tidak boleh membaca teks berbahasa Inggris sebelum lulus kuliah',
        ],
        1,
        'Benar! CEFR membagi kemahiran menjadi A1–C2 berdasarkan tugas komunikasi nyata yang dapat dilakukan pembelajar.',
        [
          'Kurang tepat. CEFR menilai keterampilan praktis, bukan jumlah koleksi buku.',
          '',
          'Kurang tepat. CEFR adalah kerangka evaluasi kompetensi, bukan reformasi ejaan.',
          'Kurang tepat. Justru CEFR membantu memilih bacaan sesuai level (graded input).',
        ]
      ),
      makeQuiz(
        'Jika seseorang mampu berdiskusi cukup lancar, menjelaskan pro-kontra sebuah isu, dan memahami berita umum, berada di rentang CEFR manakah ia?',
        [
          'Pre-A1',
          'A1 Dasar',
          'B1–B2 (Independent User)',
          'Belum terklasifikasi dalam CEFR',
        ],
        2,
        'Tepat! Kemampuan berargumen, memberi alasan, dan berinteraksi mandiri merupakan ciri utama level B1 hingga B2.',
        [
          'Salah. Pre-A1 baru mengenal kata tunggal dan ungkapan sangat dasar.',
          'Salah. A1 hanya mencakup perkenalan singkat dan kalimat rutin sederhana.',
          '',
          'Salah. Deskripsi tersebut sesuai dengan deskriptor resmi CEFR Independent User.',
        ]
      ),
    ],
  },
  'english-vocabulary': {
    summary:
      'Menguasai sekitar 1.000–2.000 kata paling sering dipakai (high-frequency words) sudah mencakup lebih dari 80% percakapan harian bahasa Inggris. Karena itu, pemula jauh lebih efektif memprioritaskan kata kerja, kata benda, dan konektor sehari-hari ketimbang menghafal istilah langka secara acak dari daftar alfabet.\n\nTeknik paling kuat untuk menyimpan kosakata ke memori jangka panjang adalah mempelajari kata dalam konteks kolokasi (pasangan kata alami seperti "make a decision" bukan "do a decision", atau "heavy rain" bukan "strong rain") serta menggunakan Spaced Repetition System (SRS) agar kata diulas tepat sebelum terlupakan.\n\nSelain mengenali arti pasif saat membaca (receptive vocabulary), latih kosakata aktif (productive vocabulary) dengan menulis 2–3 kalimat pribadi memakai kata baru tersebut dan mengucapkannya lantang.',
    exampleTitle: 'Contoh Kolokasi Alami vs Terjemahan Kaku',
    example:
      'Kurang alami : "do a mistake" / "big rain"\nAlami (Collocation): "make a mistake" / "heavy rain"\n\nLatihan 1 kata = 3 konteks:\n- take a break (istirahat sejenak)\n- take notes (mencatat)\n- take responsibility (bertanggung jawab)',
    quizzes: [
      makeQuiz(
        'Mengapa mempelajari kosakata dalam bentuk kolokasi (pasangan kata alami) lebih efektif daripada menghafal kata tunggal?',
        [
          'Karena kamus hanya mencetak kata dalam bentuk kolokasi',
          'Karena otak mengingat pola frasa siap pakai sehingga kalimat terdengar alami dan lebih cepat keluar saat berbicara',
          'Karena kata tunggal tidak memiliki arti di bahasa Inggris',
          'Karena kolokasi menghapus kebutuhan belajar pelafalan',
        ],
        1,
        'Benar! Kolokasi seperti "make a decision" atau "catch a cold" langsung siap dipakai tanpa harus menerjemahkan kata per kata di kepala.',
        [
          'Salah. Kamus tetap mencantumkan entri per kata sekaligus contoh kolokasinya.',
          '',
          'Salah. Kata tunggal tetap punya makna dasar, namun maknanya sering bergeser tergantung pasangannya.',
          'Salah. Pelafalan tetap perlu dilatih bersamaan dengan kolokasi.',
        ]
      ),
      makeQuiz(
        'Manakah pasangan kolokasi yang paling alami dalam bahasa Inggris standar?',
        [
          'make homework',
          'do a decision',
          'heavy rain',
          'say a lie',
        ],
        2,
        'Tepat! Penutur bahasa Inggris menggunakan "heavy rain" (bukan big/strong rain), "do homework", "make a decision", dan "tell a lie".',
        [
          'Kurang tepat. Pasangan alaminya adalah "do homework".',
          'Kurang tepat. Pasangan alaminya adalah "make a decision".',
          '',
          'Kurang tepat. Pasangan alaminya adalah "tell a lie".',
        ]
      ),
    ],
  },
  'english-grammar': {
    summary:
      'Tata bahasa dasar (grammar fundamentals) berfungsi sebagai rangka kalimat agar lawan bicara langsung menangkap siapa melakukan apa dan kapan peristiwa terjadi. Di tahap awal, fokus utama meliputi struktur kalimat SVO (Subject–Verb–Object), penggunaan kata sandang (`a`, `an`, `the`), kata ganti (`I/me/my`), preposisi waktu dan tempat (`in`, `on`, `at`), serta kesesuaian subjek-verba (subject-verb agreement seperti "She works" vs "They work").\n\nDari sisi waktu (tenses), kuasai tiga poros utama terlebih dahulu: Simple Present untuk fakta/kebiasaan, Simple Past untuk kejadian selesai di masa lalu, dan Future (`will` / `going to`) untuk rencana/prediksi, ditambah Present Continuous untuk aksi yang sedang berlangsung sekarang.\n\nHindari menghafal 16 tenses sekaligus tanpa konteks; jauh lebih cepat mahir jika setiap pola langsung dipakai menceritakan aktivitas harian Anda sendiri dalam paragraf pendek.',
    exampleTitle: 'Matriks Preposisi Waktu/Tempat & 3 Tenses Inti',
    example:
      'Preposisi in / on / at:\n- IN (luas/bulan/tahun): in 2026, in July, in Jakarta\n- ON (hari/tanggal/permukaan): on Monday, on May 5th, on the table\n- AT (jam/titik spesifik): at 08:30, at the station\n\n3 Tenses Inti:\n- Kebiasaan: "She drinks coffee every morning."\n- Lampau   : "She drank tea yesterday."\n- Rencana  : "She is going to try matcha tomorrow."',
    quizzes: [
      makeQuiz(
        'Kalimat manakah yang menerapkan Subject-Verb Agreement dan preposisi waktu secara benar?',
        [
          'She go to campus in Monday.',
          'He works at the office on Wednesdays.',
          'They goes to school at July.',
          'We was arriving on 09:00 AM.',
        ],
        1,
        'Benar! Subjek tunggal "He" berpasangan dengan verba berakhiran -s ("works") dan hari "Wednesdays" memakai preposisi "on".',
        [
          'Salah. "She" membutuhkan "goes" dan hari memakai "on Monday".',
          '',
          'Salah. Subjek jamak "They" memakai "go" tanpa -s dan bulan memakai "in July".',
          'Salah. Subjek "We" memakai "were", serta jam spesifik memakai "at 09:00 AM".',
        ]
      ),
      makeQuiz(
        'Kapan kita menggunakan Simple Present Tense dibanding Present Continuous?',
        [
          'Simple Present untuk kejadian yang sedang berlangsung tepat detik ini, Continuous untuk fakta ilmiah',
          'Simple Present untuk kebiasaan rutin dan fakta umum, sedangkan Continuous untuk aksi yang sedang berlangsung sementara saat ini',
          'Keduanya hanya boleh dipakai untuk masa depan',
          'Simple Present tidak boleh memakai kata keterangan frekuensi seperti "always"',
        ],
        1,
        'Tepat! Contoh: "I work as a designer" (rutin/fakta) vs "I am designing a logo right now" (sedang berlangsung sekarang).',
        [
          'Terbalik. Kebiasaan dan fakta memakai Simple Present; aksi detik ini memakai Present Continuous.',
          '',
          'Salah. Keduanya terutama merujuk kondisi masa kini atau kebiasaan.',
          'Salah. Kata seperti "always", "usually", dan "often" justru penanda khas Simple Present.',
        ]
      ),
    ],
  },
  'english-pronunciation': {
    summary:
      'Berbeda dengan bahasa Indonesia yang ejaannya konsisten (satu huruf hampir selalu satu bunyi), bahasa Inggris memiliki hubungan ejaan dan bunyi yang tidak seragam—misalnya huruf "ough" berbunyi berbeda pada "though", "through", dan "tough". Karena itu, mengenal simbol dasar IPA (International Phonetic Alphabet) membantu Anda membaca kamus dengan tepat.\n\nEmpat elemen pelafalan yang paling menentukan apakah ucapan Anda mudah dipahami adalah: pembedaan vokal panjang vs pendek ("ship" /ʃɪp/ vs "sheep" /ʃiːp/), bunyi konsonan yang jarang ada di bahasa Indonesia seperti `/θ/` ("think") dan `/ð/` ("this"), tekanan suku kata (word stress, misalnya *PRE-sent* sebagai kata benda vs *pre-SENT* sebagai kata kerja), serta bunyi schwa `/ə/` pada suku kata tak bertekanan.\n\nLatihan paling praktis adalah teknik shadowing: dengarkan audio 1 kalimat pendek penutur asli lalu tirukan seketika mengikuti irama dan intonasinya.',
    exampleTitle: 'Kontras Pasangan Minimal & Word Stress',
    example:
      'Minimal Pairs (vokal pendek vs panjang):\n- ship (/ɪ/) vs sheep (/iː/)\n- live (/ɪ/) vs leave (/iː/)\n- full (/ʊ/) vs fool (/uː/)\n\nWord Stress mengubah kelas kata:\n- RE-cord (kata benda: rekaman)\n- re-CORD (kata kerja: merekam)',
    quizzes: [
      makeQuiz(
        'Mengapa salah menempatkan tekanan suku kata (word stress) bisa membuat pendengar bingung walau seluruh hurufnya sudah diucapkan?',
        [
          'Karena bahasa Inggris tidak memiliki huruf konsonan',
          'Karena ritme pemahaman pendengar bergantung pada suku kata yang ditekan, bahkan bisa mengubah makna kata benda menjadi kata kerja',
          'Karena word stress hanya berlaku saat berbisik',
          'Karena semua kata bahasa Inggris selalu ditekan di suku kata terakhir',
        ],
        1,
        'Benar! Bahasa Inggris bersifat stress-timed; perubahan tekanan seperti PRE-sent vs pre-SENT membedakan makna dan ritme kata.',
        [
          'Salah. Bahasa Inggris memiliki banyak konsonan maupun kluster konsonan.',
          '',
          'Salah. Tekanan kata berlaku pada semua tuturan normal.',
          'Salah. Posisi tekanan berbeda-beda tergantung kata dan kelas katanya.',
        ]
      ),
      makeQuiz(
        'Apa perbedaan utama pelafalan pasangan kata "ship" dan "sheep"?',
        [
          'Konsonan awal pada keduanya berbeda',
          'Vokal pada "ship" (/ɪ/) pendek dan rileks, sedangkan pada "sheep" (/iː/) lebih panjang dan bibir sedikit melebar',
          '"Sheep" tidak memiliki bunyi /p/ di akhir',
          'Keduanya dilafalkan persis sama dalam semua aksen',
        ],
        1,
        'Tepat! Membedakan vokal pendek /ɪ/ dan vokal panjang /iː/ mencegah salah paham dalam percakapan nyata.',
        [
          'Salah. Keduanya diawali bunyi /ʃ/ yang sama.',
          '',
          'Salah. Keduanya diakhiri bunyi /p/.',
          'Salah. Dalam bahasa Inggris standar keduanya kontras jelas.',
        ]
      ),
    ],
  },
  'english-listening': {
    summary:
      'Banyak pelajar mampu membaca teks bahasa Inggris dengan baik namun kesulitan saat mendengarkan percakapan asli karena fitur connected speech: penutur asli sering menyambungkan akhir satu kata ke awal kata berikutnya ("pick it up" terdengar seperti "pi-ki-dup"), melemahkan kata bantu ("want to" menjadi "wanna"), atau menghilangkan bunyi tertentu.\n\nStrategi menyimak efektif memadukan dua proses: top-down (menangkap ide besar, konteks pembicara, dan kata kunci utama terlebih dahulu) dan bottom-up (memperhatikan detail angka, nama, kata sambung kontras seperti "however" atau "although", serta transisi ide).\n\nUntuk melatih telinga dengan cepat, gunakan audio berlevel sesuai (comprehensible input): dengarkan sekali tanpa teks untuk menebak ide pokok, dengarkan kedua kali sambil membaca transkrip guna menemukan bagian yang terlewat, lalu ulangi tanpa teks.',
    exampleTitle: 'Rutinitas Listening 3 Tahap (10 Menit)',
    example:
      'Audio 1–2 menit (misal podcast/berita singkat):\n1. Putar ke-1 (tanpa subtitle): Catat 3 kata kunci & topik utama.\n2. Putar ke-2 (buka transkrip): Tandai frasa yang terhubung (linking) atau kosakata baru.\n3. Putar ke-3 (tutup transkrip): Pastikan telinga langsung menangkap kalimat utuh.',
    quizzes: [
      makeQuiz(
        'Apa penyebab umum kalimat sederhana yang mudah dibaca sering terdengar kabur saat diucapkan penutur asli?',
        [
          'Penutur asli selalu berbicara dengan volume sangat pelan',
          'Adanya connected speech (penyambungan dan pelemahan bunyi antar kata dalam tuturan cepat)',
          'Bahasa Inggris lisan tidak memakai kata kerja',
          'Semua rekaman podcast menghapus huruf vokal',
        ],
        1,
        'Benar! Connected speech membuat batas antar kata melebur, misalnya "a lot of" atau "going to", sehingga perlu dibiasakan dengan transkrip.',
        [
          'Salah. Masalah utamanya adalah pola ritme dan penyambungan kata, bukan volume.',
          '',
          'Salah. Kata kerja tetap dipakai, sering kali dalam bentuk singkatan (contraction) seperti "I\'ve" atau "she\'d".',
          'Salah. Vokal tidak dihapus total, melainkan sebagian melemah menjadi bunyi schwa /ə/.',
        ]
      ),
      makeQuiz(
        'Mengapa mendengarkan sekali tanpa subtitle lalu mengecek transkrip jauh lebih efektif daripada langsung menyalakan subtitle sejak awal?',
        [
          'Karena melatih telinga memproses bunyi mandiri terlebih dahulu sebelum otak mengandalkan kebiasaan membaca',
          'Karena subtitle selalu salah 100%',
          'Karena mata tidak bisa bekerja bersamaan dengan telinga',
          'Karena transkrip hanya boleh dibaca oleh penutur C2',
        ],
        0,
        'Tepat! Menyalakan teks sejak detik pertama membuat otak otomatis membaca, bukan menyimak bunyi.',
        [
          '',
          'Salah. Transkrip resmi umumnya akurat dan berguna sebagai umpan balik pada putaran kedua.',
          'Salah. Bukan soal tidak bisa, melainkan teks mendominasi fokus sehingga latihan telinga berkurang.',
          'Salah. Transkrip bermanfaat di semua level dari A1 hingga C2.',
        ]
      ),
    ],
  },
  'english-speaking': {
    summary:
      'Kelancaran berbicara (fluency) berbeda dengan kesempurnaan tanpa kesalahan (accuracy). Banyak pelajar terdiam lama di tengah percakapan karena takut tata bahasanya salah. Pada tahap B1–B2, target utama adalah menyampaikan gagasan secara jelas tanpa jeda panjang yang memutus komunikasi.\n\nSalah satu teknik terbaik saat kekurangan kata adalah circumlocution (menjelaskan fungsi atau ciri benda dengan kata sederhana, misalnya menyebut "the tool you use to open a bottle" saat lupa kata "corkscrew") serta memakai filler alami ("Well, let me think...", "What I mean is...") agar alur bicara tetap mengalir.\n\nAnda juga dapat berlatih metode 4-3-2 secara mandiri: ceritakan satu topik sama dalam 4 menit, ulangi lebih ringkas dalam 3 menit, lalu padatkan dalam 2 menit. Pengulangan cepat melatih otot bicara dan kelancaran mengambil kosakata.',
    exampleTitle: 'Strategi Komunikasi Saat Lupa Kosakata',
    example:
      'Situasi: Lupa kata "receipt" (struk belanja)\n- Jangan berhenti total.\n- Gunakan deskripsi fungsional: "Sorry, could I get the small paper that shows what I paid for?"\n\nFiller alami untuk berpikir:\n"That\'s an interesting question. Let me put it this way..."',
    quizzes: [
      makeQuiz(
        'Apa yang dimaksud dengan teknik "circumlocution" dalam keterampilan berbicara?',
        [
          'Menghafal naskah pidato panjang kata demi kata',
          'Menjelaskan suatu kata yang terlupa dengan mendeskripsikan ciri atau fungsinya memakai kosakata sederhana',
          'Berbicara sangat cepat agar lawan bicara tidak sadar ada kesalahan',
          'Beralih penuh ke bahasa ibu di setiap kalimat',
        ],
        1,
        'Benar! Circumlocution menjaga percakapan tetap berjalan meski Anda lupa satu istilah spesifik.',
        [
          'Salah. Menghafal naskah tidak membantu saat menghadapi pertanyaan spontan.',
          '',
          'Salah. Kecepatan tinggi tanpa kejelasan justru menyulitkan pemahaman.',
          'Salah. Tujuan latihan speaking adalah tetap berkomunikasi dalam bahasa target.',
        ]
      ),
      makeQuiz(
        'Bagaimana cara paling seimbang melatih fluency dan accuracy saat berlatih speaking?',
        [
          'Berhenti setiap 2 kata untuk mengecek kamus tata bahasa',
          'Mengalokasikan sesi bicara mengalir tanpa interupsi (fluency) serta sesi terpisah merekam dan memperbaiki kesalahan berulang (accuracy)',
          'Hanya berbicara jika yakin 100% tidak ada kesalahan sama sekali',
          'Menghindari diskusi dan hanya membaca diam-diam',
        ],
        1,
        'Tepat! Memisahkan fokus kelancaran dan koreksi diri membuat pembelajar berani berbicara sekaligus terus memperbaiki kualitas kalimat.',
        [
          'Kurang tepat. Mengoreksi diri tiap dua kata merusak ritme komunikasi.',
          '',
          'Kurang tepat. Menunggu sempurna sebelum berbicara membuat kemajuan sangat lambat.',
          'Kurang tepat. Membaca diam tidak melatih produksi suara dan kecepatan menyusun kalimat.',
        ]
      ),
    ],
  },
  'english-reading': {
    summary:
      'Membaca efektif bukan berarti menerjemahkan setiap kata asing ke kamus, karena kebiasaan itu memutus alur pemahaman paragraf. Gunakan dua teknik membaca cepat sesuai tujuan: skimming (membaca judul, subjudul, dan kalimat pertama tiap paragraf untuk menangkap ide pokok keseluruhan) dan scanning (menyapu cepat teks untuk menemukan informasi spesifik seperti tanggal, angka, atau nama).\n\nUntuk membaca mendalam (intensive reading), biasakan menebak arti kata baru lewat konteks kalimat di sekitarnya (context clues)—perhatikan apakah kalimat memberi definisi, contoh ("such as..."), atau pertentangan ("unlike..., ...").\n\nBangun juga kebiasaan extensive reading dengan membaca artikel, cerita bertingkat (graded readers), atau blog topik hobi Anda agar pengenalan pola kalimat terjadi secara otomatis.',
    exampleTitle: 'Membedakan Skimming, Scanning & Context Clues',
    example:
      '- Skimming: Baca paragraf pembuka + kalimat pertama tiap paragraf untuk tahu apakah artikel membahas manfaat atau risiko AI.\n- Scanning: Cari langsung angka "2024" atau kata "budget" di laporan panjang.\n- Context Clue: "Unlike his frugal brother, Andi spent money recklessly." -> dari kata "unlike", "frugal" berarti hemat.',
    quizzes: [
      makeQuiz(
        'Teknik membaca manakah yang tepat digunakan jika Anda hanya perlu menemukan jam keberangkatan kereta pada halaman jadwal panjang?',
        [
          'Scanning',
          'Membaca nyaring dari baris pertama hingga terakhir',
          'Menerjemahkan setiap kata sambung ke kamus',
          'Menghafal daftar isi tanpa melihat angka',
        ],
        0,
        'Benar! Scanning berfokus menyapu teks secara cepat untuk menangkap detail spesifik seperti waktu, nama, atau angka.',
        [
          '',
          'Kurang tepat. Membaca penuh membuang waktu jika hanya butuh satu detail spesifik.',
          'Kurang tepat. Kata sambung tidak memberi informasi jam keberangkatan.',
          'Kurang tepat. Daftar isi tidak memuat detail baris jadwal.',
        ]
      ),
      makeQuiz(
        'Pada kalimat "The device is obsolete, meaning nobody manufactures or uses this old model anymore", bagaimana Anda mengetahui arti "obsolete"?',
        [
          'Dengan menebak secara acak tanpa membaca klausa berikutnya',
          'Melalui context clue berupa penjelasan langsung setelah kata "meaning"',
          'Karena kata "obsolete" berasal dari angka Romawi',
          'Dengan menghapus kata tersebut dari kalimat',
        ],
        1,
        'Tepat! Frasa penjelas "meaning nobody manufactures or uses this old model anymore" langsung mendefinisikan bahwa "obsolete" berarti usang.',
        [
          'Salah. Bagian kedua kalimat jelas-jelas memberi petunjuk makna.',
          '',
          'Salah. "Obsolete" diserap dari bahasa Latin *obsoletus*, bukan angka Romawi.',
          'Salah. Menghapus kata inti membuat makna kalimat hilang.',
        ]
      ),
    ],
  },
  'english-writing': {
    summary:
      'Tulisan bahasa Inggris yang baik dinilai dari kejelasan alur gagasannya, bukan panjang atau rumitnya kosakata. Setiap paragraf yang kuat umumnya mengikuti pola satu ide pokok: Topic Sentence (kalimat utama yang menyatakan inti paragraf), Supporting Details (alasan, data, atau contoh nyata), dan Concluding/Transition Sentence.\n\nGunakan kata penghubung (cohesive devices) secara akurat untuk memandu pembaca: penambahan ide (`furthermore`, `in addition`), sebab-akibat (`therefore`, `as a result`), dan pertentangan (`however`, `on the other hand`).\n\nBiasakan selalu melakukan revisi terpisah setelah menulis draf pertama: periksa apakah kalimat bertele-tele bisa dipotong, pastikan tenses konsisten, dan cek kesesuaian nada (formal untuk email kerja/esai vs santai untuk catatan pribadi).',
    exampleTitle: 'Anatomi Paragraf Jelas + Kohesi Kalimat',
    example:
      '[Topic] Daily reading builds stronger writing skills.\n[Support] When learners read varied articles regularly, they naturally absorb sentence rhythm and accurate word pairings.\n[Example] For instance, noticing how journalists open reports helps writers craft clearer introductions.\n[Result] Therefore, dedicating 15 minutes a day to reading pays off directly in written clarity.',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama "Topic Sentence" pada awal sebuah paragraf bahasa Inggris?',
        [
          'Menutup seluruh artikel dengan daftar pustaka',
          'Menyatakan gagasan utama paragraf sehingga pembaca langsung tahu arah pembahasan di kalimat berikutnya',
          'Menampilkan semua kutipan tokoh tanpa penjelasan',
          'Mengganti seluruh tanda baca titik menjadi koma',
        ],
        1,
        'Benar! Topic sentence berfungsi sebagai jangkar paragraf agar kalimat pendukung tetap fokus pada satu topik.',
        [
          'Salah. Daftar pustaka berada di akhir karya tulis, bukan pembuka paragraf.',
          '',
          'Salah. Kutipan berfungsi sebagai bukti pendukung setelah gagasan diperkenalkan.',
          'Salah. Mengganti titik menjadi koma justru memicu kesalahan run-on sentence (comma splice).',
        ]
      ),
      makeQuiz(
        'Konektor manakah yang tepat untuk menghubungkan dua kalimat yang saling bertolak belakang maknanya?',
        [
          'Therefore',
          'In addition',
          'However',
          'For example',
        ],
        2,
        'Tepat! "However" menandakan kontras atau pengecualian dibanding pernyataan sebelumnya.',
        [
          'Salah. "Therefore" menyatakan kesimpulan atau akibat.',
          'Salah. "In addition" menambahkan gagasan yang searah.',
          '',
          'Salah. "For example" memperkenalkan ilustrasi atau contoh.',
        ]
      ),
    ],
  },
  'english-advanced-grammar': {
    summary:
      'Pada level menengah atas hingga mahir (B2–C1), tata bahasa tidak lagi sekadar benar atau salah, melainkan alat untuk mengungkapkan nuansa makna yang presisi. Anda mempelajari empat bentuk Conditional Sentences (Zero untuk fakta mutlak, First untuk peluang nyata masa depan, Second untuk pengandaian saat ini, Third untuk penyesalan/pengandaian masa lalu).\n\nSelain itu, Passive Voice ("The report was reviewed yesterday") membantu mengalihkan fokus pada objek atau proses ketika pelaku tidak penting atau bersifat formal. Sementara Relative Clauses (`who`, `which`, `that`, `whose`) menggabungkan informasi detail secara ringkas tanpa memecah tulisan menjadi banyak kalimat pendek.\n\nModal verbs of deduction (`must have`, `might have`, `can\'t have`) sertaReported Speech juga krusial untuk mengekspresikan tingkat keyakinan dan merangkum pernyataan pihak lain secara akademis maupun profesional.',
    exampleTitle: 'Perbandingan Conditional 2 vs 3 & Passive Voice',
    example:
      '- Second Conditional (pengandaian kini):\n  "If I had more time today, I would review the draft."\n- Third Conditional (pengandaian masa lalu):\n  "If we had tested the server earlier, the outage would not have happened."\n- Passive (fokus proses): "All submissions are evaluated anonymously."',
    quizzes: [
      makeQuiz(
        'Kalimat manakah yang tepat untuk menyatakan pengandaian tentang kejadian masa lalu yang sudah terlanjur terjadi?',
        [
          'If she studied harder now, she passes the test.',
          'If she had left earlier yesterday, she would not have missed the train.',
          'If it rains tomorrow, we will cancel the picnic.',
          'If water reaches 100°C, it boils.',
        ],
        1,
        'Benar! Third Conditional memakai pola "If + had + V3, ... would have + V3" untuk mengandaikan situasi lampau yang berbeda.',
        [
          'Salah. Bentuk campuran ini tidak tepat secara tata bahasa untuk kejadian lampau.',
          '',
          'Salah. Ini First Conditional untuk kemungkinan nyata di masa depan.',
          'Salah. Ini Zero Conditional untuk fakta ilmiah umum.',
        ]
      ),
      makeQuiz(
        'Kapan penggunaan Passive Voice lebih disarankan daripada kalimat aktif?',
        [
          'Saat pelaku aksi tidak diketahui, tidak relevan, atau fokus kalimat sengaja diletakkan pada hasil/prosesnya',
          'Setiap kali ingin membuat kalimat sesingkat mungkin dalam obrolan santai',
          'Hanya saat kalimat tidak memiliki objek sama sekali',
          'Untuk menghindari penggunaan kata kerja bantu "to be"',
        ],
        0,
        'Tepat! Contohnya dalam laporan ilmiah atau berita: "The bridge was repaired in three weeks" menonjolkan jembatan yang diperbaiki.',
        [
          '',
          'Salah. Dalam obrolan santai kalimat aktif umumnya lebih ringkas dan langsung.',
          'Salah. Kata kerja tanpa objek (intransitive verb seperti "sleep") justru tidak bisa dipasifkan.',
          'Salah. Passive voice justru wajib memakai kata kerja bantu "to be" + Past Participle (V3).',
        ]
      ),
    ],
  },
  'english-critical-reading': {
    summary:
      'Membaca kritis (critical reading) melampaui sekadar mengerti arti harfiah kalimat. Anda mengevaluasi bagaimana penulis membangun klaim, bukti apa yang mendukungnya, asumsi tersembunyi apa yang dipakai, serta apakah ada ketimpangan data atau bias framing.\n\nSalah satu langkah pertama adalah membedakan pernyataan fakta yang dapat diverifikasi ("Sales rose 12% in Q2") dari opini atau penilaian bernada subjektif ("Sales achieved an extraordinary triumph"). Perhatikan juga kata-kata penentu sikap (tone & hedging) seperti "allegedly", "undeniably", "suggests", atau "proves".\n\nDalam artikel opini, jurnal, maupun berita, bandingkan dua sumber dengan sudut pandang berbeda untuk melihat data mana yang ditekankan dan data mana yang dihilangkan sebelum Anda menarik kesimpulan sendiri.',
    exampleTitle: 'Checklist Audit Klaim Saat Membaca Artikel',
    example:
      '1. Klaim utama: Apa kesimpulan yang ingin ditanamkan penulis?\n2. Jenis bukti: Data survei/studi teruji atau hanya anekdot tunggal?\n3. Pilihan kata (Tone): Netral ("reported a decline") atau emosional ("suffered a catastrophic collapse")?\n4. Pihak yang absen: Sudut pandang siapa yang belum terdengar di artikel?',
    quizzes: [
      makeQuiz(
        'Manakah pernyataan yang termasuk opini/klaim evaluatif, bukan fakta terverifikasi langsung?',
        [
          'The report was published on March 14, 2025.',
          'Roughly 64% of respondents completed the online form.',
          'This new policy is clearly the finest reform in a generation.',
          'The conference took place in Singapore.',
        ],
        2,
        'Benar! Kata "clearly" dan "finest" adalah penilaian nilai subjektif penulis, bukan fakta objektif yang bisa langsung diukur.',
        [
          'Salah. Tanggal terbit merupakan fakta yang dapat diverifikasi.',
          'Salah. Persentase responden berasal dari hitungan data terukur.',
          '',
          'Salah. Lokasi penyelenggaraan adalah fakta geografis.',
        ]
      ),
      makeQuiz(
        'Apa fungsi mengenali kata hedging seperti "suggests", "appears to", atau "may indicate" dalam bacaan ilmiah?',
        [
          'Menunjukkan penulis tidak menguasai tata bahasa dasar',
          'Mengetahui tingkat kehati-hatian penulis dalam membedakan temuan sementara dari kepastian mutlak',
          'Mengubah seluruh kalimat menjadi kalimat tanya',
          'Membuktikan bahwa artikel tersebut fiksi',
        ],
        1,
        'Tepat! Peneliti menggunakan hedging untuk menyampaikan batasan bukti secara jujur tanpa melebih-lebihkan kesimpulan.',
        [
          'Salah. Hedging adalah ciri penulisan akademik dan analitis tingkat tinggi.',
          '',
          'Salah. Kalimat tetap berbentuk pernyataan deklaratif.',
          'Salah. Hedging justru menandakan ketelitian non-fiksi berbasis bukti.',
        ]
      ),
    ],
  },
  'english-academic': {
    summary:
      'Academic English menuntut ketepatan istilah, objektivitas nada, dan struktur argumen yang terorganisasi rapi dibandingkan bahasa percakapan sehari-hari. Penulis menghindari singkatan informal ("don\'t" ditulis "do not"), mengganti idiom santai ("a lot of" menjadi "considerable" atau "numerous"), serta mengutamakan kalimat bebas bias personal.\n\nKeterampilan inti akademik mencakup tiga teknik pengolahan sumber: summarizing (meringkas gagasan utama bacaan panjang dengan kata sendiri), paraphrasing (menyatakan ulang suatu ide spesifik secara utuh memakai struktur kalimat baru tanpa mengubah makna), dan direct quoting (mengutip persis dengan tanda kutip beserta sitasi sumbernya) guna menghindari plagiarisme.\n\nPada tingkat diskusi atau presentasi kuliah, kuasai juga bahasa penanda struktur ("To begin with...", "In contrast to Smith (2022)...", "The data indicate that...") agar audiens mudah mengikuti argumen kompleks.',
    exampleTitle: 'Mengubah Gaya Informal ke Academic English',
    example:
      'Informal : "Lots of people think social media messes up teens\' sleep, and I totally agree."\nAcademic : "A growing body of research indicates that excessive evening social media use correlates with reduced sleep duration among adolescents."\n\nPerhatikan: Nada objektif, verba "indicates/correlates", tanpa kata ganti emosional.',
    quizzes: [
      makeQuiz(
        'Apa perbedaan mendasar antara "paraphrasing" dan "direct quoting" dalam penulisan akademik?',
        [
          'Paraphrasing menyalin kalimat persis tanpa kutipan, direct quoting mengubah seluruh kata',
          'Paraphrasing menuangkan ulang ide sumber dengan struktur dan kata sendiri plus sitasi, sedangkan direct quoting mengutip kata persis di dalam tanda kutip beserta sitasi',
          'Paraphrasing tidak perlu mencantumkan sumber asli',
          'Direct quoting hanya boleh digunakan pada puisi',
        ],
        1,
        'Benar! Baik paraphrase maupun kutipan langsung sama-sama wajib mencantumkan sitasi sumber agar terhindar dari plagiarisme.',
        [
          'Terbalik. Menyalin persis tanpa tanda kutip dan sitasi justru termasuk plagiarisme.',
          '',
          'Salah. Ide milik penulis lain tetap harus disitasi meskipun sudah diparafrase.',
          'Salah. Kutipan langsung dipakai di berbagai disiplin ilmu ketika redaksi asli sangat penting dipertahankan.',
        ]
      ),
      makeQuiz(
        'Pilihan kalimat manakah yang paling sesuai dengan gaya bahasa Academic English?',
        [
          'Kids nowadays can\'t live without their phones, which is super bad.',
          'Contemporary studies suggest that high smartphone reliance may impair sustained attention.',
          'Honestly, I feel like technology ruins everything quickly.',
          'You gotta check the numbers because they look kinda weird.',
        ],
        1,
        'Tepat! Kalimat tersebut memakai diksi formal, netral, dan hedging ilmiah ("may impair") tanpa bahasa gaul.',
        [
          'Kurang tepat. "Kids", "can\'t", dan "super bad" terlalu informal untuk tulisan akademik.',
          '',
          'Kurang tepat. Mengandalkan perasaan pribadi ("Honestly, I feel like") dan generalisasi ekstrem tidak ilmiah.',
          'Kurang tepat. "Gotta", "kinda", dan "weird" merupakan ragam lisan santai.',
        ]
      ),
    ],
  },
  'english-assessment': {
    summary:
      'Ujian sertifikasi seperti IELTS, TOEFL iBT, maupun tes CEFR resmi menguji dua hal sekaligus: penguasaan bahasa Inggris Anda dan ketepatan strategi mengelola batas waktu serta format soal. Banyak peserta berpengetahuan bagus kehilangan skor hanya karena salah membaca instruksi batas kata ("NO MORE THAN TWO WORDS") atau kehabisan waktu di bagian akhir.\n\nUntuk Listening dan Reading, biasakan membaca pertanyaan sebelum audio diputar atau sebelum membaca penuh teks guna menandai kata kunci target. Pada Writing, sisihkan 5 menit di awal untuk merancang kerangka paragraf dan 3 menit di akhir untuk mengecek kesalahan ejaan serta kesesuaian subjek-verba.\n\nSedangkan pada Speaking, nilai tinggi bukan datang dari aksen tertentu, melainkan kejelasan pelafalan, variasi kosakata relevan, kelancaran menjawab dengan alasan konkret, serta kesadaran diri memperbaiki kekeliruan kecil secara wajar.',
    exampleTitle: 'Pembagian Waktu Ideal Esai Ujian 40 Menit (mis. IELTS Task 2)',
    example:
      '- Menit 0–5  : Analisis pertanyaan + tulis outline (tesis + 2 argumen + contoh).\n- Menit 5–35 : Tulis intro, 2 body paragraphs, dan kesimpulan (~270–300 kata).\n- Menit 35–40: Proofreading khusus artikel (a/the), tenses, dan koma/titik.',
    quizzes: [
      makeQuiz(
        'Mengapa menyisihkan 3–5 menit di awal untuk membuat kerangka (outline) penting saat ujian Writing berbatas waktu?',
        [
          'Agar tidak perlu menulis paragraf kesimpulan sama sekali',
          'Menjaga agar argumen tidak keluar topik, alur antarparagraf koheren, dan penulisan isi berjalan lebih cepat',
          'Supaya penguji menilai catatan coretan lebih tinggi daripada esainya',
          'Untuk memperlambat kecepatan menulis',
        ],
        1,
        'Benar! Tanpa outline, penulis sering kehabisan ide di tengah jalan atau menulis argumen yang bertentangan dengan pembukanya.',
        [
          'Salah. Kesimpulan tetap bagian penting struktur esai.',
          '',
          'Salah. Penguji hanya menilai esai final, tetapi outline membuat kualitas esai final melonjak.',
          'Salah. Outline justru mencegah kebuntuan berpikir sehingga menulis lebih cepat.',
        ]
      ),
      makeQuiz(
        'Faktor apakah yang paling memengaruhi skor Speaking dalam ujian standar internasional?',
        [
          'Harus meniru persis aksen London atau New York tanpa boleh terdengar seperti orang asing',
          'Kejelasan pengucapan, kelancaran mengembangkan ide secara koheren, ketepatan kosakata, dan kendali tata bahasa',
          'Menjawab semua pertanyaan cukup dengan "Yes" atau "No" secepat mungkin',
          'Berbicara paling keras di ruangan',
        ],
        1,
        'Tepat! Rubrik resmi menilai intelligibility (kejelasan dipahami), fluency & coherence, lexical resource, dan grammatical range—bukan aksen daerah tertentu.',
        [
          'Salah. Aksen lokal diperbolehkan selama bunyi kata jelas dan mudah dimengerti.',
          '',
          'Salah. Jawaban satu kata tidak memberi bukti kemampuan berbicara kepada penguji.',
          'Salah. Volume suara yang wajar sudah cukup.',
        ]
      ),
    ],
  },

  // ============================================================================
  // GERMAN LANGUAGE (12 topik)
  // ============================================================================
  'german-sounds': {
    summary:
      'Kabar baik bagi penutur bahasa Indonesia yang belajar bahasa Jerman: sebagian besar huruf vokal dan konsonan Jerman dilafalkan konsisten mengikuti tulisannya, mirip dengan sistem ejaan fonemis. Namun ada empat komponen baru yang wajib dikuasai sejak hari pertama: tiga huruf Umlaut (`ä`, `ö`, `ü`) dan huruf Eszett (`ß`, dibaca seperti bunyi "ss" tajam).\n\nSelain huruf khusus, perhatikan kombinasi huruf khas Jerman: `ei` dibaca "ai" (seperti *mein* -> "main"), `ie` dibaca "i" panjang (seperti *wie* -> "wi"), `eu`/`äu` dibaca "oi" (*deutsch* -> "doitsh"), `sch` dibaca "sy" (*Schule*), `ch` punya dua bunyi tergantung vokal sebelumnya, dan huruf `w` selalu dibaca seperti "v" (*Wasser* -> "Vasser"), sementara `v` sering dibaca "f" (*Vater* -> "Fater").\n\nMenguasai aturan baca ini di minggu pertama membuat Anda langsung bisa membaca teks Jerman baru dengan pelafalan tepat tanpa menebak-nebak.',
    exampleTitle: 'Panduan Cepat Kombinasi Bunyi Bahasa Jerman',
    example:
      '- ei -> "ai" : mein (main), drei (drai = tiga)\n- ie -> "i:" : Bier (bir), Liebe (libe = cinta)\n- eu -> "oi" : Euro (oiro), heute (hoite = hari ini)\n- w  -> "v"  : wo (vo = di mana), Wasser (vaser)\n- ü  -> bibir bulat mengucap "u" sambil lidah posisi "i": Tür (pintu)',
    quizzes: [
      makeQuiz(
        'Bagaimana cara melafalkan pasangan vokal "ei" dan "ie" dalam kata bahasa Jerman seperti "mein" dan "wie"?',
        [
          '"ei" dibaca /iː/, sedangkan "ie" dibaca /aɪ/',
          '"ei" dibaca /aɪ/ ("main"), sedangkan "ie" dibaca /iː/ panjang ("wi")',
          'Keduanya dibaca sama persis seperti huruf "e" di kata "bebek"',
          'Huruf kedua pada keduanya selalu tidak dibunyikan',
        ],
        1,
        'Benar! Trik mengingatnya: sebutkan bunyi huruf kedua dalam alfabet bahasa Inggris—pada "ei" ujungnya i -> dibaca "ai", pada "ie" dibaca "i" panjang.',
        [
          'Terbalik. "ei" berbunyi "ai" (seperti *drei* = tiga), sedangkan "ie" berbunyi "i" panjang.',
          '',
          'Salah. Pelafalan keduanya sangat berbeda dan membedakan makna kata.',
          'Salah. Keduanya membentuk vokal rangkap/panjang yang jelas.',
        ]
      ),
      makeQuiz(
        'Manakah pelafalan yang tepat untuk kata "Wasser" dan "Vater" dalam bahasa Jerman standar?',
        [
          'Keduanya dibaca dengan bunyi "w" seperti di kata "waktu"',
          '"Wasser" diawali bunyi /v/ ("Vasser"), sedangkan "Vater" umumnya diawali bunyi /f/ ("Fater")',
          '"Wasser" dibaca "Uasser" dan "Vater" dibaca "Bater"',
          'Huruf awal pada kedua kata tersebut dihilangkan',
        ],
        1,
        'Tepat! Dalam bahasa Jerman, huruf W berbunyi /v/ dan huruf V pada kata asli Jerman hampir selalu berbunyi /f/.',
        [
          'Salah. Bahasa Jerman hampir tidak menggunakan bunyi /w/ seperti bahasa Inggris/Indonesia.',
          '',
          'Salah. Huruf W dan V tidak dibaca demikian.',
          'Salah. Konsonan awal tetap dilafalkan tegas.',
        ]
      ),
    ],
  },
  'german-greetings': {
    summary:
      'Dalam bahasa Jerman, kesopanan percakapan sangat bergantung pada pemilihan kata ganti orang kedua: `du` (informal, untuk teman sebaya, keluarga, atau anak-anak) dan `Sie` dengan huruf S kapital (formal, untuk orang baru dikenal, dosen, atasan, atau petugas layanan).\n\nPilihan `du` atau `Sie` langsung memengaruhi bentuk kalimat sapaan maupun kata kerja yang mengikutinya: "Wie heißt du?" (Siapa namamu?) berbanding "Wie heißen Sie?" (Siapa nama Anda?). Menggunakan `du` kepada orang asing yang lebih tua atau rekan profesional di Jerman dapat dianggap kurang sopan kecuali mereka menawarkan untuk saling memanggil `du` ("duzen").\n\nSapaan waktu utama juga mudah diingat: *Guten Morgen* (pagi), *Guten Tag* (siang), *Guten Abend* (malam), serta perpisahan *Tschüss!* (santai) vs *Auf Wiedersehen!* (formal).',
    exampleTitle: 'Dialog Perkenalan Informal (du) vs Formal (Sie)',
    example:
      '[Informal]:\nA: "Hallo! Ich bin Lukas. Wie heißt du?"\nB: "Hi Lukas, ich heiße Sari. Woher kommst du?"\n\n[Formal]:\nA: "Guten Tag! Mein Name ist Lukas Meyer. Wie heißen Sie?"\nB: "Guten Tag, Herr Meyer. Ich heiße Sari Putri. Freut mich!"',
    quizzes: [
      makeQuiz(
        'Kapan Anda sebaiknya memakai bentuk sapaan formal "Sie" dibanding "du"?',
        [
          'Hanya saat berbicara dengan hewan peliharaan',
          'Saat menyapa orang dewasa yang baru dikenal, dosen, atasan, atau dalam situasi layanan resmi',
          'Hanya saat mengirim pesan singkat ke sahabat dekat',
          'Kata "Sie" hanya boleh dipakai di awal kalimat tanya saja',
        ],
        1,
        'Benar! "Sie" (selalu berhuruf kapital) menunjukkan rasa hormat dan jarak profesional sampai lawan bicara mengajak menggunakan "du".',
        [
          'Salah. Kepada anak kecil dan hewan peliharaan justru digunakan "du".',
          '',
          'Salah. Kepada sahabat dekat digunakan "du".',
          'Salah. "Sie" bisa berada di awal, tengah, maupun posisi objek dalam kalimat.',
        ]
      ),
      makeQuiz(
        'Ungkapan manakah yang paling tepat untuk berpamitan secara formal?',
        [
          'Guten Morgen',
          'Wie geht es Ihnen?',
          'Auf Wiedersehen',
          'Danke schön',
        ],
        2,
        'Tepat! "Auf Wiedersehen" (sampai jumpa lagi) adalah salam perpisahan standar yang sopan dan formal.',
        [
          'Salah. "Guten Morgen" artinya selamat pagi saat bertemu.',
          'Salah. "Wie geht es Ihnen?" berarti "Bagaimana kabar Anda?".',
          '',
          'Salah. "Danke schön" berarti "Terima kasih banyak".',
        ]
      ),
    ],
  },
  'german-nouns': {
    summary:
      'Dua ciri khas paling penting kata benda (Nomen) bahasa Jerman adalah: pertama, **seluruh kata benda selalu diawali huruf kapital** di mana pun posisinya dalam kalimat (misalnya *der Tisch*, *die Zeit*, *das Buch*); kedua, setiap kata benda memiliki salah satu dari tiga **gender gramatikal**: maskulin (`der`), feminin (`die`), atau netral (`das`), serta bentuk jamak yang artikelnya selalu `die`.\n\nPerlu diingat bahwa gender gramatikal tidak selalu mengikuti jenis kelamin biologis—misalnya *das Mädchen* (gadis) berjenis netral karena akhiran `-chen`, sedangkan *die Sonne* (matahari) feminin. Oleh sebab itu, aturan emas belajar kosakata Jerman adalah **jangan pernah menghafal kata benda tanpa artikelnya**: hafalkan sekaligus sebagai *der Tisch*, bukan sekadar *Tisch*.\n\nMeskipun banyak yang perlu dihafal, terdapat pola akhiran yang sangat membantu: kata berakhiran `-ung`, `-heit`, `-keit`, `-schaft`, `-tion` hampir selalu feminin (`die`), sedangkan akhiran `-chen` dan `-lein` selalu netral (`das`).',
    exampleTitle: 'Pola Cepat Menebak Artikel der / die / das',
    example:
      '- Maskulin (der): hari/bulan/musim (der Montag, der Sommer), akhiran -er untuk pelaku (der Lehrer)\n- Feminin (die) : akhiran -ung (die Zeitung), -heit (die Freiheit), -tion (die Station), semua bentuk jamak (die Bücher)\n- Netral (das)  : akhiran -chen (das Mädchen), -ment (das Dokument), kata kerja yang dibendakan (das Lesen)',
    quizzes: [
      makeQuiz(
        'Mengapa sangat disarankan langsung menghafal "der/die/das" bersamaan dengan setiap kata benda baru bahasa Jerman?',
        [
          'Karena semua kata benda berawal huruf kecil sehingga sulit dikenali',
          'Karena gender gramatikal sering tidak dapat ditebak dari makna biologis dan menentukan perubahan artikel serta akhiran kata sifat di seluruh kalimat',
          'Karena artikel hanya dipakai di akhir kalimat',
          'Karena artikel "das" dipakai untuk semua kata jamak',
        ],
        1,
        'Benar! Mengetahui apakah suatu kata maskulin, feminin, atau netral menjadi kunci agar perubahan kasus (Nominativ, Akkusativ, Dativ) dan kata sifat tidak salah.',
        [
          'Salah. Semua kata benda Jerman justru wajib berhuruf kapital.',
          '',
          'Salah. Artikel umumnya diletakkan tepat di depan kata benda.',
          'Salah. Artikel untuk semua kata benda jamak (Nominativ) selalu "die", bukan "das".',
        ]
      ),
      makeQuiz(
        'Berdasarkan pola akhiran kata benda Jerman, artikel apakah yang tepat untuk kata "Wohnung" (apartemen) dan "Büchlein" (buku kecil)?',
        [
          'der Wohnung, die Büchlein',
          'die Wohnung, das Büchlein',
          'das Wohnung, der Büchlein',
          'die Wohnung, die Büchlein (tunggal)',
        ],
        1,
        'Tepat! Semua kata benda berakhiran `-ung` berartikel `die` (*die Wohnung*), sedangkan pengecil `-lein` / `-chen` selalu berartikel `das` (*das Büchlein*).',
        [
          'Salah. Akhiran `-ung` hampir selalu feminin (`die`), dan `-lein` selalu netral (`das`).',
          '',
          'Salah. Terbalik dari pola akhiran baku.',
          'Salah. Untuk bentuk tunggal, `-lein` selalu netral (`das`).',
        ]
      ),
    ],
  },
  'german-present': {
    summary:
      'Dalam bahasa Jerman, kalimat berita standar mematuhi aturan **V2 (Verb-Second)**: kata kerja yang sudah terkonjugasi **selalu menempati posisi kedua** sebagai satu kesatuan informasi (bukan selalu kata kedua secara harfiah jika posisinya didahului keterangan waktu seperti "Heute lerne ich Deutsch").\n\nKonjugasi kata kerja waktu sekarang (*Präsens*) bekerja dengan membuang akhiran infinitif `-en` lalu menempelkan akhiran sesuai subjek: `ich` -> `-e`, `du` -> `-st`, `er/sie/es` -> `-t`, `wir/sie/Sie` -> `-en`, dan `ihr` -> `-t`. Contohnya dari kata kerja *lernen* (belajar): *ich lerne*, *du lernst*, *er lernt*, *wir lernen*.\n\nPerhatikan pula kata kerja tak beraturan yang mengalami perubahan vokal pada subjek `du` dan `er/sie/es` (seperti *sprechen* -> *du sprichst*, *fahren* -> *er fährt*), serta kata kerja paling krusial `sein` (to be) dan `haben` (mempunyai) yang perlu dihafal luar kepala.',
    exampleTitle: 'Pola V2 & Konjugasi Präsens (lernen & sein)',
    example:
      'Aturan V2:\n1) [Ich]        [lerne]  heute Deutsch. (Subjek di pos 1, Verba di pos 2)\n2) [Heute]      [lerne]  ich Deutsch.   (Keterangan di pos 1, Verba TETAP pos 2!)\n\nKonjugasi sein: ich bin, du bist, er/sie/es ist, wir sind, ihr seid, sie/Sie sind.',
    quizzes: [
      makeQuiz(
        'Jika kalimat "Ich spiele heute Fußball" diubah menjadi berawal kata "Heute...", bagaimana urutan kata yang benar menurut aturan V2?',
        [
          'Heute ich spiele Fußball.',
          'Heute spiele ich Fußball.',
          'Heute Fußball spiele ich.',
          'Ich heute spiele Fußball.',
        ],
        1,
        'Benar! Karena "Heute" menempati posisi pertama, kata kerja terkonjugasi "spiele" wajib tetap berada di posisi kedua tepat sebelum subjek "ich".',
        [
          'Salah. Urutan ini meletakkan verba di posisi ketiga, melanggar aturan V2 bahasa Jerman.',
          '',
          'Salah. Kata "Heute Fußball" menggabungkan dua unsur terpisah sebelum verba.',
          'Salah. Di sini "spiele" juga bergeser ke posisi ketiga.',
        ]
      ),
      makeQuiz(
        'Bentuk konjugasi yang benar untuk subjek "du" dan "wir" dari kata kerja "wohnen" (tinggal) adalah...',
        [
          'du wohne, wir wohnt',
          'du wohnst, wir wohnen',
          'du wohnen, wir wohnst',
          'du wohnt, wir wohne',
        ],
        1,
        'Tepat! Akhiran baku `du` adalah `-st` (*du wohnst*) dan `wir` tetap memakai bentuk dasar `-en` (*wir wohnen*).',
        [
          'Salah. Akhiran `-e` milik `ich`, sedangkan `-t` milik `er/sie/es` atau `ihr`.',
          '',
          'Terbalik antara konjugasi `du` dan `wir`.',
          'Salah. Konjugasi tidak sesuai subjek.',
        ]
      ),
    ],
  },
  'german-cases': {
    summary:
      'Bahasa Jerman menandai peran kata benda di dalam kalimat—apakah menjadi pelaku atau sasaran langsung—melalui perubahan kasus pada artikel dan kata ganti, bukan semata dari urutan kata. Pada tingkat dasar, dua kasus pertama adalah **Nominativ** (subjek yang melakukan aksi) dan **Akkusativ** (objek langsung yang dikenai aksi).\n\nKabar baiknya: saat berubah dari Nominativ ke Akkusativ, bentuk artikel feminin (`die`), netral (`das`), dan jamak (`die`) **tidak berubah sama sekali**! Yang berubah hanyalah **maskulin**: `der` menjadi `den`, dan artikel tak tentu `ein` menjadi `einen` (serta `kein` -> `keinen`, `mein` -> `meinen`).\n\nContohnya: *Der Mann* (Nominativ/pelaku) membeli sebuah apel -> *Der Mann kauft einen Apfel* (*Apfel* maskulin dan dikenai aksi membeli sehingga menjadi *einen Apfel*). Pemahaman ini juga berlaku langsung pada preposisi yang wajib menuntut Akkusativ seperti `für`, `ohne`, `gegen`, `durch`, dan `um`.',
    exampleTitle: 'Perubahan Artikel Maskulin di Nominativ vs Akkusativ',
    example:
      'Maskulin: der Kaffee -> "Ich trinke DEN Kaffee." / "Ich möchte EINEN Kaffee."\nFeminin : die Suppe  -> "Ich esse DIE Suppe." (tetap!)\nNetral  : das Buch   -> "Ich lese DAS Buch."  (tetap!)\n\nPreposisi khusus Akkusativ (FUDGE-O): für, um, durch, gegen, entlang, ohne.\nContoh: "Das Geschenk ist für meinen Vater." (bukan mein Vater)',
    quizzes: [
      makeQuiz(
        'Pada kalimat "Der Hund sucht ___ Ball" (kata benda maskulin *der Ball*), manakah artikel yang benar?',
        [
          'der / ein',
          'den / einen',
          'dem / einem',
          'das / ein',
        ],
        1,
        'Benar! "Der Hund" adalah subjek (Nominativ), sedangkan "Ball" adalah objek langsung yang dicari (Akkusativ maskulin -> den / einen).',
        [
          'Salah. "der/ein" adalah bentuk Nominativ (subjek), padahal di sini bola adalah objek langsung.',
          '',
          'Salah. "dem/einem" adalah bentuk Dativ, sedangkan kata kerja *suchen* menuntut objek Akkusativ.',
          'Salah. *Ball* bergender maskulin, bukan netral (*das*).',
        ]
      ),
      makeQuiz(
        'Gender kata benda manakah yang mengalami perubahan artikel saat berpindah dari Nominativ ke Akkusativ?',
        [
          'Hanya maskulin (der -> den, ein -> einen)',
          'Hanya feminin (die -> der)',
          'Semua gender dan bentuk jamak berubah total',
          'Tidak ada satu pun yang berubah',
        ],
        0,
        'Tepat! Feminin (*die/eine*), netral (*das/ein*), dan jamak (*die*) tetap identik antara Nominativ dan Akkusativ; hanya maskulin yang berubah.',
        [
          '',
          'Salah. *die* tetap *die* pada Akkusativ; berubah menjadi *der* terjadi di kasus Dativ/Genitiv.',
          'Salah. Hanya bentuk maskulin yang berbeda pada pasangan Nominativ–Akkusativ.',
          'Salah. Bentuk maskulin berubah jelas dari *der/ein* menjadi *den/einen*.',
        ]
      ),
    ],
  },
  'german-past': {
    summary:
      'Untuk menceritakan kejadian masa lalu dalam bahasa Jerman sehari-hari (lisan maupun pesan santai), bentuk utama yang paling sering digunakan adalah **Perfekt** dengan rumus dua bagian: kata kerja bantu terkonjugasi (`haben` atau `sein`) di posisi kedua (V2), dan bentuk **Partizip II** (biasanya berawalan `ge-`) di **paling akhir kalimat**.\n\nSebagian besar kata kerja memakai kata kerja bantu `haben` (*Ich habe gestern gearbeitet*), sedangkan kata kerja yang menunjukkan perpindahan tempat (*gehen*, *fahren*, *fliegen*) atau perubahan keadaan (*aufstehen*, *einschlafen*, *passieren*) memakai `sein` (*Wir sind nach Berlin gefahren*).\n\nAdapun **Präteritum** bentuk lampau satu kata umumnya lebih sering muncul pada teks tertulis, berita, atau cerita, kecuali untuk kata kerja `sein` (*war*), `haben` (*hatte*), dan modal verbs (*konnte*, *musste*, *wollte*) yang bahkan dalam percakapan lisan lebih alami memakai Präteritum ketimbang Perfekt.',
    exampleTitle: 'Struktur Kalimat Bingkai (Satzklammer) pada Perfekt',
    example:
      '1) Dengan haben: "Ich [habe] am Wochenende einen Film [gesehen]."\n2) Dengan sein (perpindahan): "Sie [ist] um 8 Uhr nach Hause [gegangen]."\n3) Präteritum umum untuk lisan:\n   "Gestern [war] das Wetter super, aber ich [hatte] viel Arbeit."',
    quizzes: [
      makeQuiz(
        'Mengapa kalimat "Ich bin nach München gefahren" memakai kata kerja bantu "bin" (sein) dan bukan "habe"?',
        [
          'Karena kalimat tersebut memakai kata keterangan kota',
          'Karena kata kerja *fahren* (pergi/berkendara) menyatakan perpindahan tempat dari satu titik ke titik lain',
          'Karena *fahren* tidak memiliki bentuk Partizip II',
          'Karena kata kerja bantu *haben* hanya boleh dipakai untuk masa depan',
        ],
        1,
        'Benar! Kata kerja intransitif yang menggambarkan perpindahan tempat atau perubahan kondisi berpasangan dengan *sein* pada bentuk Perfekt.',
        [
          'Salah. Penentunya adalah makna kata kerja (perpindahan tempat), bukan nama kota.',
          '',
          'Salah. *gefahren* justru adalah bentuk Partizip II dari *fahren*.',
          'Salah. *haben* adalah kata kerja bantu paling umum untuk Perfekt masa lalu.',
        ]
      ),
      makeQuiz(
        'Di mana posisi Partizip II (misalnya *gemacht*, *gelesen*) dalam kalimat berita Perfekt?',
        [
          'Tepat di awal kalimat sebelum subjek',
          'Tepat setelah kata kerja bantu di posisi ketiga',
          'Di paling akhir kalimat membentuk bingkai kalimat (Satzklammer)',
          'Dihapus jika sudah ada kata keterangan waktu "gestern"',
        ],
        2,
        'Tepat! Kata kerja bantu berada di posisi kedua dan Partizip II mengunci kalimat di paling akhir, misalnya: "Ich habe gestern ein Buch gelesen."',
        [
          'Salah. Posisi awal diisi subjek atau satu keterangan.',
          'Salah. Posisi ketiga diisi oleh informasi waktu, cara, atau objek.',
          '',
          'Salah. Tanpa Partizip II makna aksi kalimatnya hilang.',
        ]
      ),
    ],
  },
  'german-dative': {
    summary:
      'Kasus **Dativ** menandai objek tak langsung (pihak penerima atau pihak yang diuntungkan/dirugikan oleh suatu tindakan, menjawab pertanyaan "Wem?" — kepada siapa?). Berbeda dengan Akkusativ yang hanya mengubah maskulin, dalam Dativ **seluruh gender berubah**: maskulin & netral menjadi `dem`/`einem`, feminin menjadi `der`/`einer`, dan bentuk jamak menjadi `den` + imbuhan `-n` di akhir kata bendanya (jika belum berakhiran -n atau -s).\n\nBeberapa kata kerja populer di Jerman selalu menuntut objek Dativ meskipun dalam bahasa Indonesia terkesan objek langsung, di antaranya *helfen* (membantu), *danken* (berterima kasih), *gefallen* (disukai), *gehören* (milik), dan *schmecken* (terasa enak). Contoh: "Ich helfe *meinem Freund*" (bukan *meinen*).\n\nSelain itu, sekelompok preposisi wajib memakai Dativ (`aus, bei, mit, nach, seit, von, zu`), sementara sembilan preposisi lokasi (*Wechselpräpositionen* seperti `in, auf, an`) memakai Dativ jika menyatakan posisi diam (*Wo?*) dan Akkusativ jika menyatakan arah gerakan (*Wohin?*).',
    exampleTitle: 'Tabel Singkat Dativ & Kontras Wo (Dativ) vs Wohin (Akkusativ)',
    example:
      'Artikel Dativ: dem (M/N), der (F), den + -n (Plural)\n- Verba Dativ : "Das Essen schmeckt dem Gast." / "Ich danke der Lehrerin."\n- Preposisi   : "Ich fahre mit dem Bus." (mit selalu Dativ)\n- Wechselpräp.: Wo? (diam) -> "Das Buch liegt auf DEM Tisch."\n                Wohin? (gerak) -> "Ich lege das Buch auf DEN Tisch."',
    quizzes: [
      makeQuiz(
        'Kalimat manakah yang benar sesuai aturan verba *helfen* dan preposisi *mit*?',
        [
          'Ich helfe meinen Bruder mit den Computer.',
          'Ich helfe meinem Bruder mit dem Computer.',
          'Ich helfe mein Bruder mit der Computer.',
          'Ich helfe meine Bruder mit einem Computer.',
        ],
        1,
        'Benar! Kata kerja *helfen* dan preposisi *mit* sama-sama mewajibkan kasus Dativ, sehingga kata benda maskulin memakai *meinem* dan *dem*.',
        [
          'Salah. *meinen* dan *den* adalah bentuk Akkusativ maskulin.',
          '',
          'Salah. *mein* adalah Nominativ dan *der* (maskulin) bukan bentuk Dativ.',
          'Salah. *meine* dipakai untuk feminin atau jamak.',
        ]
      ),
      makeQuiz(
        'Mengapa "in die Schule" menggunakan Akkusativ sedangkan "in der Schule" menggunakan Dativ?',
        [
          'Karena kata *Schule* berganti gender setiap hari',
          'Karena "in die Schule" menjawab arah tujuan gerakan (Wohin? -> pergi ke sekolah), sedangkan "in der Schule" menyatakan lokasi diam berada di dalam sekolah (Wo?)',
          'Karena "in der Schule" berarti keluar dari sekolah',
          'Keduanya memiliki arti dan fungsi gramatikal yang persis sama',
        ],
        1,
        'Tepat! Pada *Wechselpräpositionen* (`in`, `an`, `auf`, `unter`, dll.), gerakan menuju tujuan memakai Akkusativ dan posisi diam memakai Dativ.',
        [
          'Salah. Gender *die Schule* selalu feminin; yang berubah adalah kasusnya.',
          '',
          'Salah. Keluar dari sekolah menggunakan preposisi *aus der Schule*.',
          'Salah. Perbedaan posisi diam dan gerak dibedakan tegas lewat kasusnya.',
        ]
      ),
    ],
  },
  'german-b1-skills': {
    summary:
      'Level B1 merupakan titik balik ketika Anda beralih dari sekadar bertahan dengan kalimat sederhana menjadi mampu bertukar pendapat, menjelaskan pengalaman pribadi, serta memahami inti informasi kerja maupun berita umum. Fokus latihan meliputi menghubungkan sebab dan alasan menggunakan kata sambung `weil` (karena) atau `deshalb` (oleh karena itu).\n\nPerhatikan perbedaan posisi kata kerja: setelah `weil` atau `dass` (subordinating conjunction), kata kerja terkonjugasi melompat ke **paling akhir anak kalimat** ("Ich lerne Deutsch, weil ich in Berlin arbeiten möchte"). Sebaliknya, setelah `deshalb` atau `trotzdem`, struktur kembali memakai aturan V2.\n\nDi level B1 Anda juga melatih menulis email semi-formal (misalnya mengonfirmasi janji, mengeluhkan layanan, atau melamar magang sederhana) dan mempresentasikan opini pro-kontra selama 3 menit dengan struktur pembuka, alasan, contoh pribadi, serta kesimpulan.',
    exampleTitle: 'Kontras Posisi Verba: weil (akhir) vs deshalb (V2)',
    example:
      '- weil (verba di akhir anak kalimat):\n  "Ich bleibe heute zu Hause, weil ich viel arbeiten MUSS."\n- deshalb (verba tetap V2 setelah deshalb):\n  "Ich habe viel Arbeit, deshalb BLEIBE ich heute zu Hause."\n- Menyampaikan opini B1:\n  "Meiner Meinung nach ist das sinnvoll, weil..." / "Einerseits..., andererseits..."',
    quizzes: [
      makeQuiz(
        'Manakah susunan anak kalimat dengan kata sambung *weil* yang benar?',
        [
          'Ich bin müde, weil ich habe wenig geschlafen.',
          'Ich bin müde, weil ich wenig geschlafen habe.',
          'Ich bin müde, weil habe ich wenig geschlafen.',
          'Ich bin müde, wenig geschlafen habe weil ich.',
        ],
        1,
        'Benar! Kata sambung bawahan *weil* mengirim kata kerja terkonjugasi (*habe*) ke posisi paling akhir anak kalimat.',
        [
          'Salah. Susunan V2 di sini lebih cocok untuk kata sambung *denn*, bukan *weil*.',
          '',
          'Salah. Susunan kata kerja tepat setelah *weil* tidak baku.',
          'Salah. *weil* harus mengawali anak kalimat tepat setelah koma.',
        ]
      ),
      makeQuiz(
        'Apa perbedaan posisi kata kerja setelah *deshalb* dan *weil*?',
        [
          'Keduanya mengirim kata kerja ke posisi terakhir kalimat',
          '*weil* mengirim kata kerja terkonjugasi ke akhir anak kalimat, sedangkan setelah *deshalb* kata kerja terkonjugasi langsung berada di posisi kedua (V2) sebelum subjek',
          '*deshalb* tidak boleh diikuti oleh subjek kalimat',
          'Tidak ada perbedaan aturan posisi kata kerja',
        ],
        1,
        'Tepat! Contohnya: "deshalb *gehe* ich früh schlafen" vs "weil ich müde *bin*".',
        [
          'Salah. Hanya *weil* (konjungsi subordinatif) yang mengirim verba ke akhir.',
          '',
          'Salah. Subjek tetap wajib hadir setelah verba V2.',
          'Salah. Membedakan V2 dan Verb-Final adalah penanda penting level B1.',
        ]
      ),
    ],
  },
  'german-complex': {
    summary:
      'Memasuki level B2, bahasa Jerman menuntut kalimat yang lebih padat, bernuansa, dan tersusun logis menggunakan berbagai anak kalimat (Nebensätze) seperti `obwohl` (meskipun), `damit` (agar), `falls` (seandainya), dan Relative Clauses (`der/die/das` sebagai penghubung keterangan benda). Penguasaan *Infinitivsätze* dengan `um ... zu` dan `ohne ... zu` juga membuat penjelasan tujuan jauh lebih ringkas saat subjeknya sama.\n\nSelain itu, **Passiv** (`werden` + Partizip II untuk proses, dan `sein` + Partizip II untuk hasil/keadaan) sangat dominan dalam artikel ilmiah, berita, dan panduan teknis karena memusatkan perhatian pada peristiwa atau sistem, bukan individu pelakunya.\n\nKomponen penting lainnya adalah **Konjunktiv II** (`würde`, `könnte`, `hätte`, `wäre`) untuk permintaan super sopan maupun situasi hipotetis, serta *Konjunktionaladverbien* (`allerdings`, `dennoch`, `infolgedessen`) agar tulisan esai dan presentasi terdengar matang.',
    exampleTitle: 'Kalimat Tujuan (um ... zu vs damit) & Passiv',
    example:
      '- Subjek sama (um ... zu):\n  "Ich lerne täglich, UM meine Aussprache ZU verbessern."\n- Subjek berbeda (damit):\n  "Ich erkläre es langsam, DAMIT alle es verstehen."\n- Passiv Vorgang (proses):\n  "Die Brücke wird seit Mai repariert." (Jembatan sedang diperbaiki sejak Mei.)',
    quizzes: [
      makeQuiz(
        'Kapan kita wajib memakai "damit" alih-alih "um ... zu" untuk menyatakan tujuan?',
        [
          'Ketika subjek pada induk kalimat dan anak kalimat berbeda (mis. saya menjelaskan agar kamu mengerti)',
          'Ketika kalimat berada dalam bentuk lampau',
          'Hanya ketika kalimatnya negatif',
          'Saat subjek di kedua bagian kalimat adalah orang yang persis sama',
        ],
        0,
        'Benar! Jika pelakunya sama gunakan `um ... zu` ("Ich spare Geld, um ein Auto zu kaufen"); jika pelakunya berbeda wajib memakai `damit`.',
        [
          '',
          'Salah. Penentunya bukan kala waktu, melainkan apakah subjek kedua klausa sama atau berbeda.',
          'Salah. Kalimat positif maupun negatif mengikuti aturan kesamaan subjek.',
          'Salah. Untuk subjek yang sama, bentuk ringkas `um ... zu` yang dipakai.',
        ]
      ),
      makeQuiz(
        'Apa arti kalimat pasif "Das Problem wurde schnell gelöst"?',
        [
          'Masalahnya akan diselesaikan bulan depan',
          'Masalah tersebut telah diselesaikan dengan cepat (di masa lalu)',
          'Seseorang sedang menolak menyelesaikan masalah',
          'Masalahnya belum pernah ada',
        ],
        1,
        'Tepat! "wurde + Partizip II" adalah bentuk Präteritum Passiv yang menyatakan proses pasif di masa lalu.',
        [
          'Salah. Masa depan pasif memakai "wird ... gelöst werden".',
          '',
          'Salah. Kalimat tersebut bersifat afirmatif dan selesai.',
          'Salah. Makna kalimat menyatakan penyelesaian yang cepat.',
        ]
      ),
    ],
  },
  'german-vocabulary': {
    summary:
      'Berbeda dari level A1–A2 yang berpusat pada rutinitas harian, kosakata level B1–B2 meluas ke topik sosial, pendidikan, dunia kerja, lingkungan, dan teknologi. Pada tahap ini, pelajar mulai menguasai **Nomen-Verb-Verbindungen** (kombinasi kata benda dan kata kerja baku dalam bahasa profesional, seperti *eine Entscheidung treffen* = mengambil keputusan, *Kritik üben* = menyampaikan kritik, atau *in Frage kommen* = layak dipertimbangkan).\n\nStrategi efisien memperbanyak kosakata adalah memahami pembentukan kata majemuk (*Komposita*) dan imbuhan (*Wortbildung*). Dalam bahasa Jerman, dua atau tiga kata sering digabung menjadi satu kata panjang—misalnya *Kranken* + *Haus* = *Krankenhaus* (rumah sakit), dan makna utamanya selalu ditentukan oleh kata paling belakang.\n\nDengan mengenali imbuhan seperti `un-` (negasi), `-bar` (dapat di-, misalnya *machbar* = dapat dilakukan), dan `-los` (tanpa, misalnya *arbeitslos*), Anda dapat menebak arti ratusan kata baru secara mandiri saat membaca berita.',
    exampleTitle: 'Membongkar Komposita & Nomen-Verb-Verbindungen',
    example:
      'Komposita (baca dari kata paling kanan):\n- Arbeitszeitmodell = Arbeits + Zeit + Modell -> "Model waktu kerja"\n- Umweltschutzgesetz = Umwelt + Schutz + Gesetz -> "Undang-undang perlindungan lingkungan"\n\nNomen-Verb-Verbindung (gaya formal B2):\n- "einen Beitrag leisten" (memberikan kontribusi)\n- "eine Rolle spielen" (memainkan peran)',
    quizzes: [
      makeQuiz(
        'Dalam kata majemuk bahasa Jerman (*Komposita*) seperti "der Haustürschlüssel", kata manakah yang menentukan arti inti dan gender artikelnya?',
        [
          'Kata paling depan (*Haus*)',
          'Kata tengah (*Tür*)',
          'Kata paling belakang (*Schlüssel* -> kunci, sehingga artinya kunci pintu rumah dan berartikel *der*)',
          'Selalu berartikel *das* apa pun kata penyusunnya',
        ],
        2,
        'Benar! Pada kata majemuk Jerman, unsur paling kanan (Grundwort) menentukan jenis benda utamanya sekaligus gender artikel (*der Schlüssel*).',
        [
          'Salah. Kata paling depan berfungsi sebagai penjelas (*Bestimmungswort*).',
          'Salah. Kata tengah masih menjadi penjelas kata terakhir.',
          '',
          'Salah. Gender mengikuti kata paling belakang, misalnya *die Haustür* (karena *die Tür*) vs *der Haustürschlüssel* (karena *der Schlüssel*).',
        ]
      ),
      makeQuiz(
        'Apa makna kata sifat berimbuhan "-los" seperti "arbeitslos" atau "kostenlos"?',
        [
          'Penuh dengan atau berlimpah',
          'Tanpa atau tidak memiliki hal tersebut (tidak bekerja / gratis tanpa biaya)',
          'Sangat mahal',
          'Berukuran besar',
        ],
        1,
        'Tepat! Akhiran `-los` setara dengan "-less" dalam bahasa Inggris (*kostenlos* = costless/gratis, *arbeitslos* = jobless/menganggur).',
        [
          'Salah. Akhiran yang berarti penuh adalah `-voll` atau `-reich`.',
          '',
          'Salah. *kostenlos* justru berarti gratis/tanpa biaya.',
          'Salah. `-los` berkaitan dengan ketiadaan, bukan ukuran.',
        ]
      ),
    ],
  },
  'german-argument': {
    summary:
      'Kemampuan berdiskusi dan berargumentasi di level B2 menuntut lebih dari sekadar berkata "Das ist gut" atau "Ich bin dagegen". Anda diharapkan dapat menyusun tanggapan terstruktur dengan menimbang sudut pandang pro dan kontra secara berimbang, memberi contoh konkret, serta merespons argumen lawan bicara secara santun namun tegas.\n\nStruktur jawaban diskusi yang solid mengikuti empat langkah: nyatakan posisi pribadi secara jelas, sajikan satu argumen pendukung beserta contoh nyatanya, akui satu sisi keberatan pihak lain (*Zwar..., aber...* atau *Einerseits..., andererseits...*), lalu simpulkan posisi akhir.\n\nMenguasai frasa pengatur giliran bicara (*Redemittel*) seperti "Darf ich dazu etwas sagen?", "Ich stimme Ihnen teilweise zu, allerdings...", dan "Zusammenfassend lässt sich sagen..." sangat meningkatkan kepercayaan diri saat ujian lisan maupun rapat kerja berbahasa Jerman.',
    exampleTitle: 'Paket Frasa Diskusi (Redemittel) Level B2',
    example:
      '- Membuka argumen : "Meiner Ansicht nach spricht vieles dafür, dass..."\n- Menyetujui sebagian: "Da haben Sie grundsätzlich recht, jedoch sollte man bedenken, dass..."\n- Memberi contoh    : "Ein deutliches Beispiel dafür ist..."\n- Menutup/menyimpulkan: "Alles in allem bin ich der Meinung, dass..."',
    quizzes: [
      makeQuiz(
        'Frasa manakah yang tepat untuk menyatakan persetujuan sebagian sebelum menyampaikan catatan kritis di diskusi B2?',
        [
          'Das ist völlig falsch und dumm!',
          'Ich stimme Ihnen in diesem Punkt zu, allerdings muss man auch bedenken, dass...',
          'Ich verstehe gar nichts, tschüss.',
          'Auf Wiedersehen!',
        ],
        1,
        'Benar! Mengakui poin lawan bicara lalu memperkenalkan pertimbangan tambahan dengan "allerdings" adalah ciri argumentasi B2 yang matang.',
        [
          'Salah. Penolakan kasar tidak sesuai standar diskusi profesional maupun ujian lisan.',
          '',
          'Salah. Kalimat ini menghentikan diskusi alih-alih menanggapi argumen.',
          'Salah. Itu salam perpisahan, bukan tanggapan argumen.',
        ]
      ),
      makeQuiz(
        'Mengapa menyertakan sudut pandang kontra dengan pola "Einerseits..., andererseits..." membuat esai atau presentasi B2 lebih kuat?',
        [
          'Karena membuat pembicara terlihat bingung tidak punya pendirian',
          'Menunjukkan kemampuan berpikir analitis yang menimbang lebih dari satu sisi masalah sebelum menyimpulkan',
          'Supaya tidak perlu memberikan contoh nyata',
          'Karena aturan tata bahasa melarang menyimpulkan pendapat sendiri',
        ],
        1,
        'Tepat! Penguji dan pembaca profesional menilai tinggi argumen yang objektif dan mampu membandingkan manfaat serta risikonya.',
        [
          'Salah. Selama ditutup dengan kesimpulan yang jelas, menimbang dua sisi justru menunjukkan ketajaman analisis.',
          '',
          'Salah. Contoh nyata tetap diperlukan untuk memperkuat tiap poin.',
          'Salah. Pendapat pribadi tetap dinyatakan jelas terutama di pembuka dan penutup.',
        ]
      ),
    ],
  },
  'german-b2-assessment': {
    summary:
      'Persiapan ujian B2 (seperti Goethe-Zertifikat B2, TestDaF persiapan, atau telc B2) membutuhkan pemetaan empat modul secara seimbang: Lesen (membaca teks analitis panjang), Hören (menyimak diskusi atau wawancara cepat sekali atau dua kali putar), Schreiben (menulis forum/komentar opini dan surat formal), serta Sprechen (presentasi singkat dan debat berpasangan).\n\nKunci kelulusan di level B2 adalah manajemen waktu dan ketelitian terhadap instruksi rubrik. Pada bagian Schreiben, seluruh poin pertanyaan yang diminta dalam soal (*Leitpunkte*) wajib dibahas tuntas dengan variasi struktur kalimat B2 (konjungsi kompleks, pasif, atau nominalisasi ringan).\n\nLakukan minimal 3–4 kali simulasi penuh (*Modelltest*) dengan pengatur waktu sungguhan beberapa minggu sebelum ujian agar stamina fokus tetap terjaga saat menghadapi soal asli.',
    exampleTitle: 'Checklist Persiapan 4 Modul Ujian B2',
    example:
      '1. Lesen   : Latih menemukan sinonim (parafrase) antara teks & opsi jawaban.\n2. Hören   : Fokus pada penanda perubahan sikap ("eigentlich", "doch", "allerdings").\n3. Schreiben: Cek seluruh Leitpunkte tercakup + periksa V2, Endung kata sifat, dan koma.\n4. Sprechen : Siapkan kerangka transisi presentasi & reaksi cepat menyanggah pasangan.',
    quizzes: [
      makeQuiz(
        'Dalam bagian *Lesen* ujian B2, mengapa sering terjadi jebakan jika hanya mencari kata yang sama persis antara soal dan teks bacaan?',
        [
          'Karena soal B2 sering menggunakan sinonim atau parafrase makna, bahkan kata yang sama persis di teks kadang dipakai untuk pengecoh negatif',
          'Karena teks bacaan ditulis terbalik dari kanan ke kiri',
          'Karena soal *Lesen* tidak berasal dari teks yang disediakan',
          'Karena semua jawaban benar selalu ada di kalimat pertama',
        ],
        0,
        'Benar! Mengidentifikasi kesamaan makna (parafrase) jauh lebih akurat daripada sekadar mencocokkan kata identik.',
        [
          '',
          'Salah. Teks Jerman ditulis standar dari kiri ke kanan.',
          'Salah. Seluruh soal merujuk langsung pada teks atau iklan yang tersedia.',
          'Salah. Informasi jawaban tersebar di seluruh paragraf.',
        ]
      ),
      makeQuiz(
        'Apa kesalahan paling fatal yang paling sering mengurangi poin pada bagian *Schreiben* ujian bahasa Jerman?',
        [
          'Menggunakan kalimat tanya retoris di pembuka',
          'Melewatkan salah satu *Leitpunkte* (poin tugas wajib) atau menulis di luar topik yang diminta',
          'Menggunakan huruf kapital untuk kata benda',
          'Memakai penghubung seperti "allerdings"',
        ],
        1,
        'Tepat! Meskipun tata bahasa sangat baik, melewatkan satu poin wajib dalam instruksi tugas langsung memotong skor kelengkapan isi.',
        [
          'Salah. Kalimat tanya retoris wajar dipakai sebagai pembuka yang menarik.',
          '',
          'Salah. Kata benda memang wajib diawali huruf kapital.',
          'Salah. Penghubung B2 seperti *allerdings* justru menambah nilai kohesi.',
        ]
      ),
    ],
  },

  // ============================================================================
  // UI/UX DESIGN (12 topik)
  // ============================================================================
  'design-principles': {
    summary:
      'Desain antarmuka yang terasa profesional bertumpu pada lima prinsip visual mendasar: **Hierarchy** (menuntun mata pengguna ke elemen terpenting dulu lewat perbedaan ukuran, ketebalan, atau kontras), **Alignment** (menjaga elemen sejajar pada garis grid tak kasatmata agar layar tampak rapi), **Contrast** (memastikan teks, tombol utama, dan latar terpisah tegas), **Repetition** (mengulang pola gaya tombol, kartu, dan jarak agar konsisten), serta **Whitespace** (ruang kosong bernapas agar mata tidak kelelahan).\n\nBanyak desainer pemula keliru mengira whitespace adalah "ruang yang terbuang" lalu memadati setiap piksel dengan kotak atau dekorasi. Padahal, whitespace terencana justru menciptakan pengelompokan visual yang jelas (sesuai hukum Gestalt *Proximity*: elemen yang berdekatan dianggap satu kelompok makna).\n\nSebelum memilih warna trendi atau ilustrasi rumit, uji layar Anda dengan menyipitkan mata atau mengubahnya ke mode hitam-putih: tombol aksi utama dan judul halaman harus langsung menonjol dalam 2 detik pertama.',
    exampleTitle: 'Uji Cepat 5 Prinsip Visual pada Kartu Produk',
    example:
      'Buruk : Judul 14px tipis, harga 14px abu-abu pudar, tombol "Beli" tanpa border berimpitan dengan deskripsi.\nBaik  : \n- Hierarchy : Nama produk 18px Bold, harga 16px kontras tinggi, deskripsi 13px.\n- Proximity : Jarak judul-harga rapat (4px), jarak ke tombol CTA lega (16px).\n- Contrast  : Tombol aksi utama memakai warna aksen pekat + teks kontras.',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama *whitespace* (ruang kosong) yang diatur terencana dalam desain UI?',
        [
          'Mengurangi jumlah fitur agar aplikasi tidak bisa dipakai',
          'Mengelompokkan elemen terkait, meningkatkan keterbacaan, dan membantu mata menemukan fokus utama lebih cepat',
          'Menutupi kekurangan kontras antara warna teks dan latar',
          'Menghabiskan kuota ukuran file gambar',
        ],
        1,
        'Benar! Whitespace memberi jeda visual, memisahkan kelompok informasi secara alami (Proximity), dan membuat antarmuka terasa lapang.',
        [
          'Salah. Whitespace merapikan informasi yang sudah ada tanpa harus menghapus fungsi penting.',
          '',
          'Salah. Kontras teks dan latar tetap wajib dijaga sesuai standar keterbacaan.',
          'Salah. Ruang kosong dalam CSS/layout tidak menambah beban aset gambar.',
        ]
      ),
      makeQuiz(
        'Mengapa prinsip *Repetition* (konsistensi pola komponen) krusial bagi pengalaman pengguna?',
        [
          'Agar seluruh halaman terlihat persis identik tanpa judul berbeda',
          'Mengurangi beban belajar pengguna karena pola tombol, ikon, dan kartu yang konsisten langsung mudah ditebak fungsinya',
          'Supaya desainer tidak perlu membuat halaman baru',
          'Agar semua teks memakai satu ukuran huruf saja',
        ],
        1,
        'Tepat! Konsistensi membuat pengguna mengenali mana tombol utama, tautan, atau kartu interaktif tanpa berpikir ulang di tiap layar.',
        [
          'Salah. Konsistensi pola komponen tetap memberi ruang konten dan struktur yang beragam.',
          '',
          'Salah. Tiap layar tetap dirancang sesuai kebutuhan tugasnya.',
          'Salah. Ukuran huruf tetap perlu berbeda demi *visual hierarchy*.',
        ]
      ),
    ],
  },
  'design-color-type': {
    summary:
      'Tipografi menyumbang lebih dari 80% kejelasan produk digital karena sebagian besar informasi disampaikan lewat teks. Pilih jenis huruf yang memiliki keterbacaan tinggi di ukuran kecil (seperti font sans-serif modern untuk UI/dashboard), batasi maksimal 1–2 keluarga huruf, serta atur skala ukuran yang terstruktur (misalnya judul 28px, subjudul 20px, teks utama 14–16px dengan jarak baris/line-height sekitar 1.45–1.6 agar nyaman di mata).\n\nUntuk warna, hindari mencampur terlalu banyak warna cerah bersaing secara acak. Gunakan aturan proporsi klasik **60–30–10**: 60% warna dasar netral (latar halaman), 30% warna sekunder untuk kartu atau permukaan panel, dan 10% warna aksen utama khusus tombol aksi (CTA) maupun status penting.\n\nSelalu periksa rasio kontras warna teks terhadap latar belakangnya (minimal **4.5:1** untuk teks normal sesuai WCAG AA) serta pastikan status seperti sukses atau error tidak hanya dibedakan lewat warna merah-hijau, tetapi juga ikon atau teks label agar ramah bagi penyandang buta warna.',
    exampleTitle: 'Skema Proporsi 60–30–10 & Skala Tipografi UI',
    example:
      'Palet 60-30-10:\n- 60% Kanvas bersih (#F8FAFC)\n- 30% Kartu / Sidebar (#FFFFFF + border netral)\n- 10% Aksen Aksi (#2563EB untuk tombol "Simpan" & tautan aktif)\n\nTipografi:\n- Heading H1: 28px / 700 / line-height 1.25\n- Body Text : 15px / 400 / line-height 1.55 / maks 65–75 karakter per baris.',
    quizzes: [
      makeQuiz(
        'Mengapa pesan validasi form seperti error sebaiknya memakai ikon dan teks deskriptif selain warna merah?',
        [
          'Agar ukuran kotak pesan memakan seluruh layar',
          'Karena pengguna buta warna atau layar monokrom tidak bisa mengandalkan perbedaan warna saja untuk menangkap informasi penting',
          'Karena browser tidak bisa merender warna merah',
          'Agar pengguna mengabaikan pesan error tersebut',
        ],
        1,
        'Benar! Menggabungkan warna dengan ikon dan teks eksplisit menjamin semua pengguna langsung memahami status pesan.',
        [
          'Salah. Penambahan ikon kecil tetap ringkas dan tidak mengganggu tata letak.',
          '',
          'Salah. Semua browser mendukung warna merah, namun persepsi warna pengguna berbeda-beda.',
          'Salah. Tujuannya justru agar pesan error mudah terlihat dan cepat diperbaiki.',
        ]
      ),
      makeQuiz(
        'Berapakah panjang baris teks (*measure*) yang umumnya paling nyaman dibaca untuk paragraf antarmuka web?',
        [
          '15–20 karakter per baris',
          '45–75 karakter per baris dengan line-height sekitar 1.5',
          '180–220 karakter selebar monitor ultrawide',
          'Satu kata per baris',
        ],
        1,
        'Tepat! Baris yang terlalu panjang melelahkan mata saat berpindah ke baris baru, sedangkan yang terlalu sempit memutus ritme baca.',
        [
          'Salah. Terlalu sempit membuat mata terus berpindah baris tiap beberapa kata.',
          '',
          'Salah. Paragraf selebar layar monitor besar membuat pembaca mudah kehilangan posisi baris.',
          'Salah. Memecah tiap kata per baris merusak keterbacaan.',
        ]
      ),
    ],
  },
  'design-layout': {
    summary:
      'Sistem layout dan grid memberi struktur matematis agar antarmuka terlihat harmonis di layar ponsel kecil maupun monitor desktop lebar. Standar desain UI modern menggunakan **kelipatan 4px atau 8px** untuk seluruh jarak (padding dalam tombol, margin antarkartu, celah antar elemen) sehingga ritme jarak konsisten dan mudah diterjemahkan ke CSS.\n\nPada rancangan responsif, konsep **12-column grid** untuk desktop dapat menyusut luwes menjadi 8 kolom di tablet dan 4 kolom di mobile. Pendekatan **Mobile-First** sangat dianjurkan: susun prioritas konten di ruang sempit layar HP terlebih dahulu agar fitur paling penting benar-benar menonjol, baru kemudian manfaatkan ruang ekstra desktop untuk tampilan multi-kolom atau sidebar.\n\nPerhatikan juga batasan ergonomis jari pada mobile: area sentuh tombol minimal berukuran **44×44 px** dan navigasi utama idealnya mudah dijangkau ibu jari.',
    exampleTitle: 'Skala Spacing 8pt & Adaptasi Grid Responsif',
    example:
      'Skala Spacing (basis 4px/8px):\n4px (rapat) · 8px (antar ikon-teks) · 16px (padding kartu) · 24px (jarak seksi) · 48px (jarak blok besar)\n\nGrid Breakpoints:\n- Mobile (< 640px) : 1 kolom kartu, padding 16px\n- Tablet (768px)   : 2 kolom kartu, padding 24px\n- Desktop (1280px) : 3–4 kolom atau sidebar + konten utama',
    quizzes: [
      makeQuiz(
        'Apa keuntungan utama menerapkan sistem jarak kelipatan 8px (8pt spacing system) dalam desain UI?',
        [
          'Memaksa seluruh kartu harus berbentuk persegi sama besar',
          'Menghilangkan tebak-menebak angka jarak, menjaga konsistensi antar desainer dan developer, serta rapi di berbagai kepadatan layar',
          'Membuat ukuran teks selalu 8px',
          'Menghapus kebutuhan CSS Flexbox atau Grid',
        ],
        1,
        'Benar! Skala jarak terukur (8, 16, 24, 32...) mempercepat keputusan tata letak dan memastikan implementasi developer akurat.',
        [
          'Salah. Kartu tetap bisa memiliki ukuran bervariasi sesuai konten.',
          '',
          'Salah. Skala 8pt mengatur jarak (spacing) dan ukuran blok, bukan membatasi font menjadi 8px.',
          'Salah. Skala spacing justru bekerja sangat baik bersama Flexbox dan CSS Grid (`gap-2`, `gap-4`, `gap-6`).',
        ]
      ),
      makeQuiz(
        'Mengapa pendekatan *Mobile-First* sering menghasilkan arsitektur layar desktop yang juga lebih bersih?',
        [
          'Karena memaksa tim memilih konten dan aksi paling esensial di ruang sempit terlebih dahulu sebelum menambahkan kolom pelengkap di layar besar',
          'Karena desain desktop dilarang memakai gambar',
          'Karena pengguna desktop hanya memakai mouse tanpa keyboard',
          'Karena layar mobile memiliki resolusi lebih lebar daripada TV',
        ],
        0,
        'Tepat! Keterbatasan ruang layar ponsel melatih disiplin prioritas informasi sehingga produk tidak penuh fitur tidak penting.',
        [
          '',
          'Salah. Desktop tetap bebas memakai gambar relevan.',
          'Salah. Desktop mendukung penuh mouse maupun keyboard.',
          'Salah. Layar mobile secara fisik lebih sempit sehingga hierarki konten lebih ketat.',
        ]
      ),
    ],
  },
  'design-tools': {
    summary:
      'Menguasai alat desain modern seperti Figma bukan sekadar menggambar kotak dan teks, melainkan membangun alur kerja kolaboratif yang rapi dan siap diimplementasikan developer (*handoff*). Fitur kunci yang wajib dipahami adalah **Frames vs Groups**, **Auto Layout** (mengatur ukuran kotak otomatis responsif mengikuti panjang teks layaknya CSS Flexbox), **Constraints** (perilaku elemen saat layar diubah ukurannya), serta **Components & Variants**.\n\nDengan mengubah tombol, input, atau kartu berulang menjadi Master Component, perubahan warna atau sudut sekali klik otomatis memperbarui ratusan layar yang memakainya. Penamaan layer yang rapi (`Button / Primary / Hover`) dan pengelompokan token warna maupun teks sebagai Styles/Variables mencegah file berantakan saat tim membesar.\n\nPada tahap serah-terima (*developer handoff*), sertakan kondisi khusus seperti layar kosong (*empty state*), kondisi memuat (*loading*), pesan error, dan teks sangat panjang agar tidak ada celah desain saat dikodekan.',
    exampleTitle: 'Struktur Halaman File Desain yang Rapi',
    example:
      'Halaman 1: Foundations (Color Variables, Typography Scale, Spacing)\nHalaman 2: Components (Button, Input, Card, Modal dengan Variants)\nHalaman 3: Wireframes / Flows (Alur kasar antar layar)\nHalaman 4: High-Fidelity Screens (lengkap dengan Empty, Loading, & Error states)',
    quizzes: [
      makeQuiz(
        'Apa kelebihan menggunakan fitur *Auto Layout* dibandingkan hanya menyusun objek secara manual di dalam Frame?',
        [
          'Otomatis mewarnai seluruh antarmuka menjadi biru',
          'Menjaga jarak antar elemen dan padding tetap konsisten meski teks di dalam tombol atau kartu bertambah panjang atau berubah ukuran layar',
          'Menghapus seluruh komponen dari file proyek',
          'Mengubah file desain langsung menjadi database SQL',
        ],
        1,
        'Benar! Auto Layout bekerja mirip Flexbox sehingga tombol otomatis melebar rapi ketika label teks diganti, mencegah teks terpotong atau bertumpuk.',
        [
          'Salah. Auto Layout mengatur tata letak dan jarak, bukan warna.',
          '',
          'Salah. Auto Layout justru menjaga komponen tetap terstruktur.',
          'Salah. Auto Layout adalah fitur tata letak antarmuka.',
        ]
      ),
      makeQuiz(
        'Mengapa seorang desainer UI perlu mendesain *Empty State* dan *Error State* sebelum menyerahkan file ke developer?',
        [
          'Hanya sebagai hiasan tambahan jika masih ada sisa waktu',
          'Karena pengguna nyata pasti mengalami kondisi belum ada data atau kesalahan koneksi, sehingga antarmuka tetap informatif dan tidak membingungkan',
          'Karena aplikasi tidak pernah menampilkan data sukses',
          'Agar ukuran file Figma menjadi lebih berat',
        ],
        1,
        'Tepat! Desain untuk kondisi kosong dan gagal adalah bagian nyata dari UX yang sering terlewat jika hanya mendesain skenario ideal ("happy path").',
        [
          'Salah. Kondisi tepi (*edge states*) menentukan kesan keandalan produk di lapangan.',
          '',
          'Salah. Tentu ada *happy path*, tetapi *edge states* wajib ditangani.',
          'Salah. Tujuannya kejelasan komunikasi ke pengguna dan tim teknik.',
        ]
      ),
    ],
  },
  'design-research': {
    summary:
      'Riset pengguna memastikan produk dibangun berdasarkan kebutuhan dan perilaku nyata manusia, bukan sekadar asumsi ruang rapat. Dua pendekatan utamanya adalah **Riset Kualitatif** (wawancara mendalam dan observasi kontekstual pada 5–10 orang untuk menggali alasan "mengapa") dan **Riset Kuantitatif** (survei atau analitik produk untuk mengukur "berapa banyak" dan "seberapa sering").\n\nKesalahan paling umum dalam wawancara pengguna adalah mengajukan **pertanyaan mengarahkan (*leading questions*)** seperti *"Apakah fitur kalender otomatis ini menurutmu keren dan bakal kamu pakai?"* Pertanyaan semacam itu memicu jawaban basa-basi. Sebaliknya, tanyakan perilaku masa lalu mereka: *"Ceritakan terakhir kali Anda lupa jadwal rapat—apa yang Anda lakukan saat itu?"*\n\nDari sisi etika, selalu minta persetujuan (*informed consent*) sebelum merekam, jaga kerahasiaan data pribadi responden, dan beritahu peserta bahwa yang diuji adalah rancangan sistemnya, bukan kecerdasan mereka.',
    exampleTitle: 'Mengubah Pertanyaan Bias Menjadi Pertanyaan Netral',
    example:
      'Bias (buruk)   : "Kalau kami buat fitur pengingat otomatis, pasti sangat membantu kan?"\nNetral (baik)  : "Bagaimana cara Anda melacak tagihan bulanan selama 3 bulan terakhir?"\nLanjutan gali  : "Bagian mana dari cara tersebut yang paling sering merepotkan Anda?"',
    quizzes: [
      makeQuiz(
        'Mengapa menanyakan kejadian masa lalu nyata pengguna lebih akurat dibanding bertanya "Apakah Anda mau memakai fitur ini nanti?"',
        [
          'Karena pengguna umumnya sopan atau terlalu optimistis soal niat masa depan, sedangkan kebiasaan masa lalu mencerminkan perilaku sesungguhnya',
          'Karena masa depan tidak relevan untuk produk digital',
          'Karena pertanyaan masa lalu selalu dijawab dengan satu kata',
          'Karena wawancara tidak boleh membahas masalah pengguna',
        ],
        0,
        'Benar! Prinsip *The Mom Test*: pendapat soal masa depan mudah bias basa-basi, sementara fakta tindakan masa lalu mengungkap masalah dan prioritas asli.',
        [
          '',
          'Salah. Produk dibuat untuk dipakai di masa depan, namun prediktor terkuatnya adalah perilaku historis.',
          'Salah. Pertanyaan masa lalu justru mendorong cerita konkret yang kaya detail.',
          'Salah. Menggali hambatan pengguna justru tujuan inti riset.',
        ]
      ),
      makeQuiz(
        'Manakah contoh pertanyaan wawancara riset pengguna yang bersifat netral dan terbuka?',
        [
          'Bukankah tampilan lama terlalu membingungkan?',
          'Ceritakan langkah-langkah yang biasa Anda lakukan saat membandingkan harga sebelum membeli barang.',
          'Pilih antara suka sekali atau sangat suka dengan tombol kuning kami.',
          'Kenapa Anda tidak menggunakan fitur pencarian kami?',
        ],
        1,
        'Tepat! Pertanyaan ini bebas asumsi dan mengundang responden menjelaskan alur kerja alaminya sendiri.',
        [
          'Salah. Kata "terlalu membingungkan" menggiring jawaban responden.',
          '',
          'Salah. Pilihan jawabannya memaksa penilaian positif.',
          'Salah. Nada menghakimi membuat responden defensif alih-alih jujur.',
        ]
      ),
    ],
  },
  'design-personas': {
    summary:
      'Setelah wawancara atau observasi selesai, data mentah yang berserakan perlu disintesis agar menghasilkan arah desain yang konkret. Metode paling populer adalah **Affinity Mapping**: menuliskan setiap kutipan fakta, hambatan, dan tujuan pengguna pada kartu terpisah lalu mengelompokkannya berdasarkan kesamaan pola tema.\n\nDari pola nyata tersebut, tim dapat merangkum **User Persona** dan **Jobs-to-be-Done (JTBD)**—yakni peran apa yang ingin diselesaikan pengguna lewat produk ("Saat saya baru pindah kota, saya ingin membandingkan biaya kos aman dekat stasiun tanpa ditipu").\n\nAturan etika dan akurasi terpenting: **jangan pernah mengarang persona fiktif** ("Budi, 25 tahun, suka kopi") jika datanya tidak berasal dari wawancara atau riset lapangan. Persona rekaan (*proto-persona* tanpa validasi) berbahaya karena membuat tim seolah-olah punya bukti padahal hanya memproyeksikan selera pribadi.',
    exampleTitle: 'Format Sintesis Insight Berbasis Bukti Nyata',
    example:
      'Tema: Ketidakpastian Ongkos Kirim\n- Bukti (4 dari 6 responden): Berhenti di halaman checkout karena biaya ongkir baru muncul paling akhir.\n- Insight: Pengguna perlu estimasi rentang ongkir sejak halaman keranjang.\n- Peluang desain ("How Might We"): Bagaimana kita menampilkan estimasi total biaya sejak awal tanpa memperpanjang form alamat?',
    quizzes: [
      makeQuiz(
        'Apa bahaya utama membuat *User Persona* secara fiktif tanpa melakukan riset atau wawancara pengguna terlebih dahulu?',
        [
          'Persona fiktif otomatis memperlambat koneksi internet',
          'Tim akan membangun solusi berdasarkan asumsi pribadi yang terbungkus seolah-olah fakta riset sehingga berisiko tidak terpakai pasar',
          'Persona fiktif melanggar hak cipta font',
          'Developer tidak bisa memakai warna gelap jika ada persona',
        ],
        1,
        'Benar! Persona hanya berguna jika seluruh tujuan, hambatan, dan konteksnya merangkum pola temuan riset nyata.',
        [
          'Salah. Masalahnya bukan performa teknis melainkan relevansi produk.',
          '',
          'Salah. Tidak berkaitan dengan lisensi font.',
          'Salah. Tidak ada hubungannya dengan mode warna.',
        ]
      ),
      makeQuiz(
        'Apa fungsi teknik *Affinity Mapping* setelah sesi wawancara riset selesai?',
        [
          'Menghitung biaya server bulanan',
          'Mengelompokkan temuan, kutipan, dan kendala responden berdasarkan kesamaan pola agar prioritas masalah terlihat jelas',
          'Menggambar ikon 3D untuk halaman beranda',
          'Menghapus seluruh jawaban responden yang mengkritik produk',
        ],
        1,
        'Tepat! Affinity Mapping menyatukan ratusan catatan terpisah menjadi tema-tema masalah paling dominan.',
        [
          'Salah. Ini metode sintesis data riset kualitatif.',
          '',
          'Salah. Itu tahap desain visual atau aset.',
          'Salah. Kritik responden justru sumber temuan paling berharga.',
        ]
      ),
    ],
  },
  'design-ia': {
    summary:
      'Information Architecture (IA) adalah seni menata struktur halaman, kategori menu, pencarian, dan penamaan (*labeling*) agar pengguna selalu tahu di mana mereka berada, di mana informasi yang mereka cari, dan ke mana harus melangkah berikutnya.\n\nSalah satu metode riset klasik untuk merancang struktur menu sesuai cara berpikir pengguna—bukan sesuai struktur organisasi internal perusahaan—adalah **Card Sorting** (meminta pengguna mengelompokkan topik kartu dan memberi nama kategorinya sendiri) serta **Tree Testing** (menguji apakah pengguna berhasil menemukan item tertentu di dalam susunan menu teks polos sebelum desain visual dibuat).\n\nPenamaan label menu harus memakai bahasa pengguna yang jelas dan lugas (misalnya "Tagihan & Pembayaran" ketimbang istilah internal membingungkan seperti "Solusi Finansial Terpadu"), serta membatasi kedalaman klik agar informasi penting tidak terkubur terlalu dalam.',
    exampleTitle: 'Memperbaiki Label & Struktur Menu Berbasis Tugas',
    example:
      'Struktur Berbasis Departemen (membingungkan):\n[Tentang Kami] [Layanan Prima] [Portal Informasi] [Ruang Sinergi]\n\nStruktur Berbasis IA Pengguna (jelas):\n[Produk] [Harga & Paket] [Panduan Bantuan] [Riwayat Pesanan]',
    quizzes: [
      makeQuiz(
        'Metode uji apakah yang tepat untuk mengevaluasi apakah struktur menu dan label kategori mudah ditebak oleh pengguna tanpa pengaruh warna atau ilustrasi?',
        [
          'Tree Testing',
          'Color Grading',
          'Stress Testing Server',
          'Animation Prototyping',
        ],
        0,
        'Benar! Tree Testing menyajikan hirarki menu dalam bentuk teks sederhana lalu meminta pengguna mencari topik tertentu untuk menguji kejernihan label dan struktur.',
        [
          '',
          'Salah. Color grading berkaitan dengan pengeditan warna visual/video.',
          'Salah. Stress testing menguji ketahanan beban teknis server.',
          'Salah. Animation prototyping menguji transisi gerak antarmuka.',
        ]
      ),
      makeQuiz(
        'Mengapa penamaan menu (labeling) sebaiknya menggunakan kata sehari-hari yang dipahami pengguna daripada istilah internal perusahaan?',
        [
          'Karena kata sehari-hari selalu lebih pendek dua huruf',
          'Karena pengguna menebak isi halaman hanya dari teks menu dalam hitungan detik; istilah asing internal membuat mereka ragu atau salah klik',
          'Karena istilah perusahaan dilarang oleh HTML',
          'Agar pengguna tidak perlu menggunakan fitur pencarian selamanya',
        ],
        1,
        'Tepat! Label yang jernih langsung mencocokkan model mental pengguna terhadap halaman tujuan.',
        [
          'Salah. Yang utama adalah kejelasan makna, bukan sekadar panjang huruf.',
          '',
          'Salah. HTML mendukung teks apa saja.',
          'Salah. Pencarian tetap berguna, namun navigasi utama harus mudah dipahami sendiri.',
        ]
      ),
    ],
  },
  'design-flows': {
    summary:
      'Sebelum menyentuh warna, ikon, atau gaya visual akhir, desainer merancang **User Flows** (diagram alur keputusan dan langkah dari titik masuk hingga tujuan selesai, misalnya alur reset kata sandi atau alur checkout) diikuti oleh **Wireframes** (sketsa kerangka tata letak hitam-putih berketelitian rendah hingga menengah).\n\nMembuat wireframe di kertas atau kotak abu-abu sederhana punya keuntungan besar: Anda dan pemangku kepentingan dapat berfokus menilai apakah urutan langkahnya logis, apakah informasi penting sudah ada, dan bagaimana skenario gagal ditangani—tanpa terdistraksi debat soal suka atau tidak suka terhadap warna biru.\n\nPastikan setiap User Flow mencatat percabangan (*decision nodes*): apa yang terjadi jika pengguna belum login, jika saldo kurang, atau jika mereka menekan tombol Kembali di tengah proses.',
    exampleTitle: 'Contoh Alur Tugas & Sketsa Wireframe Checkout',
    example:
      'User Flow: [Keranjang] -> (Sudah Login?) --Tidak--> [Login/Guest] -> [Isi Alamat] -> [Pilih Ongkir] -> [Bayar] -> [Konfirmasi]\n                                        |--Ya------------------------------------^\n\nDi Wireframe: Cukup kotak abu-abu berlabel [Ringkasan Belanja], [Input Alamat], [Tombol Lanjut Bayar] tanpa foto produk dulu.',
    quizzes: [
      makeQuiz(
        'Mengapa disarankan membuat wireframe hitam-putih (low-fidelity) sebelum masuk ke desain visual penuh warna?',
        [
          'Agar tim dan penguji fokus memvalidasi struktur informasi dan kelogisan alur langkah tanpa terdistraksi urusan estetika warna atau font',
          'Karena software desain tidak bisa memberi warna pada tahap awal',
          'Untuk memperlama jadwal proyek tanpa alasan',
          'Karena wireframe tidak boleh memiliki tombol sama sekali',
        ],
        0,
        'Benar! Mengubah susunan kotak di wireframe sangat murah dan cepat dibandingkan merombak puluhan layar visual yang sudah diwarnai rapi.',
        [
          '',
          'Salah. Ini keputusan metodologi yang disengaja demi kecepatan iterasi.',
          'Salah. Wireframe justru menghemat waktu dengan mencegah revisi besar di akhir.',
          'Salah. Wireframe tetap menggambarkan tombol dan interaksi utama dalam bentuk skema sederhana.',
        ]
      ),
      makeQuiz(
        'Elemen penting apa yang sering terlupa saat menggambar *User Flow* oleh pemula?',
        [
          'Mewarnai garis panah dengan warna pelangi',
          'Menyertakan cabang kondisi alternatif dan error (misalnya input tidak valid, belum login, atau stok habis)',
          'Menulis kode backend Python di dalam diagram',
          'Menghapus seluruh titik awal dan titik selesai',
        ],
        1,
        'Tepat! Alur produk nyata selalu punya percabangan keputusan dan jalur pemulihan error selain jalur mulus (*happy path*).',
        [
          'Salah. Warna panah hanya alat bantu visual sekunder.',
          '',
          'Salah. User flow berfokus pada alur interaksi pengguna, bukan kode implementasi.',
          'Salah. Titik mulai dan tujuan selesai wajib jelas.',
        ]
      ),
    ],
  },
  'design-components': {
    summary:
      'Design System adalah sumber kebenaran tunggal (*single source of truth*) yang menyatukan prinsip desain, **Design Tokens** (variabel baku untuk warna, ukuran teks, jarak, radius sudut, dan bayangan), serta pustaka **UI Components** yang dapat dipakai ulang lengkap dengan aturan penggunaannya.\n\nSetiap komponen profesional dirancang dengan varian terstruktur: misalnya tombol memiliki hierarki (`Primary`, `Secondary`, `Ghost`), ukuran (`Small`, `Medium`, `Large`), dan seluruh status interaksi (`Default`, `Hover`, `Focus`, `Active`, `Disabled`, `Loading`).\n\nMembangun Design System bukan berarti membuat semua komponen kaku sekaligus di hari pertama; mulailah dari pola yang memang paling sering berulang di produk nyata lalu dokumentasikan kapan sebuah komponen boleh dipakai—misalnya perbedaan kapan memakai Radio Button (pilih 1 dari sedikit opsi terlihat) vs Dropdown (banyak opsi) vs Checkbox (pilih banyak).',
    exampleTitle: 'Anatomi Design Tokens & Status Komponen Tombol',
    example:
      'Tokens:\n- color.action.primary = #FFDE59\n- border.width.default = 2px\n- radius.control = 12px\n\nVariants Button:\n- Hierarki : Primary (1 per layar utama) | Secondary | Danger\n- States   : Default | Hover | Focus-Visible (ring jelas!) | Disabled | Loading',
    quizzes: [
      makeQuiz(
        'Apa peran *Design Tokens* (seperti `color-text-primary` atau `space-md`) di dalam sebuah Design System?',
        [
          'Sebagai kupon diskon untuk membeli lisensi gambar',
          'Menyimpan nilai keputusan desain (warna, jarak, radius) dalam nama semantik agar sinkron antara desain dan kode',
          'Mengganti seluruh nama pengguna di database',
          'Menghapus semua batas bingkai pada kartu antarmuka',
        ],
        1,
        'Benar! Dengan token semantik, perubahan tema (misal Light ke Dark Mode) cukup memperbarui nilai token tanpa mengubah setiap komponen satu per satu.',
        [
          'Salah. Design token adalah istilah teknis variabel sistem desain.',
          '',
          'Salah. Tidak berkaitan dengan data pengguna.',
          'Salah. Border justru bisa diatur nilainya lewat token tersendiri.',
        ]
      ),
      makeQuiz(
        'Komponen kontrol formulir manakah yang paling tepat saat pengguna harus memilih **satu** pilihan dari 3 opsi singkat yang mudah dibandingkan?',
        [
          'Checkbox multi-pilih',
          'Radio Buttons',
          'Textarea panjang',
          'Tooltip hover',
        ],
        1,
        'Tepat! Radio buttons menampilkan seluruh 3 opsi langsung di layar dan membatasi pilihan tepat satu tanpa perlu klik ekstra membuka dropdown.',
        [
          'Salah. Checkbox memungkinkan pengguna memilih lebih dari satu atau nol opsi.',
          '',
          'Salah. Textarea untuk input teks bebas panjang.',
          'Salah. Tooltip hanya menampilkan keterangan singkat, bukan input pilihan.',
        ]
      ),
    ],
  },
  'design-prototype-topic': {
    summary:
      'Prototipe interaktif menghubungkan layar statis menjadi simulasi produk yang bisa diklik, digeser (*scroll*), atau diisi oleh pengguna untuk menguji apakah alur logika berjalan mulus sebelum satu baris kode produksi ditulis. Tingkat kesetiaannya bisa bervariasi: *low-fidelity* (sketsa kertas/layar kasar untuk uji konsep cepat) hingga *high-fidelity* (tampilan dan mikrointeraksi nyaris seperti aplikasi jadi).\n\nKunci membuat prototipe yang efektif adalah memfokuskan interaktivitas hanya pada **alur tugas kritis yang hendak diuji** (misalnya alur mendaftar atau memesan tiket), bukan membuang waktu menyambungkan tautan "Kebijakan Privasi" atau animasi dekoratif yang tidak sedang diuji.\n\nDengan prototipe, menemukan masalah besar membutuhkan biaya perbaikan menit atau jam saja—jauh lebih murah dibanding menemukannya setelah aplikasi sudah dirilis ke publik.',
    exampleTitle: 'Ruang Lingkup Prototipe Uji Alur Pemesanan',
    example:
      'Yang wajib interaktif: \n1. Klik "Pilih Jadwal" -> berpindah ke layar kursi.\n2. Klik 1 kursi -> tombol "Lanjut" aktif.\n3. Klik "Lanjut" -> layar ringkasan pembayaran.\n\nYang cukup statis: Menu footer, halaman profil sampingan, dan animasi loading dekoratif.',
    quizzes: [
      makeQuiz(
        'Apa tujuan utama membuat prototipe interaktif sebelum tahap pemrograman penuh dimulai?',
        [
          'Memastikan aplikasi langsung bisa memproses transaksi uang sungguhan',
          'Menguji kelancaran alur interaksi dan menemukan kebingungan pengguna dengan biaya perubahan yang masih sangat rendah',
          'Mengganti seluruh kebutuhan backend dan server secara permanen',
          'Menulis seluruh dokumentasi API server',
        ],
        1,
        'Benar! Prototipe adalah simulasi murah dan cepat untuk menguji apakah rancangan benar-benar masuk akal di tangan pengguna.',
        [
          'Salah. Prototipe tidak terhubung ke sistem pembayaran produksi.',
          '',
          'Salah. Aplikasi final tetap harus dibangun oleh engineering dengan backend dan keamanan penuh.',
          'Salah. Dokumentasi API disusun terpisah oleh tim rekayasa.',
        ]
      ),
      makeQuiz(
        'Prinsip apa yang sebaiknya diterapkan saat menentukan bagian mana yang dibuat interaktif di prototipe uji?',
        [
          'Buat interaktif seluruh halaman termasuk syarat & ketentuan agar sempurna 100%',
          'Fokus pada alur skenario utama yang relevan dengan pertanyaan riset yang sedang diuji',
          'Jangan sambungkan satu pun tombol agar pengguna menebak sendiri',
          'Hanya tampilkan halaman login tanpa layar tugas utama',
        ],
        1,
        'Tepat! Fokus pada tugas kritis membuat prototipe cepat selesai, siap diuji dalam hitungan jam, dan menghasilkan masukan paling berdampak.',
        [
          'Kurang tepat. Menyambungkan semua hal yang tidak diuji membuang waktu tanpa menambah insight.',
          '',
          'Kurang tepat. Tanpa tautan interaktif, pengalaman navigasi tidak bisa diamati.',
          'Kurang tepat. Justru fitur inti nilai produk yang paling perlu diuji terlebih dahulu.',
        ]
      ),
    ],
  },
  'design-usability': {
    summary:
      'Usability Testing menguji seberapa mudah dan nyaman produk dipakai oleh manusia nyata dengan meminta peserta menyelesaikan skenario tugas spesifik sambil **berpikir keras (*think-aloud protocol*)** sementara fasilitator mengamati tanpa ikut campur mengarahkan.\n\nAturan emas selama sesi uji berlangsung: **tahan keinginan untuk membantu atau menjelaskan** ketika peserta tampak kebingungan atau mengklik tombol yang salah. Justru momen ragu, salah klik, dan pertanyaan peserta ("Lho, ini harus pencet yang mana?") adalah emas riset yang menyingkap kekurangan desain Anda!\n\nDengan 5 peserta yang mewakili pengguna target, sebagian besar masalah kegunaan terbesar sudah terlihat. Catat metrik keberhasilan tugas (*task completion*), waktu penyelesaian, dan titik macet lalu urutkan perbaikannya berdasarkan tingkat keparahan dampak ke pengguna.',
    exampleTitle: 'Skenario Tugas Usability Test yang Baik',
    example:
      'Instruksi lemah: "Coba klik ikon filter di kanan atas lalu urutkan dari termurah."\nInstruksi baik : "Bayangkan Anda mencari sepatu lari dengan budget maksimal Rp500.000. Tunjukkan bagaimana Anda menemukannya di halaman ini."\n\nPengamatan kunci: Di detik mana peserta berhenti ragu? Label apa yang salah ia kira tombol?',
    quizzes: [
      makeQuiz(
        'Apa yang sebaiknya dilakukan fasilitator saat peserta *Usability Testing* mengklik tombol yang salah dan tampak ragu?',
        [
          'Langsung menunjuk tombol yang benar di layar agar cepat selesai',
          'Mengamati diam, mencatat apa yang membuat peserta mengira tombol itu benar, atau bertanya lembut "Apa yang sedang Anda harapkan terjadi barusan?"',
          'Menghentikan tes dan menyatakan peserta gagal memakai komputer',
          'Meminta peserta membaca buku manual sepanjang 30 halaman terlebih dahulu',
        ],
        1,
        'Benar! Diam mengamati dan menggali ekspektasi peserta mengungkap celah antara desain Anda dan cara berpikir pengguna.',
        [
          'Salah. Membantu peserta menutupi cacat desain yang di dunia nyata tidak akan ada fasilitator mendampingi.',
          '',
          'Salah. Jika pengguna kesulitan, desainnya yang perlu diperbaiki, bukan menyalahkan pengguna.',
          'Salah. Antarmuka yang baik harus jelas dipakai secara intuitif tanpa manual tebal.',
        ]
      ),
      makeQuiz(
        'Mengapa skenario tugas saat *Usability Testing* tidak boleh menyebutkan nama tombol atau menu persis seperti yang ada di layar?',
        [
          'Karena dapat memberi petunjuk gratis sehingga kita tidak tahu apakah pengguna benar-benar menemukan tombol itu secara mandiri',
          'Karena peserta tes tidak bisa membaca label tombol',
          'Karena semua tombol harus tidak berlabel',
          'Supaya durasi tes berlangsung selama 5 jam',
        ],
        0,
        'Tepat! Tugas harus menggambarkan tujuan nyata pengguna, bukan menjadi instruksi dikte klik demi klik.',
        [
          '',
          'Salah. Peserta membaca label, justru kemampuan mereka menafsirkan label itulah yang sedang diuji.',
          'Salah. Tombol wajib memiliki label atau aksesibilitas yang jelas.',
          'Salah. Sesi usability test umumnya cukup 30–45 menit.',
        ]
      ),
    ],
  },
  'design-accessibility': {
    summary:
      'Aksesibilitas (a11y) memastikan situs dan aplikasi dapat dipakai secara bermartabat oleh semua orang—termasuk pengguna dengan gangguan penglihatan (buta warna, low vision, pembaca layar/screen reader), gangguan motorik (navigasi penuh lewat keyboard Tab tanpa mouse), maupun dalam situasi sementara seperti menatap layar di bawah sinar matahari terik.\n\nBerlandaskan standar internasional **WCAG** (prinsip *Perceivable, Operable, Understandable, Robust*), praktik wajib mencakup: rasio kontras teks minimal 4.5:1, cincin fokus (*focus indicator*) yang jelas terlihat saat berpindah elemen via tombol `Tab`, label teks eksplisit pada setiap input form dan tombol ikon (`aria-label`), serta teks alternatif (`alt`) deskriptif pada gambar informatif.\n\nMerancang aksesibilitas sejak sketsa awal jauh lebih mudah dan murah dibanding menambalnya setelah aplikasi terlanjur dirilis—dan hasilnya membuat produk lebih nyaman bagi **seluruh** pengguna.',
    exampleTitle: 'Audit Aksesibilitas 5 Poin Sebelum Rilis',
    example:
      '1. Kontras teks >= 4.5:1 (judul besar >= 3:1).\n2. Coba pakai aplikasi HANYA dengan keyboard (Tab, Shift+Tab, Enter, Esc) -> semua aksi harus terjangkau.\n3. Pastikan `:focus-visible` tidak dihapus (`outline: none` tanpa pengganti dilarang).\n4. Setiap `<input>` punya `<label>` jelas (bukan mengandalkan placeholder saja).\n5. Ukuran sentuh minimal 44×44 px di mobile.',
    quizzes: [
      makeQuiz(
        'Mengapa mengandalkan teks `placeholder` di dalam kotak input tanpa `<label>` eksternal merupakan masalah aksesibilitas?',
        [
          'Karena placeholder otomatis hilang begitu pengguna mulai mengetik dan sering kali memiliki kontras terlalu pudar bagi pengguna low-vision',
          'Karena HTML tidak mengizinkan atribut placeholder',
          'Karena placeholder mengubah seluruh form menjadi huruf kapital',
          'Karena mouse tidak bisa mengklik input yang punya label',
        ],
        0,
        'Benar! Ketika teks menghilang saat diketik, pengguna mudah lupa apa yang diminta kolom tersebut (terutama pada form panjang), dan pembaca layar mengandalkan `<label>`.',
        [
          '',
          'Salah. HTML mendukung `placeholder`, tetapi hanya sebagai contoh singkat, bukan pengganti `<label>`.',
          'Salah. Placeholder tidak memaksa huruf kapital.',
          'Salah. Label justru memperluas area klik yang memfokuskan input terkait.',
        ]
      ),
      makeQuiz(
        'Apa dampak negatif jika CSS menghapus garis fokus (`outline: none`) tanpa memberi gaya `:focus-visible` pengganti?',
        [
          'Pengguna yang bernavigasi memakai keyboard (tombol Tab) tidak bisa melihat tombol atau tautan mana yang sedang aktif terpilih',
          'Warna latar belakang halaman otomatis berubah hitam',
          'Gambar di halaman tidak akan dimuat',
          'Seluruh tombol menjadi otomatis terklik sendiri',
        ],
        0,
        'Tepat! Indikator fokus adalah penunjuk posisi utama bagi pengguna keyboard dan penderita gangguan motorik atau penglihatan.',
        [
          '',
          'Salah. Menghapus outline tidak mengubah warna latar belakang.',
          'Salah. Pemuatan gambar tidak terpengaruh oleh gaya fokus.',
          'Salah. Tombol tidak terklik sendiri, melainkan kursor fokusnya menjadi tak terlihat.',
        ]
      ),
    ],
  },

  // ============================================================================
  // BLENDER 3D (12 topik)
  // ============================================================================
  'blender-interface': {
    summary:
      'Antarmuka Blender berpusat pada ruang kerja 3D (**3D Viewport**), daftar hierarki objek di kanan atas (**Outliner**), panel pengaturan detail (**Properties Editor**), dan garis waktu animasi di bawah (**Timeline**). Menguasai navigasi kamera di viewport adalah keterampilan menit pertama yang wajib lancar: gunakan tombol tengah mouse (**MMB** drag) untuk mengorbit sudut pandang, **Shift + MMB** untuk menggeser (Pan), dan gulir roda mouse untuk Zoom.\n\nAnda juga dapat menekan tombol angka pada Numpad (`1` depan, `3` samping kanan, `7` atas, `5` beralih perspektif/ortografik, `.` untuk memfokuskan kamera ke objek terpilih). Jika memakai laptop tanpa numpad, gunakan tombol tilde `` ` `` untuk memunculkan menu pie arah pandangan atau aktifkan *Emulate Numpad* di Preferences.\n\nBlender bekerja dengan sistem **Mode**: **Object Mode** untuk menata posisi objek secara keseluruhan, **Edit Mode** (`Tab`) untuk membentuk titik/garis/bidang objek, serta **Sculpt/Shading/Render** sesuai tahapan produksi.',
    exampleTitle: 'Pintas Wajib Navigasi & Mode Dasar Blender',
    example:
      'Navigasi Viewport:\n- Orbit : Tengah Mouse (MMB)\n- Pan   : Shift + MMB\n- Focus : Numpad . (atau ~ -> View Selected)\n- Mode  : Tab (beralih Object Mode <-> Edit Mode)\n- Search: F3 (mencari perintah apa pun berdasarkan nama)',
    quizzes: [
      makeQuiz(
        'Apa perbedaan fungsi utama antara *Object Mode* dan *Edit Mode* di Blender?',
        [
          'Object Mode mengatur objek sebagai satu kesatuan di scene (posisi, skala, rotasi objek), sedangkan Edit Mode memodifikasi struktur pembentuknya (vertex, edge, face)',
          'Object Mode hanya untuk membuat video, Edit Mode hanya untuk menulis teks',
          'Edit Mode menghapus seluruh lampu di scene',
          'Keduanya hanya perbedaan warna tema tampilan saja',
        ],
        0,
        'Benar! Tekan `Tab` untuk beralih cepat antara menata posisi objek utuh (Object Mode) dan memahat detail geometrinya (Edit Mode).',
        [
          '',
          'Salah. Keduanya digunakan langsung pada pemodelan 3D.',
          'Salah. Lampu tetap ada di Outliner dan scene.',
          'Salah. Keduanya membuka alat manipulasi yang benar-benar berbeda.',
        ]
      ),
      makeQuiz(
        'Tombol pintas apa yang dipakai di Blender untuk memfokuskan pandangan kamera viewport langsung ke objek yang sedang terpilih?',
        [
          'Ctrl + Q',
          'Numpad . (titik) atau View -> Frame Selected',
          'Alt + F4',
          'X',
        ],
        1,
        'Tepat! `Numpad .` (atau `~` -> View Selected) langsung memusatkan orbit dan zoom ke objek yang dipilih agar Anda tidak tersesat di ruang 3D.',
        [
          'Salah. `Ctrl + Q` adalah pintasan keluar dari program Blender.',
          '',
          'Salah. Itu menutup jendela aplikasi sistem.',
          'Salah. Tombol `X` memunculkan menu Delete untuk menghapus objek.',
        ]
      ),
    ],
  },
  'blender-mesh': {
    summary:
      'Hampir seluruh objek 3D di Blender tersusun dari **Mesh**, yaitu jaring geometri yang dibangun oleh tiga komponen dasar di Edit Mode: **Vertex** (titik sudut, pintasan `1`), **Edge** (garis penghubung dua vertex, pintasan `2`), dan **Face** (permukaan bidang tertutup, pintasan `3`).\n\nPeralatan pemodelan inti yang paling sering dipakai adalah: **Extrude (`E`)** untuk menarik keluar bidang/garis baru, **Inset (`I`)** untuk membuat bingkai di dalam sebuah bidang, **Loop Cut (`Ctrl + R`)** untuk menambah segmen potongan keliling guna menambah detail, dan **Bevel (`Ctrl + B`)** untuk menumpulkan sudut tajam agar memantulkan cahaya lebih realistis.\n\nSelain mengedit langsung secara destruktif, Blender unggul lewat **Modifiers** (panel ikon kunci pas)—seperti *Mirror* (memodelkan separuh objek simetris lalu dicerminkan otomatis), *Subdivision Surface* (menghaluskan bentuk kotak menjadi kurva organik), dan *Solidify* (memberi ketebalan pada bidang tipis)—yang bersifat non-destruktif sehingga mudah diubah kapan saja.',
    exampleTitle: 'Alur Membuat Gelas Sederhana Tanpa Merusak Mesh Awal',
    example:
      '1. Shift+A -> Cylinder.\n2. Tab ke Edit Mode -> pilih Face paling atas -> tekan X (Delete Faces).\n3. Tambah Modifier: Solidify (beri ketebalan dinding gelas).\n4. Tambah Modifier: Subdivision Surface (haluskan lekukan) + klik kanan -> Shade Smooth.',
    quizzes: [
      makeQuiz(
        'Apa keunggulan utama menggunakan *Modifiers* (seperti Mirror atau Subdivision Surface) dibanding langsung mengubah semua detail secara manual di Edit Mode?',
        [
          'Modifiers bersifat non-destruktif: Anda bisa mengatur ulang tingkat kehalusan, mematikan, atau mengubah urutan efeknya kapan saja tanpa merusak mesh dasar yang ringan',
          'Modifiers otomatis mengunggah model ke internet',
          'Modifiers mengganti seluruh vertex menjadi berkas audio',
          'Modifiers hanya berfungsi di sistem operasi Linux',
        ],
        0,
        'Benar! Bekerja secara non-destruktif menjaga mesh dasar tetap sederhana dan cepat diedit sebelum benar-benar perlu di-"Apply".',
        [
          '',
          'Salah. Modifiers bekerja sepenuhnya lokal pada geometri.',
          'Salah. Modifiers tetap mengolah geometri 3D.',
          'Salah. Fitur Modifiers identik di Windows, macOS, dan Linux.',
        ]
      ),
      makeQuiz(
        'Alat manakah yang paling tepat dipakai untuk membagi sudut tajam meja menjadi pinggiran miring halus yang mampu menangkap pantulan cahaya (*highlight*)?',
        [
          'Bevel (`Ctrl + B`)',
          'Delete (`X`)',
          'Parent (`Ctrl + P`)',
          'Hide (`H`)',
        ],
        0,
        'Tepat! Di dunia nyata nyaris tidak ada sudut tajam matematis 90 derajat sempurna; *Bevel* memberi pinggiran halus yang memantulkan cahaya realistis.',
        [
          '',
          'Salah. `X` menghapus elemen.',
          'Salah. `Ctrl + P` menghubungkan hierarki induk-anak antar objek.',
          'Salah. `H` menyembunyikan objek dari viewport.',
        ]
      ),
    ],
  },
  'blender-transform': {
    summary:
      'Tiga transformasi inti di Blender memiliki pintasan super cepat yang dikombinasikan dengan sumbu koordinat dunia (**X**, **Y**, **Z**): **Grab/Move (`G`)** untuk memindahkan, **Rotate (`R`)** untuk memutar, dan **Scale (`S`)** untuk mengubah ukuran. Menekan `G` lalu `Z` lalu `2` langsung memindahkan objek tepat 2 meter ke atas tanpa menyeret bebas yang tidak presisi.\n\nSalah satu jebakan terbesar pemula adalah lupa melakukan **Apply Scale (`Ctrl + A` -> Scale)** setelah menskalakan objek di Object Mode. Jika nilai skala sebuah objek tidak seragam (misal `X=1, Y=1, Z=3`), alat Bevel dan UV Unwrap akan terlihat gepeng atau melar! Membiasakan Apply Scale memastikan ukuran kembali ke `1, 1, 1` dengan bentuk tetap sesuai.\n\nUntuk menjaga proyek besar tetap rapi, atur **Origin Point** (titik pusat putar/pivot objek, misalnya di engsel pintu), gunakan penamaan objek jelas (bukan `Cube.047`), serta kelompokkan objek ke dalam **Collections** (seperti `Props`, `Lighting`, `Architecture`) di Outliner.',
    exampleTitle: 'Kombinasi Pintas Transformasi Presisi + Apply Scale',
    example:
      '- G + X + 1.5 + Enter : Geser tepat 1,5 meter di sumbu X.\n- R + Z + 90 + Enter  : Putar 90 derajat terhadap sumbu vertikal Z.\n- S + Shift+Z         : Perbesar/perkecil sumbu X & Y saja tanpa mengubah tinggi Z!\n- Ctrl + A -> Scale   : Wajib sebelum Bevel/Sculpt/UV agar skala kembali (1, 1, 1).',
    quizzes: [
      makeQuiz(
        'Mengapa penting menjalankan *Apply Scale* (`Ctrl + A` -> Scale) setelah mengubah proporsi objek di Object Mode sebelum melakukan Bevel atau UV Unwrap?',
        [
          'Karena jika skala sumbu tidak seragam (bukan 1, 1, 1), perhitungan Bevel, Inset, dan pemetaan UV akan ikut tertarik gepeng atau melar',
          'Karena Apply Scale otomatis memberi warna merah pada objek',
          'Karena tanpa Apply Scale objek tidak bisa diputar lagi',
          'Untuk menghapus objek dari Outliner',
        ],
        0,
        'Benar! Alat di Edit Mode bekerja pada data mesh sebelum skala objek diterapkan; skala non-seragam membuat hasil Bevel tampak miring sebelah.',
        [
          'Salah. Apply Scale mengubah data transformasi matematis, bukan material.',
          '',
          'Salah. Objek tetap bisa diputar, namun proporsi alat pemodelan akan terdistorsi.',
          'Salah. Objek tetap berada di tempatnya dengan skala ternormalisasi menjadi 1.0.',
        ]
      ),
      makeQuiz(
        'Apa fungsi *Collections* di jendela Outliner Blender?',
        [
          'Menghitung total biaya listrik saat rendering',
          'Mengelompokkan objek-objek terkait (seperti furnitur, lampu, kamera) layaknya folder agar mudah disembunyikan, dikunci, atau diorganisasi',
          'Menggabungkan seluruh objek secara permanen menjadi satu mesh',
          'Mengubah ukuran tekstur gambar',
        ],
        1,
        'Tepat! Collections menjaga scene kompleks tetap tertib dan memungkinkan Anda mematikan tampilan atau render satu grup objek sekaligus.',
        [
          'Salah. Collections adalah sistem organisasi hierarki scene.',
          '',
          'Salah. Menggabungkan mesh memakai `Ctrl + J` (Join), sedangkan Collections tetap menjaga objek terpisah.',
          'Salah. Pengaturan tekstur berada di Shader/Image Editor.',
        ]
      ),
    ],
  },
  'blender-topology': {
    summary:
      'Topology adalah cara bagaimana titik, garis, dan bidang saling terhubung menyusun permukaan model 3D. Topologi yang baik didominasi oleh **Quads** (bidang berempat sisi), memiliki **Edge Loops** yang mengalir rapi mengikuti kontur bentuk atau lipatan otot, serta menghindari **N-gons** (bidang bersisi lima atau lebih) dan **Triangles** pada permukaan melengkung atau karakter yang akan dianimasikan.\n\nMengapa topologi penting? Saat model dihaluskan dengan Subdivision Surface atau ditekuk tulangnya (*rigging*), aliran quad yang teratur melentur halus tanpa lipatan aneh (*pinching*). Sebaliknya, N-gons pada permukaan lengkung sering memicu artefak bayangan hitam saat dirender.\n\nHal lain yang sering membingungkan pemula adalah **Face Normals** (arah hadap sisi luar-dalam bidang). Jika tekstur tampak hilang atau pencahayaan tampak terbalik hitam, aktifkan overlay *Face Orientation* (biru = menghadap luar benar, merah = terbalik) lalu jalankan `Shift + N` di Edit Mode untuk memperbaiki arah normals secara instan.',
    exampleTitle: 'Diagnostik Cepat Topologi & Normals di Edit Mode',
    example:
      '1. Cek Face Orientation di menu Viewport Overlays -> pastikan semua sisi luar berwarna BIRU (jika MERAH: tekan A lalu Shift + N).\n2. Cek dobel vertex bertumpuk: tekan A -> M (Merge) -> By Distance.\n3. Hindari N-gons (>4 sudut) di area lengkung dengan menyambungkan vertex memakai pisau (K) atau Join (J).',
    quizzes: [
      makeQuiz(
        'Jenis poligon manakah yang paling ideal mendominasi permukaan model 3D yang akan diberi Subdivision Surface dan dianimasikan?',
        [
          'N-gons (bidang dengan 7–10 sisi)',
          'Quads (bidang dengan tepat 4 sisi)',
          'Garis melayang tanpa bidang (loose edges)',
          'Titik tunggal tanpa sambungan',
        ],
        1,
        'Benar! Quads membentuk *edge loops* yang mudah diprediksi saat dibagi ulang oleh Subdivision maupun ditekuk oleh animasi.',
        [
          'Salah. N-gons sering memicu shading artefak saat permukaan melengkung atau terdeformasi.',
          '',
          'Salah. Garis tanpa bidang tidak terender sebagai permukaan solid.',
          'Salah. Vertex lepas tidak membentuk permukaan.',
        ]
      ),
      makeQuiz(
        'Apa fungsi pintasan `Shift + N` pada objek yang seluruh komponennya terseleksi di Edit Mode?',
        [
          'Menghapus seluruh bidang objek',
          'Menghitung ulang arah Face Normals (Recalculate Outside) agar seluruh sisi luar menghadap benar',
          'Membuka proyek baru yang kosong',
          'Membuat animasi putaran 360 derajat',
        ],
        1,
        'Tepat! Normals yang terbalik menyebabkan masalah shading, pencetakan 3D, maupun tekstur di game engine; `Shift + N` memperbaikinya langsung.',
        [
          'Salah. Menghapus memakai tombol `X`.',
          '',
          'Salah. Proyek baru memakai `Ctrl + N`.',
          'Salah. `Shift + N` mengatur orientasi normal permukaan, bukan animasi.',
        ]
      ),
    ],
  },
  'blender-uv': {
    summary:
      'UV Mapping adalah proses "menguliti" atau membentangkan permukaan model 3D ke bidang datar 2 dimensi (sumbu `U` horizontal dan `V` vertikal) agar gambar tekstur 2D (seperti motif kayu, label botol, atau kulit karakter) dapat menempel tepat tanpa melar atau terpotong aneh.\n\nBayangkan membongkar kotak kardus sereal di sepanjang garis lipatan lem lalu meratakannya di atas meja—itulah konsep **UV Unwrapping**. Untuk mengontrol di bagian mana permukaan "digunting", Anda menandai garis jahitan (**Mark Seam**, `Ctrl + E` -> Mark Seam) di area yang tersembunyi (seperti bagian belakang atau bawah objek), lalu menekan `U` -> **Unwrap**.\n\nUntuk mengecek apakah bentangan UV sudah proporsional, tempelkan tekstur kotak catur sementara (*UV Grid*): jika semua kotak terlihat bujur sangkar beraturan (tidak gepeng atau melar), maka UV map Anda sudah siap untuk masuk ke tahap material dan texturing.',
    exampleTitle: 'Alur UV Unwrap Bersih untuk Kaleng/Tabung',
    example:
      '1. Di Edit Mode (Edge Select `2`): pilih lingkaran atas, lingkaran bawah, dan 1 garis vertikal belakang.\n2. Klik kanan / Ctrl+E -> Mark Seam (garis berubah merah).\n3. Pilih semua (A) -> tekan U -> Unwrap.\n4. Cek di UV Editing workspace: rapikan posisi pulau UV agar tidak saling tumpang tindih.',
    quizzes: [
      makeQuiz(
        'Dalam proses *UV Unwrapping* sebuah model karakter atau properti, di mana sebaiknya garis *Seam* (potongan) diletakkan?',
        [
          'Tepat di bagian paling depan wajah atau area paling mencolok',
          'Di bagian tersembunyi atau mengikuti garis sambungan/jahitan alami objek (seperti sisi belakang atau lipatan pakaian)',
          'Di setiap satu edge di seluruh model tanpa terkecuali',
          'Seam tidak boleh diletakkan di objek 3D mana pun',
        ],
        1,
        'Benar! Meletakkan seam di garis jahitan alami atau area tersembunyi membuat sambungan tekstur nyaris tak terlihat saat dirender.',
        [
          'Salah. Garis potong di tengah wajah berisiko memunculkan garis batas tekstur yang mencolok.',
          '',
          'Salah. Memotong setiap edge memecah UV menjadi ribuan serpihan terpisah.',
          'Salah. Tanpa seam, bentuk tertutup kompleks akan melar berat saat dibentangkan.',
        ]
      ),
      makeQuiz(
        'Apa yang ditunjukkan oleh tampilan kotak catur (*UV Checker Grid*) yang tampak lonjong/gepeng pada permukaan model 3D?',
        [
          'Model siap langsung dicetak dengan printer 2D',
          'Adanya distorsi atau peregangan UV (*stretching*) sehingga gambar tekstur asli nantinya ikut melar di area tersebut',
          'Kamera viewport rusak',
          'Cahaya matahari di scene terlalu terang',
        ],
        1,
        'Tepat! Seluruh kotak pada UV Grid semestinya terlihat bujur sangkar seragam sebelum melukis atau menempelkan tekstur akhir.',
        [
          'Salah. Justru menandakan bentangan UV perlu diperbaiki.',
          '',
          'Salah. Ini masalah pemetaan UV pada mesh, bukan kamera.',
          'Salah. Tidak berkaitan dengan intensitas cahaya.',
        ]
      ),
    ],
  },
  'blender-material': {
    summary:
      'Material menentukan bagaimana permukaan objek berinteraksi dengan cahaya: apakah terasa seperti kayu kasar, plastik mengilap, kaca tembus pandang, atau logam yang memantulkan sekelilingnya. Di Blender, sistem material berbasis **PBR (Physically Based Rendering)** melalui **Principled BSDF** di **Shader Editor**.\n\nTiga parameter penting yang wajib dipahami pada Principled BSDF adalah: **Base Color** (warna/tekstur dasar), **Metallic** (0 untuk benda non-logam seperti kayu/kulit/kain; 1 untuk logam murni seperti emas/besi—hindari nilai tanggung kecuali berkarat), dan **Roughness** (0 = licin bak cermin; 1 = sangat kesat/buram).\n\nKeindahan material realistis muncul bukan dari warna datar, melainkan dari variasi tekstur pada *Roughness* dan *Normal/Bump Map* (misalnya sidik jari, goresan halus, atau serat kain) yang dirangkai secara visual menggunakan *Shader Nodes*.',
    exampleTitle: 'Resep Cepat 3 Material PBR di Principled BSDF',
    example:
      '- Logam Chrome Mengilap : Metallic = 1.0, Roughness = 0.08\n- Kayu Pernis Halus    : Metallic = 0.0, Roughness = 0.35 + Noise/Wood Image Texture ke Base Color & Bump\n- Kaca Bening           : Transmission Weight = 1.0, Roughness = 0.02, IOR = 1.45',
    quizzes: [
      makeQuiz(
        'Pengaturan nilai *Metallic* dan *Roughness* manakah yang tepat untuk membuat material cermin logam perak mengilap?',
        [
          'Metallic = 0.0, Roughness = 1.0',
          'Metallic = 1.0, Roughness mendekati 0.05',
          'Metallic = 0.5, Roughness = 0.9',
          'Transmission = 1.0, Roughness = 1.0',
        ],
        1,
        'Benar! Logam sejati memakai Metallic 1.0 dan permukaan halus mengilap memerlukan nilai Roughness sangat rendah.',
        [
          'Salah. Nilai ini menghasilkan permukaan non-logam yang sangat buram seperti kapur.',
          '',
          'Salah. Roughness 0.9 membuat pantulan sangat kabur seperti logam buram berpasir.',
          'Salah. Transmission 1.0 dan Roughness 1.0 menghasilkan kaca buram (frosted glass), bukan cermin logam.',
        ]
      ),
      makeQuiz(
        'Apa fungsi *Normal Map* atau *Bump Node* pada material 3D?',
        [
          'Menambah jutaan poligon baru ke file secara fisik',
          'Mensimulasikan detail lekukan kecil (pori kayu, jahitan kulit, goresan) lewat cara cahaya memantul tanpa memperberat jumlah geometri mesh',
          'Mengubah objek menjadi tidak terlihat saat dirender',
          'Menghapus seluruh warna dari gambar tekstur',
        ],
        1,
        'Tepat! Bump dan Normal Map menipu interaksi cahaya sehingga permukaan datar tampak bertekstur tajam tanpa menambah beban vertex.',
        [
          'Salah. Yang mengubah geometri fisik adalah *Displacement*; Normal/Bump hanya memengaruhi arah pantulan cahaya permukaan.',
          '',
          'Salah. Itu fungsi transparansi/Alpha.',
          'Salah. Warna tetap dikontrol oleh Base Color.',
        ]
      ),
    ],
  },
  'blender-light': {
    summary:
      'Tanpa pencahayaan terencana, model 3D terbaik sekalipun akan tampak datar seperti plastik murah. Teknik klasik **Three-Point Lighting** adalah fondasi pencahayaan yang efektif: **Key Light** (cahaya utama paling kuat membentuk arah bayangan), **Fill Light** (cahaya lebih lembut dan redup dari sisi berlawanan agar bayangan tidak hitam pekat), dan **Rim/Back Light** (cahaya dari belakang untuk memberi garis terang yang memisahkan siluet objek dari latar).\n\nSelain lampu satuan (`Area`, `Point`, `Spot`, `Sun`), Anda dapat memasang **HDRI Environment Texture** pada World Shader untuk menghasilkan pantulan dan cahaya lingkungan alami sekaligus dalam satu langkah.\n\nDari sisi kamera (`Ctrl + Alt + Numpad 0` untuk memposisikan kamera aktif sesuai pandangan viewport saat ini), atur **Focal Length** (lensa 50mm–85mm lebih natural untuk produk dan potret dibanding 24mm yang mendistorsi sudut) serta gunakan **Color Management -> AgX** agar area paling terang tetap mempertahankan gradasi warna natural tanpa tampak gosong (*clipped*).',
    exampleTitle: 'Setup Three-Point Lighting Cepat untuk Objek Produk',
    example:
      '1. Key Light : Area Light besar (ukuran 2m) di kiri-depan atas 45° -> bayangan lembut alami.\n2. Fill Light: Area Light lembut di kanan-depan, daya ~30% dari Key Light.\n3. Rim Light : Area/Spot Light di belakang objek untuk menyorot tepi siluet.\n4. Kamera    : Focal Length 50mm + aktifkan Depth of Field tipis.',
    quizzes: [
      makeQuiz(
        'Mengapa lampu tipe *Area Light* berukuran besar menghasilkan bayangan lebih lembut dibandingkan *Point Light* titik kecil?',
        [
          'Karena secara fisika semakin luas ukuran sumber cahaya relatif terhadap objek, semakin lebar penumbra (transisi lembut) pada tepi bayangannya',
          'Karena Area Light tidak memancarkan bayangan sama sekali',
          'Karena Point Light hanya memancarkan cahaya berwarna biru',
          'Karena Area Light otomatis mematikan semua lampu lain',
        ],
        0,
        'Benar! Ukuran sumber cahaya berbanding terbalik dengan ketajaman tepi bayangan—sumber kecil seperti matahari siang memberi bayangan tajam, sumber lebar seperti jendela mendung memberi bayangan lembut.',
        [
          '',
          'Salah. Area Light tetap menghasilkan bayangan nyata yang lembut.',
          'Salah. Warna semua tipe lampu bisa diubah bebas.',
          'Salah. Beberapa lampu bekerja bersamaan secara aditif.',
        ]
      ),
      makeQuiz(
        'Apa fungsi utama *Rim Light* (Back Light) dalam setup *Three-Point Lighting*?',
        [
          'Menghapus seluruh bayangan di bagian depan wajah/objek',
          'Memberikan aksen garis cahaya di tepi siluet belakang agar objek menonjol terpisah dari latar belakang',
          'Menggantikan posisi kamera di Outliner',
          'Mengurangi resolusi gambar hasil render',
        ],
        1,
        'Tepat! Tanpa rim light, objek gelap di depan latar gelap akan tampak menyatu datar.',
        [
          'Salah. Mengisi bayangan gelap di depan adalah tugas Fill Light.',
          '',
          'Salah. Lampu tidak menggantikan kamera.',
          'Salah. Resolusi diatur di Output Properties.',
        ]
      ),
    ],
  },
  'blender-render': {
    summary:
      'Blender menyediakan dua mesin render bawaan dengan karakter berbeda: **EEVEE** (mesin real-time super cepat seperti game engine, menghasilkan gambar atau animasi dalam hitungan detik per frame namun butuh penyesuaian cahaya/pantulan khusus) dan **Cycles** (mesin *path-tracing* berbasis fisika cahaya nyata yang menghasilkan pantulan, kaca, dan bayangan tidak langsung sangat realistis namun membutuhkan waktu komputasi GPU/CPU lebih lama).\n\nUntuk mempercepat Cycles tanpa mengorbankan kebersihan gambar, aktifkan **Denoiser** (OpenImageDenoise) agar jumlah **Samples** tidak perlu diset terlalu tinggi (misalnya cukup 64–128 samples untuk preview/animasi alih-alih ribuan), gunakan **GPU Compute** di Preferences jika memiliki kartu grafis mumpuni, dan batasi Max Bounces seperlunya.\n\nSaat merender animasi berdurasi panjang, jangan pernah langsung mengekspor ke `.mp4`! Selalu render ke urutan gambar (**Image Sequence PNG/EXR**) terlebih dahulu—jika di frame ke-120 listrik padam atau aplikasi crash, Anda cukup melanjutkan dari frame ke-121 tanpa kehilangan hasil 119 frame sebelumnya.',
    exampleTitle: 'Perbandingan Cepat Kapan Pilih EEVEE vs Cycles',
    example:
      '- Pilih EEVEE  : Animasi stylized/kartun, motion graphics, preview cepat di laptop spesifikasi sedang.\n- Pilih Cycles : Render produk realistis, kaca/cairan, arsitektur interior, pencahayaan akurat.\n- Aturan Emas Animasi: Output Format = PNG (folder tersendiri) -> lalu gabung jadi MP4 di Video Sequencer Blender.',
    quizzes: [
      makeQuiz(
        'Mengapa animasi panjang di Blender sangat disarankan dirender ke format urutan gambar (*PNG Image Sequence*) terlebih dahulu daripada langsung ke file video `.mp4`?',
        [
          'Karena file MP4 tidak memiliki warna',
          'Jika terjadi crash, mati lampu, atau ingin memperbaiki 10 frame tertentu, Anda tidak perlu mengulang render dari frame pertama',
          'Karena PNG otomatis memutar suara latar',
          'Karena Cycles tidak bisa merender animasi sama sekali',
        ],
        1,
        'Benar! Rendering animasi bisa memakan waktu berjam-jam; ekspor per-frame menjaga progres aman jika proses terputus.',
        [
          'Salah. MP4 mendukung warna penuh, namun satu file video yang terputus di tengah sering korup dan tak bisa dilanjutkan.',
          '',
          'Salah. PNG adalah format gambar diam tanpa audio.',
          'Salah. Cycles sering digunakan untuk animasi kualitas film; justru alasan itulah *image sequence* sangat penting.',
        ]
      ),
      makeQuiz(
        'Apa manfaat mengaktifkan *Denoiser* saat merender menggunakan Cycles?',
        [
          'Membuat tekstur kayu berubah menjadi besi',
          'Membersihkan bintik-bintik noise di area redup sehingga kita bisa memakai jumlah Samples lebih sedikit dan waktu render jauh lebih cepat',
          'Menghapus seluruh objek latar belakang',
          'Mengubah Cycles menjadi editor teks',
        ],
        1,
        'Tepat! Denoiser cerdas menganalisis data pantulan dan normal permukaan untuk meratakan noise tanpa menunggu ribuan sample.',
        [
          'Salah. Denoiser hanya membersihkan noise perhitungan cahaya.',
          '',
          'Salah. Semua objek tetap terender normal.',
          'Salah. Cycles tetap mesin render path-tracing.',
        ]
      ),
    ],
  },
  'blender-keyframes': {
    summary:
      'Animasi di Blender bekerja dengan merekam kondisi suatu nilai (lokasi, rotasi, skala, bahkan warna atau intensitas lampu) pada titik waktu tertentu yang disebut **Keyframe** (pintasan `I` di viewport atau klik ikon belah ketupat di sebelah nilai parameter), lalu Blender menghitung transisi di antara dua keyframe tersebut secara otomatis.\n\nKualitas animasi bukan ditentukan oleh banyaknya keyframe, melainkan bagaimana kurva gerak di antaranya diatur di **Graph Editor**! Secara bawaan Blender memakai kurva *Bezier* (*ease-in* dan *ease-out* yang melambat halus di awal dan akhir). Mengubah bentuk pegangan kurva atau memilih *Linear* (kecepatan konstan untuk putaran roda/mesin) langsung mengubah "rasa bobot" dan energi gerakan.\n\nIngat prinsip dasar animasi seperti **Anticipation** (ancang-ancang sebelum melompat) dan **Follow-Through** (pantulan lanjutan setelah berhenti mendadak) yang mudah dibentuk dengan menggeser handle di Graph Editor dan mengatur jarak waktu di **Dope Sheet**.',
    exampleTitle: 'Membuat Gerak Pantulan Bola Alami di Graph Editor',
    example:
      '1. Frame 1: Bola di ketinggian Z=3m -> tekan I -> Location.\n2. Frame 15: Bola menyentuh lantai Z=0m -> tekan I -> Location.\n3. Buka Graph Editor -> pilih keyframe di lantai (Frame 15) -> tekan V -> Vector (sudut tajam V) agar bola memantul tegas alih-alih melambat sebelum menyentuh tanah!',
    quizzes: [
      makeQuiz(
        'Editor manakah di Blender yang digunakan untuk mengatur percepatan dan perlambatan (*easing/timing curve*) di antara dua keyframe?',
        [
          'UV Editor',
          'Graph Editor',
          'Outliner',
          'Shader Editor',
        ],
        1,
        'Benar! Graph Editor menampilkan kurva nilai terhadap waktu sehingga Anda bisa menyetel gerak lembut (Bezier), konstan (Linear), atau tajam (Vector).',
        [
          'Salah. UV Editor untuk mengatur bentangan tekstur 2D pada permukaan 3D.',
          '',
          'Salah. Outliner hanya menampilkan daftar hierarki objek.',
          'Salah. Shader Editor untuk merangkai material dan cahaya.',
        ]
      ),
      makeQuiz(
        'Pada animasi jam dinding yang jarum detiknya terus berputar stabil tanpa melambat lalu mengebut, tipe interpolasi keyframe apa yang tepat?',
        [
          'Bezier (melambat di awal dan akhir)',
          'Linear (kecepatan tetap konstan)',
          'Bounce (memantul-mantul)',
          'Tanpa keyframe sama sekali',
        ],
        1,
        'Tepat! Interpolasi Linear menghasilkan garis lurus konstan untuk putaran kipas, roda kendaraan, atau jarum jam mekanis.',
        [
          'Salah. Bezier membuat putaran melambat lalu cepat berulang di setiap siklus.',
          '',
          'Salah. Bounce membalik arah putaran.',
          'Salah. Minimal dua keyframe (atau driver) diperlukan untuk menggerakkan objek.',
        ]
      ),
    ],
  },
  'blender-rig': {
    summary:
      'Rigging adalah proses memberi "kerangka tulang" (**Armature** dan **Bones**) kepada model 3D agar bagian tubuh karakter atau engsel mesin bisa ditekuk dan digerakkan dengan mudah saat dianimasikan. Untuk benda mekanis kaku (seperti robot atau lengan derek), satu bagian mesh cukup di-*Parent* langsung ke satu tulang (`Bone` parenting).\n\nUntuk karakter organik yang kulitnya melentur (seperti siku atau lutut), gunakan **With Automatic Weights** (`Ctrl + P` di Object Mode setelah memilih Mesh lalu Armature), lalu sempurnakan pengaruh tiap tulang menggunakan **Weight Paint** (merah = ikut bergerak penuh 100%, biru = tidak terpengaruh sama sekali 0%).\n\nDua konsep pergerakan inti dalam rigging adalah **FK (Forward Kinematics)** (menggerakkan bahu lalu siku lalu pergelangan berurutan—cocok untuk ayunan tangan bebas) dan **IK (Inverse Kinematics)** (cukup menggerakkan telapak tangan atau kaki sebagai target, lalu lutut/siku otomatis menekuk—sangat penting agar kaki karakter tetap menapak kokoh di lantai).',
    exampleTitle: 'Alur Rigging Dasar Karakter Sederhana',
    example:
      '1. Pastikan skala Mesh & Armature sudah Apply Scale (1,1,1) dan simetris.\n2. Susun tulang dengan nama berakhiran .L / .R (mis. UpperArm.L) agar mudah di-mirror.\n3. Object Mode: Pilih Mesh dulu -> Shift+klik Armature -> Ctrl + P -> With Automatic Weights.\n4. Masuk Pose Mode (Ctrl + Tab) pada Armature untuk menguji tekukan sendi.',
    quizzes: [
      makeQuiz(
        'Mengapa teknik *Inverse Kinematics (IK)* sangat dibutuhkan pada rig kaki karakter yang berjalan?',
        [
          'Karena memungkinkan kaki tetap menempel stabil di lantai saat pinggul bergerak turun-naik, sehingga lutut otomatis menekuk alami',
          'Karena IK langsung mengubah material kulit menjadi logam',
          'Karena IK menghapus semua tulang belakang karakter',
          'Karena FK tidak bisa memutar sendi sama sekali',
        ],
        0,
        'Benar! Tanpa IK pada kaki, setiap kali pinggul diturunkan kaki karakter akan menembus lantai dan harus digeser balik secara manual di tiap frame.',
        [
          '',
          'Salah. IK mengatur perhitungan mekanika posisi tulang, bukan material.',
          'Salah. Seluruh kerangka tetap utuh.',
          'Salah. FK bisa memutar sendi dengan baik untuk ayunan tangan, hanya kurang praktis untuk anggota tubuh yang bertumpu di lantai.',
        ]
      ),
      makeQuiz(
        'Di mode *Weight Paint* Blender, apa arti warna merah pekat versus biru tua pada permukaan mesh terhadap sebuah tulang terpilih?',
        [
          'Merah = area terkunci mati tidak boleh bergerak; Biru = bergerak paling jauh',
          'Merah = pengaruh tulang 100% penuh mengikuti gerak tulang; Biru = pengaruh 0% (tidak ikut tertarik tulang tersebut)',
          'Merah = temperatur objek terlalu panas',
          'Biru = mesh terhapus saat render',
        ],
        1,
        'Tepat! Weight Paint memetakan bobot deformasi 0.0 (biru) hingga 1.0 (merah), dengan gradasi hijau-kuning di area transisi sendi.',
        [
          'Terbalik. Merah justru berarti pengaruh tulang sebesar 100% (1.0).',
          '',
          'Salah. Ini peta bobot deformasi matematis, bukan suhu.',
          'Salah. Weight Paint tidak menghapus objek dari hasil render.',
        ]
      ),
    ],
  },
  'blender-simulation': {
    summary:
      'Blender memiliki mesin fisika bawaan untuk mensimulasikan gerakan realistis yang sulit dianimasikan manual satu per satu: **Rigid Body** (benda padat kaku saling bertumbukan atau jatuh karena gravitasi), **Cloth** (kain bendera, taplak meja, atau pakaian yang melambai), serta **Fluid / Smoke** (cairan dan asap).\n\nHal paling penting untuk dipahami pemula adalah batasan komputasi dan teknik **Baking**: simulasi fisika menghitung interaksi ribuan titik tiap frame secara berurutan (frame 50 bergantung pada hasil frame 49). Jika tidak di-*Bake* (menyimpan hasil hitungan simulasi ke disk/cache), pemutaran timeline bisa tersendat atau hasilnya berubah-ubah saat dirender.\n\nSelalu periksa skala objek dunia nyata sebelum menjalankan simulasi (Blender menganggap 1 unit = 1 meter: kain sebesar 20 meter tentu akan jatuh tampak lambat seperti raksasa dibanding taplak 1,5 meter) dan terapkan *Apply Scale* pada semua benda bertumbukan.',
    exampleTitle: 'Tips Sukses Simulasi Kain Taplak Meja (Cloth)',
    example:
      '1. Buat bidang meja dengan modifier Physics -> Collision.\n2. Buat Plane di atasnya (ukuran realistis ~2m, Apply Scale) -> subdivide cukup (20–30 segmen).\n3. Pasang Physics -> Cloth pada Plane + aktifkan Self Collision tipis.\n4. Uji putar di Frame 1 lalu klik "Bake" di tab Cache sebelum render akhir.',
    quizzes: [
      makeQuiz(
        'Mengapa ukuran objek dalam meter (misalnya 2 meter vs 200 meter) sangat memengaruhi kecepatan gerak simulasi fisika di Blender?',
        [
          'Karena percepatan gravitasi standar (9.8 m/s²) tetap, sehingga objek berukuran raksasa 200 meter terlihat jatuh sangat lambat seperti gerakan slow-motion',
          'Karena mesin fisika tidak bekerja pada objek lebih kecil dari 10 meter',
          'Karena warna objek menjadi hitam jika terlalu besar',
          'Karena ukuran meter hanya berlaku untuk kamera',
        ],
        0,
        'Benar! Simulasi fisika mengasumsikan 1 unit grid = 1 meter. Membangun aset sesuai ukuran dunia nyata membuat perilaku gravitasi otomatis terlihat wajar.',
        [
          '',
          'Salah. Objek kecil tetap disimulasikan, bahkan lebih cepat asal tidak di bawah milimeter ekstrem.',
          'Salah. Skala tidak mengubah warna material.',
          'Salah. Skala dunia nyata sangat krusial untuk fisika, pencahayaan, dan Depth of Field.',
        ]
      ),
      makeQuiz(
        'Apa fungsi langkah *Bake Simulation* sebelum merender animasi fisika di Blender?',
        [
          'Memanggang tekstur roti di dapur',
          'Menghitung dan mengunci hasil simulasi fisika di setiap frame ke cache sehingga pemutaran dan render konsisten serta bisa melompat antar frame',
          'Menghapus semua tulang karakter',
          'Menurunkan kualitas resolusi menjadi 100×100 piksel',
        ],
        1,
        'Tepat! Tanpa *Bake*, melompat ke frame tertentu atau merender lewat beberapa komputer sering menghasilkan posisi fisika yang meleset.',
        [
          'Salah. Istilah "Bake" di 3D berarti mengomputasi dan menyimpan hasil simulasi/tekstur agar tetap stabil.',
          '',
          'Salah. Rig tetap terjaga.',
          'Salah. Resolusi render tidak diubah oleh proses baking fisika.',
        ]
      ),
    ],
  },
  'blender-output': {
    summary:
      'Menyelesaikan karya 3D tidak berhenti di tombol Render. Tahap akhir profesional meliputi manajemen aset, pilihan format ekspor sesuai tujuan, serta penyusunan portofolio yang kuat. Jika aset 3D akan dipakai ulang di game engine (Unity/Unreal) atau web (Three.js), format modern terbaik adalah **glTF / GLB** karena mampu membungkus mesh, UV, material PBR, dan animasi dalam satu berkas ringan; format **FBX** atau **OBJ** juga umum dipakai untuk pertukaran antar software 3D.\n\nJika mengirimkan file proyek `.blend` ke kolaborator atau render farm, jangan lupa mengaktifkan `File -> External Data -> Pack Resources` agar seluruh file gambar tekstur ikut tertanam di dalam file `.blend` dan objek tidak berubah menjadi pink neon (tanda tekstur hilang) di komputer lain.\n\nUntuk portofolio pemula, tampilkan **3–5 proyek terbaik** dengan sudut kamera menarik, pencahayaan bersih, plus gambar pendukung seperti *wireframe* dan *clay render* tanpa tekstur untuk membuktikan kerapian topologi Anda.',
    exampleTitle: 'Checklist Pra-Kirim File & Portofolio 3D',
    example:
      '- Ke Web/Game Engine : Apply Scale, cek Normals (Shift+N), ekspor .GLB (glTF Binary).\n- Kirim file .blend  : File -> External Data -> Pack Resources (hindari tekstur pink!).\n- Portofolio         : Render utama (1920×1080 / 4K) + 1 Wireframe overlay + 1 Breakdown pencahayaan.',
    quizzes: [
      makeQuiz(
        'Apa arti warna pink/magenta terang yang muncul tiba-tiba pada permukaan objek Blender saat file dibuka di komputer lain?',
        [
          'Blender otomatis merayakan selesai render',
          'File gambar tekstur eksternal hilang atau jalurnya (*file path*) terputus karena belum di-Pack ke dalam file `.blend`',
          'Komputer kekurangan kapasitas RAM video',
          'Kamera tidak sengaja berputar 180 derajat',
        ],
        1,
        'Benar! Warna magenta adalah sinyal diagnostik Blender bahwa berkas gambar (`Image Texture`) yang dirujuk node material tidak ditemukan.',
        [
          'Salah. Magenta adalah indikator error missing texture di Blender.',
          '',
          'Salah. Kekurangan VRAM memunculkan pesan error memori saat render, bukan mengganti tekstur menjadi pink.',
          'Salah. Arah kamera tidak menyebabkan hilangnya tekstur.',
        ]
      ),
      makeQuiz(
        'Format ekspor 3D manakah yang menjadi standar modern terbaik untuk menampilkan aset 3D PBR + animasi langsung di web (Three.js/WebGL) maupun game engine?',
        [
          '.DOCX',
          '.GLB / .glTF',
          '.MP3',
          '.TXT',
        ],
        1,
        'Tepat! glTF/GLB dijuluki "JPEG-nya dunia 3D" karena kompak, mendukung PBR, hierarki scene, dan animasi secara native.',
        [
          'Salah. DOCX adalah dokumen teks pengolah kata.',
          '',
          'Salah. MP3 adalah format audio.',
          'Salah. TXT adalah berkas teks polos.',
        ]
      ),
    ],
  },
  // ============================================================================
  // ENTREPRENEURSHIP (12 topik)
  // ============================================================================
  'biz-problem': {
    summary:
      'Banyak usaha rintisan gagal bukan karena produknya buruk secara teknis, melainkan karena sejak awal memecahkan masalah yang sebenarnya tidak cukup mendesak bagi calon pembeli ("solution in search of a problem"). Identifikasi masalah yang tajam memaksa pendiri menentukan **siapa** kelompok pengguna spesifik yang terdampak, **seberapa sering** masalah itu muncul, dan **berapa besar kerugian** waktu, uang, atau tenaga yang mereka alami saat ini.\n\nMasalah yang layak dijadikan peluang bisnis biasanya memiliki tanda: pengguna sudah berusaha mencari cara akal-akalan (workaround seperti spreadsheet manual atau grup chat berantakan) dan bersedia mengeluarkan uang atau waktu nyata untuk menghilangkannya.\n\nRumuskan pernyataan masalah dengan format konkret: "[Kelompok pengguna spesifik] kesulitan melakukan [aktivitas X] saat [konteks Y] sehingga berakibat [dampak terukur Z]". Semakin sempit dan jelas definisi awal Anda, semakin mudah menemukan pembeli pertamanya.',
    exampleTitle: 'Mempertajam Rumusan Masalah Bisnis',
    example:
      'Terlalu luas : "UMKM butuh aplikasi keuangan canggih."\nTajam (baik) : "Pemilik usaha katering rumahan (20–80 porsi/hari) sering merugi tak sadar karena lupa menghitung lonjakan harga bahan baku mingguan per menu."',
    quizzes: [
      makeQuiz(
        'Indikator terkuat bahwa sebuah masalah pelanggan cukup mendesak untuk dijadikan peluang produk atau jasa adalah...',
        [
          'Pendiri usaha pribadi merasa idenya keren tanpa bertanya ke siapa pun',
          'Calon pelanggan saat ini sudah menghabiskan uang, waktu, atau membuat cara manual untuk mengatasinya',
          'Tidak ada satu pun orang yang pernah mengeluhkan masalah tersebut',
          'Logo merek terlihat sangat modern',
        ],
        1,
        'Benar! Jika orang sudah repot-repot membuat akal-akalan (spreadsheet rumit, menyewa tenaga lepas) atau membayar alternatif buruk, itu bukti nyata masalahnya menyakitkan.',
        [
          'Salah. Keyakinan internal tanpa bukti perilaku pelanggan adalah risiko kegagalan terbesar.',
          '',
          'Salah. Masalah yang tidak dirasakan siapa pun sulit menumbuhkan permintaan.',
          'Salah. Identitas visual penting, namun tidak menciptakan kebutuhan pasar.',
        ]
      ),
      makeQuiz(
        'Mengapa menentukan segmen pengguna awal yang sempit dan spesifik lebih menguntungkan bagi usaha baru dibanding langsung menargetkan "semua orang"?',
        [
          'Karena sumber daya promosi dan pengembangan terbatas sehingga pesan penawaran bisa tepat sasaran dan lebih cepat dipercaya pembeli pertama',
          'Karena hukum melarang perusahaan menjual ke lebih dari 10 orang',
          'Supaya produk tidak bisa berkembang di masa depan',
          'Agar kompetitor bingung membaca brosur',
        ],
        0,
        'Tepat! Menguasai satu ceruk kecil secara mendalam ("beachhead market") memberi pijakan kas dan testimoni nyata sebelum berekspansi.',
        [
          '',
          'Salah. Ini strategi fokus sumber daya, bukan pembatasan hukum.',
          'Salah. Setelah segmen awal kuat, usaha justru lebih mudah memperluas ke segmen berdekatan.',
          'Salah. Fokus pasar ditujukan bagi kejelasan nilai untuk pembeli.',
        ]
      ),
    ],
  },
  'biz-customer': {
    summary:
      'Riset pelanggan bertujuan menguji asumsi Anda langsung ke target pasar tanpa bias pencipta produk. Prinsip utamanya adalah bertanya tentang **fakta masa lalu dan kendala nyata** responden, bukan menjual ide Anda atau memancing pujian sopan ("Menurut Anda, ide aplikasi saya bagus tidak?").\n\nWawancara eksplorasi cukup dilakukan dengan 10–15 orang yang sesuai profil target. Fokuslah menggali apa yang terakhir kali mereka lakukan, alat apa yang mereka pakai saat ini, berapa anggaran yang sudah mereka keluarkan, dan bagian mana yang paling membuat frustrasi.\n\nSecara etis, selalu jelaskan tujuan wawancara secara jujur, hindari merekam tanpa izin, jangan menjanjikan fitur yang belum tentu ada hanya demi menyenangkan responden, dan catat tanggapan penolakan sebagai informasi paling berharga.',
    exampleTitle: 'Skrip Pertanyaan Wawancara Pelanggan Bebas Bias',
    example:
      '- Hindari: "Apakah Anda mau berlangganan aplikasi pencatat stok kami seharga Rp50rb?"\n- Gunakan: "Bagaimana cara Anda mengecek stok barang habis minggu lalu? Berapa kali terjadi salah hitung dalam sebulan terakhir, dan berapa kerugiannya?"',
    quizzes: [
      makeQuiz(
        'Mengapa pujian dari teman atau keluarga ("Wah ide bisnismu bagus sekali, pasti laku!") bukan merupakan bukti validasi pasar yang kuat?',
        [
          'Karena mereka secara sosial cenderung bersikap suportif dan tidak sedang mengeluarkan uang sungguhan untuk membeli produk tersebut',
          'Karena teman selalu berbohong tentang semua hal',
          'Karena keluarga tidak boleh menjadi pelanggan',
          'Karena validasi pasar hanya sah jika dilakukan oleh bank',
        ],
        0,
        'Benar! Dukungan emosional berbeda dengan komitmen nyata (uang, waktu, atau pra-pesan). Bukti validasi datang dari target pelanggan nyata.',
        [
          '',
          'Salah. Mereka berniat baik, hanya saja konteks sosial membuat umpan balik berpotensi bias.',
          'Salah. Keluarga boleh membeli, namun riset tetap wajib menyasar pelanggan independen.',
          'Salah. Validasi datang dari perilaku pelanggan di pasar.',
        ]
      ),
      makeQuiz(
        'Tindakan manakah yang menunjukkan praktik riset pelanggan yang etis dan akurat?',
        [
          'Mengarang ringkasan wawancara yang tidak pernah terjadi',
          'Meminta izin sebelum mencatat, menjaga anonimitas data, dan mendengarkan keluhan nyata tanpa memaksa responden memuji ide Anda',
          'Menjual data nomor telepon responden ke pihak ketiga',
          'Hanya mewawancarai responden yang memuji produk',
        ],
        1,
        'Tepat! Kejujuran pencatatan dan persetujuan responden menjaga integritas data sekaligus kepercayaan pasar.',
        [
          'Salah. Data palsu menghancurkan arah keputusan bisnis.',
          '',
          'Salah. Membagikan kontak pribadi tanpa izin melanggar privasi dan etika.',
          'Salah. Mengabaikan kritik membuat kelemahan fatal tak terdeteksi.',
        ]
      ),
    ],
  },
  'biz-value': {
    summary:
      'Value Proposition (proposisi nilai) menjelaskan secara singkat dan tajam: **manfaat unik apa yang diterima pelanggan**, masalah apa yang diselesaikan, dan mengapa solusi Anda lebih layak dipilih dibandingkan alternatif yang sudah ada saat ini—ingat bahwa pesaing Anda bukan hanya perusahaan sejenis, tetapi juga kebiasaan lama pelanggan seperti Excel, kertas catatan, atau memilih tidak membeli sama sekali.\n\nProposisi nilai yang kuat menghindari jargon kosong seperti "inovatif, terbaik, dan terpercaya", lalu menggantinya dengan hasil nyata yang terukur bagi pelanggan (hemat waktu, lebih murah, lebih aman, atau mengurangi risiko kesalahan).\n\nPastikan kalimat nilai Anda dapat dipahami orang awam dalam 5 detik di halaman depan penawaran: untuk siapa, membantu melakukan apa, dan keunggulan pembedanya.',
    exampleTitle: 'Menulis Value Proposition yang Konkret vs Slogan Kosong',
    example:
      'Slogan kosong: "Solusi manajemen digital revolusioner terdepan untuk era modern."\nValue Prop jelas: "Buat faktur tagihan & pengingat otomatis WhatsApp untuk pekerja lepas dalam 30 detik—tanpa ribet template Word."',
    quizzes: [
      makeQuiz(
        'Apa kesalahan paling umum saat merumuskan *Value Proposition* di halaman penawaran produk?',
        [
          'Menyebutkan siapa target pengguna spesifik',
          'Menggunakan kata sifat abstrak seperti "terbaik dan revolusioner" tanpa menjelaskan hasil konkret apa yang didapatkan pelanggan',
          'Menjelaskan alternatif lama yang ingin digantikan',
          'Menggunakan bahasa yang mudah dipahami pembaca awam',
        ],
        1,
        'Benar! Pembeli ingin tahu manfaat spesifik bagi dirinya ("hemat 3 jam per minggu"), bukan klaim pujian diri yang tidak terukur.',
        [
          'Salah. Menyebut target pengguna justru memperjelas relevansi.',
          '',
          'Salah. Membandingkan dengan alternatif membantu pembeli melihat nilainya.',
          'Salah. Bahasa sederhana dan lugas justru ciri proposisi nilai terbaik.',
        ]
      ),
      makeQuiz(
        'Mengapa penting memahami alternatif yang saat ini sudah dipakai pelanggan sebelum meluncurkan produk?',
        [
          'Karena pelanggan tidak akan berpindah kecuali solusi baru memberi nilai bersih jauh lebih tinggi daripada biaya/kerepotan berpindah dari kebiasaan lama',
          'Agar kita bisa meniru persis logo kompetitor',
          'Karena pelanggan hanya boleh memilih satu merek seumur hidup',
          'Supaya harga jual selalu diset Rp0 selamanya',
        ],
        0,
        'Tepat! Pelanggan selalu membandingkan penawaran baru terhadap kebiasaan atau alat yang sudah mereka pakai saat ini.',
        [
          '',
          'Salah. Peniruan identitas merek justru memicu masalah hukum dan ketidakjelasan posisi.',
          'Salah. Pelanggan bisa berpindah jika ada nilai yang benar-benar terasa.',
          'Salah. Bisnis berkelanjutan membutuhkan model pendapatan yang sehat.',
        ]
      ),
    ],
  },
  'biz-model': {
    summary:
      'Business Model menggambarkan logika bagaimana sebuah usaha menciptakan, menghantarkan, dan menangkap nilai secara berkelanjutan. Alat ringkas yang paling banyak dipakai adalah **Business Model Canvas (BMC)** yang memetakan sembilan blok saling terhubung: Customer Segments, Value Propositions, Channels, Customer Relationships, Revenue Streams, Key Resources, Key Activities, Key Partners, dan Cost Structure.\n\nKekuatan memetakan model bisnis dalam satu halaman adalah langsung terlihatnya ketidaksinkronan antarbagian—misalnya menargetkan segmen berdaya beli sangat rendah dengan biaya saluran akuisisi iklan mahal serta layanan tatap muka intensif.\n\nPelajar dan pendiri usaha perlu membedakan *model pendapatan* (misalnya jual putus, langganan berkala, komisi marketplace, atau lisensi B2B) serta mengecek apakah nilai seumur hidup pelanggan (LTV) mampu menutup biaya mendapatkannya (CAC).',
    exampleTitle: 'Contoh Keterkaitan Model Bisnis Jasa Katering Sehat',
    example:
      '- Segmen      : Pekerja kantoran sibuk di area CBD.\n- Proposisi   : Paket makan siang terukur kalori, kirim tepat pukul 11.30.\n- Revenue     : Langganan mingguan/bulanan (bayar di muka -> arus kas sehat!).\n- Channel     : Instagram lokal + program rujukan kantor.\n- Cost Utama  : Bahan segar, kemasan ramah bocor, kurir terjadwal.',
    quizzes: [
      makeQuiz(
        'Apa manfaat utama memetakan model bisnis ke dalam satu kerangka seperti *Business Model Canvas* sebelum menulis proposal puluhan halaman?',
        [
          'Mengganti seluruh kewajiban pembukuan pajak',
          'Membuat hubungan antara segmen pelanggan, cara menjangkau mereka, sumber pendapatan, dan struktur biaya terlihat utuh dalam satu pandangan sehingga celah logika cepat terdeteksi',
          'Menghilangkan kebutuhan mencari pelanggan nyata',
          'Memastikan bisnis langsung untung pada hari pertama tanpa biaya',
        ],
        1,
        'Benar! BMC memudahkan pengujian cepat apakah cara memperoleh uang dan biaya menjalankannya benar-benar selaras.',
        [
          'Salah. Pembukuan dan pajak tetap wajib dikelola terpisah.',
          '',
          'Salah. Kanvas hanyalah peta hipotesis yang tetap harus diuji ke pelanggan nyata.',
          'Salah. Tidak ada alat visual yang otomatis menjamin laba tanpa eksekusi pasar.',
        ]
      ),
      makeQuiz(
        'Dalam model bisnis berlangganan (*subscription*) atau penjualan paket mingguan bayar di muka, keuntungan langsung apa yang dirasakan dari sisi *Revenue Stream*?',
        [
          'Pendapatan lebih mudah diprediksi dan kas masuk lebih awal sebelum seluruh biaya operasional bulan berjalan keluar',
          'Pelanggan tidak perlu menerima produk apa pun',
          'Biaya bahan baku otomatis menjadi nol',
          'Pajak usaha tidak perlu dicatat',
        ],
        0,
        'Tepat! Pembayaran di muka berulang menstabilkan arus kas (*cashflow*) dan mempermudah perencanaan kapasitas produksi.',
        [
          '',
          'Salah. Nilai produk tetap harus diberikan konsisten sepanjang masa langganan.',
          'Salah. Biaya produksi tetap ada dan harus dikelola.',
          'Salah. Setiap pendapatan tetap masuk pencatatan akuntansi & pajak.',
        ]
      ),
    ],
  },
  'biz-hypothesis': {
    summary:
      'Setiap rencana bisnis baru penuh dengan asumsi yang belum terbukti ("Pelanggan mau bayar Rp100.000", "Iklan media sosial akan menghasilkan pembeli murah"). Pendekatan **Hypothesis-Driven Entrepreneurship (Lean Startup)** memperlakukan ide bukan sebagai kebenaran mutlak, melainkan serangkaian hipotesis yang diuji lewat eksperimen kecil, cepat, dan murah sebelum menanamkan modal besar.\n\nIdentifikasi dulu **asumsi paling berisiko (*leap-of-faith assumption*)**—yakni asumsi yang jika salah akan merobohkan seluruh bisnis. Rancang **MVP (Minimum Viable Product)** paling sederhana: bisa berupa halaman penawaran pre-order, layanan manual di balik layar (*Concierge MVP*), atau prototipe interaktif untuk mengukur aksi nyata pengguna.\n\nTetapkan kriteria sukses yang terukur *sebelum* eksperimen berjalan (misal: "Minimal 10 dari 100 pengunjung halaman mendaftar pre-order dengan DP") agar Anda tidak menggeser standar keberhasilan setelah melihat hasil.',
    exampleTitle: 'Menguji Asumsi Tanpa Membuat Aplikasi Mahal Dulu',
    example:
      'Hipotesis: "Mahasiswa mau membayar Rp25.000 untuk layanan review CV dalam 24 jam."\nEksperimen 3 hari:\n1. Buat formulir sederhana + halaman info + transfer manual (tanpa bangun web dashboard).\n2. Bagikan ke 2 komunitas kampus.\n3. Kriteria lolos: >= 8 pendaftar berbayar dalam 72 jam.',
    quizzes: [
      makeQuiz(
        'Apa definisi paling tepat dari *Minimum Viable Product (MVP)* dalam eksperimen bisnis?',
        [
          'Produk setengah rusak dengan banyak error yang langsung dijual massal',
          'Versi paling sederhana yang cukup untuk menguji hipotesis nilai inti kepada pelanggan nyata dengan usaha dan biaya minimal',
          'Presentasi slide berisi logo dan visi misi saja tanpa interaksi pelanggan',
          'Produk final yang sudah memakan waktu pembangunan 3 tahun',
        ],
        1,
        'Benar! MVP bukan berarti produk asal-asalan, melainkan eksperimen terfokus paling ramping yang memberi bukti pembelajaran nyata dari pasar.',
        [
          'Salah. MVP tetap harus layak menyelesaikan masalah inti pelanggan secara fungsional.',
          '',
          'Salah. Slide tanpa uji aksi atau komitmen pelanggan belum menguji kelayakan nilai.',
          'Salah. Menunggu bertahun-tahun sebelum menguji pasar sangat berisiko tinggi.',
        ]
      ),
      makeQuiz(
        'Mengapa kriteria keberhasilan eksperimen harus ditentukan *sebelum* eksperimen dijalankan?',
        [
          'Agar tim tidak melakukan pembenaran diri (menggeser target ke bawah setelah hasil ternyata sepi) dan keputusan lanjut/ubah arah menjadi objektif',
          'Karena formulir online akan error jika tanpa angka target',
          'Supaya pelanggan tidak bisa mendaftar terlalu banyak',
          'Agar hasil eksperimen tidak pernah dicatat',
        ],
        0,
        'Tepat! Menetapkan ambang batas di awal melindungi pendiri dari bias konfirmasi saat membaca hasil.',
        [
          '',
          'Salah. Formulir tetap berjalan, ini masalah disiplin pengambilan keputusan.',
          'Salah. Target minimal ditetapkan agar tidak puas dengan angka terlalu kecil.',
          'Salah. Justru hasil eksperimen dicatat dan dibandingkan terhadap target awal.',
        ]
      ),
    ],
  },
  'biz-cost': {
    summary:
      'Memahami struktur biaya dan penetapan harga (*pricing*) menjaga bisnis agar tidak "ramai pesanan tapi makin merugi". Pisahkan dua jenis biaya utama: **Biaya Tetap (Fixed Cost)** yang jumlahnya tidak langsung berubah mengikuti volume penjualan bulanan (seperti sewa tempat, gaji tetap, langganan software) dan **Biaya Variabel (Variable Cost)** yang bertambah tiap satu unit terjual (bahan baku, kemasan, ongkos kirim per pesanan, komisi pembayaran).\n\nDari selisih harga jual dan biaya variabel per unit diperoleh **Margin Kontribusi (Contribution Margin)**. Margin inilah yang pertama-tama menutup biaya tetap hingga mencapai **Titik Impas (Break-Even Point / BEP)**, dan baru setelah BEP terlewati usaha menghasilkan laba bersih.\n\nPenetapan harga sebaiknya tidak hanya memakai rumus *cost-plus* (biaya + sedikit persen), melainkan menimbang nilai yang dirasakan pelanggan (*value-based pricing*) serta patokan alternatif di pasar.',
    exampleTitle: 'Menghitung Contribution Margin & Titik Impas (BEP)',
    example:
      'Harga jual kue/kotak : Rp40.000\nBiaya variabel/kotak : Rp22.000 (bahan + kotak + stiker)\nMargin Kontribusi    : Rp40.000 - Rp22.000 = Rp18.000 / kotak\nBiaya Tetap/bulan    : Rp3.600.000\nBEP Bulanan          : 3.600.000 / 18.000 = 200 kotak agar balik modal!',
    quizzes: [
      makeQuiz(
        'Manakah yang termasuk **Biaya Variabel** dalam operasional sebuah kedai kopi?',
        [
          'Biaya sewa ruko per bulan',
          'Biji kopi, susu, dan gelas cup untuk setiap porsi minuman yang terjual',
          'Gaji tetap manajer toko per bulan',
          'Biaya izin usaha tahunan',
        ],
        1,
        'Benar! Bahan baku dan kemasan tiap cangkir meningkat langsung seiring jumlah pesanan yang diproduksi.',
        [
          'Salah. Sewa ruko tetap harus dibayar sama besar entah menjual 10 atau 1.000 gelas (Fixed Cost).',
          '',
          'Salah. Gaji tetap bulanan termasuk Fixed Cost.',
          'Salah. Izin berkala tidak bergantung pada jumlah cangkir harian.',
        ]
      ),
      makeQuiz(
        'Jika biaya variabel per produk Rp30.000, harga jual Rp50.000, dan biaya tetap bulanan Rp4.000.000, berapa unit minimal terjual per bulan untuk mencapai titik impas (BEP)?',
        [
          '80 unit',
          '200 unit',
          '133 unit',
          '400 unit',
        ],
        1,
        'Tepat! Margin kontribusi = Rp50.000 - Rp30.000 = Rp20.000/unit. BEP = Rp4.000.000 / Rp20.000 = 200 unit.',
        [
          'Salah. 80 unit hanya menghasilkan margin kontribusi Rp1.600.000, masih minus Rp2.400.000 terhadap biaya tetap.',
          '',
          'Salah. Angka itu keliru membagi biaya tetap langsung dengan biaya variabel.',
          'Salah. Pada 400 unit usaha sudah mencetak laba bersih Rp4.000.000, jauh di atas BEP.',
        ]
      ),
    ],
  },
  'biz-cashflow': {
    summary:
      'Banyak bisnis yang di atas kertas tampak mencetak **Laba (Profit)** justru bangkrut karena kehabisan **Uang Tunai (Cash)**! Laba dihitung saat transaksi dicatat (misal mengirim faktur penjualan senilai Rp50 juta yang baru dibayar klien 60 hari lagi), sedangkan **Arus Kas (Cash Flow)** mencatat uang tunai riil yang benar-benar masuk dan keluar dari rekening saat ini—padahal gaji karyawan, listrik, dan pemasok harus dibayar minggu ini.\n\nBagi usaha rintisan, ukuran ketahanan hidup paling vital adalah **Burn Rate** (berapa banyak kas bersih yang terbakar setiap bulan jika pemasukan lebih kecil dari pengeluaran) dan **Runway** (berapa bulan usaha mampu bertahan dengan saldo kas tersisa sebelum habis).\n\nSelalu pisahkan rekening pribadi dan rekening usaha sejak hari pertama, kejar pembayaran termin lebih cepat (DP di muka), dan pantau proyeksi arus kas 3 bulan ke depan secara mingguan.',
    exampleTitle: 'Simulasi Perbedaan Laba vs Arus Kas & Hitung Runway',
    example:
      '- Penjualan kredit bulan ini: Rp30 jt (Laba tercatat +Rp10 jt, tapi kas masuk masih Rp0!).\n- Pengeluaran wajib bulan ini: Rp20 jt -> Kas berkurang Rp20 jt!\n\nHitung Runway:\nSaldo Kas Tersedia = Rp90 juta\nNet Burn Rate/bulan = Rp15 juta\nRunway = 90 / 15 = 6 bulan waktu tersisa untuk mencapai profit atau tambah modal.',
    quizzes: [
      makeQuiz(
        'Mengapa bisnis yang membukukan laba penjualan di laporan keuangan tetap bisa kolaps karena masalah arus kas (*cashflow*)?',
        [
          'Karena penjualan kredit atau piutang belum cair menjadi uang tunai saat tagihan gaji dan pemasok jatuh tempo hari ini',
          'Karena uang tunai tidak bisa dipakai membayar sewa',
          'Karena laba selalu lebih kecil daripada piutang',
          'Karena bank menghapus saldo setiap akhir pekan',
        ],
        0,
        'Benar! Jeda waktu antara tagihan keluar dan pembayaran masuk (plus penumpukan stok barang belum terjual) bisa menguras kas walau omzet tinggi.',
        [
          '',
          'Salah. Justru uang tunai di rekening yang dibutuhkan untuk melunasi kewajiban tepat waktu.',
          'Salah. Keduanya mengukur hal berbeda (profitabilitas akrual vs likuiditas tunai).',
          'Salah. Tidak ada penghapusan saldo otomatis.',
        ]
      ),
      makeQuiz(
        'Jika saldo kas usaha Anda Rp120 juta dan rata-rata kas bersih berkurang (*net burn rate*) Rp20 juta per bulan, berapakah *runway* usaha tersebut?',
        [
          '2 bulan',
          '6 bulan',
          '12 bulan',
          '24 bulan',
        ],
        1,
        'Tepat! Runway = Saldo Kas / Net Burn Rate = 120 juta / 20 juta = 6 bulan.',
        [
          'Salah. 2 bulan berarti burn rate Rp60 juta/bulan.',
          '',
          'Salah. 12 bulan membutuhkan saldo Rp240 juta pada burn rate yang sama.',
          'Salah. 24 bulan membutuhkan net burn rate Rp5 juta/bulan.',
        ]
      ),
    ],
  },
  'biz-risk': {
    summary:
      'Menjalankan usaha berarti mengelola risiko secara sadar—bukan menutup mata atau takut bergerak sama sekali. Risiko utama meliputi **risiko operasional** (ketergantungan pada satu pemasok tunggal atau satu karyawan kunci tanpa dokumentasi), **risiko keuangan** (konsentrasi piutang pada satu klien besar), serta **risiko hukum, privasi data, dan perlindungan konsumen**.\n\nDari sisi etika dan kepatuhan digital, mengumpulkan data pelanggan (email, alamat, nomor telepon, riwayat transaksi) membawa tanggung jawab hukum untuk melindunginya, tidak menyalahgunakannya untuk spam, dan menyediakan cara pengajuan komplain maupun pengembalian dana (*refund*) yang adil.\n\nBuatlah **Daftar Risiko Sederhana (Risk Register)**: nilai dampak dan kemungkinan terjadinya tiap risiko, lalu siapkan langkah mitigasi murah—seperti memiliki pemasok cadangan, kontrak kerja/kerjasama tertulis yang jelas, serta asuransi atau dana cadangan usaha.',
    exampleTitle: 'Matriks Mitigasi 3 Risiko Klasik UMKM & Startup',
    example:
      '1. Pemasok tunggal tutup -> Siapkan minimal 2 pemasok cadangan yang sudah diuji kualitasnya.\n2. Satu klien menyumbang >60% omzet -> Batasi eksposur & cari klien lain bertahap.\n3. Kebocoran data pelanggan -> Simpan hanya data yang perlu, enkripsi akses, patuhi izin opt-in.',
    quizzes: [
      makeQuiz(
        'Langkah mitigasi manakah yang paling tepat untuk mengurangi *risiko operasional* ketergantungan pada satu pemasok bahan baku utama?',
        [
          'Menghapus seluruh stok cadangan di gudang',
          'Menguji dan menjalin hubungan awal dengan minimal 1–2 pemasok alternatif sebelum krisis pasokan terjadi',
          'Menunggu pemasok bangkrut baru mencari pengganti mendadak',
          'Menaikkan harga jual 500% secara mendadak',
        ],
        1,
        'Benar! Diversifikasi pemasok memberi kelenturan saat terjadi keterlambatan pengiriman, kenaikan harga sepihak, atau gangguan pasokan.',
        [
          'Salah. Menghapus penyangga stok justru memperbesar risiko berhenti beroperasi.',
          '',
          'Salah. Mencari pemasok mendadak di tengah krisis umumnya memaksa kualitas lebih rendah atau harga mahal.',
          'Salah. Kenaikan harga ekstrem merusak kepercayaan pelanggan.',
        ]
      ),
      makeQuiz(
        'Mengapa praktik mengumpulkan data pribadi pelanggan secara berlebihan tanpa tujuan jelas dan tanpa perlindungan keamanan merupakan risiko bisnis serius?',
        [
          'Hanya karena membuat warna website menjadi gelap',
          'Berisiko memicu pelanggaran hukum privasi, kebocoran data, hilangnya kepercayaan pelanggan, serta denda regulasi',
          'Karena database tidak bisa menyimpan huruf kapital',
          'Agar pelanggan merasa terlalu aman',
        ],
        1,
        'Tepat! Prinsip *data minimization* (kumpulkan seperlunya dan amankan ketat) melindungi konsumen sekaligus reputasi hukum perusahaan.',
        [
          'Salah. Masalahnya menyangkut keamanan hukum dan kepercayaan publik.',
          '',
          'Salah. Ini persoalan tata kelola privasi dan keamanan informasi.',
          'Salah. Keamanan tinggi justru membangun loyalitas pelanggan.',
        ]
      ),
    ],
  },
  'biz-marketing': {
    summary:
      'Pemasaran (marketing) jauh lebih luas daripada sekadar memasang iklan atau membuat konten viral. Intinya dimulai dari **Segmentation** (memetakan kelompok pasar berbeda), **Targeting** (memilih segmen paling potensial), dan **Positioning** (menanamkan citra pembeda yang jelas di benak segmen tersebut dibanding pesaing).\n\nSebelum membakar anggaran iklan berbayar, pastikan pesan utama (*messaging*) selaras dengan bahasa yang dipakai pelanggan sendiri saat wawancara riset—apa masalah mereka dan hasil apa yang mereka dambakan. Setelah pesan tajam, pilih 1–2 kanal distribusi yang paling cocok dengan kebiasaan audiens (misalnya SEO/Google Search untuk kebutuhan mendesak, TikTok/Instagram untuk produk visual konsumer, atau LinkedIn/kontak langsung untuk layanan B2B).\n\nUkur efektivitas tiap kanal berdasarkan **biaya mendapatkan satu pelanggan nyata (CAC)**, bukan sekadar metrik semu (*vanity metrics*) seperti jumlah *like* atau tayangan yang tidak berujung pembelian.',
    exampleTitle: 'Memilih Kanal Pemasaran Sesuai Perilaku Pembeli',
    example:
      '- Jasa Servis AC Darurat -> Fokus Google Search / Maps (orang mencari saat mendesak rusak!).\n- Produk Skincare Remaja -> Fokus Video pendek edukasi & testimoni jujur di TikTok/IG.\n- Software Akuntansi Pabrik -> Fokus Studi kasus LinkedIn, demo langsung, & pameran industri.',
    quizzes: [
      makeQuiz(
        'Apa yang dimaksud dengan *vanity metrics* dalam evaluasi pemasaran yang sebaiknya tidak dijadikan patokan tunggal keberhasilan?',
        [
          'Angka seperti jumlah *likes* atau tayangan video yang tampak tinggi tetapi tidak selalu berkorelasi dengan penjualan atau retensi pelanggan',
          'Margin laba bersih dan arus kas bulanan',
          'Tingkat kepuasan pelanggan yang melakukan pembelian ulang',
          'Rasio konversi pengunjung menjadi pembeli berbayar',
        ],
        0,
        'Benar! Video bisa ditonton sejuta orang tanpa menghasilkan satu pun pelanggan jika target audiens dan pesan penawarannya meleset.',
        [
          '',
          'Salah. Laba dan arus kas adalah metrik kesehatan bisnis inti (*actionable metrics*).',
          'Salah. Pembelian ulang mencerminkan kecocokan produk dengan pasar.',
          'Salah. Rasio konversi berbayar mengukur efektivitas corong penjualan secara langsung.',
        ]
      ),
      makeQuiz(
        'Apa inti dari strategi *Positioning* dalam pemasaran dasar?',
        [
          'Menaruh rak toko di lantai paling atas',
          'Merancang bagaimana produk Anda diingat secara unik dan berbeda di benak target pelanggan dibanding alternatif kompetitor',
          'Menjual semua kategori barang di satu toko tanpa fokus',
          'Menghapus nama merek dari seluruh kemasan',
        ],
        1,
        'Tepat! Positioning yang kuat membuat calon pembeli langsung ingat: "Untuk kebutuhan X, merek ini pilihan yang paling pas".',
        [
          'Salah. Positioning merujuk pada posisi di benak konsumen, bukan sekadar lokasi fisik rak.',
          '',
          'Salah. Menjual semuanya tanpa fokus justru mengaburkan identitas nilai.',
          'Salah. Identitas merek yang jelas mempercepat pengenalan pelanggan.',
        ]
      ),
    ],
  },
  'biz-sales': {
    summary:
      'Penjualan (*sales*) bukan memaksa orang membeli barang yang tidak mereka butuhkan, melainkan membantu calon pembeli yang tepat mengambil keputusan terbaik dengan transparan. Proses penjualan terstruktur dimulai dari memahami konteks calon klien (*discovery*), memaparkan solusi relevan beserta batasannya secara jujur, menangani keraguan (*objection handling* seperti harga atau waktu implementasi), hingga penutupan transaksi yang jelas syarat dan ketentuannya.\n\nSetelah transaksi terjadi, **layanan purnajual (*customer service*)** menjadi mesin pertumbuhan paling murah: menanggapi keluhan dengan empati, menepati tenggat waktu, dan meminta umpan balik jujur menciptakan pembeli berulang dan rekomendasi dari mulut ke mulut.\n\nMendapat pelanggan baru umumnya 5 kali lebih mahal daripada mempertahankan pelanggan lama—karena itu menjaga kepercayaan lewat transparansi harga (tanpa biaya tersembunyi) adalah investasi jangka panjang terbaik.',
    exampleTitle: 'Pola Penjualan Konsultatif 4 Langkah (Tanpa Memaksa)',
    example:
      '1. Gali kebutuhan  : "Saat ini kendala terbesar tim Anda dalam pencatatan stok apa ya?"\n2. Cocokkan solusi : Tunjukkan hanya 2 fitur yang paling menyelesaikan masalah tersebut.\n3. Transparan      : Jelaskan harga total, jadwal serah terima, dan garansi revisi di depan.\n4. Tindak lanjut   : Follow-up 3 hari setelah pemakaian untuk memastikan berjalan lancar.',
    quizzes: [
      makeQuiz(
        'Apa pendekatan terbaik saat menghadapi keberatan harga ("Kok lebih mahal dari toko sebelah?") dalam proses penjualan profesional?',
        [
          'Memarahi calon pembeli karena dianggap pelit',
          'Menggali dulu prioritas pembeli lalu menjelaskan perbandingan nilai, kualitas, garansi, atau penghematan jangka panjang yang mereka peroleh—atau menawarkan paket lebih ringkas jika tersedia',
          'Berbohong bahwa produk pesaing pasti rusak',
          'Langsung menutup panggilan telepon',
        ],
        1,
        'Benar! Keberatan harga sering kali berarti pembeli belum melihat perbedaan nilainya dengan jelas; menjelaskan manfaat dan opsi ruang lingkup menjaga profesionalitas.',
        [
          'Salah. Sikap defensif merusak reputasi merek.',
          '',
          'Salah. Menjelekkan pesaing tanpa bukti merusak kredibilitas Anda sendiri.',
          'Salah. Keberatan adalah sinyal minat yang butuh klarifikasi, bukan penolakan mutlak.',
        ]
      ),
      makeQuiz(
        'Mengapa menyembunyikan biaya tambahan hingga detik terakhir pembayaran (*hidden fees*) sangat merugikan bisnis dalam jangka menengah?',
        [
          'Membuat pelanggan merasa tertipu, meningkatkan pembatalan di checkout, dan merusak tingkat pembelian ulang serta reputasi',
          'Karena angka pajak tidak boleh dijumlahkan',
          'Karena pelanggan suka kejutan tagihan lebih mahal',
          'Karena sistem kasir tidak bisa menghitung dua angka',
        ],
        0,
        'Tepat! Transparansi harga sejak awal membangun rasa aman dan tingkat kepuasan purnajual yang jauh lebih tinggi.',
        [
          '',
          'Salah. Pajak dan biaya pengiriman justru sebaiknya diinformasikan jelas di muka.',
          'Salah. Kejutan biaya tambahan memicu keluhan dan pembatalan.',
          'Salah. Masalahnya adalah kepercayaan konsumen, bukan teknis kalkulator.',
        ]
      ),
    ],
  },
  'biz-operations': {
    summary:
      'Operasional adalah mesin di balik layar yang memastikan janji pemasaran benar-benar terkirim konsisten setiap hari kepada setiap pelanggan. Bisnis yang hanya bertumpu pada ingatan satu orang pendirinya akan langsung kacau begitu pesanan melonjak dua kali lipat.\n\nLangkah pertama membangun operasional rapi adalah membuat **SOP (Standard Operating Procedure)** ringkas dalam bentuk checklist langkah demi langkah untuk proses berulang: cara mengecek kualitas barang sebelum dikirim (*Quality Control*), alur penanganan retur, dan pencatatan stok masuk-keluar.\n\nKelola pula hubungan dengan pemasok atau mitra logistik menggunakan standar layanan terukur (waktu tunggu pengiriman, tingkat cacat barang) serta pantau hambatan alur (*bottleneck*)—yakni satu tahap paling lambat yang menahan kecepatan keseluruhan proses produksi.',
    exampleTitle: 'Contoh Checklist SOP Pengemasan & Quality Control Pesanan',
    example:
      '[ ] 1. Cek jumlah & varian barang cocok dengan nomor invoice.\n[ ] 2. Periksa fisik produk (tidak retak/bocor/kedaluwarsa).\n[ ] 3. Bungkus pelindung + sisipkan kartu panduan singkat.\n[ ] 4. Foto paket + nomor resi sebagai bukti serah kurir.\n[ ] 5. Perbarui stok di catatan harian sebelum pukul 17.00.',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama mendokumentasikan alur kerja berulang menjadi SOP (*Standard Operating Procedure*) ringkas?',
        [
          'Membuat pekerjaan menjadi rumit dengan birokrasi berlembar-lembar',
          'Menjaga konsistensi kualitas hasil, mempercepat pelatihan anggota tim baru, dan mengurangi ketergantungan pada ingatan satu orang saja',
          'Menghapus seluruh tanggung jawab pengawasan kualitas',
          'Mencegah produk bisa dikirim ke pelanggan',
        ],
        1,
        'Benar! SOP dalam bentuk checklist praktis memastikan pesanan ke-100 memiliki mutu sebaik pesanan ke-1, siapa pun yang mengerjakannya.',
        [
          'Salah. SOP yang baik justru ringkas, jelas, dan mudah diikuti saat bekerja.',
          '',
          'Salah. SOP justru menstandarkan pemeriksaan kualitas.',
          'Salah. SOP mempercepat dan mengamankan alur pengiriman.',
        ]
      ),
      makeQuiz(
        'Dalam perbaikan alur operasional, mengapa membenahi titik *bottleneck* (tahap paling lambat) lebih berdampak daripada mempercepat tahap lain yang sudah cepat?',
        [
          'Karena kecepatan total seluruh sistem dibatasi oleh tahap tersempitnya; mempercepat tahap lain hanya menumpuk antrean di depan bottleneck',
          'Karena tahap lain tidak penting sama sekali',
          'Karena bottleneck selalu paling murah biayanya',
          'Supaya pelanggan menunggu lebih lama',
        ],
        0,
        'Tepat! Sesuai *Theory of Constraints*: jika dapur hanya bisa memasak 10 porsi/jam, mempercepat kasir menjadi 50 porsi/jam hanya menghasilkan antrean panjang di depan dapur.',
        [
          '',
          'Salah. Semua tahap tetap diperlukan, namun prioritas perbaikan paling tinggi ada di hambatan utama.',
          'Salah. Biaya perbaikan bervariasi, tetapi dampaknya terhadap throughput adalah yang terbesar.',
          'Salah. Tujuannya justru memangkas waktu tunggu pelanggan.',
        ]
      ),
    ],
  },
  'biz-growth': {
    summary:
      'Mengevaluasi pertumbuhan bisnis berarti memisahkan pertumbuhan sehat dari pertumbuhan semu. Omzet yang meroket akibat membakar diskon besar-besaran sering kali justru memperbesar kerugian ketika setiap transaksi ber-margin negatif. Metrik pertumbuhan sehat berfokus pada tiga pilar: **Retensi** (berapa persen pelanggan kembali membeli atau tetap berlangganan), **Unit Economics** (laba kontribusi per pelanggan setelah dikurangi biaya akuisisi), dan **Rujukan organik**.\n\nLakukan siklus evaluasi berkala (mingguan untuk metrik taktis, bulanan/kuartalan untuk arah strategis): periksa eksperimen mana yang berhasil mengangkat angka inti, mana yang gagal, dan putuskan apakah akan menggandakan investasi pada kanal terbaik atau menghentikan inisiatif yang tidak efektif.\n\nPertumbuhan berkelanjutan dibangun dengan memperkuat produk bagi pelanggan yang sudah ada terlebih dahulu sebelum menekan pedal gas ekspansi besar-besaran.',
    exampleTitle: 'Tiga Pertanyaan Evaluasi Pertumbuhan Bulanan',
    example:
      '1. Akuisisi & Biaya: Dari mana pembeli baru datang dan berapa CAC per orangnya?\n2. Retensi nyata   : Berapa persen pembeli bulan lalu yang belanja lagi bulan ini?\n3. Bottleneck utama: Apa satu eksperimen 30 hari berikutnya untuk memperbaiki angka terlemah?',
    quizzes: [
      makeQuiz(
        'Mengapa metrik *Retensi Pelanggan* (tingkat pembelian ulang/bertahan) dianggap indikator kesehatan bisnis yang lebih kuat daripada sekadar jumlah pendaftar baru?',
        [
          'Karena tingginya retensi membuktikan pelanggan benar-benar mendapatkan nilai nyata sehingga biaya akuisisi awal dapat terbayar berkali-kali lipat',
          'Karena pelanggan baru tidak pernah membayar apa pun',
          'Karena retensi otomatis menghapus seluruh biaya operasional',
          'Karena pendaftar baru dilarang oleh sistem pemasaran',
        ],
        0,
        'Benar! Mengisi ember yang bocor (banyak pembeli datang lalu kapok pergi) jauh lebih boros daripada mempertahankan pelanggan puas yang terus kembali.',
        [
          '',
          'Salah. Pelanggan baru tetap berharga, tetapi tanpa retensi bisnis harus terus-menerus mengeluarkan biaya iklan baru untuk bertahan.',
          'Salah. Biaya operasional tetap ada, hanya saja margin terhadap CAC menjadi jauh lebih sehat.',
          'Salah. Akuisisi dan retensi saling melengkapi, dengan retensi sebagai fondasi.',
        ]
      ),
      makeQuiz(
        'Situasi manakah yang menunjukkan "pertumbuhan tidak sehat" dalam evaluasi usaha?',
        [
          'Jumlah transaksi dan margin kontribusi bersih sama-sama naik bertahap',
          'Omzet naik tajam sementara kerugian bersih per unit makin membengkak akibat subsidi diskon tanpa batas dan pelanggan kabur saat promo berhenti',
          'Pelanggan lama merekomendasikan produk secara sukarela kepada teman',
          'Arus kas bulanan positif dan runway terus bertambah',
        ],
        1,
        'Tepat! Membeli omzet lewat diskon rugi tanpa retensi alami hanya mempercepat habisnya cadangan kas.',
        [
          'Salah. Itu contoh pertumbuhan organik yang sehat.',
          '',
          'Salah. Rujukan organik (*word of mouth*) menurunkan biaya akuisisi dan sangat sehat.',
          'Salah. Arus kas positif adalah tanda ketahanan finansial yang baik.',
        ]
      ),
    ],
  },

  // ============================================================================
  // PERSONAL FINANCE (12 topik)
  // ============================================================================
  'finance-needs': {
    summary:
      'Fondasi keuangan pribadi bukan dimulai dari rumus investasi rumit, melainkan kemampuan membedakan dengan jujur antara **Kebutuhan (Needs)**—hal pokok agar tetap sehat, aman, dan produktif (pangan bergizi, tempat tinggal dasar, transportasi kerja, kesehatan)—dengan **Keinginan (Wants)**—pilihan peningkatan gaya hidup atau hiburan (kopi kekinian harian, upgrade gawai yang masih berfungsi baik, langganan hiburan berlebihan).\n\nBatas antara kebutuhan dan keinginan sering kali kabur oleh strategi pemasaran dan tekanan sosial. Misalnya, sepatu lari atau ponsel memang dibutuhkan untuk beraktivitas, tetapi memilih seri edisi terbatas seharga tiga kali lipat lebih tepatnya berada di porsi *keinginan*.\n\nMenetapkan prioritas pengeluaran bukan berarti hidup pelit tanpa hiburan; sebaliknya, membatasi keinginan impulsif memastikan seluruh kewajiban pokok aman dan menyisakan ruang sadar untuk menikmati hiburan tanpa rasa bersalah atau utang.',
    exampleTitle: 'Uji Cepat 24 Jam Sebelum Membeli Barang Keinginan',
    example:
      '1. Cek fungsi: Apakah saya sudah punya barang lain yang masih menjalankan fungsi sama?\n2. Cek arus kas: Apakah dana darurat & tagihan wajib bulan ini sudah lunas aman?\n3. Aturan jeda 48 jam: Tunggu 2 hari untuk barang non-darurat—sering kali dorongan impulsif langsung reda sendiri!',
    quizzes: [
      makeQuiz(
        'Manakah contoh yang paling tepat menunjukkan perbedaan antara komponen *Kebutuhan* dan *Keinginan*?',
        [
          'Makan siang bergizi adalah kebutuhan, sedangkan memesan paket kopi artisan dan camilan mahal setiap sore merupakan keinginan gaya hidup',
          'Keduanya selalu sama persis tanpa batas apa pun',
          'Membayar sewa tempat tinggal adalah keinginan, sedangkan tiket konser adalah kebutuhan pokok',
          'Keinginan wajib selalu didahulukan sebelum tagihan listrik',
        ],
        0,
        'Benar! Nutrisi dasar untuk hidup dan bekerja adalah kebutuhan, sementara peningkatan kemewahan atau hiburan tambahannya masuk porsi keinginan.',
        [
          '',
          'Salah. Membedakan keduanya adalah kunci menentukan prioritas saat dana terbatas.',
          'Terbalik. Tempat tinggal adalah kebutuhan dasar, sedangkan hiburan konser adalah keinginan.',
          'Salah. Kebutuhan pokok dan kewajiban wajib dipenuhi terlebih dahulu.',
        ]
      ),
      makeQuiz(
        'Apa manfaat aturan "jeda 48 jam" sebelum melakukan pembelian non-darurat secara online?',
        [
          'Memberi waktu agar dorongan emosional sesaat (*impulse buying*) mereda sehingga keputusan didasari kebutuhan dan anggaran nyata',
          'Agar harga barang otomatis turun 90% dalam dua hari',
          'Supaya akun bank terblokir otomatis',
          'Untuk memastikan tidak pernah membeli apa pun seumur hidup',
        ],
        0,
        'Tepat! Sebagian besar pembelian impulsif didorong emosi sesaat atau promo hitung mundur; menunda 1–2 hari menyaring barang yang tidak benar-benar diperlukan.',
        [
          '',
          'Salah. Tujuannya mengendalikan perilaku belanja diri sendiri, bukan menebak diskon.',
          'Salah. Menunda transaksi di keranjang belanja tidak memblokir rekening.',
          'Salah. Jika setelah 48 jam barang tetap dirasa berguna dan sesuai anggaran, pembelian tetap boleh dilakukan sadar.',
        ]
      ),
    ],
  },
  'finance-budget': {
    summary:
      'Anggaran (*budget*) bukan penjara yang mengekang kebebasan Anda, melainkan peta ke mana uang Anda pergi sebelum bulan berakhir agar Anda tidak bertanya-tanya "Kok gaji habis lagi tanpa sisa?". Langkah pertama menyusun anggaran realistis adalah mencatat seluruh arus pemasukan bersih dan pengeluaran aktual selama 30 hari penuh—termasuk pengeluaran kecil harian yang sering tak terasa.\n\nSebagai kerangka awal yang fleksibel, banyak perencana keuangan memakai acuan **50 / 30 / 20** (50% untuk kebutuhan pokok, 30% keinginan/gaya hidup, 20% tabungan, pelunasan utang ekstra, & investasi)—tentu proporsinya dapat disesuaikan dengan kondisi riil (misalnya biaya hidup kota besar menuntut porsi kebutuhan 60–65%).\n\nAgar tabungan tidak sekadar menunggu "sisa akhir bulan" yang hampir selalu nol, terapkan prinsip **"Pay Yourself First"**: sisihkan porsi tabungan langsung di hari pertama menerima penghasilan.',
    exampleTitle: 'Contoh Alokasi Gaji Bersih Rp6.000.000 (Metode Terencana)',
    example:
      '- Hari ke-1 (Pay Yourself First): Rp1.200.000 (20%) langsung transfer ke rekening Tabungan/Dana Darurat.\n- Kebutuhan Pokok (50%)          : Rp3.000.000 (kos, makan pokok, transport, listrik/internet).\n- Keinginan & Hiburan (30%)    : Rp1.800.000 (jajan, hobi, donasi, hiburan tanpa melebihi batas!).',
    quizzes: [
      makeQuiz(
        'Apa maksud dari prinsip *"Pay Yourself First"* dalam penyusunan anggaran bulanan?',
        [
          'Menghabiskan seluruh gaji di hari pertama untuk membeli barang mewah pribadi',
          'Langsung menyisihkan persentase tabungan/dana tujuan di awal saat menerima penghasilan sebelum dana dipakai untuk belanja harian',
          'Tidak membayar tagihan listrik dan sewa rumah selamanya',
          'Menunggu sisa uang di tanggal 30 baru menabung jika masih ada',
        ],
        1,
        'Benar! Mengamankan porsi masa depan di awal jauh lebih berhasil daripada menabung dari "uang sisa" yang kerap habis oleh pengeluaran tak terasa.',
        [
          'Salah. Istilah ini berarti memprioritaskan tabungan/investasi untuk keamanan masa depan diri sendiri, bukan belanja konsumtif.',
          '',
          'Salah. Kewajiban pokok tetap dianggarkan aman di porsi kebutuhan.',
          'Salah. Menunggu sisa akhir bulan sering gagal karena pengeluaran cenderung membengkak mengikuti saldo tersedia (*Parkinson\'s Law*).',
        ]
      ),
      makeQuiz(
        'Mengapa mencatat pengeluaran nyata selama sebulan penuh penting sebelum menetapkan batas anggaran?',
        [
          'Agar batas anggaran dibuat berdasarkan kebiasaan dan harga riil, bukan angka khayalan yang mustahil dipatuhi sehingga gagal di minggu kedua',
          'Karena aplikasi kalkulator hanya bekerja di tanggal 1',
          'Untuk memamerkan struk belanja ke media sosial',
          'Agar pajak penghasilan otomatis dihapus',
        ],
        0,
        'Tepat! Anggaran yang terlalu ekstrem atau tidak realistis cepat ditinggalkan; data historis menyingkap pos bocor halus yang paling mudah dipangkas.',
        [
          '',
          'Salah. Pencatatan bertujuan memperoleh gambaran data nyata.',
          'Salah. Anggaran bersifat privat untuk pengendalian diri.',
          'Salah. Pencatatan pribadi tidak menghapus kewajiban pajak.',
        ]
      ),
    ],
  },
  'finance-saving': {
    summary:
      'Menabung tanpa tujuan yang jelas mudah membuat kita tergoda mengambilnya kembali untuk keperluan konsumtif. Karena itu, pisahkan tabungan ke dalam pos tujuan spesifik (*sinking funds* seperti dana perbaikan motor, biaya pendidikan, atau liburan) dan **Dana Darurat (*Emergency Fund*)** sebagai pos prioritas nomor satu.\n\nDana darurat berfungsi sebagai perisai finansial agar kejadian tak terduga (PHK, sakit mendadak, perbaikan darurat rumah) tidak langsung menjerumuskan Anda ke utang berbunga tinggi atau memaksa menjual aset di harga rugi. Besaran idealnya umumnya **3–6 kali pengeluaran bulanan pokok** bagi lajang dan 6–12 kali bagi yang sudah memiliki tanggungan keluarga.\n\nTempatkan dana darurat di instrumen yang **aman, likuid (mudah dicairkan kapan saja tanpa penalti besar), dan terpisah dari rekening transaksi harian** agar tidak terpakai tanpa sengaja saat belanja.',
    exampleTitle: 'Menghitung Target Dana Darurat & Memilih Penyimpanan',
    example:
      'Pengeluaran POKOK bulanan (bukan gaji penuh): Rp3.500.000/bulan\n- Target Tahap Awal : 3 × Rp3.500.000 = Rp10.500.000\n- Target Ideal Lajang: 6 × Rp3.500.000 = Rp21.000.000\nWadah tepat: Rekening tabungan terpisah tanpa kartu ATM harian atau Reksa Dana Pasar Uang likuid—BUKAN saham fluktuatif.',
    quizzes: [
      makeQuiz(
        'Karakteristik apa yang wajib dimiliki tempat penyimpanan *Dana Darurat*?',
        [
          'Risiko fluktuasi sangat tinggi seperti aset kripto spekulatif atau saham gorengan',
          'Aman nilainya (risiko rendah), terpisah dari rekening belanja harian, dan mudah dicairkan cepat (*likuid*) saat musibah terjadi',
          'Terkunci mati 10 tahun dan tidak bisa dicairkan dalam kondisi apa pun',
          'Disimpan di rekening e-wallet yang terhubung ke promo belanja harian',
        ],
        1,
        'Benar! Saat darurat terjadi, Anda butuh dana tersedia cepat dalam nilai stabil tanpa takut harganya sedang anjlok 50%.',
        [
          'Salah. Jika darurat bertepatan dengan kejatuhan pasar, Anda terpaksa mencairkan dana dalam keadaan rugi besar.',
          '',
          'Salah. Dana yang terkunci bertahun-tahun tidak dapat menyelamatkan kebutuhan mendesak hari ini.',
          'Salah. Menyatu dengan dompet belanja harian memudahkan dana terpakai untuk keinginan non-darurat.',
        ]
      ),
      makeQuiz(
        'Apa perbedaan mendasar antara *Dana Darurat* dan *Sinking Fund* (dana pos tujuan)?',
        [
          'Dana darurat disiapkan untuk kejadian tak terduga yang mendesak (sakit, kehilangan kerja), sedangkan Sinking Fund untuk pengeluaran terencana di masa depan (servis tahunan, kurban, ganti laptop)',
          'Keduanya hanya boleh digunakan untuk membeli saham luar negeri',
          'Sinking fund adalah utang kartu kredit jangka panjang',
          'Tidak ada perbedaan sama sekali antara keduanya',
        ],
        0,
        'Tepat! Memisahkan keduanya memastikan pengeluaran terencana seperti pajak kendaraan tahunan tidak menggerogoti dana darurat.',
        [
          '',
          'Salah. Keduanya adalah pos pengelolaan kas dan tabungan tujuan.',
          'Salah. Sinking fund justru menabung di muka agar tidak berutang saat pengeluaran terjadwal tiba.',
          'Salah. Memisahkan pos tak terduga dan pos terencana menjaga disiplin keuangan jauh lebih rapi.',
        ]
      ),
    ],
  },
  'finance-banking': {
    summary:
      'Mengenal produk layanan keuangan dasar membantu Anda memilih fasilitas perbankan atau dompet digital yang aman serta menghindari kebocoran dari biaya tersembunyi. Perhatikan perbedaan rekening tabungan transaksi harian (fokus akses praktis & biaya admin rendah), tabungan berjangka/deposito (fokus menabung disiplin dengan bunga sedikit lebih tinggi namun terikat jatuh tempo), serta biaya administrasi bulanan, biaya transfer antarbank, dan penalti saldo di bawah minimum.\n\nPastikan lembaga tempat Anda menyimpan dana berizin dan diawasi otoritas resmi (seperti OJK dan dijamin lembaga penjamin simpanan/LPS hingga batas ketentuan berlaku), bukan aplikasi tabungan abal-abal yang menawarkan iming-iming bunga sangat tinggi di luar kewajaran.\n\nDari sisi keamanan digital, aktifkan **2FA (Autentikasi Dua Faktor)** selain SMS jika tersedia, gunakan PIN unik yang berbeda dari tanggal lahir, dan jangan pernah membagikan kode OTP maupun PIN ke siapa pun termasuk yang mengaku petugas bank.',
    exampleTitle: 'Checklist Keamanan & Efisiensi Rekening Keuangan',
    example:
      '1. Cek legalitas: Bank/lembaga resmi berizin OJK & peserta penjaminan simpanan (LPS).\n2. Cek biaya kecil: Rp15.000 admin/bln + biaya transfer berulang bisa menggerogoti tabungan kecil.\n3. Pisahkan fungsi: 1 rekening khusus terima gaji/tabungan (kartu/aplikasi jarang dibuka) + 1 rekening/dompet batas kecil untuk belanja harian.',
    quizzes: [
      makeQuiz(
        'Mengapa memisahkan rekening tabungan inti dari rekening/dompet digital belanja harian meningkatkan keamanan maupun disiplin keuangan?',
        [
          'Membatasi kerugian maksimal jika kartu/akun belanja harian bocor serta mencegah saldo tabungan terpakai tanpa sadar saat berbelanja',
          'Karena satu orang secara hukum dilarang punya tabungan lebih dari Rp100.000 di satu bank',
          'Agar biaya admin bank menjadi sepuluh kali lipat',
          'Supaya tidak perlu mengingat kode OTP',
        ],
        0,
        'Benar! Prinsip kompartemenisasi melindungi tabungan jangka panjang baik dari kejahatan siber maupun kebiasaan belanja impulsif.',
        [
          '',
          'Salah. Batasan penjaminan simpanan jauh lebih besar; pemisahan di sini bertujuan manajemen risiko & kontrol belanja.',
          'Salah. Saat ini banyak bank/tabungan dasar berbiaya administrasi nol atau sangat rendah.',
          'Salah. Perlindungan OTP/2FA tetap wajib dijaga ketat di semua akun.',
        ]
      ),
      makeQuiz(
        'Apa aturan keamanan paling mutlak terkait kode **OTP** (*One-Time Password*) yang masuk ke ponsel Anda?',
        [
          'Boleh diberikan kepada penelepon yang mengaku dari tim keamanan bank untuk membatalkan transaksi',
          'Tidak boleh dibagikan kepada SIAPA PUN dalam kondisi apa pun, termasuk petugas bank, admin marketplace, atau teman',
          'Harus diposting di status media sosial setiap bulan',
          'Sama dengan nomor rekening bank yang boleh disebarluaskan',
        ],
        1,
        'Tepat! Bank dan layanan resmi tidak pernah meminta OTP lewat telepon atau chat. Membagikan OTP sama dengan menyerahkan kunci akses penuh akun Anda.',
        [
          'Salah. Ini modus klasik penipuan *social engineering* untuk menguras rekening.',
          '',
          'Salah. Menyebar OTP langsung membahayakan akses akun.',
          'Salah. Nomor rekening hanya untuk menerima transfer, sedangkan OTP adalah kunci otorisasi keluar dana.',
        ]
      ),
    ],
  },
  'finance-interest': {
    summary:
      'Dua konsep matematika keuangan paling berpengaruh dalam hidup seseorang adalah **Bunga Majemuk (*Compound Interest*)** dan **Inflasi**. Pada **Bunga Sederhana (*Simple Interest*)**, bunga hanya dihitung dari pokok awal saja. Sebaliknya, pada **Bunga Majemuk**, bunga periode sebelumnya ikut digabungkan ke pokok sehingga turut menghasilkan bunga baru pada periode berikutnya—menciptakan kurva pertumbuhan eksponensial dari waktu ke waktu.\n\nBunga majemuk adalah pedang bermata dua: bekerja menguntungkan Anda saat menabung/berinvestasi jangka panjang, tetapi sangat menghancurkan saat menumpuk pada **utang berbunga tinggi** seperti tunggakan kartu kredit atau pinjaman konsumtif harian.\n\nSementara itu, **Inflasi** secara diam-diam menggerus daya beli uang tunai yang dibiarkan menganggur di bawah bantal atau rekening berbunga 0–1%: jika inflasi 4% per tahun, nilai riil Rp10 juta Anda secara barang yang bisa dibeli menyusut setiap tahun kecuali ditempatkan di aset produktif yang imbal hasilnya melampaui inflasi.',
    exampleTitle: 'Perbandingan Simple vs Compound Interest & Efek Inflasi',
    example:
      'Modal Rp10.000.000 dengan bunga 10%/tahun selama 10 tahun:\n- Bunga Sederhana : 10 jt + (10 × 1 jt) = Rp20.000.000\n- Bunga Majemuk   : 10 jt × (1.10)^10   = Rp25.937.425 (selisih +Rp5,9 juta ekstra!)\n\nDampak Inflasi 5%/tahun:\nHarga kebutuhan Rp100.000 hari ini akan menjadi ~Rp162.889 dalam 10 tahun.',
    quizzes: [
      makeQuiz(
        'Apa perbedaan utama antara *Bunga Sederhana* dan *Bunga Majemuk (Compound Interest)*?',
        [
          'Bunga sederhana hanya dihitung dari modal pokok awal, sedangkan bunga majemuk menghitung bunga dari modal pokok ditambah akumulasi bunga periode sebelumnya',
          'Bunga majemuk hanya berlaku untuk pinjaman nol persen',
          'Bunga sederhana selalu tumbuh lebih cepat dalam 20 tahun dibanding bunga majemuk',
          'Tidak ada perbedaan rumus di antara keduanya',
        ],
        0,
        'Benar! Efek "bunga berbunga" pada bunga majemuk membuat waktu (*horizon*) menjadi faktor penentu yang jauh lebih kuat daripada yang dibayangkan kebanyakan orang.',
        [
          '',
          'Salah. Bunga 0% tidak menghasilkan pertumbuhan bunga baik sederhana maupun majemuk.',
          'Salah. Dalam jangka panjang, bunga majemuk tumbuh eksponensial jauh melampaui bunga sederhana yang bersifat linear.',
          'Salah. Rumus keduanya berbeda (linear `P(1+rt)` vs eksponensial `P(1+r)^t`).',
        ]
      ),
      makeQuiz(
        'Mengapa menumpuk seluruh tabungan jangka panjang 15 tahun dalam bentuk uang tunai diam berisiko terhadap daya beli?',
        [
          'Karena inflasi menaikkan harga barang dan jasa secara bertahap sehingga jumlah barang yang bisa dibeli uang tunai tersebut terus menyusut',
          'Karena uang kertas otomatis robek setelah 1 tahun',
          'Karena harga barang selalu turun setiap tahun tanpa henti',
          'Karena inflasi hanya terjadi di luar negeri',
        ],
        0,
        'Tepat! Meskipun angka nominal Rp10 juta di rekening tidak berkurang, daya belinya mengecil oleh inflasi seiring berjalannya waktu.',
        [
          '',
          'Salah. Masalahnya adalah penurunan nilai ekonomi/daya beli, bukan kerusakan fisik kertas.',
          'Salah. Penurunan harga umum berkepanjangan disebut deflasi dan jarang menjadi kondisi jangka panjang normal.',
          'Salah. Inflasi adalah fenomena ekonomi global yang juga terjadi di dalam negeri.',
        ]
      ),
    ],
  },
  'finance-debt': {
    summary:
      'Utang bukanlah alat gratis; ia adalah penarikan daya beli masa depan ke hari ini dengan harga berupa **bunga dan biaya layanan**. Secara pengelolaan, utang sering dibagi dua: **utang konsumtif** (membiayai barang yang nilainya langsung menyusut atau habis seperti gawai terbaru, liburan, atau gaya hidup dengan bunga tinggi) dan **utang produktif** (pinjaman terukur untuk aset/keahlian yang menghasilkan arus kas atau nilai ekonomi melebihi biaya bunganya).\n\nSebelum mengambil kredit atau layanan *Buy Now Pay Later (BNPL)*, periksa **biaya efektif tahunan (APR)**, biaya keterlambatan, serta jaga total cicilan seluruh utang maksimal di bawah **30% penghasilan bersih bulanan** agar arus kas pokok tidak tercekik.\n\nJika sudah terlanjur memiliki beberapa utang, gunakan metode pelunasan terstruktur seperti **Debt Avalanche** (lunasi dulu utang berbunga tertinggi untuk hemat total bunga) atau **Debt Snowball** (lunasi dulu utang terkecil untuk membangun momentum psikologis) sambil menghentikan penarikan utang baru.',
    exampleTitle: 'Membandingkan Strategi Pelunasan Avalanche vs Snowball',
    example:
      'Kondisi: Utang A (Rp3 jt, bunga 30%/thn), Utang B (Rp1,5 jt, bunga 12%/thn).\n- Avalanche: Bayar minimum semua, sisa dana fokus habiskan Utang A (bunga tertinggi -> paling hemat uang!).\n- Snowball : Bayar minimum semua, sisa dana fokus habiskan Utang B (saldo terkecil -> cepat lunas 1 pos agar termotivasi!).',
    quizzes: [
      makeQuiz(
        'Manakah strategi terbaik secara matematis untuk meminimalkan total bunga yang harus dibayar saat melunasi beberapa utang sekaligus?',
        [
          'Debt Avalanche — memfokuskan pembayaran ekstra pada utang dengan suku bunga tahunan tertinggi terlebih dahulu sambil tetap membayar cicilan minimum utang lainnya',
          'Mengabaikan seluruh utang yang bunganya tinggi',
          'Mengambil pinjaman baru berbunga lebih tinggi untuk belanja barang konsumtif',
          'Membayar kurang dari cicilan minimum di semua pinjaman',
        ],
        0,
        'Benar! Menyerang utang dengan bunga paling tinggi terlebih dahulu memangkas pertumbuhan beban bunga paling cepat.',
        [
          '',
          'Salah. Mengabaikan utang berbunga tinggi memicu denda dan bunga majemuk membengkak cepat.',
          'Salah. Menambah utang konsumtif justru memperburuk beban cicilan bulanan.',
          'Salah. Membayar di bawah minimum memicu penalti dan merusak riwayat kredit.',
        ]
      ),
      makeQuiz(
        'Mengapa cicilan layanan *PayLater* atau kartu kredit yang tampak "kecil per bulan" dapat berbahaya jika ditumpuk bersamaan?',
        [
          'Karena banyak cicilan kecil yang bertumpuk diam-diam menyedot porsi besar gaji bulanan ditambah bunga/biaya admin tinggi jika sekali saja terlambat bayar',
          'Karena cicilan kecil tidak dihitung sebagai kewajiban hukum',
          'Karena toko otomatis melupakan tagihan setelah 2 bulan',
          'Karena PayLater otomatis menambah saldo tabungan',
        ],
        0,
        'Tepat! Lima cicilan Rp300 ribu terasa ringan masing-masing, tetapi totalnya Rp1,5 juta/bulan terus mengikat pendapatan masa depan.',
        [
          '',
          'Salah. Seluruh cicilan tercatat sah di sistem kredit (SLIK/OJK) dan wajib dilunasi.',
          'Salah. Tagihan yang menunggak memicu denda keterlambatan dan penagihan resmi.',
          'Salah. Utang mengurangi kekayaan bersih hingga dilunasi.',
        ]
      ),
    ],
  },
  'finance-fraud': {
    summary:
      'Penipuan keuangan modern bekerja dengan memanipulasi dua emosi paling manusiawi: **ketakutan/kepanikan** (misal pesan palsu "Rekening Anda diblokir, klik tautan ini dalam 10 menit!") dan **keserakahan** (iming-iming "Investasi pasti untung 20% per bulan tanpa risiko").\n\nKenali pola penipuan digital yang paling marak: **Phishing** (tautan atau situs palsu menyerupai bank/ekspedisi resmi untuk mencuri login & OTP), file APK mencurigakan berkedok undangan/resi di chat, penipuan tugas berbayar (*task scam*), serta **skema Ponzi / investasi bodong** yang membayar "keuntungan" anggota lama memakai setoran anggota baru.\n\nAturan emas anti-penipuan: (1) **Tidak ada investasi legal yang menjamin imbal hasil tinggi secara pasti tanpa risiko** ("High return, zero risk" = hampir pasti penipuan), (2) Cek legalitas entitas di situs resmi regulator (OJK/Bappebti) sebelum mentransfer sepeser pun, dan (3) Jangan pernah install file `.apk` dari chat orang tak dikenal.',
    exampleTitle: '4 Red Flag (Tanda Bahaya) Penipuan Keuangan',
    example:
      '1. Janji "Profit pasti / fix 10–30% per bulan, anti rugi".\n2. Mendesak harus transfer SEKARANG juga karena "kuota habis 5 menit lagi".\n3. Meminta transfer ke rekening pribadi perorangan atau mengirim file .apk via WhatsApp.\n4. Mekanisme untung lebih fokus mengajak anggota baru dibanding produk nyata.',
    quizzes: [
      makeQuiz(
        'Ciri paling mencolok dari penawaran investasi ilegal / skema Ponzi yang wajib langsung dihindari adalah...',
        [
          'Menjelaskan secara terbuka bahwa nilai investasi dapat naik maupun turun sesuai pasar',
          'Menjanjikan keuntungan tetap sangat tinggi dalam waktu singkat sambil mengklaim "bebas risiko" dan mendorong rekrut anggota baru',
          'Terdaftar dan diawasi resmi oleh Otoritas Jasa Keuangan (OJK)',
          'Meminta nasabah mempelajari prospektus sebelum membeli',
        ],
        1,
        'Benar! Di dunia keuangan nyata, imbal hasil selalu sejalan dengan risiko (*high risk, high return*). Klaim untung besar tanpa risiko adalah ciri khas penipuan.',
        [
          'Salah. Keterbukaan risiko naik-turun justru ciri produk investasi resmi dan transparan.',
          '',
          'Salah. Produk berizin resmi diawasi ketat dan memiliki aturan keterbukaan informasi.',
          'Salah. Membaca prospektus justru praktik investor rasional yang dianjurkan regulator.',
        ]
      ),
      makeQuiz(
        'Apa tindakan paling aman jika menerima pesan WhatsApp berisi file `Lihat_Resi_Paket.apk` atau tautan login bank darurat dari nomor tak dikenal?',
        [
          'Mengunduh dan menginstal file tersebut untuk memastikan isi paket',
          'Mengabaikan, menghapus pesan, tidak mengklik tautan atau menginstal file APK, dan mengecek status resmi hanya melalui aplikasi/situs resmi yang diketik sendiri',
          'Memasukkan PIN ATM ke formulir tautan untuk verifikasi',
          'Meneruskan file tersebut ke semua grup keluarga',
        ],
        1,
        'Tepat! File `.apk` berbahaya sering menyadap SMS masuk (termasuk OTP perbankan) secara diam-diam setelah diizinkan terpasang di ponsel.',
        [
          'Salah. Menginstal APK dari sumber tak dikenal memberi celah pencurian OTP dan akses perangkat.',
          '',
          'Salah. Situs phishing meniru tampilan bank tepat untuk mencuri PIN dan kata sandi Anda.',
          'Salah. Menyebarkan file berbahaya membahayakan kontak lain.',
        ]
      ),
    ],
  },
  'finance-insurance': {
    summary:
      'Asuransi bukan instrumen untuk mencari keuntungan atau cepat kaya—fungsi inti asuransi adalah **mengalihkan risiko kerugian finansial besar yang jarang terjadi tetapi dampaknya menghancurkan tabungan** (seperti rawat inap rumah sakit mahal, kecelakaan serius, atau wafatnya pencari nafkah utama).\n\nDalam sistem asuransi murni, kumpulan pemegang polis membayar **premi** berkala yang relatif kecil dan terprediksi agar perusahaan asuransi menanggung risiko biaya raksasa apabila musibah terjadi. Di Indonesia, perlindungan kesehatan dasar paling fundamental adalah **BPJS Kesehatan**, baru setelah itu ditambah asuransi swasta murni (*term life* untuk pencari nafkah atau asuransi kesehatan pelengkap) jika dibutuhkan.\n\nBerhati-hatilah sebelum mencampur asuransi dengan investasi (*unit-link*) tanpa memahami rincian biayanya: sering kali memisahkan **asuransi murni** (premi jauh lebih murah untuk perlindungan besar) dan **investasi mandiri** di instrumen terpisah jauh lebih transparan dan optimal.',
    exampleTitle: 'Kapan Perlu Asuransi Jiwa Murni vs Tidak?',
    example:
      '- Mahasiswa lajang tanpa tanggungan: Prioritas utama Dana Darurat + BPJS Kesehatan aktif; belum mendesak beli asuransi jiwa mahal.\n- Orang tua dengan anak/pasangan bergantung pada gajinya: WAJIB pertimbangkan asuransi jiwa berjangka (Term Life) agar keluarga tetap aman secara finansial jika pencari nafkah tiada.',
    quizzes: [
      makeQuiz(
        'Apa fungsi utama sebenarnya dari produk asuransi dalam perencanaan keuangan pribadi?',
        [
          'Menggandakan kekayaan lebih cepat daripada bisnis atau saham',
          'Melindungi tabungan dan keluarga dari kebangkrutan akibat risiko musibah besar tak terduga (seperti sakit kritis atau hilangnya pencari nafkah)',
          'Menggantikan kebutuhan menabung dana darurat harian',
          'Menghindari pembayaran biaya sekolah yang memang sudah terjadwal',
        ],
        1,
        'Benar! Asuransi adalah alat manajemen risiko (transfer risiko katastropik), bukan alat pencari profit cepat.',
        [
          'Salah. Premi asuransi mengandung biaya proteksi sehingga tujuannya adalah perlindungan nilai, bukan return maksimal.',
          '',
          'Salah. Dana darurat tetap perlu untuk kejadian kecil dan masa tunggu/biaya non-jaminan.',
          'Salah. Kebutuhan terjadwal seperti biaya sekolah sebaiknya disiapkan dengan tabungan/investasi terencana.',
        ]
      ),
      makeQuiz(
        'Kelompok orang manakah yang paling membutuhkan perlindungan *Asuransi Jiwa Murni (Term Life)*?',
        [
          'Anak kecil yang belum memiliki penghasilan maupun tanggungan',
          'Pencari nafkah utama yang penghasilannya menopang biaya hidup pasangan, anak, atau orang tua',
          'Seseorang yang tidak memiliki satu pun tanggungan finansial',
          'Orang yang mencari bunga tabungan harian tertinggi',
        ],
        1,
        'Tepat! Uang pertanggungan asuransi jiwa hadir untuk menggantikan arus penghasilan pencari nafkah bagi keluarga yang ditinggalkan.',
        [
          'Salah. Risiko ekonomi terbesar yang perlu dilindungi ada pada nyawa pencari nafkah, bukan tanggungan.',
          '',
          'Salah. Tanpa tanggungan finansial, prioritas lebih tepat diarahkan ke BPJS/kesehatan dan dana darurat.',
          'Salah. Pencarian imbal hasil tabungan bukan fungsi asuransi jiwa.',
        ]
      ),
    ],
  },
  'finance-goals': {
    summary:
      'Tanpa tujuan spesifik, investasi mudah berubah menjadi spekulasi ikut-ikutan tren. Perencanaan tujuan menghubungkan **apa tujuannya**, **berapa biayanya** (termasuk memperhitungkan inflasi jika jangka panjang), dan **kapan uang itu dibutuhkan (*time horizon*)**.\n\nJangka waktu menentukan pilihan instrumen paling rasional: (1) **Jangka Pendek (0–2 tahun, misal DP nikah/biaya kuliah tahun depan)** wajib memakai instrumen stabil berisiko sangat rendah seperti deposito atau Reksa Dana Pasar Uang agar nilainya tidak tiba-tiba turun saat hari-H; (2) **Jangka Menengah (2–5 tahun)** dapat memakai obligasi/reksa dana pendapatan tetap; (3) **Jangka Panjang (>5–10 tahun, misal dana pensiun)** baru cocok menempatkan porsi lebih besar di aset bertumbuh seperti indeks saham yang memang berfluktuasi dalam jangka pendek.\n\nSelalu periksa kemampuan menyisihkan bulanan Anda secara jujur agar target terasa realistis dan tidak mengorbankan kesehatan keuangan sehari-hari.',
    exampleTitle: 'Mencocokkan Jangka Waktu Tujuan dengan Instrumen',
    example:
      '- Tujuan 1 tahun (Beli Laptop Rp12 jt): Tabungan terpisah / Reksa Dana Pasar Uang -> nabung Rp1 jt/bln.\n- Tujuan 4 tahun (DP Rumah): Obligasi negara ritel / Reksa Dana Pendapatan Tetap.\n- Tujuan 20 tahun (Dana Pensiun): Portofolio terdiversifikasi dominan indeks saham + obligasi.',
    quizzes: [
      makeQuiz(
        'Instrumen manakah yang paling bijak dipilih untuk menyimpan dana rencana pernikahan atau biaya kuliah yang pasti akan dipakai **8 bulan lagi**?',
        [
          'Saham tunggal berfluktuasi tinggi atau kripto spekulatif',
          'Deposito jangka pendek atau Reksa Dana Pasar Uang yang nilainya stabil dan mudah dicairkan',
          'Properti tanah yang butuh waktu berbulan-bulan untuk dijual',
          'Meminjam dana margin berbunga tinggi',
        ],
        1,
        'Benar! Untuk tujuan di bawah 1–2 tahun, keamanan nilai pokok jauh lebih penting daripada mengejar imbal hasil tinggi yang berisiko anjlok tepat saat uang dibutuhkan.',
        [
          'Salah. Jika pasar saham turun 25% tepat di bulan ke-8, rencana penting Anda terancam gagal.',
          '',
          'Salah. Properti sangat tidak likuid untuk horizon kurang dari setahun.',
          'Salah. Margin/utang menambah risiko kerugian.',
        ]
      ),
      makeQuiz(
        'Mengapa jangka waktu (*time horizon*) di atas 10 tahun memungkinkan investor menanggung porsi instrumen lebih fluktuatif seperti saham indeks terdiversifikasi?',
        [
          'Karena saham dilarang dijual sebelum 10 tahun',
          'Karena rentang waktu panjang memberi ruang pemulihan dari siklus penurunan pasar sementara sekaligus memanfaatkan pertumbuhan ekonomi jangka panjang',
          'Karena dalam 10 tahun harga saham dijamin tidak pernah turun',
          'Karena inflasi menghilang setelah 10 tahun',
        ],
        1,
        'Tepat! Horizon panjang meredam dampak volatilitas jangka pendek sehingga potensi pertumbuhan majemuk dapat bekerja penuh.',
        [
          'Salah. Saham tetap likuid, hanya saja volatilitas jangka pendeknya tinggi.',
          '',
          'Salah. Tidak ada jaminan harga tidak pernah turun; justru waktu panjang yang memberi ruang pemulihan.',
          'Salah. Inflasi terus berjalan, itulah sebabnya dibutuhkan aset bertumbuh di horizon panjang.',
        ]
      ),
    ],
  },
  'finance-investing': {
    summary:
      'Investasi adalah mengalokasikan modal ke aset produktif dengan harapan nilainya bertumbuh melampaui inflasi di masa depan—tetapi **tidak pernah ada jaminan imbal hasil pasti** pada aset bertumbuh (*risk-return trade-off*). Siapa pun yang berinvestasi tanpa dana darurat aman atau memakai uang kebutuhan bulan depan sangat rentan terpaksa menjual aset di saat harga terpuruk.\n\nEmpat kelas aset utama meliputi **Pasar Uang** (risiko paling rendah, imbal hasil setara inflasi rendah), **Obligasi/Surat Utang Negara** (kupon rutin lebih stabil), **Saham** (kepemilikan bisnis dengan potensi tumbuh tertinggi jangka panjang sekaligus gejolak harga harian tinggi), dan **Properti/Emas**. Strategi **Diversifikasi** menyebar dana ke beberapa jenis aset berbeda agar jatuhnya satu sektor tidak meluluhlantakkan seluruh portofolio.\n\nBagi pemula, metode **Dollar-Cost Averaging (DCA)**—menabung investasi nominal tetap setiap bulan secara disiplin tanpa mencoba menebak puncak atau dasar pasar—jauh lebih konsisten dan bebas stres dibanding berdagang harian (*day trading*).',
    exampleTitle: 'Prinsip Praktis DCA & Diversifikasi Pemula',
    example:
      'Setiap tanggal gajian investasikan rutin Rp500.000:\n- Saat harga unit Rp1.000 -> dapat 500 unit\n- Saat pasar turun ke Rp800 -> otomatis dapat 625 unit lebih banyak!\n- Hindari menaruh 100% uang hanya di satu saham tunggal atau satu aset berisiko tinggi.',
    quizzes: [
      makeQuiz(
        'Apa prinsip utama metode investasi *Dollar-Cost Averaging (DCA)*?',
        [
          'Menunggu menebak harga paling dasar sedunia lalu memasukkan seluruh tabungan sekaligus',
          'Berinvestasi dalam nominal tetap secara berkala (misal tiap bulan) terlepas pasar sedang naik atau turun sehingga harga rata-rata beli terbentuk alami',
          'Membeli dan menjual saham yang sama setiap 5 menit',
          'Hanya berinvestasi jika ada jaminan untung 100% pasti',
        ],
        1,
        'Benar! DCA mendisiplinkan kebiasaan menabung, mengurangi kecemasan menebak waktu pasar (*market timing*), dan membeli lebih banyak unit saat harga sedang murah.',
        [
          'Salah. Menebak titik terbawah pasar hampir mustahil dilakukan konsisten, sering membuat uang hanya diam menunggu.',
          '',
          'Salah. Jual-beli cepat setiap beberapa menit adalah trading jangka sangat pendek dengan biaya transaksi tinggi.',
          'Salah. Investasi pasar modal selalu mengandung risiko fluktuasi.',
        ]
      ),
      makeQuiz(
        'Apa tujuan utama strategi *Diversifikasi* dalam portofolio investasi?',
        [
          'Memastikan keuntungan selalu naik setiap hari tanpa kecuali',
          'Menyebar risiko ke berbagai instrumen atau sektor yang tidak bergerak persis sama agar penurunan tajam satu aset tidak menghancurkan seluruh kekayaan',
          'Membeli 100 aplikasi investasi berbeda untuk satu saham yang sama',
          'Menghapus kewajiban melaporkan aset',
        ],
        1,
        'Tepat! "Jangan menaruh semua telur dalam satu keranjang"—diversifikasi melindungi ketahanan portofolio terhadap guncangan tak terduga.',
        [
          'Salah. Diversifikasi mengurangi risiko ekstrem, bukan menghilangkan fluktuasi pasar sepenuhnya.',
          '',
          'Salah. Membeli aset yang sama persis di banyak aplikasi tidak menciptakan diversifikasi risiko.',
          'Salah. Pajak dan pelaporan tetap mengikuti aturan yang berlaku.',
        ]
      ),
    ],
  },
  'finance-tax': {
    summary:
      'Pajak merupakan kontribusi wajib kepada negara berdasarkan undang-undang tanpa imbalan langsung individual, yang mendanai infrastruktur jalan, sekolah negeri, layanan kesehatan publik, keamanan, dan jaring pengaman sosial. Bagi individu maupun pekerja lepas, memahami konsep dasar pajak mencegah denda keterlambatan dan membantu merencanakan arus kas secara bersih.\n\nKenali dua pembeda utama: **Pajak Tidak Langsung** seperti PPN yang sudah otomatis tertanam di struk belanja harian, dan **Pajak Langsung** seperti **Pajak Penghasilan (PPh)** yang dikenakan atas pendapatan setelah dikurangi batas **PTKP (Penghasilan Tidak Kena Pajak)** dan bersifat **progresif** (tarif lebih tinggi hanya berlaku pada lapisan penghasilan di atas batas tertentu, bukan menggerus seluruh gaji dari rupiah pertama).\n\nSelain membayar bila melewati batas kena pajak, warga wajib memahami pentingnya **NPWP/NIK terintegrasi**, penyimpanan bukti potong pajak dari pemberi kerja, dan pelaporan **SPT Tahunan** tepat waktu meskipun status pajaknya nihil atau sudah dipotong kantor.',
    exampleTitle: 'Memahami Tarif Progresif (Mitos Umum yang Keliru)',
    example:
      'Mitos keliru: "Kalau naik ke lapisan tarif 15%, seluruh gaji dipotong 15% hingga malah bawa pulang uang lebih sedikit!"\nFakta sebenarnya (Tarif Progresif berlapis):\n- Bagian penghasilan kena pajak di lapisan pertama TETAP dikenai tarif lapisan 1 (5%).\n- Hanya kelebihan di atas batas lapisan pertama yang dikenai tarif lapisan 2 (15%).',
    quizzes: [
      makeQuiz(
        'Bagaimana cara kerja sistem tarif *Pajak Penghasilan Progresif* yang sering disalahpahami pekerja?',
        [
          'Tarif yang lebih tinggi hanya dikenakan pada porsi kelebihan penghasilan di lapisan atas tersebut, sehingga penghasilan bersih Anda tetap lebih besar saat gaji naik',
          'Begitu naik lapisan tarif, seluruh gaji dari rupiah pertama dipotong tarif tertinggi',
          'Pajak progresif berarti semua orang membayar nominal rupiah yang sama persis',
          'Tarif pajak menjadi 0% jika penghasilan sangat tinggi',
        ],
        0,
        'Benar! Sistem tarif berlapis (*marginal tax brackets*) memastikan kenaikan gaji kotor tidak pernah membuat gaji bersih setelah pajak menjadi lebih kecil.',
        [
          '',
          'Salah. Kesalahpahaman populer inilah yang membuat orang takut naik gaji padahal perhitungannya per lapisan.',
          'Salah. Nominal sama persis tidak bersifat progresif.',
          'Salah. Tarif meningkat seiring naiknya lapisan penghasilan kena pajak.',
        ]
      ),
      makeQuiz(
        'Mengapa karyawan yang pajaknya sudah dipotong otomatis oleh perusahaan tetap perlu melaporkan SPT Tahunan?',
        [
          'Untuk merekonsiliasi seluruh data penghasilan, harta, tanggungan, dan bukti potong resmi negara sehingga status kepatuhan pajak tercatat tertib bebas denda administrasi',
          'Karena perusahaan tidak pernah menyetor potongan pajak karyawan',
          'Agar gaji bulan depan dibayar dua kali oleh negara',
          'Karena SPT adalah formulir pembukaan rekening giro',
        ],
        0,
        'Tepat! Pelaporan SPT adalah verifikasi akhir tahun antara pembayar pajak, bukti potong perusahaan, serta catatan aset/kewajiban wajib pajak.',
        [
          '',
          'Salah. Perusahaan menyetor pemotongan dan menerbitkan bukti potong sebagai dasar lapor SPT.',
          'Salah. Negara tidak menggandakan gaji lewat SPT (kecuali ada lebih bayar sah yang direstitusi).',
          'Salah. SPT adalah Surat Pemberitahuan Tahunan perpajakan.',
        ]
      ),
    ],
  },
  'finance-review': {
    summary:
      'Rencana keuangan terbaik bukanlah yang dibuat sekali sempurna lalu dilupakan di laci, melainkan yang dievaluasi berkala karena kondisi hidup terus berubah—mulai dari kenaikan biaya sewa, pertambahan anggota keluarga, perubahan penghasilan, hingga pergeseran target tujuan. Evaluasi tidak harus setiap jam memantau grafik pasar; cukup jadwalkan tinjauan **ringkas bulanan** (cek anggaran & arus kas) dan **tinjauan menyeluruh setiap 6–12 bulan**.\n\nPada tinjauan tahunan, hitung **Kekayaan Bersih (*Net Worth* = Total Aset - Total Utang)** untuk melihat kemajuan nyata jangka panjang—bukan sekadar besarnya gaya hidup atau omzet bulanan. Lakukan juga **rebalancing** portofolio investasi jika proporsi aset berisiko melonjak terlalu jauh di luar batas kenyamanan Anda.\n\nTetap waspada terhadap jebakan *lifestyle inflation* (kebiasaan langsung menaikkan standar pengeluaran setiap kali gaji naik): sisihkan minimal setengah dari setiap kenaikan penghasilan untuk memperkuat tabungan dan investasi lebih dulu.',
    exampleTitle: 'Agenda Audit Keuangan Pribadi Tahunan (30 Menit)',
    example:
      '1. Hitung Net Worth = (Tabungan + Investasi + Aset riil) - (Sisa Cicilan/Utang).\n2. Cek kecukupan Dana Darurat vs pengeluaran pokok TERBARU tahun ini.\n3. Audit langganan rutin (streaming/aplikasi yang jarang dipakai -> batalkan!).\n4. Rebalance proporsi investasi sesuai target awal tanpa panik ikut tren harian.',
    quizzes: [
      makeQuiz(
        'Bagaimana rumus sederhana menghitung *Kekayaan Bersih (Net Worth)* seseorang secara objektif?',
        [
          'Total Gaji Bulanan × 12 bulan',
          'Total Nilai Seluruh Aset Dimiliki dikurangi Total Seluruh Kewajiban/Utang',
          'Jumlah seluruh tagihan kartu kredit bulan ini',
          'Total harga barang belanjaan selama setahun',
        ],
        1,
        'Benar! Seseorang bergaji besar namun seluruhnya habis untuk cicilan utang konsumtif dapat memiliki Net Worth lebih kecil daripada pekerja bergaji sedang yang rajin menabung aset bebas utang.',
        [
          'Salah. Gaji adalah arus pendapatan, bukan kekayaan bersih yang tersisa terakumulasi.',
          '',
          'Salah. Itu hanya mencatat sisi kewajiban/utang.',
          'Salah. Belanja konsumtif yang habis dipakai tidak menambah kekayaan bersih.',
        ]
      ),
      makeQuiz(
        'Apa yang dimaksud dengan *Lifestyle Inflation* yang kerap menggagalkan pertumbuhan kekayaan meski gaji naik setiap tahun?',
        [
          'Kenaikan pengeluaran gaya hidup yang otomatis membengkak seiring atau melebihi kenaikan pendapatan sehingga porsi tabungan tetap nol',
          'Kebijakan bank sentral menaikkan suku bunga acuan',
          'Menabung lebih dari 50% penghasilan ke reksa dana',
          'Penurunan harga kebutuhan pangan di pasar tradisional',
        ],
        0,
        'Tepat! Tanpa kesadaran, gaji yang naik dua kali lipat sering langsung habis karena cicilan mobil lebih mahal, makan lebih mewah, dan langganan ekstra.',
        [
          '',
          'Salah. Itu kebijakan moneter makroekonomi.',
          'Salah. Menabung porsi besar justru lawan dari lifestyle inflation.',
          'Salah. Penurunan harga umum bukan lifestyle inflation.',
        ]
      ),
    ],
  },
  // ============================================================================
  // PHILOSOPHY FOUNDATIONS (12 topik)
  // ============================================================================
  'phil-questions': {
    summary:
      'Filsafat dimulai ketika manusia tidak lagi puas menerima jawaban "memang sudah dari sananya begitu", lalu mengajukan pertanyaan paling mendasar mengenai **realitas** (*Apa yang sungguh ada?*), **pengetahuan** (*Bagaimana kita tahu bahwa sesuatu benar?*), **nilai & moral** (*Bagaimana seharusnya kita bertindak?*), serta **nalar** (*Aturan berpikir apa yang sahih?*).\n\nBerbeda dengan ilmu empiris seperti fisika atau biologi yang menguji hipotesis lewat eksperimen laboratorium, filsafat menguji konsep, definisi, dan konsistensi logika melalui analisis argumen konseptual—sering kali mempertanyakan asumsi tersembunyi yang oleh bidang lain dianggap sudah beres.\n\nEmpat cabang inti yang akan menjadi peta perjalanan Anda adalah: **Epistemologi** (teori pengetahuan), **Metafisika** (hakikat keberadaan), **Etika** (teori benar-salah dan hidup baik), dan **Logika** (struktur penalaran sahih).',
    exampleTitle: 'Membedakan Pertanyaan Empiris vs Pertanyaan Filosofis',
    example:
      '- Empiris (sains)   : "Berapa persen penduduk yang setuju dengan hukuman denda ini?"\n- Filosofis (etika) : "Atas dasar prinsip moral apa negara berhak menghukum warganya?"\n- Filosofis (epistem.): "Apakah kesepakatan mayoritas otomatis menjamin suatu klaim pasti benar?"',
    quizzes: [
      makeQuiz(
        'Apa perbedaan metode utama filsafat dibanding ilmu pengetahuan eksperimental seperti kimia atau fisika?',
        [
          'Filsafat melarang segala bentuk data ilmiah',
          'Filsafat terutama menguji kejernihan konsep, asumsi dasar, dan koherensi argumen secara rasional, sedangkan sains empiris menguji prediksi lewat observasi dan eksperimen fisik',
          'Filsafat hanya menghafal tahun lahir tokoh masa lalu',
          'Sains tidak menggunakan logika sama sekali',
        ],
        1,
        'Benar! Filsafat meneliti fondasi konseptual dan normatif (seperti "apa itu keadilan" atau "apa syarat bukti"), sementara sains menguji gejala terukur di alam.',
        [
          'Salah. Filsafat kontemporer justru sering berdialog erat dengan temuan fisika, biologi, dan ilmu kognitif.',
          '',
          'Salah. Sejarah filsafat hanya pengantar; inti filsafat adalah berargumen dan berpikir kritis sendiri.',
          'Salah. Logika matematika dan deduktif sangat vital di dalam sains.',
        ]
      ),
      makeQuiz(
        'Manakah di bawah ini yang termasuk pertanyaan khas cabang **Epistemologi**?',
        [
          'Apa syarat yang membedakan pengetahuan sejati dari sekadar tebakan yang kebetulan benar?',
          'Berapa suhu titik didih air di puncak gunung?',
          'Apa warna seragam tim olahraga nasional?',
          'Bagaimana cara menyeduh teh hijau?',
        ],
        0,
        'Tepat! Epistemologi mengkaji sumber, batasan, bukti, dan pembenaran (*justification*) pengetahuan manusia.',
        [
          '',
          'Salah. Ini pertanyaan empiris fisika/termokimia.',
          'Salah. Ini fakta deskriptif biasa.',
          'Salah. Ini panduan prosedural praktis.',
        ]
      ),
    ],
  },
  'phil-argument': {
    summary:
      'Dalam filsafat, **Argumen** bukanlah pertengkaran emosional, melainkan rangkaian pernyataan di mana satu atau lebih alasan (**Premis**) diajukan untuk mendukung sebuah pernyataan akhir (**Kesimpulan**). Kata penanda seperti *karena*, *sebab*, atau *mengingat* umumnya menandai premis, sedangkan *jadi*, *oleh karena itu*, atau *maka* menandai kesimpulan.\n\nEvaluasi argumen memisahkan dua hal krusial: **Validitas (Validity)** dan **Kebenaran Nyata / Soundness**. Suatu argumen deduktif disebut *valid* apabila *jika seluruh premisnya benar, kesimpulannya mustahil salah* (terkait struktur logikanya). Namun argumen baru disebut **Sound (sahih & benar)** apabila strukturnya valid **DAN seluruh premisnya memang faktual benar**.\n\nSementara pada argumen induktif (generalisasi dari sampel atau bukti sejarah/empiris), istilah yang dipakai bukanlah validitas mutlak melainkan **Kekuatan (Strength)**: seberapa besar peluang kesimpulan benar berdasarkan dukungan bukti premis.',
    exampleTitle: 'Membedakan Argumen Valid tapi Tidak Sound vs Sound',
    example:
      'Contoh 1 (Valid, tapi TIDAK Sound):\n  Premis 1: Semua ikan bisa terbang.\n  Premis 2: Paus adalah ikan.\n  Kesimpulan: Jadi, paus bisa terbang. (Bentuk logikanya valid, tapi premisnya salah fakta!)\n\nContoh 2 (Valid & Sound):\n  Premis 1: Semua mamalia menyusui anaknya.\n  Premis 2: Paus adalah mamalia.\n  Kesimpulan: Jadi, paus menyusui anaknya.',
    quizzes: [
      makeQuiz(
        'Kapan sebuah argumen deduktif dinilai **Sound** (kokoh sepenuhnya)?',
        [
          'Ketika pengucapannya terdengar percaya diri dan keras',
          'Ketika struktur logikanya valid DAN semua premis yang dipakai memang benar secara faktual',
          'Ketika semua orang di ruangan langsung bertepuk tangan',
          'Ketika kesimpulannya ditulis paling depan tanpa premis',
        ],
        1,
        'Benar! Soundness menuntut dua syarat sekaligus: struktur penarikan kesimpulan tidak cacat (valid) AND bahan dasar premisnya benar di dunia nyata.',
        [
          'Salah. Nada bicara tidak menentukan kebenaran logika maupun fakta.',
          '',
          'Salah. Popularitas tidak otomatis membuktikan kebenaran premis.',
          'Salah. Pernyataan tanpa premis pendukung hanyalah opini/klaim, bukan argumen.',
        ]
      ),
      makeQuiz(
        'Dalam pernyataan "Karena jalanan basah dan langit mendung, maka kemungkinan besar baru saja turun hujan", kalimat "jalanan basah dan langit mendung" berperan sebagai...',
        [
          'Kesimpulan utama',
          'Premis (alasan pendukung)',
          'Sesat pikir ad hominem',
          'Definisi kamus',
        ],
        1,
        'Tepat! Kata penanda "karena" menunjukkan bukti/alasan (premis) yang dipakai untuk menyimpulkan turunnya hujan.',
        [
          'Salah. Kesimpulannya adalah pernyataan setelah kata "maka" ("baru saja turun hujan").',
          '',
          'Salah. Tidak ada serangan pribadi terhadap pihak mana pun di sini.',
          'Salah. Ini argumen kausal/induktif dari gejala ke sebab.',
        ]
      ),
    ],
  },
  'phil-fallacies': {
    summary:
      'Sesat pikir informal (*informal fallacies*) adalah pola penalaran yang sekilas tampak meyakinkan secara psikologis atau retoris, tetapi sesungguhnya gagal mendukung kesimpulan secara logis. Mengenali kekeliruan ini melindungi diskusi dari manipulasi sekaligus melatih kejujuran argumen diri sendiri.\n\nBeberapa sesat pikir paling sering dijumpai: **Ad Hominem** (menyerang karakter/latar belakang pembicara alih-alih menjawab isi argumennya), **Straw Man** (membelokkan atau menyederhanakan posisi lawan secara ekstrem agar mudah diserang), **False Dilemma** (memaksa hanya ada dua pilihan ekstrem padahal ada jalan tengah lain), serta **Appeal to Authority / Popularity** (menganggap klaim pasti benar semata karena banyak orang percaya atau diucapkan tokoh terkenal di luar bidangnya).\n\nHati-hati juga agar tidak menyalahgunakan label sesat pikir sebagai senjata menghindar diskusi: sebutkan dengan spesifik *mengapa* suatu alasan gagal mendukung kesimpulannya.',
    exampleTitle: 'Contoh Nyata Straw Man & Ad Hominem',
    example:
      '- Klaim asli A: "Sebaiknya jam istirahat sekolah ditambah 10 menit agar siswa lebih fokus."\n- Straw Man B : "Jadi kamu mau siswa bermalas-malasan seharian tanpa belajar sama sekali?!" (membelokkan argumen!)\n- Ad Hominem C: "Pendapatmu tidak usah didengar, nilai matematikamu saja kemarin jelek."',
    quizzes: [
      makeQuiz(
        'Apa yang dilakukan seseorang ketika melakukan sesat pikir **Straw Man**?',
        [
          'Memuji lawan bicara sebelum menjawab',
          'Mengubah atau melebih-lebihkan argumen lawan menjadi versi lemah/ekstrem yang sebenarnya tidak pernah diucapkan lawan, lalu menyerang versi palsu itu',
          'Menunjukkan data statistik resmi dari sumber primer',
          'Mengakui bahwa premisnya sendiri kurang kuat',
        ],
        1,
        'Benar! Layaknya membuat "orang-orangan sawah" (*straw man*) yang mudah roboh lalu mengira sudah mengalahkan lawan aslinya.',
        [
          'Salah. Itu kesopanan retoris, bukan straw man.',
          '',
          'Salah. Menyajikan bukti empiris yang relevan adalah praktik argumen sehat.',
          'Salah. Mengakui keterbatasan argumen adalah kejujuran intelektual.',
        ]
      ),
      makeQuiz(
        'Pernyataan "Pilihannya cuma dua: setuju proyek ini 100%, atau kamu memang benci kemajuan!" mengandung sesat pikir...',
        [
          'False Dilemma (dikotomi palsu)',
          'Silogisme kategoris sahih',
          'Induksi matematis',
          'Prinsip kehati-hatian ilmiah',
        ],
        0,
        'Tepat! False Dilemma menutup opsi alternatif lain yang sangat masuk akal, seperti mendukung proyek dengan revisi atau mengusulkan proyek alternatif.',
        [
          '',
          'Salah. Tidak ada bentuk silogisme logika formal yang sahih di pernyataan tersebut.',
          'Salah. Bukan pembuktian matematika.',
          'Salah. Pernyataan bernada memaksa, bukan sikap hati-hati ilmiah.',
        ]
      ),
    ],
  },
  'phil-reading': {
    summary:
      'Membaca teks filsafat sangat berbeda dengan membaca novel atau berita cepat: satu paragraf padat karya Plato, Kant, atau Al-Ghazali bisa merangkum argumen kompleks yang membutuhkan pembacaan perlahan dan aktif. Jangan sekadar menggarisbawahi kalimat terkenal tanpa memahami bagaimana bagian-bagiannya saling terhubung.\n\nGunakan teknik tiga tahap saat membedah teks filosofis: pertama, identifikasi **tesis utama** (apa kesimpulan besar yang dibela penulis?); kedua, rekonstruksi **alur alasan/premis** langkah demi langkah dengan kata-kata Anda sendiri; ketiga, terapkan **Principle of Charity (Prinsip Kemurahan Hati Intelektual)**—tafsirkan argumen penulis dalam bentuknya yang paling kuat dan masuk akal terlebih dahulu sebelum Anda mengajukan keberatan.\n\nCatat juga istilah teknis yang diberi definisi khusus oleh pengarang (misalnya kata "kebebasan" atau "substansi" bisa bermakna sangat spesifik dalam satu buku dibanding bahasa harian).',
    exampleTitle: 'Template Rekonstruksi Teks Filosofis (1 Halaman Catatan)',
    example:
      '1. Pertanyaan teks : Masalah apa yang sedang dijawab pengarang?\n2. Tesis utama     : Kesimpulan inti penulis dalam 1–2 kalimat.\n3. Kerangka Argumen: (P1) ... -> (P2) ... -> (Kesimpulan).\n4. Keberatan & Uji : Asumsi apa yang masih rentan dibantah?',
    quizzes: [
      makeQuiz(
        'Apa makna dari *Principle of Charity* saat membaca dan mengkritik pemikiran seorang filsuf?',
        [
          'Menyumbangkan uang ke penerbit buku filsafat',
          'Menafsirkan gagasan dan argumen penulis dalam versi terkuat, paling koheren, dan paling masuk akal sebelum mengevaluasi kelemahannya',
          'Langsung menyimpulkan penulis keliru begitu melihat satu istilah asing',
          'Menyetujui semua pendapat tokoh terkenal tanpa menguji satu pun premisnya',
        ],
        1,
        'Benar! Principle of Charity menjaga kita agar tidak terjebak menyerang versi lemah (*straw man*) dari tulisan seseorang, sehingga kritik kita benar-benar tajam.',
        [
          'Salah. Istilah "charity" di sini bermakna kelapangan intelektual dalam menafsirkan argumen.',
          '',
          'Salah. Ini justru kebalikan dari membaca teliti.',
          'Salah. Principle of Charity tetap mengajak menguji argumen secara kritis setelah memahaminya dengan adil.',
        ]
      ),
      makeQuiz(
        'Mengapa membuat kerangka rekonstruksi argumen dengan kata sendiri lebih efektif daripada membaca teks filsafat secara cepat seperti fiksi?',
        [
          'Karena teks filsafat dibangun bertahap dari definisi ke kesimpulan sehingga melewatkan satu premis membuat bagian selanjutnya kehilangan logika',
          'Karena teks filsafat tidak memiliki tanda baca titik',
          'Agar pembaca lupa pada tesis utamanya',
          'Karena semua buku filsafat ditulis sebagai daftar tabel angka',
        ],
        0,
        'Tepat! Merangkum ulang premis ke kesimpulan memaksa otak memeriksa alur logis pengarang secara aktif.',
        [
          '',
          'Salah. Teks filsafat tetap memakai tata bahasa dan tanda baca standar.',
          'Salah. Rekonstruksi justru membuat tesis utama makin menonjol jelas.',
          'Salah. Teks filsafat umumnya berbentuk esai atau dialog argumentatif.',
        ]
      ),
    ],
  },
  'phil-ethics': {
    summary:
      'Etika mempelajari standar rasional mengenai tindakan benar dan salah serta bagaimana manusia hidup bermoral. Tiga kerangka teori etika normatif utama saling melengkapi dan kerap berbenturan dalam dilema nyata: **Konsekuensialisme / Utilitarianisme** (tindakan dinilai baik jika menghasilkan dampak kebaikan terbesar bagi sebanyak mungkin pihak), **Deontologi** (tindakan dinilai dari kewajiban moral dan penghormatan terhadap martabat/hak manusia, misalnya larangan berbohong atau memperalat orang meskipun tujuannya tampak baik), dan **Etika Kebajikan (*Virtue Ethics*)** (berfokus membentuk karakter pelaku seperti kejujuran, keberanian, dan kebijaksanaan praktis).\n\nBayangkan dilema klasik *Trolley Problem* atau dilema privasi teknologi modern: apakah boleh melanggar privasi jutaan pengguna jika itu menaikkan efisiensi layanan publik? Utilitarian menimbang neraca manfaat-mudarat total, sedangkan Deontolog menekankan hak dasar persetujuan individu.\n\nMenguasai ketiganya membuat analisis etika Anda jauh melampaui sekadar "menurut perasaan saya itu tidak enak".',
    exampleTitle: 'Dilema Kejujuran Dilihat dari 3 Lensa Etika',
    example:
      'Kasus: Rekan tim membuat kesalahan kecil pada laporan klien.\n- Konsekuensialisme: Hitung dampak jangka panjang jika ditutup-tutupi vs diakui terbuka & diperbaiki.\n- Deontologi      : Kejujuran dan tanggung jawab terhadap klien adalah kewajiban mutlak.\n- Virtue Ethics   : Apa yang akan dilakukan profesional berintegritas dan berani?',
    quizzes: [
      makeQuiz(
        'Kerangka etika manakah yang menilai benar-salahnya suatu tindakan terutama berdasarkan *kepatuhan pada kewajiban moral dan penghormatan hak/martabat manusia*, bukan semata hasil akhirnya?',
        [
          'Utilitarianisme ekstrem',
          'Deontologi (seperti etika Kantian)',
          'Hedonisme pribadi',
          'Relativisme acak',
        ],
        1,
        'Benar! Deontologi menegaskan bahwa ada perbuatan yang pada dasarnya wajib atau terlarang secara prinsip (misalnya tidak menjadikan manusia sekadar alat), apa pun kalkulasi keuntungannya.',
        [
          'Salah. Utilitarianisme justru menilai tindakan berdasarkan konsekuensi hasil bersih (*utility*) terbesar.',
          '',
          'Salah. Hedonisme berpusat pada pengejaran kenikmatan/kebahagiaan subjektif.',
          'Salah. Etika normatif mencari prinsip universal yang dapat dipertanggungjawabkan.',
        ]
      ),
      makeQuiz(
        'Apa perbedaan fokus antara *Etika Kebajikan (Virtue Ethics)* dengan pendekatan aturan kewajiban atau kalkulasi hasil?',
        [
          'Etika kebajikan menekankan pembinaan karakter dan kebiasaan moral pelakunya ("Manusia seperti apa yang harus saya bentuk?"), bukan hanya menimbang satu aksi terpisah',
          'Etika kebajikan melarang seseorang memiliki sifat jujur dan adil',
          'Etika kebajikan hanya berlaku bagi komputer',
          'Tidak ada kaitan antara etika kebajikan dan perilaku manusia',
        ],
        0,
        'Tepat! Berakar pada Aristoteles, Etika Kebajikan melihat tindakan bermoral lahir secara konsisten dari karakter yang terlatih (*phronesis* / kebijaksanaan praktis).',
        [
          '',
          'Salah. Kejujuran dan keadilan justru merupakan kebajikan inti (*cardinal virtues*).',
          'Salah. Etika kebajikan dirancang khusus untuk pembinaan karakter manusia.',
          'Salah. Karakter pelakunya adalah pusat kajian teori ini.',
        ]
      ),
    ],
  },
  'phil-knowledge': {
    summary:
      'Epistemologi menanyakan pertanyaan menohok: *"Dari mana Anda tahu bahwa apa yang Anda yakini itu benar?"* Secara tradisional sejak Plato, pengetahuan sering dianalisis sebagai **Justified True Belief (JTB)**: agar Anda "tahu" bahwa `P`, (1) Anda harus meyakini `P`, (2) `P` memang benar secara fakta, dan (3) Anda punya **alasan/bukti pembenar yang memadai**—bukan sekadar menebak jitu.\n\nPerdebatan klasik mempertemukan **Rasionalisme** (akal budi dan deduksi sebagai sumber utama pengetahuan pasti, seperti matematika) dengan **Empirisme** (pengalaman indrawi dan pengamatan sebagai fondasi pengetahuan tentang dunia). Dalam sains dan hidup modern, keduanya bersinergi: observasi empiris diproses lewat penalaran matematis dan logika.\n\nEpistemologi juga melatih menghadapi **Skeptisisme** secara sehat serta memahami keterbatasan bukti (masalah *Gettier* dan *Fallibilism*—sikap rendah hati bahwa keyakinan terkuat kita pun tetap terbuka untuk direvisi bila muncul bukti baru yang lebih kuat).',
    exampleTitle: 'Mengapa Tebakan Benar Bukan Pengetahuan (Syarat Justifikasi)',
    example:
      'Jam dinding mati berhenti tepat di angka 10:15.\nAnda kebetulan melihatnya pukul 10:15 sungguhan lalu berkata "Sekarang pukul 10:15".\nKeyakinan Anda BENAR secara kebetulan, tetapi Anda TIDAK memiliki pembenaran sahih (jamnya rusak!) -> belum termasuk pengetahuan sejati.',
    quizzes: [
      makeQuiz(
        'Mengapa definisi klasik pengetahuan memerlukan **Justifikasi (alasan/bukti memadai)** di samping keyakinan dan kebenaran fakta?',
        [
          'Karena seseorang bisa saja menebak secara acak atau mengandalkan sumber rusak yang kebetulan benar, sehingga itu hanya keberuntungan, bukan pengetahuan',
          'Karena bukti selalu membuat pernyataan menjadi salah',
          'Karena keyakinan tanpa bukti sama kuatnya dengan penelitian ilmiah',
          'Agar tidak ada seorang pun yang bisa mempelajari apa pun',
        ],
        0,
        'Benar! Jika Anda melempar dadu lalu menebak angka dengan tepat, Anda beruntung—bukan "mengetahui" masa depan. Justifikasi membedakan pengetahuan dari kebetulan.',
        [
          '',
          'Salah. Bukti justru mendukung keabsahan klaim.',
          'Salah. Keyakinan acak tanpa bukti rentan salah di percobaan berikutnya.',
          'Salah. Standar justifikasi membantu kita membangun ilmu yang lebih andal.',
        ]
      ),
      makeQuiz(
        'Apa perbedaan penekanan antara aliran **Empirisme** dan **Rasionalisme**?',
        [
          'Empirisme menekankan pengalaman indrawi dan observasi sebagai sumber utama pengetahuan tentang dunia, sedangkan Rasionalisme menekankan peran akal budi dan prinsip bawaan/deduksi logis',
          'Empirisme menolak penggunaan mata dan telinga',
          'Rasionalisme melarang penggunaan matematika',
          'Keduanya berpendapat bahwa logika tidak ada gunanya',
        ],
        0,
        'Tepat! Tokoh empiris seperti Locke & Hume mengutamakan data pengalaman (*a posteriori*), sementara rasionalis seperti Descartes menekankan deduksi akal (*a priori*).',
        [
          '',
          'Salah. Justru pengalaman indrawi (penglihatan, pengamatan) adalah inti empirisme.',
          'Salah. Rasionalis seperti Descartes dan Leibniz justru sangat mengagungkan matematika.',
          'Salah. Kedua tradisi sangat menghargai ketertiban logis dalam berargumen.',
        ]
      ),
    ],
  },
  'phil-reality': {
    summary:
      'Metafisika menyelidiki struktur paling mendasar dari realitas itu sendiri—hal-hal yang tetap muncul bahkan setelah ilmu fisika selesai mendata partikel. Pertanyaan intinya meliputi: apa makna sesuatu "ada" (Ontologi)? Apakah hanya materi fisik yang nyata (**Fisikalisme/Materialisme**), ataukah pikiran/kesadaran memiliki sifat non-fisik tersendiri (**Dualisme**)?\n\nIsu populer lain di metafisika adalah **Identitas Diri sepanjang waktu (*Personal Identity*)**: seluruh sel tubuh Anda berganti, ingatan berubah, dan kepribadian berkembang sejak umur 5 tahun hingga 40 tahun—lalu apa yang membuat Anda tetap "orang yang sama" (paradoks *Kapal Theseus*)?\n\nSelain itu, perdebatan **Determinisme vs Kehendak Bebas (*Free Will*)** menguji apakah pilihan kita sepenuhnya ditentukan oleh hukum sebab-akibat masa lalu atau masih menyisakan ruang kebebasan moral yang bermakna.',
    exampleTitle: 'Eksperimen Pikiran: Kapal Theseus & Identitas Diri',
    example:
      'Sebuah kapal kayu tua diganti papannya satu per satu seiring waktu hingga tak satu pun papan asli tersisa.\n1. Apakah kapal itu masih kapal yang sama?\n2. Bagaimana jika papan-papan tua bekasnya dikumpulkan orang lain dan dirakit ulang menjadi kapal kedua? Mana yang "asli"?',
    quizzes: [
      makeQuiz(
        'Eksperimen pikiran **Kapal Theseus** biasanya digunakan dalam metafisika untuk menguji pertanyaan tentang...',
        [
          'Harga kayu bangunan di pelabuhan kuno',
          'Identitas suatu benda atau pribadi seiring perubahan komponen penyusunnya dari waktu ke waktu',
          'Cara mengemudikan kapal layar di badai',
          'Aturan pajak perdagangan laut',
        ],
        1,
        'Benar! Paradoks ini menantang definisi identitas: apakah keutuhan identitas bergantung pada bahan materialnya, bentuk/kontinuitas fungsinya, atau keduanya?',
        [
          'Salah. Kapal hanyalah ilustrasi konseptual untuk masalah filosofis identitas.',
          '',
          'Salah. Bukan panduan navigasi maritim.',
          'Salah. Tidak membahas hukum ekonomi/fiskal.',
        ]
      ),
      makeQuiz(
        'Mengapa pertanyaan mengenai **Determinisme vs Free Will** berdampak penting terhadap konsep tanggung jawab hukum dan moral?',
        [
          'Karena jika seseorang sama sekali tidak memiliki kendali bebas atas pilihannya dan hanya mengikuti rantai sebab-akibat tak terelakkan, maka dasar memuji atau menyalahkan secara moral perlu dipertanyakan ulang',
          'Karena pengadilan hanya memakai kalender Gregorian',
          'Karena determinisme mengharuskan semua jam dinding dimatikan',
          'Karena tidak ada hubungannya dengan tindakan manusia',
        ],
        0,
        'Tepat! Konsep tanggung jawab moral umumnya mengasumsikan pelaku minimal memiliki kapasitas memilih atau bertindak berdasarkan alasan rasionalnya sendiri.',
        [
          '',
          'Salah. Tidak berkaitan dengan sistem kalender.',
          'Salah. Ini kajian kausalitas dan kehendak manusia, bukan jam fisik.',
          'Salah. Justru etika dan filsafat hukum sangat bergantung pada posisi tentang kehendak bebas.',
        ]
      ),
    ],
  },
  'phil-politics': {
    summary:
      'Filsafat politik bertanya: *Mengapa negara berhak membuat hukum dan memaksa warga menaatinya, serta bagaimana bentuk masyarakat yang adil?* Berbeda dari berita politik harian yang membahas siapa menang pemilu, filsafat politik menelaah legitimasi kekuasaan, makna **keadilan**, batas **kebebasan individu**, dan **hak asasi**.\n\nSalah satu gagasan berpengaruh adalah **Teori Kontrak Sosial** (Hobbes, Locke, Rousseau): kekuasaan pemerintahan yang sah berasal dari persetujuan rasional warga demi melindungi hak dasar dan ketertiban bersama, bukan hak absolut turun-temurun. Jika pemerintah melanggar kontrak itu secara sistematis, legitimasinya gugur.\n\nDi abad ke-20, **John Rawls** mengusulkan eksperimen *Veil of Ignorance* (Tabir Ketidaktahuan): rancanglah aturan masyarakat seolah Anda tidak tahu apakah nanti terlahir kaya atau miskin, sehat atau difabel—aturan yang lahir dalam kondisi itu cenderung adil melindungi kelompok paling rentan.',
    exampleTitle: 'Menguji Keadilan Aturan dengan "Veil of Ignorance" Rawls',
    example:
      'Bayangkan Anda merancang aturan pajak & akses pendidikan sebuah negara, TETAPI sebelum lahir Anda TIDAK TAHU apakah akan masuk keluarga terkaya atau keluarga termiskin.\nHasil rasional: Anda pasti menjamin pendidikan dan kesehatan dasar yang layak untuk semua, bukan menumpuk hak istimewa untuk segelintir atas!',
    quizzes: [
      makeQuiz(
        'Apa ide utama eksperimen pikiran *Veil of Ignorance* (Tabir Ketidaktahuan) dari John Rawls?',
        [
          'Menutup seluruh sekolah agar masyarakat tidak tahu apa-apa',
          'Merancang prinsip keadilan masyarakat tanpa mengetahui posisi sosial, kekayaan, atau bakat kita sendiri nanti agar aturan yang dipilih tidak memihak kepentingan pribadi',
          'Membiarkan pemimpin memilih aturan hanya untuk keluarganya sendiri',
          'Menghapus seluruh aturan lalu lintas',
        ],
        1,
        'Benar! Ketidaktahuan akan nasib pribadi mendorong pembuat aturan bersikap imparsial (adil) dan melindungi pihak yang paling kurang beruntung.',
        [
          'Salah. "Ketidaktahuan" yang dimaksud adalah metode netralitas konseptual, bukan larangan belajar.',
          '',
          'Salah. Justru tabir ini mencegah bias egoisme posisi sosial.',
          'Salah. Aturan tetap dirancang demi keadilan struktur dasar masyarakat.',
        ]
      ),
      makeQuiz(
        'Menurut tradisi **Kontrak Sosial** modern (seperti John Locke), dari manakah sumber legitimasi kekuasaan pemerintah yang sah?',
        [
          'Dari paksaan bersenjata semata tanpa persetujuan rakyat',
          'Dari kesepakatan rasional warga demi melindungi hak hidup, kebebasan, dan keamanan bersama',
          'Dari siapa yang memiliki suara paling keras',
          'Dari keberuntungan undian acak',
        ],
        1,
        'Tepat! Pemerintah dipandang sebagai pemegang amanah (*trustee*) hak-hak warga, bukan pemilik mutlak atas rakyatnya.',
        [
          'Salah. Paksaan semata menghasilkan kepatuhan karena takut, bukan legitimasi moral.',
          '',
          'Salah. Volume retorika tidak menciptakan hak memerintah.',
          'Salah. Legitimasi bertumpu pada perlindungan hak dan persetujuan publik.',
        ]
      ),
    ],
  },
  'phil-logic': {
    summary:
      'Logika formal adalah matematika dari penalaran yang sahih: ia menerjemahkan kalimat biasa menjadi **Proposisi** (pernyataan yang bernilai Benar `T` atau Salah `F`) dan menghubungkannya memakai **Operator Logika** baku seperti Negasi (`¬` / tidak), Konjungsi (`∧` / dan), Disjungsi (`∨` / atau), serta Implikasi (`P → Q` / jika P maka Q).\n\nMemahami tabel kebenaran Implikasi (`Jika hujan, maka jalan basah`) mencegah dua jebakan logika klasik paling umum: **Modus Ponens** (`P → Q` dan `P`, maka `Q` — SAHIH) dan **Modus Tollens** (`P → Q` dan `¬Q`, maka `¬P` — SAHIH), sedangkan menyimpulkan `P` hanya karena `Q` terjadi (*Affirming the Consequent*, misalnya "Jalan basah, jadi pasti tadi hujan"—padahal bisa saja disiram truk air!) adalah **SESAT PIKIR FORMAL**.\n\nDengan memisahkan struktur simbolik dari emosi topik, logika formal membantu mendeteksi cacat inferensi seketika dalam debat, kontrak hukum, maupun pemrograman.',
    exampleTitle: 'Inferensi Sahih vs Sesat Pikir Formal pada Implikasi (P -> Q)',
    example:
      'Aturan (P -> Q): "Jika lulus ujian (P), maka dapat sertifikat (Q)."\n- Modus Ponens (SAHIH) : Lulus ujian (P) -> Pasti dapat sertifikat (Q).\n- Modus Tollens (SAHIH): Tidak dapat sertifikat (¬Q) -> Pasti tidak lulus ujian (¬P).\n- Affirming Consequent (SALAH!): Tidak lulus (¬P) -> Belum tentu ¬Q jika ada jalur sertifikat lain!',
    quizzes: [
      makeQuiz(
        'Diketahui premis: "Jika lampu mati (`P`), maka ruangan gelap (`Q`)." Jika fakta saat ini ruangan **tidak gelap** (`¬Q`), kesimpulan manakah yang sahih menurut *Modus Tollens*?',
        [
          'Lampu pasti sedang mati (`P`)',
          'Lampu tidak sedang mati (`¬P`)',
          'Ruangan terlalu besar',
          'Tidak bisa disimpulkan apa pun',
        ],
        1,
        'Benar! Jika `P → Q` benar dan akibat `Q` ternyata tidak terjadi (`¬Q`), maka sebab `P` mustahil terjadi (`¬P`).',
        [
          'Salah. Jika lampu mati maka ruangan seharusnya gelap, kontradiksi dengan fakta.',
          '',
          'Salah. Ukuran ruangan tidak ada di dalam premis.',
          'Salah. Modus Tollens menjamin penarikan kesimpulan `¬P` secara pasti.',
        ]
      ),
      makeQuiz(
        'Mengapa menyimpulkan "Karena ruangan gelap (`Q`), maka lampu pasti mati (`P`)" dari aturan `P → Q` merupakan kesalahan logika?',
        [
          'Karena banyak penyebab lain yang bisa membuat ruangan gelap (misal tirai ditutup atau kabel terputus) — kesalahan ini disebut *Affirming the Consequent*',
          'Karena kata "jika" tidak boleh dipakai dalam bahasa Indonesia',
          'Karena ruangan gelap berarti lampunya dua buah',
          'Karena negasi selalu bernilai benar',
        ],
        0,
        'Tepat! Implikasi `P → Q` menyatakan bahwa `P` cukup untuk membuat `Q`, bukan bahwa `P` satu-satunya penyebab di alam semesta untuk `Q`.',
        [
          '',
          'Salah. Kata "jika ... maka ..." adalah operator implikasi standar.',
          'Salah. Tidak ada informasi jumlah lampu di premis.',
          'Salah. Nilai negasi berkebalikan dari proposisi asalnya.',
        ]
      ),
    ],
  },
  'phil-comparison': {
    summary:
      'Salah satu ciri kematangan berpikir filosofis adalah kemampuan membandingkan dua tradisi atau posisi pemikiran berbeda secara adil—tanpa menjadikan salah satunya karikatur dangkal. Misalnya saat membandingkan Etika Konsekuensialisme dengan Deontologi, atau tradisi filsafat Barat dengan filsafat Timur (seperti Konfusianisme, Buddhisme, atau filsafat Islam klasik).\n\nGunakan matriks perbandingan berdasarkan **titik temu**, **titik perbedaan asumsi dasar**, serta **implikasi praktis di kasus nyata yang sama**. Sering kali dua kubu bertentangan bukan karena satu pihak tidak logis, melainkan karena mereka memberi bobot prioritas berbeda pada nilai dasar yang sama-sama berharga (misal kebebasan individu vs solidaritas komunitas).\n\nHindari generalisasi malas ("Semua filsuf Timur hanya soal spiritual, semua filsuf Barat hanya materialis") karena kedua tradisi memiliki keragaman rasionalisme, empirisme, dan logika formal yang sangat kaya.',
    exampleTitle: 'Matriks Perbandingan 2 Posisi untuk Kasus Kebijakan Publik',
    example:
      'Isu: Wajib helm pengendara motor.\n- Posisi Libertarian (Mill awal): Negara hanya membatasi jika merugikan orang lain (Harm Principle).\n- Posisi Paternalisme Lunak     : Kecelakaan membebani biaya RS publik & keluarga sehingga kewajiban kecil bernilai lebih besar.\nPerbandingan adil: Keduanya menghargai kesejahteraan, namun berbeda di batas peran negara.',
    quizzes: [
      makeQuiz(
        'Apa kesalahan paling umum saat membandingkan dua aliran pemikiran filsafat yang saling bertentangan?',
        [
          'Menemukan asumsi nilai dasar yang membedakan keduanya',
          'Meringkas satu kubu menggunakan stereotip dangkal sambil mengabaikan argumen terbaik pendukungnya',
          'Menguji kedua aliran terhadap satu studi kasus konkret yang sama',
          'Mengakui kelebihan dan keterbatasan masing-masing posisi',
        ],
        1,
        'Benar! Perbandingan yang matang membandingkan versi terkuat dari kedua sisi pada persoalan yang sama.',
        [
          'Salah. Menemukan akar perbedaan asumsi adalah tujuan utama perbandingan.',
          '',
          'Salah. Menggunakan kasus nyata yang sama membuat perbedaan praktisnya terlihat jelas.',
          'Salah. Evaluasi berimbang menunjukkan kedalaman analisis.',
        ]
      ),
      makeQuiz(
        'Mengapa dua pemikir yang sama-sama menggunakan logika dengan sangat ketat tetap bisa sampai pada kesimpulan etis berbeda?',
        [
          'Karena salah satunya pasti tidak bisa membaca',
          'Karena mereka berangkat dari premis nilai awal atau prioritas asumsi dasar yang berbeda (misal kebebasan individu vs pemerataan sosial)',
          'Karena logika berubah aturan setiap abad',
          'Karena keduanya sengaja berbohong',
        ],
        1,
        'Tepat! Logika hanya menjamin keterhubungan dari premis ke kesimpulan; perbedaan premis awal menghasilkan kesimpulan akhir yang berbeda.',
        [
          'Salah. Banyak debat filosofis besar terjadi antara pemikir paling cermat.',
          '',
          'Salah. Hukum konsistensi logika dasar tetap sama.',
          'Salah. Perbedaan sering lahir dari ketulusan penekanan nilai yang berbeda.',
        ]
      ),
    ],
  },
  'phil-writing': {
    summary:
      'Esai filosofis bukanlah rangkuman sejarah pemikiran ("Menurut A begini, lalu B berkata begitu"), melainkan **pembelaan terstruktur atas satu tesis spesifik yang Anda pilih sendiri**. Pembaca akademik menilai ketajaman, kejernihan struktur, dan kesediaan Anda menghadapi bantahan terkuat terhadap argumen Anda sendiri.\n\nStruktur klasik yang efektif terdiri atas lima bagian: (1) **Pendahuluan singkat** yang langsung menyatakan masalah dan *tesis* Anda dengan tegas ("Dalam esai ini, saya berargumen bahwa..."); (2) **Definisi & Pemetaan konsep kunci**; (3) **Paparan Argumen Utama** langkah demi langkah lengkap dengan contoh/ilustrasi; (4) **Keberatan Terkuat (*Steelman Objection*) dan Tanggapan Balik**—menunjukkan Anda sudah mengantisipasi kritik paling tajam dan mampu menjawabnya secara jujur; serta (5) **Kesimpulan ringkas**.\n\nTulis dalam kalimat sederhana dan presisi; hindari gaya bahasa berbelit-belit hanya agar terdengar "mendalam".',
    exampleTitle: 'Kerangka Esai Argumentatif 5 Bagian (Rapi & Tajam)',
    example:
      '1. Intro + Tesis  : Nyatakan posisi dengan jelas di paragraf pertama.\n2. Klarifikasi    : Definisikan 1–2 istilah kunci yang berpotensi ambigu.\n3. Argumen Pro    : Premis 1 -> Premis 2 -> Bukti/Contoh konkret.\n4. Keberatan/Balas: "Pengkritik bisa berpendapat X... Namun, alasan itu keliru karena..."\n5. Penutup        : Rangkum mengapa tesis Anda tetap bertahan.',
    quizzes: [
      makeQuiz(
        'Mengapa memasukkan bagian **Keberatan Terkuat (*Objection*) dan Tanggapan Balik (*Reply*)** justru membuat sebuah esai filosofis jauh lebih meyakinkan?',
        [
          'Karena memperpanjang jumlah halaman dengan cepat',
          'Menunjukkan penulis memahami sisi lemah yang mungkin disasar pengkritik, berpikir objektif, dan mampu mempertahankan tesisnya secara rasional',
          'Supaya pembaca bingung mana kesimpulan penulis',
          'Karena penulis ingin membatalkan seluruh esainya di akhir',
        ],
        1,
        'Benar! Menjawab keberatan terbaik sebelum pembaca sempat mengajukannya adalah tanda esai argumentatif tingkat tinggi.',
        [
          'Salah. Tujuannya ketahanan logis, bukan sekadar menambah jumlah kata.',
          '',
          'Salah. Tanggapan balik (*reply*) memastikan posisi penulis tetap jernih di akhir.',
          'Salah. Penulis tetap mempertahankan tesisnya (atau memodifikasinya secara terukur).',
        ]
      ),
      makeQuiz(
        'Bagian apa yang wajib hadir sejelas mungkin pada paragraf pembuka esai filsafat?',
        [
          'Biografi masa kecil sang penulis sejak lahir',
          'Rumusan pertanyaan inti dan pernyataan **Tesis** spesifik yang hendak dibela beserta peta singkat arah esai',
          'Daftar pustaka lengkap berjumlah 50 buku',
          'Penutup yang meminta maaf karena tidak yakin pada argumennya',
        ],
        1,
        'Tepat! Berbeda dengan cerita misteri yang menyembunyikan akhir hingga halaman terakhir, esai filosofis langsung membuka tesis di awal agar pembaca bisa menguji argumen sejak kalimat pertama.',
        [
          'Salah. Hindari pembuka terlalu jauh seperti "Sejak zaman purba manusia selalu berpikir...".',
          '',
          'Salah. Daftar pustaka diletakkan di bagian akhir.',
          'Salah. Esai perlu kejelasan posisi dan keseriusan pembelaan argumen.',
        ]
      ),
    ],
  },
  'phil-independent': {
    summary:
      'Kajian filsafat mandiri merupakan puncak pembelajaran tahap dasar-menengah: Anda memilih satu pertanyaan konseptual atau dilema etis kontemporer yang dekat dengan dunia nyata (misalnya etika algoritma rekomendasi media sosial, hak privasi data kesehatan, batas kebebasan berpendapat, atau hak moral generasi masa depan terhadap perubahan iklim).\n\nAgar kajian tidak mengawang menjadi opini bebas tanpa dasar, gunakan **rute riset sumber filosofis yang dapat diperiksa ulang**: manfaatkan ensiklopedia terkurasi oleh akademisi seperti *Stanford Encyclopedia of Philosophy (SEP)* atau *Internet Encyclopedia of Philosophy (IEP)* sebagai peta literatur primer dan sekunder sebelum menyusun posisi Anda.\n\nDokumentasikan seluruh sumber rujukan dengan sitasi konsisten, bedakan mana kutipan gagasan pemikir sebelumnya dan mana argumen orisinal Anda, lalu mintalah rekan belajar menguji esai Anda mencari celah logika (*peer review*).',
    exampleTitle: 'Contoh Alur Proyek Kajian Filosofis Mandiri (AI & Privasi)',
    example:
      '1. Pertanyaan : Apakah penggunaan data perilaku publik untuk melatih model komersial tanpa izin eksplisit etis?\n2. Rujukan    : Cek entri "Privacy" & "Informational Ethics" di Stanford Encyclopedia of Philosophy.\n3. Bandingkan : Analisis utilitarian (manfaat inovasi medis/layanan) vs deontologi (otonomi persetujuan).\n4. Output     : Esai terstruktur 1.200 kata lengkap dengan keberatan & sitasi.',
    quizzes: [
      makeQuiz(
        'Sumber rujukan daring manakah yang diakui luas secara akademis sebagai referensi tepercaya untuk memetakan perdebatan dan sumber primer filsafat?',
        [
          'Postingan kutipan anonim tanpa penulis di media sosial',
          '*Stanford Encyclopedia of Philosophy (SEP)* atau *Internet Encyclopedia of Philosophy (IEP)* yang ditulis dan ditinjau pakar',
          'Kolom komentar blog hiburan',
          'Generator teks acak tanpa sitasi',
        ],
        1,
        'Benar! SEP dan IEP dikelola universitas/akademisi dan selalu menyertakan bibliografi sumber primer lengkap untuk diperiksa ulang.',
        [
          'Salah. Banyak kutipan terkenal di media sosial yang dipalsukan atau dipotong dari konteks aslinya.',
          '',
          'Salah. Tidak memiliki peninjauan sejawat (*peer review*).',
          'Salah. Kajian mandiri wajib merujuk literatur yang dapat diverifikasi.',
        ]
      ),
      makeQuiz(
        'Apa langkah paling penting sebelum menyimpulkan sebuah kajian filsafat mandiri dinyatakan selesai?',
        [
          'Menghapus seluruh catatan kaki dan sumber rujukan',
          'Memeriksa konsistensi definisi istilah, memverifikasi keakuratan sitasi, serta menguji argumen terhadap keberatan terkuat (idealnya lewat diskusi/umpan balik)',
          'Mengganti seluruh kalimat sederhana dengan kata Latin agar sulit dimengerti',
          'Memastikan hanya menampilkan satu sisi tanpa pernah menyebut argumen pembanding',
        ],
        1,
        'Tepat! Kejernihan, kejujuran sumber, dan ketahanan menghadapi kritik adalah standar utama kajian filosofis yang bermutu.',
        [
          'Salah. Menghapus rujukan menghilangkan keterlacakan bukti dan berisiko plagiarisme.',
          '',
          'Salah. Kejelasan pikiran justru tercermin dari bahasa yang lugas dan tepat.',
          'Salah. Membandingkan sudut pandang berseberangan adalah syarat ketajaman analisis.',
        ]
      ),
    ],
  },

  // ============================================================================
  // WORLD HISTORY (12 topik)
  // ============================================================================
  'history-evidence': {
    summary:
      'Sejarah bukanlah daftar tanggal untuk dihafal mentah, melainkan upaya merekonstruksi masa lalu berdasarkan **bukti peninggalan (sumber sejarah)**. Sejarawan membagi bukti secara tegas menjadi dua kategori: **Sumber Primer** (kesaksian atau peninggalan langsung dari era peristiwa terjadi—seperti prasasti batu, surat pribadi, arsip perjanjian, foto zaman itu, koin, atau wawancara pelaku langsung) dan **Sumber Sekunder** (analisis, buku pelajaran, atau artikel peneliti masa kini yang menafsirkan berbagai sumber primer).\n\nMemiliki sumber primer tidak berarti isinya otomatis 100% objektif! Seorang penulis kronik kerajaan tentu bisa memuji raja penyandang dananya dan mengecilkan musuh politiknya. Karena itu sejarawan menjalankan **Kritik Sumber**: **Kritik Eksternal** (menguji keaslian fisik umur kertas/batu agar bukan pemalsuan) dan **Kritik Internal** (menilai keandalan isi, posisi penulis, serta membandingkannya dengan sumber lain dari kubu berbeda — *corroboration*).\n\nMenguasai evaluasi bukti membuat Anda tidak mudah tertipu klaim "sejarah viral" tanpa dasar arsip.',
    exampleTitle: 'Membedakan Sumber Primer vs Sekunder (Perang Dunia II)',
    example:
      '- Primer   : Buku harian seorang warga sipil tahun 1943, rekaman radio asli, teks proklamasi fisik.\n- Sekunder : Buku sejarawan tahun 2020 yang menganalisis penyebab ekonomi PD II dengan merujuk puluhan arsip 1940-an.\n- Uji Kritik: Bandingkan laporan koran pihak A dan pihak B serta catatan logistik resmi untuk menyaring propaganda!',
    quizzes: [
      makeQuiz(
        'Manakah di bawah ini yang termasuk **Sumber Primer** dalam penelitian sejarah tentang era perdagangan rempah abad ke-17?',
        [
          'Buku teks sejarah SMA terbitan tahun 2023',
          'Catatan harian kapal dagang dan surat perjanjian asli yang ditulis pada tahun 1640',
          'Video dokumenter animasi YouTube yang dibuat tahun lalu',
          'Ringkasan ensiklopedia daring modern',
        ],
        1,
        'Benar! Dokumen asli yang tercipta pada periode yang sedang diteliti adalah sumber primer langsung.',
        [
          'Salah. Buku teks modern adalah sumber sekunder karena ditulis jauh setelah peristiwa dengan mengolah karya sebelumnya.',
          '',
          'Salah. Video dokumenter masa kini adalah sumber sekunder.',
          'Salah. Ensiklopedia modern merangkum temuan berbagai penelitian sekunder dan primer.',
        ]
      ),
      makeQuiz(
        'Mengapa sumber primer seperti kronik istana atau surat kabar era peperangan tetap perlu dikritisi isinya (*kritik internal*) dan tidak langsung ditelan mentah-mentah?',
        [
          'Karena penulis di masa lalu juga memiliki kepentingan politik, keterbatasan sudut pandang, atau maksud propaganda sehingga harus dibandingkan dengan bukti lain',
          'Karena semua dokumen tua pasti palsu 100%',
          'Karena sejarawan dilarang membaca sumber primer',
          'Karena tahun masehi belum ditemukan saat itu',
        ],
        0,
        'Tepat! Asal-usul langsung menjamin kedekatan waktu dengan peristiwa, bukan jaminan bebas bias—di situlah pentingnya *corroboration* (silang sumber).',
        [
          '',
          'Salah. Banyak dokumen asli autentik secara fisik (*kritik eksternal*), hanya perspektifnya yang perlu ditimbang.',
          'Salah. Sumber primer justru fondasi utama penelitian sejarah.',
          'Salah. Perbedaan sistem kalender dapat dikonversi akurat; masalah utamanya adalah sudut pandang penulis.',
        ]
      ),
    ],
  },
  'history-timeline': {
    summary:
      'Untuk memahami pola perubahan dari waktu ke waktu, sejarawan menyusun peristiwa ke dalam **Kronologi** (urutan waktu kejadian yang akurat agar sebab tidak tertukar dengan akibat) dan **Periodisasi** (pembagian rentang waktu panjang menjadi bab-bab besar seperti Prasejarah, Klasik, Abad Pertengahan, Modern Awal, hingga Kontemporer).\n\nPenting disadari sejak awal bahwa **periodisasi adalah alat bantu buatan manusia, bukan batas alam yang kaku**. Tidak ada momen di mana orang di tahun 1499 tidur sebagai "manusia abad pertengahan" lalu bangun pada 1 Januari 1500 langsung menjadi "manusia era modern".\n\nSelain itu, periodisasi yang cocok untuk Eropa (seperti istilah *Dark Ages* atau *Renaissance*) sering kali keliru besar jika dipaksakan mentah-mentah ke dunia Islam, Tiongkok, India, atau Nusantara—yang pada rentang abad ke-8 hingga ke-13 justru mengalami masa keemasan ilmu pengetahuan dan perdagangan maritim!',
    exampleTitle: 'Memahami Perbandingan Periodisasi Lintas Kawasan',
    example:
      'Sekitar Abad ke-9 hingga ke-12 Masehi:\n- Di Eropa Barat : Periode feodal awal / fragmentasi politik lokal.\n- Di Dunia Islam : Zaman Keemasan ilmu pengetahuan (Baitul Hikmah, aljabar, optik).\n- Di Nusantara   : Kejayaan maritim Sriwijaya & kerajaan Mataram Kuno / Medang.\nPelajaran: Selalu tanyakan "Periodisasi ini dilihat dari sudut pandang wilayah mana?"',
    quizzes: [
      makeQuiz(
        'Mengapa sejarawan menekankan bahwa pembagian periode (*periodisasi*) sejarah bukanlah batas mutlak yang berlaku seragam di seluruh dunia?',
        [
          'Karena peristiwa dan puncak perkembangan ekonomi, budaya, maupun teknologi terjadi dalam ritme berbeda di tiap peradaban dan kawasan',
          'Karena kalender manusia di masa lalu tidak memiliki bulan',
          'Karena kronologi urutan tahun tidak ada gunanya',
          'Karena seluruh wilayah bumi mengalami kemunduran di tahun yang sama persis',
        ],
        0,
        'Benar! Istilah seperti "Abad Pertengahan" atau "Renaissance" lahir dari pengalaman Eropa sehingga penerapannya secara global menuntut kehati-hatian konteks regional.',
        [
          '',
          'Salah. Berbagai peradaban memiliki sistem penanggalan yang sangat teliti.',
          'Salah. Kronologi tetap vital untuk melihat hubungan sebab-akibat.',
          'Salah. Sejarah global penuh dinamika naik-turun yang tidak seragam antarbenua.',
        ]
      ),
      makeQuiz(
        'Apa fungsi utama menjaga ketepatan **Kronologi** saat menganalisis peristiwa sejarah?',
        [
          'Menghafal nomor telepon tokoh sejarah',
          'Memastikan mana peristiwa yang terjadi lebih dulu (potensi penyebab) dan mana yang terjadi sesudahnya (akibat), sehingga analisis sebab-akibat tidak terbalik',
          'Menghapus seluruh peristiwa sebelum abad ke-20',
          'Menyusun cerita fiksi tanpa tanggal',
        ],
        1,
        'Tepat! Suatu peristiwa tahun 1920 tidak mungkin menjadi penyebab langsung peristiwa tahun 1914—ketelitian kronologi menjaga logika kausalitas.',
        [
          'Salah. Kronologi menyusun urutan waktu peristiwa sejarah.',
          '',
          'Salah. Kronologi mencakup seluruh rentang sejarah yang tercatat maupun prasejarah.',
          'Salah. Sejarah berbasis rekonstruksi waktu nyata.',
        ]
      ),
    ],
  },
  'history-context': {
    summary:
      'Kesalahan paling sering ketika membaca masa lalu adalah **Presentism**—menghakimi keputusan atau cara pandang masyarakat ratusan tahun lalu semata-mata memakai kacamata teknologi, moral, dan informasi hari ini tanpa memahami **Konteks Sejarah** mereka. Mengkontekstualisasikan peristiwa berarti menghubungkannya dengan kondisi sosial, geografi, ekonomi, teknologi komunikasi, dan kepercayaan pada zamannya.\n\nSebagai contoh, memahami mengapa pelabuhan-pelabuhan Nusantara tumbuh menjadi pusat kosmopolitan abad ke-15 tidak lengkap tanpa meninjau faktor geografis **angin muson**: angin yang berbalik arah setiap enam bulan sekali secara alami memaksa pedagang Arab, India, dan Tiongkok singgah menunggu pergantian musim di Selat Malaka!\n\nDengan melihat interaksi faktor jangka panjang (geografi, iklim, struktur ekonomi) dan pemicu jangka pendek (kebijakan tokoh, krisis panen), analisis sejarah menjadi jauh lebih masuk akal daripada sekadar kisah hitam-putih pahlawan versus penjahat.',
    exampleTitle: 'Menganalisis Faktor Multi-Dimensi Suatu Peristiwa',
    example:
      'Mengapa pelayaran jarak jauh Eropa melesat akhir abad ke-15?\n- Ekonomi   : Monopoli jalur rempah darat menaikkan harga & memicu pencarian rute laut langsung.\n- Teknologi : Penyempurnaan kompas, astrolab, dan kapal karavel.\n- Geopolitik: Persaingan kerajaan maritim (Portugal, Spanyol) membiayai ekspedisi.',
    quizzes: [
      makeQuiz(
        'Apa manfaat utama meneliti **faktor geografis dan kondisi ekonomi** sebagai bagian dari konteks sejarah?',
        [
          'Membantu menjelaskan mengapa jalur perdagangan, pusat kekuasaan, atau konflik muncul di lokasi dan waktu tertentu secara realistis',
          'Mengganti seluruh pelajaran sejarah dengan buku peta tanpa teks',
          'Membuktikan manusia tidak pernah membuat keputusan politik',
          'Menghapus peran tokoh sejarah sama sekali',
        ],
        0,
        'Benar! Geografi (sungai subur, selat sempit, musim angin) dan tekanan ekonomi membatasi sekaligus membuka peluang tindakan manusia di tiap era.',
        [
          '',
          'Salah. Peta dan data ekonomi memperkaya narasi peristiwa manusia, bukan menghapusnya.',
          'Salah. Pilihan pemimpin dan masyarakat tetap penting berinteraksi dengan kondisi strukturalnya.',
          'Salah. Konteks menempatkan keputusan tokoh dalam batas realitas zamannya.',
        ]
      ),
      makeQuiz(
        'Apa maksud sikap analitis yang menghindari **Presentism** saat mempelajari dokumen masa lampau?',
        [
          'Memahami tindakan dan gagasan orang masa lalu dalam kerangka pengetahuan, norma, dan tekanan zaman mereka sebelum mengevaluasinya',
          'Menolak mempelajari sejarah abad ke-21',
          'Menganggap semua tindakan kejam di masa lalu tidak pernah salah secara moral',
          'Hanya membaca koran hari ini',
        ],
        0,
        'Tepat! Memahami konteks bukanlah membenarkan ketidakadilan masa lalu, melainkan menjelaskan *mengapa* pelaku zaman itu berpikir dan bertindak demikian.',
        [
          '',
          'Salah. Sejarah kontemporer tetap penting dipelajari.',
          'Salah. Kontekstualisasi menjelaskan motif historis secara akurat tanpa harus meniadakan penilaian moral.',
          'Salah. Presentism justru jebakan memakai kondisi hari ini mentah-mentah untuk membaca masa lalu.',
        ]
      ),
    ],
  },
  'history-bias': {
    summary:
      'Setiap catatan sejarah ditulis oleh manusia yang melihat dunia dari sudut tertentu—dipengaruhi status sosial, bangsa, agama, afiliasi politik, dan audiens pembacanya. Karena itu dalam membaca buku sejarah, berita arsip, maupun dokumen negara, kita wajib membedakan tiga lapis informasi: **Fakta Historis** (kejadian yang disepakati terjadi lewat banyak bukti, misal tanggal penandatanganan perjanjian), **Interpretasi** (penjelasan sejarawan tentang mengapa hal itu terjadi atau mana faktor paling dominan), dan **Klaim/Bias Sepihak** (pernyataan bermuatan kepentingan yang tidak didukung bukti berimbang).\n\nKeberadaan bias bukan alasan untuk menjadi sinis lalu berkata "Semua sejarah itu palsu!". Sebaliknya, bagi sejarawan, **bias penulis justru merupakan bukti berharga** tentang nilai, ketakutan, dan cara pandang kelompok masyarakat pada masa dokumen itu ditulis.\n\nSelalu bandingkan minimal dua perspektif—misalnya catatan pejabat kolonial bersama catatan lokal atau saksi masyarakat biasa—untuk melihat gambaran yang utuh.',
    exampleTitle: 'Membedakan Fakta, Interpretasi & Klaim Bias',
    example:
      '- Fakta        : "Pabrik tekstil tersebut mulai beroperasi pada tahun 1835."\n- Interpretasi : "Mekanisasi pabrik meningkatkan output, namun memperburuk jam kerja buruh kota."\n- Klaim Bias   : "Semua pekerja saat itu hidup jauh lebih bahagia tanpa keluhan berkat kemurahan hati pemilik pabrik." (klaim sepihak mengabaikan catatan pemogokan & laporan kondisi kerja!)',
    quizzes: [
      makeQuiz(
        'Bagaimana sikap paling tepat seorang peneliti sejarah ketika menemukan sumber primer yang mengandung **bias kuat** penulisnya?',
        [
          'Langsung membakar dokumen tersebut karena dianggap tidak berguna',
          'Mengakui sudut pandang penulisnya, menyilangkannya dengan sumber kubu/kelompok lain, dan membaca bias tersebut sebagai cerminan pola pikir zamannya',
          'Menerima seluruh klaim emosional di dalamnya sebagai fakta objektif',
          'Mengubah teks aslinya agar terdengar netral',
        ],
        1,
        'Benar! Tidak ada dokumen manusia yang steril dari sudut pandang; tugas sejarawan adalah memetakan siapa berbicara untuk siapa, lalu memverifikasi fakta lewat silang bukti.',
        [
          'Salah. Dokumen bias tetap memberi informasi sangat kaya tentang mentalitas dan propaganda masa lalu.',
          '',
          'Salah. Menelan mentah-mentah klaim sepihak menghasilkan sejarah yang cacat.',
          'Salah. Mengubah teks sumber asli merusak keautentikan arsip.',
        ]
      ),
      makeQuiz(
        'Manakah contoh pernyataan **Interpretasi Sejarah** dibanding sekadar fakta tanggal mentah?',
        [
          'Perjanjian Versailles ditandatangani pada 28 Juni 1919.',
          'Beban reparasi ekonomi dan rasa terhina akibat Perjanjian Versailles turut menyuburkan ketidakstabilan politik di Jerman dekade 1920-an.',
          'Surat kabar lokal terbit pada hari Senin pagi.',
          'Gedung parlemen terletak di tepi sungai.',
        ],
        1,
        'Tepat! Mengaitkan hubungan sebab-akibat antarperistiwa adalah kerja interpretasi analitis sejarawan yang selalu dapat diperdebatkan berdasarkan bobot bukti.',
        [
          'Salah. Tanggal penandatanganan adalah fakta kronologis dasar.',
          '',
          'Salah. Itu fakta waktu terbit.',
          'Salah. Itu fakta lokasi geografis.',
        ]
      ),
    ],
  },
  'history-prehistory': {
    summary:
      'Sebelum tulisan ditemukan, seluruh sejarah panjang umat manusia (~99% rentang eksistensi *Homo sapiens*) direkonstruksi melalui **arkeologi, fosil tulang, alat batu, lukisan gua (seperti di Leang-Leang Sulawesi), dan analisis DNA purba**. Manusia purba hidup ratusan ribu tahun dalam kelompok **pemburu-peramu (*hunter-gatherers*)** yang berpindah mengikuti musim tumbuhan dan hewan buruan.\n\nSekitar **10.000 SM**, terjadi salah satu titik balik terbesar sepanjang sejarah manusia: **Revolusi Pertanian (Revolusi Neolitikum)** yang berkembang mandiri di beberapa kawasan seperti Bulan Sabit Subur (Timur Tengah), Lembah Sungai Kuning & Yangtze (Tiongkok), Mesoamerika, serta Papua/Asia Tenggara. Manusia mulai menjinakkan tanaman (gandum, padi, jagung) dan hewan ternak sehingga mampu menetap.\n\nMenetap memicu ledakan populasi, surplus pangan, spesialisasi pekerjaan (pengrajin tembikar, penenun, tentara, pemuka agama), munculnya kepemilikan tanah dan ketimpangan sosial, serta perlahan melahirkan kota-kota pertama.',
    exampleTitle: 'Dampak Berantai Revolusi Pertanian (~10.000 SM)',
    example:
      'Domestikasi gandum/padi/ternak -> Kehidupan menetap di desa -> Surplus cadangan pangan -> Tidak semua orang harus mencari makan seharian -> Muncul pengrajin, pedagang, tentara, pencatat -> Pembentukan kota dan negara awal.',
    quizzes: [
      makeQuiz(
        'Mengapa tidak adanya catatan tertulis pada masa *Prasejarah* tidak membuat kita mustahil mempelajari kehidupan masyarakat saat itu?',
        [
          'Karena bukti material seperti alat batu, sisa biji tanaman purba, kerangka, lukisan gua, dan analisis genetik modern memberi informasi nyata tentang migrasi, pola makan, dan budaya mereka',
          'Karena rekaman video kuno banyak tersimpan di gua',
          'Karena semua manusia purba menulis buku cetak',
          'Karena sejarah baru dimulai tahun 1900',
        ],
        0,
        'Benar! Disiplin arkeologi, paleobotani, dan arkeogenetika membaca jejak fisik untuk merekonstruksi kehidupan pra-aksara.',
        [
          '',
          'Salah. Tidak ada teknologi perekam video di zaman prasejarah.',
          'Salah. Masa prasejarah justru didefinisikan sebagai masa sebelum masyarakat mengenal tulisan.',
          'Salah. Sejarah mencakup ribuan tahun peradaban tertulis hingga zaman purba.',
        ]
      ),
      makeQuiz(
        'Perubahan sosial besar apa yang muncul langsung akibat **Surplus Pangan** pada Revolusi Pertanian?',
        [
          'Seluruh manusia kembali hidup nomaden berpindah tiap hari',
          'Sebagian warga bisa menekuni pekerjaan non-pangan (pengrajin, pencatat, tentara, penguasa), yang memicu munculnya kota dan hierarki sosial kompleks',
          'Populasi manusia menyusut drastis hingga hampir punah',
          'Penggunaan logam langsung berhenti selamanya',
        ],
        1,
        'Tepat! Ketika satu petani mampu memberi makan lebih dari dirinya sendiri, pembagian kerja kompleks dan pemukiman kota mulai tumbuh.',
        [
          'Salah. Pertanian justru mendorong kehidupan menetap jangka panjang.',
          '',
          'Salah. Pertanian justru mendorong lonjakan pertumbuhan populasi meskipun rentan penyakit menular padat penduduk.',
          'Salah. Spesialisasi pengrajin di permukiman menetap justru kelak mempercepat munculnya Zaman Perunggu dan Besi.',
        ]
      ),
    ],
  },
  'history-civilizations': {
    summary:
      'Sekitar 3500–1500 SM, empat peradaban awal besar muncul nyaris serempak di sepanjang lembah sungai subur: **Mesopotamia** (Sungai Tigris & Eufrat), **Mesir Kuno** (Sungai Nil), **Peradaban Lembah Indus / Harappa** (Sungai Indus), dan **Tiongkok Awal** (Dinasti Shang di Sungai Kuning). Kesamaan geografis ini bukan kebetulan: sungai besar menyuburkan lahan pertanian lewat endapan banjir berkala sekaligus menjadi jalur transportasi murah.\n\nMengatur irigasi besar membutuhkan koordinasi ribuan tenaga kerja, yang melahirkan birokrasi terpusat, hukum tertulis (seperti *Kode Hammurabi* di Babilonia), sistem pajak gandum, arsitektur monumental (ziggurat, piramida), dan **penemuan tulisan** (paku *Cuneiform*, *Hieroglif*, aksara tulang ramalan Shang).\n\nTulisan awalnya bukan diciptakan untuk puisi indah, melainkan keperluan **akuntansi dan administrasi**: mencatat berapa karung gandum masuk gudang kuil dan siapa sudah membayar pajak!',
    exampleTitle: 'Ciri Pembeda 4 Peradaban Lembah Sungai Awal',
    example:
      '- Mesopotamia : Negara-kota (Ur, Babilon), tulisan paku (Cuneiform), Kode Hammurabi.\n- Mesir Kuno  : Kerajaan terpadu sepanjang Nil, Hieroglif, banjir tahunan lebih terprediksi.\n- Lembah Indus: Kota Mohenjo-Daro & Harappa dengan tata kota grid & saluran drainase sangat maju.\n- Tiongkok Awal: Dinasti Shang-Zhou, aksara tulang ramalan, peleburan perunggu & konsep Mandat Surga.',
    quizzes: [
      makeQuiz(
        'Apa bukti arkeologis mengenai fungsi paling awal diciptakannya sistem tulisan seperti *Cuneiform* di Mesopotamia kuno?',
        [
          'Untuk menulis ulasan restoran',
          'Untuk mencatat administrasi ekonomi, jumlah hasil panen gandum, ternak, dan daftar pajak gudang',
          'Untuk menulis novel fiksi ilmiah modern',
          'Untuk mengirim pesan elektronik lintas benua',
        ],
        1,
        'Benar! Lempung tanah liat tertua berisi daftar takaran barley, bir, dan transaksi dagang—kebutuhan pencatatan kota yang terlalu rumit untuk diingat otak manusia.',
        [
          'Salah. Fungsi awalnya adalah administrasi logistik dan pajak kerajaan/kuil.',
          '',
          'Salah. Sastra epik seperti *Gilgamesh* baru menyusul setelah tulisan berkembang lebih lanjut.',
          'Salah. Media fisiknya berupa tablet tanah liat, batu, atau papirus.',
        ]
      ),
      makeQuiz(
        'Mengapa keempat peradaban kota paling awal di Dunia Lama semuanya tumbuh di sekitar lembah sungai besar (Nil, Tigris-Eufrat, Indus, Sungai Kuning)?',
        [
          'Karena dataran banjir sungai menyediakan tanah aluvial subur untuk surplus pertanian besar, pasokan air irigasi, dan jalur angkutan air',
          'Karena gunung berapi tidak ada di dekat sungai',
          'Karena di dekat sungai tidak ada nyamuk sama sekali',
          'Karena gurun pasir lebih mudah ditanami gandum',
        ],
        0,
        'Tepat! Sebelum kereta api dan pupuk kimia ada, sungai subur adalah satu-satunya penopang kepadatan penduduk perkotaan berskala besar.',
        [
          '',
          'Salah. Faktor utamanya adalah kesuburan tanah dan pasokan air untuk pangan.',
          'Salah. Wilayah berair justru sering membawa tantangan penyakit menular, namun manfaat pangannya jauh lebih menentukan.',
          'Salah. Gurun kering di luar jalur sungai sangat sulit mendukung kota agraris besar.',
        ]
      ),
    ],
  },
  'history-classical': {
    summary:
      'Era Klasik (~600 SM – 600 M) menyaksikan munculnya kekaisaran lintas wilayah dan lonjakan pemikiran filsafat, hukum, sains, serta agama besar yang masih membentuk dunia hingga kini: **Yunani & Romawi** di Mediterania, **Kekaisaran Persia (Akhemeniyah/Sasaniyah)** di Timur Tengah, **Kekaisaran Maurya & Gupta** di India, serta **Dinasti Qin & Han** di Tiongkok.\n\nKekaisaran klasik belajar bahwa menaklukkan wilayah luas lebih mudah daripada mengelolanya jangka panjang. Mereka mengembangkan infrastruktur jalan raya berbatu (*All roads lead to Rome*), mata uang standar, sistem pos cepat Persia, birokrasi ujian pegawai negeri (*Han*), serta hukum tertulis (*Hukum Romawi*, *Dekret Ashoka*).\n\nPeriode yang oleh Karl Jaspers disebut *Axial Age* ini juga melahirkan tradisi intelektual mendalam secara hampir bersamaan: filsafat Sokrates-Aristoteles di Athena, Konfusianisme dan Taoisme di Tiongkok, serta perkembangan Buddhisme di India yang kelak menyebar luas hingga Asia Tenggara.',
    exampleTitle: 'Inovasi Tata Kelola Kekaisaran Era Klasik',
    example:
      '- Persia Akhemeniyah: Sistem provinsi (*satrap*) & toleransi budaya lokal demi stabilitas pajak.\n- Romawi            : Jaringan jalan raya militer-dagang, saluran air (*aqueduct*), hukum sipil.\n- Dinasti Qin/Han   : Standardisasi aksara, ukuran timbangan, lebar as roda, dan jalur birokrasi terpusat.',
    quizzes: [
      makeQuiz(
        'Mengapa Dinasti Qin dan Han di Tiongkok serta Kekaisaran Romawi sama-sama gencar membangun jaringan jalan raya, mata uang standar, dan aturan timbangan seragam?',
        [
          'Untuk memperlancar pengangkutan pasukan keamanan, mempermudah penarikan pajak, dan mempercepat perdagangan lintas provinsi luas',
          'Karena mereka ingin memulai industri otomotif modern',
          'Supaya penduduk lokal tersesat di jalanan',
          'Agar setiap kota menggunakan mata uang berbeda setiap minggu',
        ],
        0,
        'Benar! Tanpa standardisasi dan infrastruktur transportasi, sebuah kekaisaran raksasa cepat terpecah karena komunikasi terputus dan ekonomi terfragmentasi.',
        [
          '',
          'Salah. Transportasi zaman itu menggunakan kereta kuda, berjalan kaki, dan kapal.',
          'Salah. Jalan raya dan rambu jarak (*milestones*) justru mempercepat perjalanan.',
          'Salah. Standardisasi mata uang menggantikan kekacauan uang lokal.',
        ]
      ),
      makeQuiz(
        'Apa salah satu warisan intelektual paling bertahan lama dari periode *Dunia Klasik* (~600 SM – 500 M)?',
        [
          'Penemuan mesin uap dan listrik arus bolak-balik',
          'Lahirnya tradisi filsafat rasional, kode hukum tertulis, gagasan tata negara, dan penyebaran tradisi etis-keagamaan besar di Eurasia',
          'Pembentukan Perserikatan Bangsa-Bangsa (PBB)',
          'Penciptaan internet kabel bawah laut',
        ],
        1,
        'Tepat! Kerangka pemikiran Yunani, hukum Romawi, tradisi pemikiran India, dan filsafat Tiongkok era ini menjadi rujukan berabad-abad berikutnya.',
        [
          'Salah. Mesin uap dan listrik muncul jauh kemudian pada Revolusi Industri abad ke-18–19.',
          '',
          'Salah. PBB berdiri tahun 1945 pasca Perang Dunia II.',
          'Salah. Kabel bawah laut dan internet adalah teknologi modern abad ke-19 hingga ke-20.',
        ]
      ),
    ],
  },
  'history-networks': {
    summary:
      'Jauh sebelum era pesawat terbang atau internet, benua Asia, Afrika, dan Eropa sudah terhubung erat lewat jaringan perdagangan raksasa terutama **Jalur Sutra (Silk Road)** di jalur darat Eurasia dan **Jalur Rempah Samudra Hindia** di jalur laut yang melintasi pelabuhan-pelabuhan Nusantara, India, Teluk Persia, hingga Afrika Timur.\n\nYang berpindah di sepanjang rute ini bukan hanya barang mewah seperti sutra Tiongkok, porselen, emas Afrika, dan cengkih-pala dari Maluku! Jaringan ini juga menjadi jalur pertukaran **teknologi** (pembuatan kertas, kompas magnetik, bubuk mesiu, angka nol/Hindu-Arab), **agama dan ide** (penyebaran Buddhisme ke Asia Timur, Islam ke Asia Tenggara melalui pedagang), **tanaman pangan baru**, serta sayangnya juga **penyakit menular** (seperti wabah *Black Death* abad ke-14).\n\nPerhatikan bahwa pelaut Nusantara dan pedagang Samudra Hindia bukan sekadar objek pasif, melainkan aktor kunci pengembang kapal layar cadik serta perantara budaya maritim.',
    exampleTitle: 'Arus Pertukaran di Jalur Sutra & Samudra Hindia',
    example:
      '- Barang dagang : Sutra & keramik (Tiongkok) <-> Rempah cengkih/lada (Nusantara) <-> Kain katun (India) <-> Kuda & kaca.\n- Teknologi     : Kertas (Tiongkok) menyebar ke dunia Islam -> lalu ke Eropa -> mempercepat penyebaran buku!\n- Budaya/Agama  : Kota pelabuhan seperti Malaka & Samudra Pasai menjadi titik temu kosmopolitan multi-bahasa.',
    quizzes: [
      makeQuiz(
        'Mengapa **Jalur Perdagangan Samudra Hindia** dan **Jalur Sutra** dianggap jauh lebih penting daripada sekadar jual-beli barang mewah?',
        [
          'Karena juga mempercepat pertukaran teknologi krusial (kertas, kompas, astronomi), penyebaran agama, bahasa, tanaman pangan, dan wabah penyakit lintas benua',
          'Karena hanya satu jenis kain yang pernah diangkut selama 1.000 tahun',
          'Karena jalur tersebut dibangun menggunakan rel kereta api listrik kuno',
          'Karena tidak ada satu pun manusia yang pernah berlayar melintasi laut',
        ],
        0,
        'Benar! Jaringan perdagangan pra-modern adalah "internet budaya dan teknologi" era kuno yang mengubah kehidupan masyarakat dari Tiongkok hingga Mediterania.',
        [
          '',
          'Salah. Ragam barangnya amat luas termasuk pangan, tekstil, logam, kuda, dan rempah.',
          'Salah. Pengangkutan mengandalkan kafilah unta/kuda di darat dan kapal layar mengikuti angin muson di laut.',
          'Salah. Pelayaran samudra aktif berlangsung ribuan tahun melalui kepiawaian navigasi musim.',
        ]
      ),
      makeQuiz(
        'Faktor alam apakah yang membuat pelabuhan di Selat Malaka dan pesisir Nusantara sangat strategis sebagai tempat singgah dalam perdagangan Samudra Hindia?',
        [
          'Pola arah **angin muson** yang berganti setiap setengah tahun membuat kapal dari barat dan timur bertemu dan menunggu pergantian musim di pelabuhan Nusantara',
          'Lautnya selalu beku sepanjang tahun sehingga mudah dilalui kereta luncur',
          'Jarak Nusantara tepat bersebelahan darat dengan Eropa',
          'Karena tidak ada pulau sama sekali di Asia Tenggara',
        ],
        0,
        'Tepat! Angin muson membagi kalender pelayaran sehingga pelabuhan transit di Selat Malaka tumbuh menjadi pusat niaga sekaligus pertukaran budaya internasional.',
        [
          '',
          'Salah. Perairan tropis Nusantara hangat dan bebas es sepanjang tahun.',
          'Salah. Hubungan ke Eropa melewati jalur Samudra Hindia, Teluk Persia/Laut Merah, dan Mediterania.',
          'Salah. Asia Tenggara maritim merupakan kepulauan strategis.',
        ]
      ),
    ],
  },
  'history-medieval': {
    summary:
      'Rentang sekitar **500–1500 Masehi** kerap dicap sempit sebagai "Abad Kegelapan" jika hanya melihat sebagian wilayah Eropa Barat setelah runtuhnya Romawi Barat. Padahal dalam skala sejarah dunia (*global middle ages*), periode ini penuh dinamika pembangunan peradaban besar: kebangkitan **Kekhalifahan Islam** (Umayyah, Abbasiyah) yang menerjemahkan serta memajukan kedokteran, matematika (*Al-Khawarizmi*), dan optik (*Ibn al-Haytham*); masa kejayaan **Dinasti Tang & Song** di Tiongkok (pencetakan balok kayu, uang kertas pertama, kompas maritim); **Kekaisaran Mali** dengan pusat keilmuan Timbuktu di Afrika Barat; serta kerajaan maritim dan agraris besar di Nusantara seperti **Sriwijaya** dan **Majapahit**.\n\nDi akhir periode ini (~1200–1350 M), **Kekaisaran Mongol** menyatukan hampir seluruh daratan Eurasia dalam satu jaringan politik (*Pax Mongolica*), membuka arus perjalanan langsung diplomat dan pedagang seperti Ibnu Battuta dan Marco Polo.\n\nNamun wabah pes (*Black Death*, 1347–1351) ikut menyebar lewat jalur ini dan merombak drastis struktur tenaga kerja serta ekonomi Eurasia.',
    exampleTitle: 'Mengapa Label "Dark Ages" Keliru Secara Global (500–1500 M)',
    example:
      '- Baghdad & Cordoba (Abad 9–11): Perpustakaan besar, rumah sakit publik, pengembangan aljabar & kimia.\n- Tiongkok Dinasti Song (Abad 10–13): Uang kertas pertama, peleburan besi masif, percetakan buku.\n- Nusantara (Abad 7–14): Sriwijaya menjadi pusat studi Buddha & niaga, disusul jaringan bahari Majapahit.',
    quizzes: [
      makeQuiz(
        'Mengapa sejarawan global modern menolak menyebut periode 500–1400 M secara menyeluruh sebagai "Zaman Kegelapan" bagi seluruh dunia?',
        [
          'Karena di luar fragmentasi awal Eropa Barat, periode itu justru menjadi era kemajuan pesat sains, perdagangan, kota, dan literasi di dunia Islam, Tiongkok (Tang–Song), India, Afrika Barat, dan Asia Tenggara',
          'Karena di abad tersebut sudah ada lampu neon di setiap desa',
          'Karena sama sekali tidak ada peperangan di seluruh dunia',
          'Karena tulisan belum ditemukan sebelum tahun 1500 M',
        ],
        0,
        'Benar! Istilah "Dark Ages" sangat Eurosentris (dan bahkan untuk Eropa akhir abad pertengahan pun tidak akurat karena saat itu mulai berdiri universitas dan katedral kota).',
        [
          '',
          'Salah. Istilah "kegelapan" merujuk pada anggapan minimnya catatan dan sains, bukan cahaya fisik lampu.',
          'Salah. Peperangan tetap terjadi di berbagai belahan dunia, berdampingan dengan kemajuan ekonomi dan keilmuan.',
          'Salah. Tradisi tulis-menulis sangat kaya di Arab, Persia, Tiongkok, India, Eropa, dan Jawa Kuno.',
        ]
      ),
      makeQuiz(
        'Kontribusi ilmiah besar manakah yang berasal dari kota Baghdad atau Dinasti Song pada era pertengahan?',
        [
          'Aljabar sistematis (*Al-Khawarizmi*) di Baghdad serta uang kertas dan percetakan balok kayu di Tiongkok Song',
          'Mesin jet supersonik dan reaktor nuklir',
          'Telepon pintar layar sentuh',
          'Sistem GPS berbasis satelit',
        ],
        0,
        'Tepat! Banyak pilar matematika, keuangan (uang kertas), dan teknologi navigasi modern berakar pada inovasi era ini.',
        [
          '',
          'Salah. Teknologi penerbangan jet dan nuklir muncul pada abad ke-20.',
          'Salah. Komputer dan layar sentuh berasal dari abad ke-20–21.',
          'Salah. Satelit orbit baru diluncurkan pada paruh kedua abad ke-20.',
        ]
      ),
    ],
  },
  'history-earlymodern': {
    summary:
      'Era Modern Awal (**~1450–1750**) adalah saat seluruh benua di bumi untuk pertama kalinya terhubung dalam satu jaringan maritim permanen. Pelayaran lintas samudra bangsa Iberia lalu Belanda dan Inggris memicu **Pertukaran Kolumbus (*Columbian Exchange*)**: pertukaran besar-besaran flora, fauna, manusia, dan penyakit antara Dunia Lama (Afro-Eurasia) dan Dunia Baru (Amerika).\n\nBayangkan dampaknya hingga dapur Anda hari ini: cabai, tomat, kentang, jagung, dan kakao berasal dari Amerika dan baru menyebar ke Eropa, Asia, serta Nusantara setelah tahun 1500! Sebaliknya, kuda, sapi, kopi (dari Afrika/Arab), serta wabah cacar yang meruntuhkan jutaan penduduk asli Amerika masuk ke Dunia Baru.\n\nEra ini juga ditandai oleh **kolonialisme awal & perdagangan budak trans-Atlantik**, monopoli perusahaan dagang bersenjata seperti **VOC** di Nusantara, serta perubahan intelektual di Eropa—**Renaisans**, **Revolusi Ilmiah** (Copernicus, Galileo, Newton), dan awal **Abad Pencerahan (*Enlightenment*)**—seiring mesin cetak Gutenberg mempercepat penyebaran gagasan.',
    exampleTitle: 'Columbian Exchange & Lahirnya Ekonomi Global Pertama',
    example:
      '- Dari Amerika -> Dunia Lama: Kentang (mendongkrak gizi & populasi Eropa/Asia), Jagung, Cabai, Tomat, Kakao.\n- Dari Dunia Lama -> Amerika: Kuda, Sapi, Gula tebu, Penyakit menular (memicu tragedi demografis penduduk asli).\n- Perak tambang Potosi (Amerika Selatan) mengalir lewat jalur Spanyol/Manila hingga dibelanjakan untuk membeli sutra & keramik Tiongkok!',
    quizzes: [
      makeQuiz(
        'Apa dampak utama dari *Columbian Exchange* setelah terhubungnya benua Amerika dan Afro-Eurasia pada awal abad ke-16?',
        [
          'Pertukaran tanaman pangan lintas samudra (seperti kentang, jagung, dan cabai) yang mengubah pola makan global sekaligus tragedi penyebaran wabah mematikan ke penduduk asli Amerika',
          'Semua kapal dilarang berlayar melintasi Samudra Atlantik',
          'Seluruh gunung berapi di Asia berhenti meletus',
          'Perdagangan rempah di Asia Tenggara langsung menghilang total selamanya',
        ],
        0,
        'Benar! Pertukaran biologis ini mengubah ekosistem, demografi, dan kuliner setiap benua secara permanen.',
        [
          '',
          'Salah. Justru rute lintas Atlantik dan Pasifik menjadi semakin ramai.',
          'Salah. Fenomena geologis tidak terkait dengan pelayaran kolonial.',
          'Salah. Perdagangan rempah Asia Tenggara justru diperebutkan sengit oleh kekuatan maritim Eropa seperti Portugis dan VOC.',
        ]
      ),
      makeQuiz(
        'Mengapa penemuan **mesin cetak bergerak Gutenberg** di Eropa pertengahan abad ke-15 sangat mempercepat Revolusi Ilmiah dan perubahan sosial?',
        [
          'Karena biaya produksi buku turun drastis dan salinan gagasan baru dapat menyebar luas ke ribuan pembaca dalam hitungan minggu, bukan disalin tangan satu per satu selama berbulan-bulan',
          'Karena mesin cetak otomatis menerjemahkan seluruh bahasa di dunia dengan AI',
          'Karena buku cetak hanya boleh dibaca oleh seorang raja',
          'Karena mesin cetak mengubah kertas menjadi emas',
        ],
        0,
        'Tepat! Kecepatan reproduksi gagasan memungkinkan ilmuwan di kota berbeda saling memeriksa, mengkritik, dan membangun di atas temuan satu sama lain.',
        [
          '',
          'Salah. Terjemahan tetap dikerjakan oleh sarjana manusia.',
          'Salah. Percetakan justru mendemokratiskan akses bacaan bagi kelas pedagang dan pelajar kota.',
          'Salah. Nilainya terletak pada penyebaran pengetahuan dan literasi.',
        ]
      ),
    ],
  },
  'history-revolutions': {
    summary:
      'Rentang **~1750–1914** mengubah wajah masyarakat manusia lebih cepat dibanding ribuan tahun sebelumnya melalui dua arus kembar: **Revolusi Politik** dan **Revolusi Industri**. Gagasan Pencerahan mengenai kedaulatan rakyat, hak hukum, dan konstitusi menginspirasi Revolusi Amerika, Revolusi Prancis (1789), dan Revolusi Haiti (pemberontakan budak pertama yang mendirikan negara merdeka).\n\nBersamaan dengan itu, **Revolusi Industri** yang dimulai di Inggris menggantikan tenaga otot manusia, hewan, angin, dan air dengan **mesin uap berbahan bakar batu bara**, pabrik tekstil mekanis, rel kereta api, kapal uap, dan telegraf. Akibatnya produktivitas barang melonjak tajam, urbanisasi meledak ke kota-kota industri, dan muncul kelas buruh serta serikat pekerja yang menuntut pembatasan jam kerja dan hak pilih.\n\nKetimpangan kekuatan militer dan teknologi industri ini pula yang memicu gelombang **Imperialisme Baru** abad ke-19: negara-negara industri Eropa (disusul AS dan Jepang pasca Restorasi Meiji) menguasai hampir seluruh Afrika dan sebagian besar Asia demi bahan mentah karet, timah, minyak, serta pasar barang industri.',
    exampleTitle: 'Dua Wajah Revolusi Industri (Abad 18–19)',
    example:
      '- Kemajuan teknologi : Produksi murah massal, kereta uap memangkas waktu perjalanan dari minggu jadi jam, telegraf menyatukan pasar global.\n- Biaya sosial & global: Jam kerja pabrik awal 14–16 jam/hari (termasuk buruh anak), polusi kota padat, serta ekspansi kolonialisme agresif ke Asia & Afrika.',
    quizzes: [
      makeQuiz(
        'Perubahan mendasar apa yang membedakan **Revolusi Industri** dari perekonomian agraris ribuan tahun sebelumnya?',
        [
          'Peralihan sumber tenaga utama dari otot manusia/hewan dan kayu ke mesin bertenaga bahan bakar fosil (batu bara/uap, lalu listrik) dan produksi pabrik terpusat',
          'Pelarangan penggunaan seluruh jenis roda dan mesin di pabrik',
          'Kembalinya seluruh penduduk kota ke kehidupan berburu di hutan',
          'Berhentinya perdagangan internasional antarnegara',
        ],
        0,
        'Benar! Pemanfaatan energi fosil dalam mesin membebaskan kapasitas produksi manusia dari batas tenaga otot dan luas lahan hutan.',
        [
          '',
          'Salah. Justru mekanisasi mesin adalah inti Revolusi Industri.',
          'Salah. Revolusi Industri memicu urbanisasi besar-besaran ke kota.',
          'Salah. Kapal uap, rel kereta, dan telegraf membuat perdagangan global melesat berlipat ganda.',
        ]
      ),
      makeQuiz(
        'Apa hubungan langsung antara **Revolusi Industri** di Eropa dan gelombang **Kolonialisme / Imperialisme Baru** di Asia dan Afrika pada abad ke-19?',
        [
          'Pabrik industri membutuhkan pasokan bahan mentah besar (karet, kapas, timah, mineral, minyak) sekaligus pasar baru untuk menjual barang jadi, ditunjang keunggulan senjata, kapal uap, dan obat kina',
          'Negara industri kekurangan lahan untuk membuang seluruh mesin uapnya ke laut',
          'Karena Eropa tidak membutuhkan komoditas tropis apa pun',
          'Karena kolonialisme bertujuan membagikan mesin gratis tanpa imbalan ekonomi',
        ],
        0,
        'Tepat! Kebutuhan bahan baku industri dan persaingan antarnegara Eropa mempercepat penaklukan langsung wilayah pedalaman Afrika dan Asia.',
        [
          '',
          'Salah. Ekspansi didorong motif bahan baku, pasar, dan prestise geopolitik.',
          'Salah. Karet, teh, kopi, gula, dan minyak bumi dari koloni justru sangat dibutuhkan ekonomi industri.',
          'Salah. Ekonomi kolonial mengekstraksi kekayaan dan tenaga wilayah jajahan untuk menguntungkan negara induk.',
        ]
      ),
    ],
  },
  'history-contemporary': {
    summary:
      'Abad ke-20 hingga awal abad ke-21 (**Sejarah Kontemporer**) merupakan periode paling padat perubahan drastis dalam ingatan hidup manusia: dimulai dari dua konflik global menghancurkan (**Perang Dunia I** 1914–1918 dan **Perang Dunia II** 1939–1945 yang melahirkan PBB, Deklarasi HAM, dan era senjata nuklir).\n\nPasca 1945, peta politik dunia berubah total lewat dua arus besar paralel: **Dekolonisasi**—puluhan bangsa di Asia dan Afrika (dimulai dari Indonesia, India, dan negara-negara Afrika dekade 1950–1960an) merebut kemerdekaan dari kekuasaan kolonial Eropa—dan **Perang Dingin** (1947–1991), persaingan ideologi, militer, dan luar angkasa antara blok Amerika Serikat dan Uni Soviet yang kerap memicu konflik proksi di Asia, Timur Tengah, dan Amerika Latin.\n\nSetelah runtuhnya Uni Soviet (1991), dunia memasuki era globalisasi hiper-terkoneksi lewat internet, kebangkitan ekonomi Asia (terutama Tiongkok dan kawasan Asia Tenggara), serta tantangan kolektif abad ke-21 seperti perubahan iklim dan tata kelola kecerdasan buatan.',
    exampleTitle: 'Garis Besar 4 Babak Sejarah Kontemporer (1914 → Kini)',
    example:
      '1. 1914–1945 : Dua Perang Dunia & Depresi Ekonomi Besar -> runtuhnya imperium tua Eropa.\n2. 1945–1975 : Gelombang Dekolonisasi Asia-Afrika (Konferensi Asia-Afrika Bandung 1955!).\n3. 1947–1991 : Perang Dingin (AS vs Soviet) + perlombaan antariksa.\n4. 1991–Kini : Pasca-Perang Dingin, revolusi digital/internet, dunia multipolar & tantangan iklim.',
    quizzes: [
      makeQuiz(
        'Proses besar apakah yang paling mengubah peta politik Asia dan Afrika dalam dua dekade tepat setelah berakhirnya Perang Dunia II (1945–1965)?',
        [
          'Gelombang **Dekolonisasi**, di mana puluhan bangsa jajahan memproklamasikan dan memperjuangkan kemerdekaan menjadi negara berdaulat (termasuk Konferensi Bandung 1955)',
          'Kembalinya seluruh dunia di bawah satu kekaisaran Romawi Baru',
          'Hilangnya seluruh batas negara di dunia sejak 1950',
          'Penghentian seluruh penerbangan sipil internasional',
        ],
        0,
        'Benar! Melemahnya kekuatan kolonial Eropa pasca PD II dan menguatnya gerakan nasionalisme lokal melahirkan puluhan negara merdeka baru di Asia dan Afrika.',
        [
          '',
          'Salah. Imperium kolonial justru runtuh satu per satu di era ini.',
          'Salah. Justru jumlah negara-bangsa berdaulat meningkat tajam pasca dekolonisasi.',
          'Salah. Penerbangan komersial justru berkembang pesat pasca perang.',
        ]
      ),
      makeQuiz(
        'Mengapa periode 1947–1991 antara Amerika Serikat dan Uni Soviet disebut **Perang Dingin (*Cold War*)**?',
        [
          'Karena kedua negara adidaya tidak bertempur langsung secara militer terbuka satu sama lain, melainkan bersaing lewat perlombaan senjata nuklir, propaganda ideologi, antariksa, dan konflik proksi di negara ketiga',
          'Karena seluruh pertempurannya hanya boleh berlangsung pada musim salju di Kutub Utara',
          'Karena kedua negara selalu bekerja sama penuh tanpa perbedaan pandangan politik',
          'Karena tidak ada senjata yang diciptakan selama periode itu',
        ],
        0,
        'Tepat! Keseimbangan genting ancaman senjata nuklir mencegah perang langsung kedua blok utama, namun dampaknya terasa keras lewat berbagai perang proksi di Korea, Vietnam, hingga Timur Tengah.',
        [
          '',
          'Salah. Kata "dingin" menggambarkan ketegangan tanpa bentrok militer langsung antara dua negara adidaya utama.',
          'Salah. Keduanya berada pada kubu ekonomi dan politik yang berseberangan tajam.',
          'Salah. Periode ini justru menumpuk puluhan ribu hulu ledak nuklir dan teknologi militer canggih.',
        ]
      ),
    ],
  },
};


