// Generator situs statis "kuramanime" — katalog anime subtitle Indonesia.
// Layout terinspirasi struktur katalog anime umumnya; kode, logo, dan teks dibuat sendiri.
// Sumber episode: embed YouTube resmi Muse Indonesia / Ani-One Indonesia.
// Jalankan: npm run build  ->  hasil di folder dist/ (siap Cloudflare Pages).
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const dist = join(root, 'dist');
const data = JSON.parse(readFileSync(join(root, 'data/anime.json'), 'utf8'));
const site = data.site;
const anime = [...data.anime].sort((a, b) => a.title.localeCompare(b.title));

const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (g) => String(g).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const isMovie = (a) => /^(movie|film)$/i.test(a.type || '');
const latestEp = (a) => (a.episodes?.length ? Math.max(...a.episodes.map((e) => e.number)) : 0);
const epCount = (a) => a.episodes?.length || 0; // episode yang benar-benar tersedia di katalog
const latestDate = (a) => (a.episodes?.length ? a.episodes.map((e) => e.date || '').sort().at(-1) : '');
const channelShort = (a) => (a.channel || '').replace(' Indonesia', '');
const detailUrl = (a) => `/anime/${a.slug}/`;
const epUrl = (a, n) => `/anime/${a.slug}/episode-${n}/`;
const aliases = (a) => [a.title, a.titleId, a.titleEnglish, a.altTitle, a.titleJapanese].filter(Boolean);
const searchText = (a) => aliases(a).join(' ').toLowerCase();
const seasonLabel = (a) => `${a.season} ${a.year}`;

// Ikon inline SVG orisinal (tanpa library/font eksternal): stroke konsisten
// viewBox 24, currentColor, lebar 2, ujung/sudut membulat; bintang & play filled.
// Ukuran diatur CSS lewat class .icon dan konteksnya.
const ICON_PATHS = {
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/>',
  'arrow-up': '<path d="m5 15 7-7 7 7"/>',
  'arrow-right': '<path d="M4 12h15M13 6l6 6-6 6"/>',
  'chevron-left': '<path d="m15 5-7 7 7 7"/>',
  'chevron-right': '<path d="m9 5 7 7-7 7"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
  home: '<path d="m4 11 8-7 8 7M6 9.5V20h12V9.5M10 20v-6h4v6"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.9l-5.4 2.8 1.1-6.1L3.2 9.4l6.1-.8z"/>',
  play: '<path fill="currentColor" d="M8 5v14l11-7z"/>',
};
const icon = (name) => `<svg class="icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

const ongoing = anime.filter((a) => a.status === 'Ongoing' && !isMovie(a));
const completed = anime.filter((a) => a.status === 'Completed' && !isMovie(a));
const movies = anime.filter(isMovie);
const genres = [...new Set(anime.flatMap((a) => a.genres || []))].sort();
const studios = [...new Set(anime.map((a) => a.studio).filter(Boolean))].sort();
const seasons = [...new Set(anime.map(seasonLabel))].sort((x, y) => y.localeCompare(x));
const types = [...new Set(anime.map((a) => a.type))].sort();
const statuses = [...new Set(anime.map((a) => a.status))].sort();
const byNewest = (l) => [...l].sort((x, y) => latestDate(y).localeCompare(latestDate(x)) || y.rating - x.rating);
const byRating = (l) => [...l].sort((x, y) => y.rating - x.rating);

// Musim berjalan untuk menu header: musim dengan judul terbanyak di data.
const seasonCounts = seasons.map((s) => [s, anime.filter((a) => seasonLabel(a) === s).length]).sort((x, y) => y[1] - x[1]);
const currentSeason = seasonCounts[0][0];

const NAV = [
  ['Beranda', '/'],
  [currentSeason, `/anime/?season=${encodeURIComponent(currentSeason)}`],
  ['Daftar Anime', '/anime/'],
  ['Daftar Properti', '/properti/'],
  ['Jadwal Rilis', '/jadwal/'],
];
const SUBNAV = [
  ['Ongoing', '/ongoing/'], ['Completed', '/completed/'], ['Movie', '/movie/'],
  ['Genre', '/genre/'], ['Tentang', '/tentang/'], ['DMCA', '/dmca/'],
  ['Privacy', '/privacy/'], ['Terms', '/terms/'],
];

function layout({ title, description = site.description, path = '/', body, ogImage = '', sidebar = true }) {
  const fullTitle = path === '/' ? `${site.name} - ${site.tagline}` : `${title} - ${site.name}`;
  const nav = NAV.map(([label, href]) => {
    const active = href === path || (href !== '/' && path.startsWith(href.split('?')[0]) && !href.includes('?'));
    return `<a href="${href}"${active ? ' class="active" aria-current="page"' : ''}>${esc(label)}</a>`;
  }).join('');
  return `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${site.baseUrl}${path}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description)}">
