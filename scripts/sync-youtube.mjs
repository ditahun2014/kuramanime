// Sinkronkan daftar episode dari playlist resmi YouTube Muse Indonesia / Ani-One Indonesia.
// Pakai: npm run sync:youtube   (opsional: node scripts/sync-youtube.mjs <slug> untuk satu judul)
// Butuh yt-dlp: pakai env YT_DLP, atau hidden/.venv/bin/yt-dlp, atau `yt-dlp` di PATH.
// Hanya metadata publik playlist (flat), tidak mengunduh video.
// Episode baru ditambahkan bila: channel_id cocok kanal resmi, nomor episode bisa
// diparse, di dalam episodeRange (bila ada), durasi wajar, dan belum ada di data.
// Episode lama tidak pernah dihapus/ditimpa oleh script ini.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'data/anime.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const only = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const CHANNEL_ID = {
  'Muse Indonesia': 'UCxxnxya_32jcKj4yN1_kD7A',
  'Ani-One Indonesia': 'UCUn0hEbVJc273anl_0ozDMQ',
};

function findYtDlp() {
  if (process.env.YT_DLP) return process.env.YT_DLP;
  const venv = join(root, 'hidden/.venv/bin/yt-dlp');
  if (existsSync(venv)) return venv;
  return 'yt-dlp';
}
const YT_DLP = findYtDlp();

function flatPlaylist(playlistId) {
  const out = execFileSync(YT_DLP, [
    '--no-warnings', '--flat-playlist',
    '--print', '%(id)s\t%(title)s\t%(channel_id)s\t%(duration)s',
    `https://www.youtube.com/playlist?list=${playlistId}`,
  ], { encoding: 'utf8', timeout: 180000 });
  return out.split('\n').filter(Boolean).map((line) => {
    const [id, title, channelId, duration] = line.split('\t');
    return { id, title, channelId, duration: duration === 'NA' ? null : Number(duration) };
  });
}

function parseNumber(title) {
  const m = title.match(/(?:Episode|Misi|EP)\s*0*(\d+)/i) || title.match(/#\s*0*(\d+)/);
  return m ? Number(m[1]) : null;
}

let added = 0; let skipped = 0;
for (const a of data.anime) {
  if (only && a.slug !== only) continue;
  if (!a.playlistId) { console.log(`LEWAT ${a.slug}: tidak ada playlistId (playlist resmi tidak terdaftar)`); skipped++; continue; }
  let entries;
  try {
    entries = flatPlaylist(a.playlistId);
  } catch (err) {
    console.warn(`GAGAL ${a.slug}: yt-dlp error (${String(err.message).slice(0, 120)})`);
    skipped++;
    await sleep(1500);
    continue;
  }
  const haveNum = new Set(a.episodes.map((e) => e.number));
  const haveId = new Set(a.episodes.map((e) => e.youtubeId));
  const [lo, hi] = a.episodeRange || [null, null];
  let n = 0;
  for (const e of entries) {
    if (!e.id || e.title === 'NA') continue;                    // upcoming/private
    if (e.channelId !== CHANNEL_ID[a.channel]) continue;        // bukan kanal resmi
    if (e.duration !== null && (e.duration < 60 || e.duration > 6000)) continue; // shorts/batch maraton
    if (/semua episode|full episode|maraton|batch/i.test(e.title)) continue;
    const num = parseNumber(e.title);
    if (num === null) continue;
    if (lo !== null && num < lo) continue;
    if (hi !== null && num > hi) continue;
    if (haveNum.has(num) || haveId.has(e.id)) continue;
    a.episodes.push({ number: num, title: `Episode ${String(num).padStart(2, '0')}`, youtubeId: e.id, date: null });
    haveNum.add(num); haveId.add(e.id); n++;
  }
  a.episodes.sort((x, y) => x.number - y.number);
  console.log(`OK    ${a.slug}: +${n} episode (total tersedia ${a.episodes.length}${a.totalEpisodes ? `/${a.totalEpisodes}` : ''})`);
  added += n;
  await sleep(1500); // jeda wajar antar playlist
}
writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
console.log(`Selesai: ${added} episode baru ditambahkan, ${skipped} judul dilewati/gagal. Jalankan npm run build untuk memperbarui situs.`);
