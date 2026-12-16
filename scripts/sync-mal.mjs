// Sinkronkan judul default, poster, dan skor dari MyAnimeList via Jikan API.
// Pakai: npm run sync:mal   (opsional: node scripts/sync-mal.mjs <slug> untuk satu judul)
// Field malQuery / malId di data/anime.json dipakai sebagai kunci pencarian.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'anime.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const only = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchMal(a) {
  const url = a.malId
    ? `https://api.jikan.moe/v4/anime/${a.malId}`
    : `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(a.malQuery || a.title)}&limit=1`;
  const res = await fetch(url, { headers: { 'user-agent': 'kuramanime-site sync' } });
  if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json.data) ? json.data[0] : json.data;
}

let ok = 0; let fail = 0;
for (const a of data.anime) {
  if (only && a.slug !== only) continue;
  try {
    const mal = await fetchMal(a);
    if (!mal) throw new Error('tidak ditemukan di MAL');
    a.title = mal.title || a.title;
    a.titleEnglish = mal.title_english || a.titleEnglish;
    a.titleJapanese = mal.title_japanese || a.titleJapanese;
    a.posterUrl = mal.images?.jpg?.large_image_url || mal.images?.jpg?.image_url || a.posterUrl;
    a.rating = mal.score ?? a.rating;
    a.malId = mal.mal_id || a.malId;
    a.malUrl = mal.url || a.malUrl;
    if (mal.episodes) a.totalEpisodes = mal.episodes;
    console.log(`OK   ${a.slug} -> ${a.title} (★ ${a.rating})`);
    ok++;
  } catch (err) {
    console.warn(`GAGAL ${a.slug}: ${err.message} (data lama dipertahankan)`);
    fail++;
  }
  await sleep(1100); // hormati rate limit Jikan
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(`Selesai: ${ok} tersinkron, ${fail} gagal. Jalankan npm run build untuk memperbarui situs.`);
