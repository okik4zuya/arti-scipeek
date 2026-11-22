# Draf teks landing page + brief artikel (belum diterapkan)

Dasar: [[keyword-research-2026-11]]. Halaman utama = `https://arti.ai.id/scipeek` (kode situs ada di proyek arti-lms, bukan di workspace ini). Halaman GitHub Pages (`index.html` di repo ini) menjadi halaman pendukung dan menunjuk ke halaman utama lewat canonical.

Fakta yang dipakai (dari README dan memory): snapshot SINTA 2026-10-25, 16.768 jurnal terakreditasi; level S1–S6 + Impact + H5-index; snapshot Scimago ±32 ribu jurnal (tahun snapshot: isi dari README sebelum tayang); tanpa batas cek, offline, tanpa permintaan jaringan; yang tersimpan hanya posisi dan status lipat tab di localStorage situs.

## A. `arti.ai.id/scipeek` — perubahan

### A1. Head
- `<title>` (≈62 karakter): `Cek SINTA dan Kuartil Scopus di Google Scholar | ARTi SciPeek`
- `meta description` (≤160): `Ekstensi Chrome gratis untuk cek peringkat SINTA S1–S6, kuartil Scopus Q1–Q4, SJR dan H-index jurnal langsung di Google Scholar. Offline, tanpa akun.`
- `og:title`: `ARTi SciPeek: cek SINTA dan kuartil Scopus tanpa buka tab baru`
- `og:description`: sama dengan meta description.
- `og:image`: gambar baru khusus SciPeek 1200×630 (badge Q1 dan S1 berdampingan di hasil Google Scholar). `og:image:alt`: `Hasil Google Scholar dengan badge peringkat SINTA S1 dan kuartil Q1 di samping nama jurnal`. Gambar sekarang adalah gambar umum ARTi Framework.
- Canonical tetap `https://arti.ai.id/scipeek`.

### A2. Hero
- H1: `Cek SINTA dan kuartil Scopus tanpa buka tab baru.`
- Sub-judul: `Peringkat SINTA S1–S6, kuartil Q1–Q4, SJR dan H-index muncul di samping nama jurnal saat Anda mencari di Google Scholar, Scopus dan ScienceDirect. Gratis, offline, tanpa batas cek.`
- Tombol utama: `Pasang di Chrome` (tautan CWS yang sama dengan sekarang).

### A3. Bagian baru (setelah "Satu jurnal, satu tab baru.")
Heading: `Peringkat SINTA di samping kuartil.`

Isi:
> Untuk jurnal Indonesia, SciPeek menampilkan level SINTA (S1 sampai S6), Impact dan H5-index dari daftar publik SINTA, dengan tautan ke profil jurnalnya. Level SINTA adalah akreditasi nasional, dengan S1 sebagai level tertinggi. Kuartil Q1 sampai Q4 berasal dari Scimago dan berlaku untuk jurnal internasional. Keduanya berbeda skala: S1 tidak sama dengan Q1.
>
> Di situs jurnal universitas yang memakai Open Journal Systems pada domain `.ac.id`, SciPeek menampilkan tab tipis di halaman artikel dan jurnal. Data SINTA berasal dari snapshot per Oktober 2026 (16.768 jurnal terakreditasi) dan akan menua seiring periode akreditasi berikutnya.

### A4. Bagian "Jujur soal batasnya" — tambah satu butir
> Jurnal yang tidak tercantum di snapshot SINTA maupun Scimago tidak menampilkan badge. Tidak adanya badge bukan bukti bahwa jurnal itu tidak terindeks atau tidak terakreditasi.

### A5. FAQ — tambah empat pertanyaan di depan lima yang sudah ada
1. **Apa bedanya SINTA dan Scopus?** SINTA adalah sistem pemeringkatan dan akreditasi jurnal nasional di bawah Kemdiktisaintek, dengan level S1 sampai S6. Scopus adalah basis data indeks internasional. Kuartil Q1 sampai Q4 dari Scimago dihitung dari data Scopus dan membandingkan jurnal dalam bidang yang sama.
2. **Apakah S1 sama dengan Q1?** Tidak. S1 adalah level tertinggi akreditasi nasional, sedangkan Q1 adalah kuartil teratas di antara jurnal internasional dalam satu kategori. Skalanya berbeda, jadi keduanya tidak bisa saling menggantikan.
3. **Bagaimana cara cek jurnal terindeks Scopus atau SINTA?** Cari artikel di Google Scholar, Scopus atau ScienceDirect. Jurnal yang ada di data SciPeek menampilkan badge di samping namanya, dan klik badge atau tab membuka kartu lengkap dengan tautan ke Scimago, Scopus atau SINTA. Untuk keputusan penting, cocokkan dengan laman resmi SINTA atau Scopus.
4. **Apakah ada batas cek per hari?** Tidak ada. Datanya tersimpan di dalam ekstensi dan dicari di perangkat Anda, jadi tidak ada kuota maupun akun.

