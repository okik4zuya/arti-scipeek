# Draft teks listing 1.0.4 (EN default + ID) — belum dipakai, hanya draf

Dasar: [[keyword-research-2026-11]] di memory. Aturan "Yellow Argon": tiap merek disebut sedikit, tanpa daftar merek berurutan, disclaimer generik. Catatan akurasi: kuartil berasal dari Scimago (data Scopus), jadi deskripsi menyebut "Scimago" apa adanya, bukan "kuartil resmi Scopus".

## 1. Manifest / `_locales` (batas: name 75, description 132 karakter)

| Kunci | en (default) | id |
|---|---|---|
| `extName` | ARTi SciPeek — SINTA, Scopus Quartile & SJR | ARTi SciPeek — Cek SINTA, Kuartil Scopus & SJR |
| `extDescription` | SINTA rank, Scopus quartile, SJR and H-index on Google Scholar, Scopus and ScienceDirect. Fully offline, no data collected. | Cek peringkat SINTA, kuartil Scopus, SJR dan H-index di Google Scholar, Scopus, ScienceDirect. Offline, tanpa data terkumpul. |

Perubahan kode yang dibutuhkan nanti: `"default_locale": "en"`, `"name": "__MSG_extName__"`, `"description": "__MSG_extDescription__"`, folder `_locales/en/messages.json` dan `_locales/id/messages.json`, bump versi ke 1.0.4.

## 2. Deskripsi panjang — Bahasa Indonesia (isi di Dashboard CWS, tab Store listing, bahasa Indonesia)

Cek peringkat SINTA S1–S6, kuartil Q1–Q4, SJR dan H-index jurnal langsung di tempat Anda membaca, tanpa membuka tab baru.

ARTi SciPeek menampilkan badge berwarna di samping nama jurnal pada hasil pencarian, dan tab tipis di halaman artikel dan jurnal. Dibuat untuk peneliti, dosen dan mahasiswa. Bekerja offline, gratis, tanpa batas jumlah cek, dan tidak mengumpulkan data.

YANG ANDA LIHAT
• Kuartil (Q1 sampai Q4), SJR dan H-index dari Scimago, dengan tautan sekali klik ke halaman Scimago dan Scopus jurnal tersebut.
• Untuk jurnal Indonesia: level SINTA (S1 sampai S6, akreditasi nasional), Impact dan H5-index, dengan tautan ke profil SINTA.

SIAPA YANG TERBANTU
Dosen yang menyiapkan publikasi untuk kenaikan jabatan atau BKD, penulis yang membandingkan level SINTA dengan peringkat internasional, reviewer yang memeriksa sumber, dan mahasiswa yang menilai tempat sebuah artikel terbit.

DI MANA BEKERJA
Hasil pencarian di Google Scholar, Scopus dan ScienceDirect mendapat badge kecil di samping nama jurnal. Halaman artikel dan jurnal mendapat tab tipis di tepi kanan halaman: menampilkan kuartil dan SJR, klik untuk kartu lengkap. Berfungsi di 20 situs penerbit besar dan di jurnal pada domain universitas Indonesia (*.ac.id) yang memakai Open Journal Systems. Daftar lengkap ada di README GitHub.

Warna: Q1 hijau, Q2 kuning, Q3 oranye, Q4 merah. Level nasional berwarna biru tua karena skalanya berbeda: S1 adalah level nasional tertinggi dan tidak sama dengan Q1.

CARA PAKAI
1. Pasang. Tidak ada yang perlu diatur dan tidak perlu masuk akun.
2. Cari seperti biasa, atau buka halaman artikel atau jurnal.
3. Baca badge, atau klik tab di tepi untuk profil lengkap (Scopus mungkin meminta Anda masuk).

PRIVAT DAN OFFLINE
Data peringkat tersimpan di dalam ekstensi dan dicari di perangkat Anda sendiri. Ekstensi tidak membuat permintaan jaringan, tidak butuh akun, dan tidak mengumpulkan data. Di situs universitas, ekstensi hanya bekerja di halaman jurnal dan artikel.

PERLU DIKETAHUI
• Data berasal dari snapshot Scimago dan snapshot daftar publik SINTA per Oktober 2026. Level nasional berubah tiap periode akreditasi, jadi data bisa menua. Jurnal yang tidak ada di kedua sumber tidak menampilkan badge.
• Pencocokan memakai ID atau ISSN jurnal bila halaman menyediakannya, jika tidak memakai judul yang persis sama.
• Metrik adalah panduan, bukan vonis.

Sumber terbuka: https://github.com/okik4zuya/arti-scipeek
Bagian dari perangkat riset ARTi: https://arti.ai.id

Proyek independen, tidak berafiliasi dengan atau didukung oleh layanan maupun penerbit yang ditautkan.

## 3. Deskripsi panjang — English (perubahan dari `store-assets/description.txt`)

Hanya baris 1 dan paragraf Indonesia di bawah yang berubah; sisanya tetap.

Baris 1 (sekarang): "See a journal's Quartile, SJR, H-index and SINTA rank right where you read, with no extra tab."
Baris 1 (usulan): "Check a journal's SINTA rank, Scimago quartile (Q1–Q4), SJR and H-index right where you read, with no extra tab."

Baris 3: tambahkan "free, with no daily check limit," sebelum "works fully offline".

Bagian "BAHASA INDONESIA" (sekarang 1 kalimat) diganti:
"Cek peringkat SINTA S1–S6, kuartil Q1–Q4, SJR dan H-index jurnal langsung di Google Scholar, Scopus dan ScienceDirect. Gratis, tanpa batas cek, offline, tanpa akun, dan tidak mengumpulkan data. Peringkat nasional bukan padanan kuartil."

## 4. Judul dan deskripsi video YouTube (kanal Dosen BerARTi)

Judul (pilih satu, tanpa kata "ekstensi" di depan):
- Cara Cek Jurnal Terindeks SINTA dan Scopus Q1–Q4 Otomatis di Google Scholar
- Cara Cek SINTA Jurnal Tanpa Buka Website SINTA (Gratis, Tanpa Batas)
- Cara Cek Jurnal SINTA dan Kuartil Scopus Sekaligus di Google Scholar

Baris pertama deskripsi: tautan CWS, lalu "Cara cek jurnal terindeks SINTA dan kuartil Q1–Q4 langsung di Google Scholar." Tautan yang sama di komentar yang disematkan.

## 5. Judul `<h1>` dan FAQ untuk landing page `index.html`

- h1: Cara Cek SINTA dan Kuartil Scopus Jurnal Langsung di Google Scholar
- FAQ: Apa bedanya SINTA dan Scopus? · Apa arti Q1–Q4? · Apakah S1 sama dengan Q1? · Bagaimana cara cek jurnal terindeks Scopus? · Apakah datanya terbaru? (jawab dengan tanggal snapshot) · Apakah ada batas cek per hari? (tidak) · Apakah data saya dikirim ke server? (tidak)
- JSON-LD: `SoftwareApplication` (name, applicationCategory `BrowserApplication`, operatingSystem `Chrome`, offers price 0, link CWS).