${ogImage ? `<meta property="og:image" content="${esc(ogImage)}">` : ''}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/styles.css">
</head>
<body>
<header class="site-header">
  <div class="wrap header-row">
    <a class="logo" href="/" aria-label="${esc(site.name)} - beranda">
      <span class="logo-mark" aria-hidden="true">K</span>
      <span class="logo-text">KURA<em>ANIME</em></span>
    </a>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="main-nav" aria-label="Buka menu">${icon('menu')}</button>
    <nav class="main-nav" id="main-nav" aria-label="Navigasi utama">${nav}</nav>
    <button class="icon-btn" type="button" data-open-search aria-label="Cari anime" title="Cari anime">
      ${icon('search')}
    </button>
  </div>
  <div class="subnav-bar"><div class="wrap subnav">
    ${SUBNAV.map(([label, href]) => `<a href="${href}">${label}</a>`).join('<span aria-hidden="true">·</span>')}
  </div></div>
</header>

<div class="search-overlay" data-search-overlay hidden role="dialog" aria-modal="true" aria-label="Pencarian anime">
  <button class="search-close" type="button" data-close-search aria-label="Tutup pencarian">${icon('close')}</button>
  <form class="search-overlay-form" action="/cari/" method="get" role="search">
    <label class="sr-only" for="overlay-search">Cari anime</label>
    <input id="overlay-search" name="q" type="search" placeholder="Cari anime…" autocomplete="off" data-live-search>
  </form>
  <div class="search-overlay-results" data-search-results></div>
</div>

<main class="wrap layout${sidebar ? '' : ' layout-full'}">
  <div class="content">${body}</div>
  ${sidebar ? `<aside class="sidebar">${sidebarHtml()}</aside>` : ''}
</main>

<footer class="site-footer">
  <button class="to-top" type="button" data-to-top aria-label="Kembali ke atas">
    ${icon('arrow-up')}
  </button>
  <div class="wrap footer-row">
    <a class="logo" href="/"><span class="logo-mark" aria-hidden="true">K</span><span class="logo-text">KURA<em>ANIME</em></span></a>
    <nav class="footer-nav" aria-label="Navigasi footer">
      <a href="/">Beranda</a><a href="/anime/">Daftar Anime</a><a href="/properti/">Daftar Properti</a><a href="/jadwal/">Jadwal Rilis</a>
    </nav>
    <p class="copyright">© ${new Date().getFullYear()} ${esc(site.name)}. Poster &amp; judul dari MyAnimeList; episode via embed YouTube resmi Muse / Ani-One.</p>
  </div>
  <div class="wrap"><p class="disclaimer">${esc(site.disclaimer)}</p></div>