### A6. JSON-LD (ganti blok `SoftwareApplication` yang ada; tambah blok `FAQPage` terpisah)
```json
{
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  "name": "ARTi SciPeek",
  "alternateName": "ARTi SciPeek — Cek SINTA, Kuartil Scopus & SJR",
  "description": "Ekstensi Chrome gratis untuk melihat peringkat SINTA S1–S6, kuartil Scopus Q1–Q4, SJR dan H-index jurnal langsung di Google Scholar, Scopus dan ScienceDirect. Berjalan offline tanpa akun.",
  "url": "https://arti.ai.id/scipeek",
  "applicationCategory": "BrowserApplication",
  "operatingSystem": "Chrome",
  "inLanguage": "id",
  "image": "https://arti.ai.id/images/landing/og-image.png",
  "installUrl": "https://chromewebstore.google.com/detail/arti-scipeek-%E2%80%94-journal-qu/dhbbdhnepmodmcheapjhcaolpcmpoanj",
  "offers": { "@type": "Offer", "price": "0", "priceCurrency": "IDR" }
}
```
`FAQPage`: sembilan pasangan pertanyaan-jawaban yang sama dengan teks FAQ di halaman (jawaban JSON-LD harus identik dengan teks yang tampil). Jangan menambah `aggregateRating` selama belum ada ulasan nyata. Ganti `og-image.png` di JSON-LD dengan gambar baru A1 bila sudah ada. Catatan: Google membatasi tampilan rich result FAQ untuk sebagian besar situs, jadi blok ini terutama membantu mesin dan AI membaca halaman.

### A7. Lain-lain
- `sitemap.xml`: isi `lastmod` untuk `/scipeek` setiap halaman diubah.
- Tautan internal: tambahkan tautan "Baca juga" dari artikel `cek reputasi jurnal di Reputasi Publikasi BRIN` dan `jurnal predator` ke `/scipeek`, dan dari `/scipeek` ke artikel baru (lihat C).
- Sebelum tayang: pastikan jumlah situs penerbit konsisten dengan README (halaman GitHub menyebut 20, halaman arti.ai.id menyebut 19 penerbit selain Scopus dan ScienceDirect).

## B. GitHub Pages `index.html` di repo ini

Tujuan: menghapus "coming soon", menghindari dua halaman yang bersaing, dan menyebut SINTA.
- `<title>`: `ARTi SciPeek — SINTA, Scopus Quartile & SJR`
- `meta description`: `Check SINTA rank, Scopus quartile (Q1–Q4), SJR and H-index beside journal names on Google Scholar, Scopus and ScienceDirect. Free, offline, no data collected.`
- Tambah di `<head>`: `<link rel="canonical" href="https://arti.ai.id/scipeek">`
- Hero `<h1>`: `See a journal's SINTA rank and quartile right where you read`
- Hero `<p>`: `SINTA level, Quartile, SJR and H-index next to journal names on Google Scholar, Scopus, ScienceDirect and 20 publisher sites. Free, fully offline, no data collected.`
- Bagian `Install`: ganti seluruh paragraf "coming soon" dan daftar instal dari sumber dengan satu tombol ke `https://chromewebstore.google.com/detail/arti-scipeek-%E2%80%94-journal-qu/dhbbdhnepmodmcheapjhcaolpcmpoanj` ("Add to Chrome"). Instal dari sumber boleh tetap ada, di bawah judul kecil "Developers".
- Tambah satu kartu di "How it helps": `Indonesian journals` — `Shows the SINTA level (S1 to S6), Impact and H5-index from the public SINTA list, next to the Scimago quartile. SINTA S1 is a national level and is not the same as Q1.`
- Nav: tambahkan tautan `Bahasa Indonesia` ke `https://arti.ai.id/scipeek`.
- Tetap simpan `privacy-policy.html` di sini (URL ini terdaftar di listing CWS).

## C. Brief artikel (untuk proyek `G:\My Drive\Artikel ARTi`)

Mengikuti `artikel/_style.md` dan `_template.md` di sana; satu artikel, diunggah peneliti lewat Studio.
- **Kata kunci utama:** `cara cek jurnal SINTA` (pendamping: `cara cek jurnal terindeks Scopus`, `cara cek kuartil jurnal`). Kategori: **Penelitian**. Slug: `cek-sinta-dan-kuartil-scopus`.
- **Kandidat judul (≤90 karakter, kata kunci di 60 karakter pertama):**
  1. `Cara Cek Jurnal SINTA dan Kuartil Scopus, Berikut Langkah-Langkahnya`
  2. `Bingung Cek Jurnal SINTA dan Scopus Q1–Q4? Begini Cara Mudahnya`
  3. `Dosen Wajib Tahu: Beda SINTA S1–S6 dan Kuartil Scopus Q1–Q4`
- **Kerangka (4–5 `##`):** Apa Itu SINTA dan Kuartil Scopus? · Mengapa Dosen Perlu Mengecek Keduanya? · Bagaimana Cara Cek Peringkat SINTA? · Bagaimana Cara Cek Kuartil Jurnal Scopus? · Tips (penutup, tanpa kesimpulan). Cara otomatis di Google Scholar disebut sebagai satu butir tips dan di CTA satu blockquote ("Ingin ... ?") ke `arti.ai.id/scipeek`, bukan inti artikel.
- **Sumber (hanya resmi):** laman SINTA (`sinta.kemdiktisaintek.go.id`), laman sumber Scopus dan Scimago, serta artikel internal yang sudah ada sebagai tautan ("cek reputasi jurnal di BRIN", "jurnal predator", "syarat naik jabatan dosen") bila sudah diunggah. Jangan memakai blog, video, atau halaman pribadi.
- **Hati-hati:** tidak ada angka tanpa sumber yang dibuka; tulis "per November 2026" untuk jumlah jurnal dan level SINTA; fitur SciPeek hanya dari memory proyek ekstensi; WebFetch ditolak (403) oleh SINTA, jadi cek langsung atau lewat Python dengan User-Agent browser (README pengambilan data SINTA); tampilkan tabel klaim-sumber-status di chat sebelum serah terima.
- **Tautkan balik:** setelah tayang, tambahkan tautan artikel ini ke `/scipeek` dan sebaliknya (A7).
