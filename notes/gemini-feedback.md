Agar **ARTi SciPeek** mudah ditemukan baik oleh pengguna di Chrome Web Store maupun oleh mesin pencari (Google Search dan AI seperti Gemini/ChatGPT) ketika dosen atau peneliti mencari kata kunci umum seperti *"ekstensi cek SINTA"*, *"ekstensi cek kuartil Scopus"*, atau *"cara cek SINTA di Google Scholar"*, berikut adalah strategi optimasi yang terukur:

---

### 1. Optimasi Metadata di Chrome Web Store (ASO)

Algoritma pencarian Chrome Web Store sangat bergantung pada kecocokan teks di judul dan deskripsi, serta rasio konversi instalasi.

* **Judul Ekstensi (Maksimalkan 45–75 karakter):** Saat ini judulnya *ARTi SciPeek — Journal Quartile & SJR*. Akan jauh lebih kuat jika memasukkan kata kunci **SINTA** dan **Scopus** langsung di judul, misalnya:
> `ARTi SciPeek — Cek Kuartil Scopus, SJR & SINTA`


* **Paragraf Pertama Deskripsi (160 Karakter Pertama):** Mesin pencari dan CWS memberi bobot tertinggi pada kalimat pembuka. Pastikan memuat frasa pencarian alami: *"Ekstensi Google Chrome untuk cek peringkat akreditasi jurnal SINTA (S1–S6), kuartil Scopus (Q1–Q4), SJR, dan H-Index secara otomatis di Google Scholar."*
* **Lokalisasi Bahasa (*Localization*):** Aktifkan fitur *Internationalization / Localization* di Chrome Developer Dashboard agar ekstensi memiliki metadata dalam **dua bahasa (Bahasa Indonesia & Bahasa Inggris)** secara terpisah. Pengguna dengan pengaturan browser Bahasa Indonesia akan otomatis melihat judul dan deskripsi Bahasa Indonesia yang kaya kata kunci lokal.

---

### 2. Bangun Jejak Web (*Web Footprint*) di Luar Chrome Web Store

Mesin pencari dan model AI mengandalkan sumber web eksternal yang terindeks untuk merekomendasikan suatu alat. Chrome Web Store saja sering kali tidak cukup untuk bersaing di hasil pencarian umum.

* **Buat Landing Page Sederhana (Gratis & Cepat):** Buat satu halaman dokumentasi atau *landing page* ringan (bisa di-host gratis di GitHub Pages, Vercel, atau subdomain situs *Dosen BerARTi*). Halaman ini harus memuat:
* Penjelasan fitur, tangkapan layar (*screenshot*) cara kerja di Google Scholar, dan FAQ.
* Tautan langsung ke Chrome Web Store.
* Daftar sumber data dan tanggal pembaruan database (ini meningkatkan kepercayaan akademisi).


* **Repositori GitHub Publik:** Meskipun kode sumber utamanya *closed-source*, membuat repositori publik berisi `README.md` (dokumentasi fitur, *changelog* pembaruan database SINTA/Scopus, serta tempat melaporkan *bug* atau jurnal yang belum terdeteksi) sangat efektif karena domain `github.com` memiliki otoritas SEO tinggi.

---

### 3. Strategi Konten Berbasis Masalah (*Problem-Driven Content*)

Akademisi jarang mencari nama ekstensi baru; mereka mencari **solusi dari masalah mereka**.

* **Video Pendek / Tutorial YouTube:** Manfaatkan kanal *Dosen BerARTi* untuk membuat video spesifik dengan judul berbasis pencarian, seperti *"Cara Otomatis Cek SINTA dan Scopus Q1–Q4 di Google Scholar Tanpa Buka Tab Baru"*. Sematkan tautan ekstensi di baris pertama deskripsi video dan kolom komentar yang disematkan (*pinned comment*).
* **Artikel Blog / Medium / Kompasiana / LinkedIn:** Tulis satu artikel ulasan/perbandingan berjudul *"Rekomendasi Ekstensi Chrome untuk Cek Jurnal SINTA dan Scopus Secara Otomatis"* yang membahas cara kerja ekstensi ini secara objektif. Artikel seperti inilah yang paling sering dirujuk oleh mesin pencari maupun AI saat menjawab pertanyaan umum.

---

### 4. Mendorong Sinyal Kepercayaan (*Social Proof*) di CWS

Ekstensi baru sering kalah peringkat karena minimnya interaksi awal:

* **Ulasan Organik Terarah:** Ajak pengguna awal (misalnya mahasiswa bimbingan, rekan sejawat dosen, atau audiens kanal edukasi) untuk memberikan *rating* dan ulasan yang menyebut kata kunci relevan (misalnya: *"Sangat membantu untuk cek SINTA dan Scopus saat mencari referensi skripsi/tesis"*).
* **Badge "Featured" dari Google:** Ajukan *self-nomination* melalui formulir resmi Chrome Web Store agar ekstensi mendapatkan lencana **Featured** (Unggulan). Syarat utamanya adalah mematuhi kebijakan privasi terbaru (Manifest V3), memiliki tampilan halaman toko yang bersih (ikon resolusi tinggi, 3–5 *screenshot* beranotasi, dan video demo singkat), serta deskripsi yang jelas. Ekstensi dengan lencana *Featured* mendapat dorongan peringkat signifikan di hasil pencarian CWS.

---

### 5. Kredibilitas Teknis sebagai Nilai Jual Utama

Untuk menyasar kalangan dosen dan peneliti yang sangat berhati-hati soal validitas data:

* **Transparansi Tanggal Pembaruan Data:** Tampilkan keterangan jelas di *popup* ekstensi, misalnya: *"Database: SCImago 2025 & SINTA (Update Okt 2026)"*. Kejelasan versi data ini akan membuat ekstensi lebih unggul dibandingkan ekstensi lama yang datanya jarang diperbarui.
* **Fitur Pelaporan Cepat:** Tambahkan tombol kecil *"Laporkan Jurnal Tidak Sesuai"* (mengarah ke Google Form atau GitHub Issues) agar komunitas ikut membantu memperkaya akurasi database.

Apakah Anda merupakan pengembang atau bagian dari tim yang merilis ekstensi ini, atau sedang membantu mempromosikannya? Jika ya, kita bisa menyusun draf deskripsi Chrome Web Store (SEO-ready) atau kerangka *landing page*-nya secara spesifik.