</footer>
<script src="/app.js" defer></script>
</body>
</html>
`;
}

function sidebarHtml() {
  const topSeason = byRating(anime.filter((a) => seasonLabel(a) === currentSeason)).slice(0, 5);
  const latest = byNewest(anime).slice(0, 6);
  return `<section class="side-section">
    <div class="section-head"><h2>Teratas Musim Ini</h2></div>
    <div class="side-cards">${topSeason.map((a) => landscapeCard(a, 'score')).join('')}</div>
  </section>
  <section class="side-section">
    <div class="section-head"><h2>Episode Terbaru</h2></div>
    <ul class="latest-list">
      ${latest.map((a) => `<li><a href="${epUrl(a, latestEp(a))}"><img src="${esc(a.posterUrl)}" alt="" loading="lazy" width="45" height="63"><span><strong title="${esc(a.title)}">${esc(a.title)}</strong><small>Episode ${latestEp(a)} · ${esc(channelShort(a))}${latestDate(a) ? ` · ${esc(latestDate(a))}` : ''}</small></span></a></li>`).join('')}
    </ul>
  </section>`;
}

// Kartu landscape homepage/sidebar: gambar 16:9 + strip judul putih.
function landscapeCard(a, badgeMode = 'episode') {
  const total = a.totalEpisodes ?? '?';
  const leftBadge = badgeMode === 'score'
    ? `${icon('star')} ${a.rating ? a.rating.toFixed(2) : '?'}`
    : isMovie(a) ? 'Movie' : `Ep ${epCount(a)} / ${total}${a.status === 'Completed' ? ' · SELESAI' : ''}`;
  return `<article class="lcard">
  <a class="lcard-media" href="${detailUrl(a)}" aria-label="${esc(a.title)}">
    <img src="${esc(a.posterUrl)}" alt="Poster ${esc(a.title)}" loading="lazy" width="480" height="270">
    <span class="pill pill-red pill-tl">${leftBadge}</span>
    <span class="pill pill-dark pill-tr">${esc(channelShort(a))}</span>
  </a>
  <h3 class="lcard-title"><a href="${detailUrl(a)}" title="${esc(a.title)}">${esc(a.title)}</a></h3>
</article>`;
}

// Kartu katalog portrait 5:7 dengan pill meta di bawah poster.
function portraitCard(a) {
  return `<article class="pcard" data-card data-title="${esc(searchText(a))}" data-genres="${esc((a.genres || []).join('|'))}" data-status="${esc(a.status)}" data-type="${esc(a.type)}" data-season="${esc(seasonLabel(a))}" data-studio="${esc(a.studio || '')}" data-rating="${a.rating ?? 0}" data-year="${a.year ?? 0}" data-date="${esc(latestDate(a))}" data-name="${esc(a.title.toLowerCase())}">
  <a class="pcard-media" href="${detailUrl(a)}" aria-label="${esc(a.title)}">
    <img src="${esc(a.posterUrl)}" alt="Poster ${esc(a.title)}" loading="lazy" width="300" height="420">
    <span class="pill pill-red pill-tl">${icon('star')} ${a.rating ? a.rating.toFixed(2) : '?'}</span>
    <span class="pill pill-dark pill-tr">${isMovie(a) ? 'Movie' : `Ep ${epCount(a)} / ${a.totalEpisodes ?? '?'}`}</span>
  </a>
  <div class="pcard-pills"><span>${esc(a.type)}</span><span>${esc(channelShort(a))}</span><span>${a.status === 'Completed' ? 'Selesai' : 'Ongoing'}</span></div>
  <h3 class="pcard-title"><a href="${detailUrl(a)}" title="${esc(a.title)}">${esc(a.title)}</a></h3>
</article>`;
}

function homeSection(heading, href, list, emptyText) {
  const inner = list.length
    ? `<div class="lgrid">${list.slice(0, 6).map((a) => landscapeCard(a)).join('')}</div>`
    : `<div class="empty-state"><p>${esc(emptyText)}</p><a class="btn btn-navy" href="/anime/">Jelajahi katalog</a></div>`;
  return `<section class="home-section">
  <div class="section-head"><h2>${esc(heading)}</h2><a class="see-all" href="${href}">Lihat Semua ${icon('arrow-right')}</a></div>
  ${inner}
