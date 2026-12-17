# kuramanime

Website katalog anime subtitle Indonesia, **statis** (tanpa database/server),
siap di-host di Cloudflare Pages. Proyek ini terpisah dari `animeku-site`.

Layout-nya mengikuti struktur katalog anime pada umumnya (header dua baris,
hero carousel, section Sedang Tayang / Selesai Tayang / Film Layar Lebar,
sidebar, kartu landscape berstrip judul putih, katalog, daftar properti,
jadwal rilis, detail, dan halaman nonton), tetapi kode, logo, dan teksnya
dibuat sendiri. Situs ini tidak berafiliasi dengan Kuramanime asli.

Episode diputar lewat **embed YouTube resmi** kanal Muse Indonesia /
Ani-One Indonesia. Tidak ada berkas video yang disimpan, diunggah ulang,
atau disediakan untuk diunduh. Poster, judul default, dan skor berasal dari
MyAnimeList.

## Struktur

```
data/anime.json     # data katalog + konfigurasi situs (edit di sini)
build.mjs           # generator HTML statis
src/styles.css      # tema navy gelap + aksen merah
src/app.js          # overlay live search, carousel, filter katalog, jadwal
src/favicon.svg
scripts/sync-mal.mjs# sinkronisasi judul/poster/skor dari MyAnimeList (Jikan)
dist/               # hasil build (dibuat oleh npm run build, jangan diedit)
```

Halaman yang digenerate: beranda, `/anime/` (daftar anime + filter + mode
teks), `/properti/`, `/ongoing/`, `/completed/`, `/movie/`, `/genre/` +
per genre, `/jadwal/`, `/cari/`, detail `/anime/<slug>/`, episode
`/anime/<slug>/episode-<n>/`, `/tentang/`, `/dmca/`, `/privacy/`, `/terms/`,
`404.html`, `sitemap.xml`, `robots.txt`, `search-index.json`.

Catatan: section **Film Layar Lebar** terisi otomatis bila ada anime dengan
`"type": "Movie"` (atau `"Film"`) di data. Selama belum ada, section itu
menampilkan keadaan kosong yang rapi — tidak ada judul film palsu.

## Build & preview lokal

Butuh Node.js >= 18. Tidak ada dependensi yang perlu diinstall.

```bash
npm run build     # generate dist/
npm run preview   # sajikan dist/ di http://localhost:3001
```

## Deploy ke Cloudflare Pages

1. Unggah folder ini ke repo GitHub (folder `dist/` tidak perlu ikut,
   sudah ada di `.gitignore`).
2. Di Cloudflare Dashboard → Workers & Pages → Create → Pages →
   Connect to Git, pilih repo tersebut.
3. Pengaturan build:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - Framework preset: None.
4. Deploy. Setiap push berikutnya akan ter-build otomatis.

Alternatif tanpa Git: jalankan `npm run build`, lalu unggah isi `dist/`
lewat menu "Upload assets" di Cloudflare Pages.

Sebelum publik, ganti placeholder di `data/anime.json` → `site`:
`baseUrl` (domain asli, untuk canonical/sitemap), `email`, dan bila perlu
`name`/`tagline` bila nama publiknya berubah.

## Menambah anime / episode

Edit `data/anime.json`, tambahkan objek ke array `anime`, lalu
`npm run build`. Contoh kerangka:

```json
{
  "slug": "judul-anime",
  "title": "Judul Romaji (default MyAnimeList)",
  "titleId": "Judul Indonesia dari YouTube",
  "titleEnglish": "English Title",
  "malQuery": "Judul untuk pencarian MyAnimeList",
  "posterUrl": "https://cdn.myanimelist.net/images/anime/...",
  "rating": 7.5,
  "status": "Ongoing",
  "type": "TV",
  "year": 2026,
  "season": "Fall",
  "studio": "Nama Studio",
  "duration": "24 menit",
  "source": "Manga",
  "totalEpisodes": 12,
  "genres": ["Action", "Fantasy"],
  "channel": "Muse Indonesia",
  "scheduleDay": "Jumat",
  "scheduleTime": "23:00",
  "synopsis": "Sinopsis singkat bahasa Indonesia.",
  "episodes": [
    { "number": 1, "title": "Episode 01", "youtubeId": "ID_VIDEO", "date": "2026-12-11" }
  ]
}
```

- `youtubeId` = bagian setelah `watch?v=` pada URL video di kanal resmi
  Muse Indonesia / Ani-One Indonesia. Jangan memakai video reupload.
- `status`: `"Ongoing"` atau `"Completed"`. `type`: `"TV"`, `"Movie"`, dll.
  Anime `Movie`/`Film` otomatis masuk section Film Layar Lebar.
- Judul lama/alias (`titleId`, `titleEnglish`, `altTitle`, `titleJapanese`)
  ikut dicari oleh live search, jadi penonton tetap menemukan judulnya
  walau judul tampil memakai judul default MyAnimeList.
- Setelah menambah judul, jalankan `npm run sync:mal` untuk menarik judul
  default, poster, dan skor terbaru dari MyAnimeList (memakai `malId` bila
  ada, selain itu mencari lewat `malQuery`), lalu `npm run build` lagi.

## Memperbarui katalog & episode dari YouTube

Setiap anime punya field `playlistId` / `playlistUrl` (playlist resmi kanal
Muse Indonesia / Ani-One Indonesia) dan, untuk playlist multi-season,
`episodeRange: [min, max]` agar episode musim lain tidak ikut masuk.

```bash
npm run sync:youtube          # semua judul ber-playlistId
node scripts/sync-youtube.mjs <slug>   # satu judul saja
npm run sync:mal              # judul/poster/skor MyAnimeList (Jikan, fallback halaman MAL)
npm run build
```

`sync:youtube` butuh `yt-dlp` (metadata publik playlist saja, tidak mengunduh
video): pakai env `YT_DLP`, atau `hidden/.venv/bin/yt-dlp`, atau `yt-dlp` di
PATH. Script hanya **menambah** episode baru yang channel-nya cocok kanal
resmi, nomornya bisa diparse, dan belum ada di data; episode lama tidak
dihapus/ditimpa. Judul tanpa playlist resmi terdaftar (`playlistId: null`)
dilewati — episode-nya perlu ditambah manual ke `data/anime.json` setelah
memverifikasi video benar dari kanal resmi (mis. lewat oEmbed YouTube).

Catatan katalog per 2026-12-16: 55 judul (27 Muse, 28 Ani-One), 884 episode,
termasuk 3 film Crayon Shin-chan. Beberapa playlist resmi tidak lengkap
(episode private/upcoming/belum diunggah) dan sebagian video lama Muse
embed-nya dimatikan — halaman episodenya menampilkan tombol "Tonton di
YouTube". Folder `hidden/` berisi backup data awal, venv yt-dlp, dan file
kerja sinkronisasi; folder ini di-gitignore dan tidak ikut terpublikasi.
