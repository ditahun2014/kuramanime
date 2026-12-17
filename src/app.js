// kuramanime — interaksi sisi klien: overlay live search, hero carousel,
// filter katalog + mode teks, jadwal per hari, panel episode, back-to-top.
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Duplikat kecil helper icon() dari build.mjs untuk render dinamis
  // (SVG inline orisinal, stroke konsisten; bintang filled, ukuran via CSS).
  const ICON_PATHS = {
    star: '<path fill="currentColor" stroke="none" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.9l-5.4 2.8 1.1-6.1L3.2 9.4l6.1-.8z"/>',
  };
  const icon = (name) => `<svg class="icon icon-${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name]}</svg>`;

  // Menu mobile
  const toggle = $('.nav-toggle');
  const nav = $('#main-nav');
  if (toggle && nav) toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // Back to top
  $('[data-to-top]')?.addEventListener('click', () =>
    window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }));

  // Panel daftar episode (detail)
  const epBtn = $('[data-toggle-episodes]');
  const epPanel = $('#episode-panel');
  if (epBtn && epPanel) epBtn.addEventListener('click', () => {
    const show = epPanel.hidden;
    epPanel.hidden = !show;
    epBtn.setAttribute('aria-expanded', String(show));
  });

  // Indeks pencarian (dimuat sekali, dipakai overlay + halaman cari)
  let indexPromise = null;
  const loadIndex = () => (indexPromise ??= fetch('/search-index.json').then((r) => r.json()).catch(() => []));
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Ranking pencarian, prioritas judul yang tampil: judul yang DIAWALI query
  // paling atas, lalu kata di tengah judul yang diawali query, judul yang
  // mengandung query, baru alias (Inggris/Indonesia) yang diawali/mengandung
  // query. Di dalam satu tingkat urut abjad judul biar bisa ditebak.
  const searchRank = (item, q) => {
    const title = norm(item.title);
    const aliases = (item.aliases || []).map(norm);
    if (title.startsWith(q)) return 0;
    if (title.split(/[^a-z0-9]+/).some((w) => w.startsWith(q))) return 1;
    if (title.includes(q)) return 2;
    if (aliases.some((a) => a.startsWith(q))) return 3;
    if (aliases.some((a) => a.includes(q))) return 4;
    const words = q.split(/\s+/);
    if (words.length > 1 && words.every((w) => title.includes(w))) return 2;
    if (words.length > 1 && words.every((w) => aliases.join(' ').includes(w))) return 4;
    return -1;
  };
  const searchItems = (items, rawQuery) => {
    const q = norm(rawQuery).trim();
    if (!q) return items;
    return items
      .map((item) => ({ item, rank: searchRank(item, q) }))
      .filter((x) => x.rank >= 0)
      .sort((a, b) => a.rank - b.rank || a.item.title.localeCompare(b.item.title))
      .map((x) => x.item);
  };

  // Overlay pencarian full-screen + live search
  const overlay = $('[data-search-overlay]');
  const overlayInput = $('[data-live-search]');
  const overlayResults = $('[data-search-results]');
  let lastFocus = null;
  function openSearch() {
    if (!overlay) return;
    lastFocus = document.activeElement;
    overlay.hidden = false;
    document.body.style.overflow = 'hidden';
    overlayInput?.focus();
    loadIndex();
  }
  function closeSearch() {
    if (!overlay) return;
    overlay.hidden = true;
    document.body.style.overflow = '';
    lastFocus?.focus?.();
  }
  $('[data-open-search]')?.addEventListener('click', openSearch);
  $('[data-close-search]')?.addEventListener('click', closeSearch);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && overlay && !overlay.hidden) closeSearch();
    if (e.key === '/' && overlay?.hidden && !/input|textarea|select/i.test(document.activeElement?.tagName || '')) {
      e.preventDefault(); openSearch();
    }
  });
  overlay?.addEventListener('click', (e) => { if (e.target === overlay) closeSearch(); });

  let debounce;
  overlayInput?.addEventListener('input', () => {
    clearTimeout(debounce);
    debounce = setTimeout(async () => {
      const q = overlayInput.value.trim();
      if (!q) { overlayResults.innerHTML = ''; return; }
      const items = searchItems(await loadIndex(), q).slice(0, 8);
      overlayResults.innerHTML = items.length
        ? items.map((i) => `<a class="search-hit" href="${i.url}"><img src="${i.poster}" alt="" loading="lazy" width="45" height="63"><span><strong title="${escHtml(i.title)}">${escHtml(i.title)}</strong><small>${i.year} · ${i.type} · ${icon('star')} ${i.rating?.toFixed(2) ?? '?'} · ${i.channel}</small></span></a>`).join('')
        : '<p class="search-empty">Tidak ditemukan. Coba judul romaji, Inggris, atau Indonesia-nya.</p>';
    }, 140);
  });

  // Hero carousel
  const hero = $('[data-hero]');
  if (hero) {
    const slides = $$('[data-hero-slide]', hero);
    const dots = $$('[data-hero-dot]', hero);
    let cur = 0; let timer = null;
    const show = (n) => {
      cur = (n + slides.length) % slides.length;
      slides.forEach((s, i) => { s.hidden = i !== cur; s.classList.toggle('is-active', i === cur); });
      dots.forEach((d, i) => d.classList.toggle('is-active', i === cur));
    };
    const restart = () => { if (!reduced && slides.length > 1) { clearInterval(timer); timer = setInterval(() => show(cur + 1), 6000); } };
    $('[data-hero-prev]', hero)?.addEventListener('click', () => { show(cur - 1); restart(); });
    $('[data-hero-next]', hero)?.addEventListener('click', () => { show(cur + 1); restart(); });
    dots.forEach((d) => d.addEventListener('click', () => { show(Number(d.dataset.heroDot)); restart(); }));
    hero.addEventListener('mouseenter', () => clearInterval(timer));
    hero.addEventListener('mouseleave', restart);
    restart();
  }

  // Katalog: filter + tampilan (urutan / mode teks), membaca query string properti.
  const grid = $('[data-catalog-grid]');
  if (grid) {
    const cards = $$('[data-card]', grid);
    const textList = $('[data-text-list]');
    const textItems = textList ? $$('[data-text-item]', textList) : [];
    const count = $('[data-result-count]');
    const noRes = $('[data-no-results]');
    const view = $('[data-view-select]');
    const fields = {
      q: $('[data-filter-q]'), genre: $('[data-filter-genre]'), status: $('[data-filter-status]'),
      type: $('[data-filter-type]'), season: $('[data-filter-season]'), studio: $('[data-filter-studio]'),
    };
    const params = new URLSearchParams(location.search);
    for (const [key, el] of Object.entries(fields)) {
      if (el && params.get(key)) el.value = params.get(key);
    }
    if (view && params.get('view')) view.value = params.get('view');

    const sorters = {
      az: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
      za: (a, b) => b.dataset.name.localeCompare(a.dataset.name),
      oldest: (a, b) => Number(a.dataset.year) - Number(b.dataset.year),
      newest: (a, b) => (b.dataset.date || '').localeCompare(a.dataset.date || '') || Number(b.dataset.year) - Number(a.dataset.year),
      top: (a, b) => Number(b.dataset.rating) - Number(a.dataset.rating),
      text: (a, b) => a.dataset.name.localeCompare(b.dataset.name),
    };
    function apply() {
      const q = norm(fields.q?.value.trim());
      const pass = (el) =>
        (!q || norm(el.dataset.title).includes(q)) &&
        (!fields.genre?.value || el.dataset.genres.split('|').includes(fields.genre.value)) &&
        (!fields.status?.value || el.dataset.status === fields.status.value) &&
        (!fields.type?.value || el.dataset.type === fields.type.value) &&
        (!fields.season?.value || el.dataset.season === fields.season.value) &&
        (!fields.studio?.value || el.dataset.studio === fields.studio.value);
      const mode = view?.value || 'az';
      const sorted = [...cards].sort(sorters[mode] || sorters.az);
      sorted.forEach((c) => grid.appendChild(c));
      let visible = 0;
      cards.forEach((c) => { const show = pass(c); c.hidden = !show; if (show) visible++; });
      if (textList) {
        [...textItems].sort((a, b) => a.dataset.name.localeCompare(b.dataset.name))
          .forEach((li) => textList.appendChild(li));
        textItems.forEach((li) => { li.hidden = !pass(li); });
        textList.hidden = mode !== 'text';
      }
      grid.hidden = mode === 'text';
      if (count) count.textContent = `${visible} judul ditemukan`;
      if (noRes) noRes.hidden = visible !== 0;
    }
    Object.values(fields).forEach((el) => el?.addEventListener('input', apply));
    view?.addEventListener('change', apply);
    apply();
  }

  // Jadwal: pemilih hari, default hari ini.
  const dayBtns = $$('[data-day-btn]');
  if (dayBtns.length) {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const select = (day) => {
      dayBtns.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.dayBtn === day)));
      $$('[data-day-panel]').forEach((p) => { p.hidden = p.dataset.dayPanel !== day; });
    };
    dayBtns.forEach((b) => b.addEventListener('click', () => select(b.dataset.dayBtn)));
    const wanted = new URLSearchParams(location.search).get('hari');
    select(days.includes(wanted) ? wanted : days[new Date().getDay()]);
  }

  // Halaman hasil pencarian.
  const searchGrid = $('[data-search-page-results]');
  if (searchGrid) {
    const q = new URLSearchParams(location.search).get('q') || '';
    const input = $('[data-search-page-input]');
    if (input) input.value = q;
    loadIndex().then((items) => {
      const found = q ? searchItems(items, q) : items;
      $('[data-search-page-count]').textContent = q
        ? `${found.length} hasil untuk “${q}”` : `${found.length} judul di katalog`;
      $('[data-search-page-empty]').hidden = found.length !== 0;
      searchGrid.innerHTML = found.map((i) => `<article class="pcard">
        <a class="pcard-media" href="${i.url}"><img src="${i.poster}" alt="Poster ${escHtml(i.title)}" loading="lazy" width="300" height="420">
        <span class="pill pill-red pill-tl">${icon('star')} ${i.rating?.toFixed(2) ?? '?'}</span></a>
        <div class="pcard-pills"><span>${i.type}</span><span>${(i.channel || '').replace(' Indonesia', '')}</span><span>${i.status === 'Completed' ? 'Selesai' : 'Ongoing'}</span></div>
        <h3 class="pcard-title"><a href="${i.url}" title="${escHtml(i.title)}">${escHtml(i.title)}</a></h3></article>`).join('');
    });
  }
})();