</section>`;
}

function pageHead(heading, extra = '') {
  return `<div class="section-head page-head"><h1>${esc(heading)}</h1>${extra}</div>`;
}

function breadcrumb(items) {
  return `<nav class="breadcrumb" aria-label="Breadcrumb">
    <a class="crumb-home" href="/" aria-label="Beranda">${icon('home')}</a>
    ${items.map(([label, href]) => href ? `<span aria-hidden="true">/</span><a href="${href}">${esc(label)}</a>` : `<span aria-hidden="true">/</span><span aria-current="page">${esc(label)}</span>`).join('')}
  </nav>`;
}

function related(a, n = 5) {
  const rel = byRating(anime.filter((x) => x.slug !== a.slug && x.genres?.some((g) => a.genres?.includes(g)))).slice(0, n);
  const fill = rel.length < n ? byRating(anime.filter((x) => x.slug !== a.slug && !rel.includes(x))).slice(0, n - rel.length) : [];
  return [...rel, ...fill];
}

// ---------- Halaman ----------
const pages = new Map(); // path -> html
const add = (path, html) => pages.set(path, html);

// Homepage: hero carousel + 3 section.
{
  const featured = byRating(ongoing).slice(0, 5);
  const hero = `<section class="hero" data-hero aria-roledescription="carousel" aria-label="Anime unggulan">
    ${featured.map((a, i) => `<article class="hero-slide${i === 0 ? ' is-active' : ''}" data-hero-slide ${i ? 'hidden' : ''}>
      <img class="hero-bg" src="${esc(a.posterUrl)}" alt="" ${i ? 'loading="lazy"' : ''}>
      <div class="hero-shade"></div>
      <div class="hero-copy">
        <div class="hero-tags">${(a.genres || []).slice(0, 3).map((g) => `<a href="/genre/${slugify(g)}/">${esc(g)}</a>`).join('')}</div>
        <h2 title="${esc(a.title)}">${esc(a.title)}</h2>
        <p>${esc(a.synopsis)}</p>
        <div class="hero-cta"><a class="btn btn-red" href="${detailUrl(a)}">Lihat Lebih Lanjut</a><a class="btn btn-red btn-chevron" href="${epUrl(a, latestEp(a))}" aria-label="Tonton episode terbaru ${esc(a.title)}">${icon('chevron-right')}</a></div>
      </div>
    </article>`).join('')}
    <button class="hero-arrow hero-prev" type="button" data-hero-prev aria-label="Slide sebelumnya">${icon('chevron-left')}</button>
    <button class="hero-arrow hero-next" type="button" data-hero-next aria-label="Slide berikutnya">${icon('chevron-right')}</button>
    <div class="hero-dots">${featured.map((_, i) => `<button type="button" data-hero-dot="${i}" class="${i === 0 ? 'is-active' : ''}" aria-label="Ke slide ${i + 1}"></button>`).join('')}</div>
  </section>`;
  const body = hero
    + homeSection('Sedang Tayang', '/ongoing/', byNewest(ongoing), 'Belum ada anime yang sedang tayang di katalog.')
    + homeSection('Selesai Tayang', '/completed/', byNewest(completed), 'Belum ada anime selesai di katalog.')
    + homeSection('Film Layar Lebar', '/movie/', byNewest(movies), 'Belum ada film di katalog. Film dari kanal resmi Muse / Ani-One akan muncul di sini begitu ditambahkan.');
  add('/', layout({ title: 'Beranda', path: '/', body }));
}

// Katalog / Daftar Anime dengan filter + tampilan (urutan & mode teks).
{
  const opt = (v, label = v) => `<option value="${esc(v)}">${esc(label)}</option>`;
  const body = `${pageHead('Daftar Anime', `<label class="view-picker">Tampilan:
      <select data-view-select aria-label="Pilih tampilan katalog">
        <option value="az">A–Z</option><option value="za">Z–A</option>
        <option value="oldest">Terlama</option><option value="newest">Terbaru</option>
        <option value="top">Teratas</option><option value="text">Mode Teks</option>
      </select></label>`)}
  <form class="filters" data-filters>
    <label>Cari<input type="search" name="q" placeholder="Judul / alias…" data-filter-q></label>
    <label>Genre<select name="genre" data-filter-genre><option value="">Semua genre</option>${genres.map((g) => opt(g)).join('')}</select></label>
    <label>Status<select name="status" data-filter-status><option value="">Semua status</option>${statuses.map((s) => opt(s, s === 'Completed' ? 'Selesai' : s)).join('')}</select></label>
    <label>Tipe<select name="type" data-filter-type><option value="">Semua tipe</option>${types.map((t) => opt(t)).join('')}</select></label>
    <label>Musim<select name="season" data-filter-season><option value="">Semua musim</option>${seasons.map((s) => opt(s)).join('')}</select></label>
    <label>Studio<select name="studio" data-filter-studio><option value="">Semua studio</option>${studios.map((s) => opt(s)).join('')}</select></label>
  </form>
  <p class="result-count" data-result-count role="status"></p>
  <div class="pgrid" data-catalog-grid>${anime.map(portraitCard).join('')}</div>
  <ul class="text-list" data-text-list hidden>
    ${anime.map((a) => `<li data-text-item data-title="${esc(searchText(a))}" data-genres="${esc((a.genres || []).join('|'))}" data-status="${esc(a.status)}" data-type="${esc(a.type)}" data-season="${esc(seasonLabel(a))}" data-studio="${esc(a.studio || '')}" data-name="${esc(a.title.toLowerCase())}"><a href="${detailUrl(a)}">${esc(a.title)}</a> <span>${a.year} · ${esc(a.type)} · ${icon('star')} ${a.rating?.toFixed(2) ?? '?'} · ${a.status === 'Completed' ? 'Selesai' : 'Ongoing'}</span></li>`).join('')}
  </ul>
  <div class="empty-state" data-no-results hidden><p>Tidak ada anime yang cocok dengan filter.</p></div>`;
  add('/anime/', layout({ title: 'Daftar Anime', path: '/anime/', body }));
}

// Daftar properti: genre / musim / studio / tipe / status -> katalog terfilter.
{
  const group = (heading, items, param) => `<section class="home-section">
    <div class="section-head"><h2>${esc(heading)}</h2></div>
    <div class="prop-grid">${items.map(([label, count]) => `<a class="prop-btn" href="/anime/?${param}=${encodeURIComponent(label)}">${esc(label)}<small>${count} judul</small></a>`).join('')}</div>
  </section>`;
  const countBy = (fn) => (label) => anime.filter((a) => fn(a) === label).length;
  const body = pageHead('Daftar Properti Anime')
    + group('Genre', genres.map((g) => [g, anime.filter((a) => a.genres?.includes(g)).length]), 'genre')
    + group('Musim', seasons.map((s) => [s, countBy(seasonLabel)(s)]), 'season')
    + group('Studio', studios.map((s) => [s, countBy((a) => a.studio)(s)]), 'studio')
    + group('Tipe', types.map((t) => [t, countBy((a) => a.type)(t)]), 'type')
    + group('Status', statuses.map((s) => [s, countBy((a) => a.status)(s)]), 'status');
  add('/properti/', layout({ title: 'Daftar Properti Anime', path: '/properti/', body }));
}

// Halaman daftar sederhana: ongoing / completed / movie / genre.
function listPage(path, heading, list, emptyText) {
  const inner = list.length
    ? `<div class="pgrid">${list.map(portraitCard).join('')}</div>`
    : `<div class="empty-state"><p>${esc(emptyText)}</p><a class="btn btn-navy" href="/anime/">Jelajahi katalog</a></div>`;
  add(path, layout({ title: heading, path, body: pageHead(heading) + inner }));
}
listPage('/ongoing/', 'Anime Ongoing', byNewest(ongoing), 'Belum ada anime ongoing.');
listPage('/completed/', 'Anime Completed', byNewest(completed), 'Belum ada anime selesai.');
listPage('/movie/', 'Film Layar Lebar', byNewest(movies), 'Belum ada film di katalog. Film dari kanal resmi Muse / Ani-One akan muncul di sini begitu ditambahkan.');

{
  const body = pageHead('Daftar Genre') + `<div class="prop-grid">${genres.map((g) => `<a class="prop-btn" href="/genre/${slugify(g)}/">${esc(g)}<small>${anime.filter((a) => a.genres?.includes(g)).length} judul</small></a>`).join('')}</div>`;
  add('/genre/', layout({ title: 'Daftar Genre', path: '/genre/', body }));
  for (const g of genres) {
    listPage(`/genre/${slugify(g)}/`, `Genre ${g}`, byRating(anime.filter((a) => a.genres?.includes(g))), 'Belum ada judul di genre ini.');
  }
}

// Jadwal rilis per hari (default hari ini dipilih JS).
{
  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  const body = pageHead('Jadwal Rilis')
    + `<div class="day-picker" role="tablist" aria-label="Pilih hari">${days.map((d) => `<button type="button" role="tab" data-day-btn="${d}" aria-selected="false">${d}</button>`).join('')}</div>`
    + days.map((d) => {
      const list = ongoing.filter((a) => a.scheduleDay === d).sort((x, y) => (x.scheduleTime || '').localeCompare(y.scheduleTime || ''));
      const inner = list.length
        ? `<div class="lgrid">${list.map((a) => landscapeCard(a)).join('')}</div>`
          + `<ul class="schedule-times">${list.map((a) => `<li><strong>${esc(a.scheduleTime || '--:--')} WIB</strong> — <a href="${detailUrl(a)}">${esc(a.title)}</a> <span>(${esc(a.channel)})</span></li>`).join('')}</ul>`
        : `<div class="empty-state"><p>Tidak ada jadwal rilis hari ${d}.</p></div>`;
      return `<section data-day-panel="${d}" hidden><div class="section-head"><h2>${d}</h2></div>${inner}</section>`;
    }).join('');
  add('/jadwal/', layout({ title: 'Jadwal Rilis', path: '/jadwal/', body }));
}

// Detail + episode per anime.
for (const a of anime) {
  const eps = [...(a.episodes || [])].sort((x, y) => x.number - y.number);
  const meta = [
    ['Tipe', a.type], ['Status', a.status === 'Completed' ? 'Selesai Tayang' : 'Sedang Tayang'],
    ['Musim / Tahun', seasonLabel(a)], ['Studio', a.studio], ['Durasi', a.duration],
    ['Jumlah Episode', a.totalEpisodes ?? 'Belum diketahui'], ['Episode Tersedia', epCount(a)], ['Sumber', a.source],
    ['Kanal Resmi', a.channel], ['Skor MyAnimeList', a.rating ? a.rating.toFixed(2) : '?'],
    ...(a.scheduleDay ? [['Jadwal', `${a.scheduleDay} ${a.scheduleTime || ''} WIB`]] : []),
    ...(a.titleJapanese ? [['Judul Jepang', a.titleJapanese]] : []),
    ...(a.titleEnglish ? [['Judul Inggris', a.titleEnglish]] : []),
    ...(a.titleId ? [['Judul Indonesia', a.titleId]] : []),
  ].filter(([, v]) => v);
  const epChips = (active = null) => eps.map((e) => `<a class="ep-chip${e.number === active ? ' is-active' : ''}" href="${epUrl(a, e.number)}"${e.number === active ? ' aria-current="page"' : ''}>${e.number}</a>`).join('');
  const sideOther = `<section class="side-section"><div class="section-head"><h2>Anime Lainnya</h2></div><div class="side-cards">${related(a).map((x) => landscapeCard(x, 'score')).join('')}</div></section>`;

  const detailBody = `${breadcrumb([['Daftar Anime', '/anime/'], [a.title]])}
  <article class="detail">
    <div class="detail-poster">
      <img src="${esc(a.posterUrl)}" alt="Poster ${esc(a.title)}" width="300" height="420">
      <span class="pill pill-red pill-tl">${icon('star')} ${a.rating ? a.rating.toFixed(2) : '?'}</span>
      <span class="pill pill-dark pill-tr">${esc(channelShort(a))}</span>
    </div>
    <div class="detail-main">
      <h1>${esc(a.title)}</h1>
      <div class="genre-pills">${(a.genres || []).map((g) => `<a href="/genre/${slugify(g)}/">${esc(g)}</a>`).join('')}</div>
      <p class="synopsis">${esc(a.synopsis)}</p>
      <dl class="meta-grid">${meta.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <div class="detail-actions">
        ${eps.length ? `<a class="btn btn-red" href="${epUrl(a, eps[0].number)}">${icon('play')} Tonton Episode ${eps[0].number}</a>` : ''}
        <button class="btn btn-navy" type="button" data-toggle-episodes aria-expanded="false" aria-controls="episode-panel">Daftar Episode</button>
        ${a.malUrl ? `<a class="btn btn-ghost" href="${esc(a.malUrl)}" rel="noopener" target="_blank">MyAnimeList ${icon('external')}</a>` : ''}
        ${a.playlistUrl ? `<a class="btn btn-ghost" href="${esc(a.playlistUrl)}" rel="noopener" target="_blank">Playlist Resmi ${icon('external')}</a>` : ''}
      </div>
      <div class="episode-panel" id="episode-panel" hidden>
        <h2>Daftar Episode</h2>
        <div class="ep-chips">${epChips()}</div>
        <ul class="ep-list">${eps.map((e) => `<li><a href="${epUrl(a, e.number)}">${esc(a.title)} Episode ${e.number}</a>${e.date ? `<span>${esc(e.date)}</span>` : ''}</li>`).join('')}</ul>
      </div>
    </div>
  </article>`;
  // Sidebar khusus detail/episode: ganti sidebar bawaan lewat penanda.
  add(detailUrl(a), layout({ title: a.title, description: a.synopsis, path: detailUrl(a), body: detailBody, ogImage: a.posterUrl }).replace(/<aside class="sidebar">[\s\S]*?<\/aside>/, `<aside class="sidebar">${sideOther}</aside>`));

  eps.forEach((e, i) => {
    const prev = eps[i - 1]; const next = eps[i + 1];
    const body = `${breadcrumb([['Daftar Anime', '/anime/'], [a.title, detailUrl(a)], [`Episode ${e.number}`]])}
    <section class="episode-block">
      <div class="section-head"><h2>Daftar Episode</h2></div>
      <div class="ep-chips">${epChips(e.number)}</div>
    </section>
    <section class="watch">
      <div class="section-head"><h1>Nonton Langsung</h1></div>
      <p class="watch-title">${esc(a.title)} — Episode ${e.number} Subtitle Indonesia</p>
      <div class="source-picker" role="group" aria-label="Pilih sumber video">
        <span>Sumber:</span>
        <button type="button" class="source-btn is-active" aria-pressed="true">YouTube · ${esc(a.channel)}</button>
        <a class="source-btn" href="https://www.youtube.com/watch?v=${esc(e.youtubeId)}" rel="noopener" target="_blank">Buka di YouTube ${icon('external')}</a>
      </div>
      ${e.embeddable === false
        ? `<div class="player player-disabled"><p>Embed untuk episode ini dimatikan oleh kanal resminya.</p><a class="btn btn-red" href="https://www.youtube.com/watch?v=${esc(e.youtubeId)}" rel="noopener" target="_blank">Tonton di YouTube ${esc(a.channel)} ${icon('external')}</a></div>`
        : `<div class="player">
        <iframe src="https://www.youtube-nocookie.com/embed/${esc(e.youtubeId)}?rel=0" title="${esc(a.title)} Episode ${e.number} — ${esc(a.channel)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
      </div>`}
      <p class="player-note">Video diputar langsung dari kanal YouTube resmi ${esc(a.channel)}. Ketersediaan mengikuti wilayah &amp; kebijakan kanal tersebut.</p>
      <nav class="watch-nav" aria-label="Navigasi episode">
        ${prev ? `<a class="btn btn-navy" href="${epUrl(a, prev.number)}">${icon('chevron-left')} Episode ${prev.number}</a>` : '<span class="btn btn-navy is-disabled" aria-disabled="true">' + icon('chevron-left') + ' Episode Sebelumnya</span>'}
        <a class="btn btn-red" href="${detailUrl(a)}">Rincian Anime</a>
        ${next ? `<a class="btn btn-navy" href="${epUrl(a, next.number)}">Episode ${next.number} ${icon('chevron-right')}</a>` : '<span class="btn btn-navy is-disabled" aria-disabled="true">Episode Berikutnya ' + icon('chevron-right') + '</span>'}
      </nav>
    </section>`;
    add(epUrl(a, e.number), layout({ title: `${a.title} Episode ${e.number}`, description: `Nonton ${a.title} episode ${e.number} subtitle Indonesia via embed YouTube resmi ${a.channel}.`, path: epUrl(a, e.number), body, ogImage: a.posterUrl }).replace(/<aside class="sidebar">[\s\S]*?<\/aside>/, `<aside class="sidebar">${sideOther}</aside>`));
  });
}

// Pencarian.
{
  const body = `${pageHead('Hasil Pencarian')}
  <form class="filters" action="/cari/" method="get" role="search">
    <label class="grow">Kata kunci<input type="search" name="q" data-search-page-input placeholder="Cari anime…"></label>
    <button class="btn btn-red" type="submit">Cari</button>
  </form>
  <p class="result-count" data-search-page-count role="status"></p>
  <div class="pgrid" data-search-page-results></div>
  <div class="empty-state" data-search-page-empty hidden><p>Tidak ditemukan. Coba judul romaji, Inggris, atau Indonesia-nya.</p></div>`;
  add('/cari/', layout({ title: 'Pencarian', path: '/cari/', body }));
}

// Halaman teks.
const textPages = {
  '/tentang/': ['Tentang', `<p>${esc(site.name)} adalah katalog anime subtitle Indonesia. Setiap episode diputar melalui embed resmi YouTube dari kanal <strong>Muse Indonesia</strong> dan <strong>Ani-One Indonesia</strong> — situs ini tidak menyimpan, mengunggah ulang, atau menyediakan unduhan berkas video apa pun.</p><p>Poster, judul default, dan skor diambil dari MyAnimeList. Judul Indonesia/Inggris tetap disimpan sebagai alias agar mudah dicari.</p><p>${esc(site.disclaimer)}</p><p>Kontak: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>`],
  '/dmca/': ['DMCA', `<p>Situs ini hanya menampilkan katalog dan embed pemutar resmi YouTube. Seluruh video berada di server YouTube dan dikendalikan penuh oleh pemilik kanal/lisensinya, termasuk pembatasan wilayah dan penayangan iklan.</p><p>Apabila Anda pemilik hak cipta dan menemukan tautan/embed yang menurut Anda melanggar, hubungi <a href="mailto:${esc(site.email)}">${esc(site.email)}</a> dengan menyertakan judul, URL halaman di situs ini, dan bukti kepemilikan. Tautan terkait akan ditinjau dan dihapus secepatnya bila terbukti melanggar.</p>`],
  '/privacy/': ['Privacy Policy', `<p>Situs ini statis: tidak ada akun, tidak ada formulir yang menyimpan data pribadi, dan tidak ada pelacak pihak ketiga yang dipasang oleh kami.</p><p>Saat memutar episode, pemutar YouTube (youtube-nocookie.com) dapat menetapkan cookie sesuai kebijakan Google/YouTube. Poster dimuat dari CDN MyAnimeList dan font dari Google Fonts; permintaan tersebut tunduk pada kebijakan penyedia masing-masing.</p><p>Pertanyaan: <a href="mailto:${esc(site.email)}">${esc(site.email)}</a></p>`],
  '/terms/': ['Terms of Service', `<p>Dengan menggunakan situs ini Anda setuju untuk: menonton hanya melalui pemutar resmi yang disediakan; tidak menyalin/mendistribusikan ulang konten berhak cipta milik pihak lain; dan memahami ketersediaan episode dapat berubah sewaktu-waktu mengikuti kebijakan kanal resmi Muse Indonesia / Ani-One Indonesia.</p><p>${esc(site.disclaimer)}</p>`],
};
for (const [path, [heading, html]] of Object.entries(textPages)) {
  add(path, layout({ title: heading, path, body: pageHead(heading) + `<div class="prose">${html}</div>` }));
}

add('/404.html', layout({
  title: 'Halaman Tidak Ditemukan', path: '/404.html', sidebar: false,
  body: `<div class="empty-state big"><h1>404</h1><p>Halaman yang kamu cari tidak ada atau sudah dipindah.</p><a class="btn btn-red" href="/">Kembali ke Beranda</a></div>`,
}));

// ---------- Tulis output ----------
rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const [path, html] of pages) {
  const file = path.endsWith('.html') ? join(dist, path) : join(dist, path, 'index.html');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}
copyFileSync(join(root, 'src/styles.css'), join(dist, 'styles.css'));
copyFileSync(join(root, 'src/app.js'), join(dist, 'app.js'));
copyFileSync(join(root, 'src/favicon.svg'), join(dist, 'favicon.svg'));

const searchIndex = anime.map((a) => ({
  title: a.title, aliases: aliases(a), url: detailUrl(a), poster: a.posterUrl,
  year: a.year, type: a.type, status: a.status, rating: a.rating, channel: a.channel,
  genres: a.genres, season: seasonLabel(a), studio: a.studio,
}));
writeFileSync(join(dist, 'search-index.json'), JSON.stringify(searchIndex));

const urls = [...pages.keys()].filter((p) => !p.endsWith('404.html'));
writeFileSync(join(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${site.baseUrl}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${site.baseUrl}/sitemap.xml\n`);

console.log(`Build selesai: ${pages.size} halaman HTML (${anime.length} anime, ${ongoing.length} ongoing, ${completed.length} completed, ${movies.length} movie, ${genres.length} genre) -> dist/`);
