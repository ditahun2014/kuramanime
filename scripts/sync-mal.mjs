// Sinkronkan judul default, poster, dan skor dari MyAnimeList.
// Jalur utama: Jikan API. Bila Jikan tidak terjangkau, fallback membaca
// halaman publik MyAnimeList (pencarian + halaman anime).
// Pakai: npm run sync:mal   (opsional: node scripts/sync-mal.mjs <slug> untuk satu judul)
// Field malQuery / malId di data/anime.json dipakai sebagai kunci pencarian.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'anime.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const only = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130 Safari/537.36' };

async function fetchJikan(a) {
  const url = a.malId
    ? `https://api.jikan.moe/v4/anime/${a.malId}`
    : `https://api.jikan.moe/v4/anime?q=${encodeURIComponent(a.malQuery || a.title)}&limit=1`;
  const res = await fetch(url, { headers: { 'user-agent': 'kuramanime-site sync' } });
  if (!res.ok) throw new Error(`Jikan HTTP ${res.status}`);
  const json = await res.json();
  const mal = Array.isArray(json.data) ? json.data[0] : json.data;
  if (!mal) throw new Error('tidak ditemukan di MAL (Jikan)');
  return {
    title: mal.title, titleEnglish: mal.title_english, titleJapanese: mal.title_japanese,
    posterUrl: mal.images?.jpg?.large_image_url || mal.images?.jpg?.image_url,
    rating: mal.score, malId: mal.mal_id, malUrl: mal.url, episodes: mal.episodes,
  };
}

const stripTags = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#039;/g, "'")
  .replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();

async function fetchMalPage(a) {
  let malId = a.malId; let slug = '';
  if (!malId) {
    const q = encodeURIComponent(a.malQuery || a.title);
    const res = await fetch(`https://myanimelist.net/anime.php?q=${q}&cat=anime`, { headers: UA });
    if (!res.ok) throw new Error(`MAL search HTTP ${res.status}`);
    const html = await res.text();
    const m = html.match(/hoverinfo_trigger fw-b fl-l"\s+href="https:\/\/myanimelist\.net\/anime\/(\d+)\/([^"]+)"/);
    if (!m) throw new Error('tidak ditemukan di MAL (pencarian kosong)');
    malId = Number(m[1]); slug = m[2];
    await sleep(1100);
  }
  const res = await fetch(`https://myanimelist.net/anime/${malId}/${slug}`, { headers: UA });
  if (!res.ok) throw new Error(`MAL page HTTP ${res.status}`);
  const html = await res.text();
  const field = (label) => {
    const m = html.match(new RegExp(label.replace(':', '\\:') + '</span>(.*?)</div>', 's'));
    return m ? stripTags(m[1]) : null;
  };
  const title = html.match(/<h1[^>]*><strong>(.*?)<\/strong>/s);
  const og = html.match(/property="og:image" content="([^"]+)"/);
  let posterUrl = og ? og[1] : null;
  if (posterUrl && posterUrl.endsWith('.jpg') && !posterUrl.endsWith('l.jpg')) {
    posterUrl = posterUrl.slice(0, -4) + 'l.jpg'; // versi besar poster MAL
  }
  const score = field('Score:');
  const eps = field('Episodes:');
  return {
    title: title ? stripTags(title[1]) : null,
    titleEnglish: field('English:'), titleJapanese: field('Japanese:'),
    posterUrl,
    rating: score && /^[\d.]+/.test(score) ? Number(score.split(' ')[0]) : null,
    malId, malUrl: `https://myanimelist.net/anime/${malId}/${slug}`,
    episodes: eps && /^\d+$/.test(eps) ? Number(eps) : null,
  };
}

let ok = 0; let fail = 0;
for (const a of data.anime) {
  if (only && a.slug !== only) continue;
  try {
    let mal;
    try { mal = await fetchJikan(a); }
    catch { mal = await fetchMalPage(a); }
    a.title = mal.title || a.title;
    a.titleEnglish = mal.titleEnglish || a.titleEnglish;
    a.titleJapanese = mal.titleJapanese || a.titleJapanese;
    a.posterUrl = mal.posterUrl || a.posterUrl;
    a.rating = mal.rating ?? a.rating;
    a.malId = mal.malId || a.malId;
    a.malUrl = mal.malUrl || a.malUrl;
    if (mal.episodes) a.totalEpisodes = mal.episodes;
    console.log(`OK   ${a.slug} -> ${a.title} (★ ${a.rating})`);
    ok++;
  } catch (err) {
    console.warn(`GAGAL ${a.slug}: ${err.message} (data lama dipertahankan)`);
    fail++;
  }
  await sleep(1100); // hormati rate limit
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(`Selesai: ${ok} tersinkron, ${fail} gagal. Jalankan npm run build untuk memperbarui situs.`);
