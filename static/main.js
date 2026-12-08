// NO/ONES/WATCHING v3: canvas, filters, view switch, lightbox, index, routing.
// Everything reads the catalogue that build.mjs embeds in #data.
(() => {
  'use strict';
  const DATA = JSON.parse(document.getElementById('data').textContent);
  const { assets, projects, filters, order } = DATA;
  const projectById = Object.fromEntries(projects.map((p) => [p.id, p]));
  const projectBySlug = Object.fromEntries(projects.map((p) => [p.slug, p]));
  const assetBySlug = Object.fromEntries(Object.values(assets).map((a) => [a.slug, a]));
  const filterById = Object.fromEntries(filters.map((f) => [f.id, f]));

  // Open question from the brief: when a filtered set is small, keep tiling it
  // infinitely (true) or show a finite, centred canvas (false).
  const REPEAT_SMALL_SETS = true;
  // How much the canvas zooms in around a tile while it opens into the lightbox.
  const ZOOM = 1.5, ZOOM_PHONE = 1.35;

  const body = document.body;
  const $ = (id) => document.getElementById(id);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Diagnostics for devices I cannot run: ?noblur drops the blur behind the lightbox,
  // ?diag shows the longest frame of each open/close zoom. Both stick for the tab.
  const flags = new URLSearchParams(location.search);
  const BENCH = flags.has('bench');                      // read now: push() rewrites the URL on init
  // ?novideo: tiles never create clips. ?noglass: no backdrop blurs or blend modes. ?nohover: no
  // tile hover lift/shadow. Each sticks for the tab; ?flag=0 clears it. Safari A/B.
  // ?squarevideo: video tiles lose their rounded corners (WebKit masks video layers to clip them)
  for (const f of ['noblur', 'diag', 'novideo', 'noglass', 'nohover', 'squarevideo']) { if (flags.has(f)) { if (flags.get(f) === '0') sessionStorage.removeItem(f); else sessionStorage.setItem(f, '1'); } if (sessionStorage.getItem(f)) document.body.dataset[f] = ''; }
  const diag = (msg) => { if (!('diag' in document.body.dataset)) return; let d = document.getElementById('diag'); if (!d) { d = document.createElement('div'); d.id = 'diag'; document.body.appendChild(d); } d.textContent = msg; };
  const phone = matchMedia('(max-width: 809px)');
  const hoverable = matchMedia('(hover: hover)').matches;
  const isPhone = () => phone.matches;
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const mod = (n, m) => ((n % m) + m) % m;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

  // ---- state + routing --------------------------------------------------------
  const state = { view: body.dataset.view || 'grid', filter: 'all', open: null };
  const VIEW_PATH = { grid: '/', list: '/list', info: '/info' };

  function parseUrl(pathname = location.pathname, search = location.search) {
    const path = pathname.replace(/\/+$/, '') || '/';
    const q = new URLSearchParams(search);
    const f = q.get('f');
    const out = { view: 'grid', filter: filterById[f] ? f : 'all', open: null };
    if (path === '/list' || path === '/index') out.view = 'list'; // Vercel serves index.html for /index, so the view is picked up here
    else if (path === '/info') out.view = 'info';
    else if (path.startsWith('/work/')) {
      const [slug, n] = path.slice(6).split('/');
      const p = projectBySlug[slug];
      if (p) out.open = { id: p.assets[clamp((parseInt(n, 10) || 1) - 1, 0, p.assets.length - 1)], project: p.id };
      else if (assetBySlug[slug]) out.open = { id: assetBySlug[slug].id, project: null };
    }
    return out;
  }
  function urlFor(s) {
    const q = s.filter !== 'all' ? `?f=${s.filter}` : '';
    if (s.open) {
      const a = assets[s.open.id];
      return a.url + q;
    }
    return VIEW_PATH[s.view] + q;
  }
  function push(replace = false) {
    const url = urlFor(state);
    const snap = { view: state.view, filter: state.filter, open: state.open };
    if (replace) history.replaceState(snap, '', url); else history.pushState(snap, '', url);
    if (typeof gtag === 'function' && !replace) gtag('event', 'page_view', { page_path: url, page_title: document.title });
  }

  // ---- Lenis (Index and Info scroll) ------------------------------------------
  const lenis = window.Lenis && !reduced ? new Lenis({ duration: 1, autoRaf: true }) : null;
  const scrollTop = (immediate = true) => { if (lenis) lenis.scrollTo(0, { immediate }); else window.scrollTo(0, 0); };

  // ---- view switch ------------------------------------------------------------
  const seg = document.querySelector('.views .seg');
  const placePill = (segEl, animate = true) => {
    const pill = segEl.querySelector('.seg__pill');
    const a = segEl.querySelector('.seg__item.is-active');
    if (!pill || !a) return;
    const r = a.getBoundingClientRect(), d = segEl.getBoundingClientRect();
    if (!animate) pill.style.transition = 'none';
    pill.style.width = `${r.width}px`;
    pill.style.transform = `translateX(${r.left - d.left - segEl.clientLeft}px)`;
    if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
  };
  const readySeg = (segEl) => {
    placePill(segEl, false);
    segEl.classList.add('is-ready');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placePill(segEl, false));
  };

  // ---- view crossfade ----------------------------------------------------------
  const sections = { grid: $('grid'), list: $('list'), info: $('info') };
  let viewToken = 0;

  function setView(view, { push: doPush = true, scroll = true, animate = true } = {}) {
    const prev = state.view;
    const changed = prev !== view;
    state.view = view;
    if (view !== 'grid' && openSheet === 'filter') closeSheet(true);   // the dock leaves with the grid
    document.querySelectorAll('[data-view-link]').forEach((el) => {
      const on = el.dataset.viewLink === view;
      if (el.classList.contains('seg__item') || el.classList.contains('sheet__row')) {
        el.classList.toggle('is-active', on);
        if (on) el.setAttribute('aria-current', 'page'); else el.removeAttribute('aria-current');
        const li = el.closest('li'); if (li) li.setAttribute('aria-selected', String(on));
      }
    });
    if (seg) requestAnimationFrame(() => placePill(seg, changed));
    document.title = view === 'grid' ? 'NO/ONES/WATCHING' : `${view === 'list' ? 'Index' : 'Info'} · NO/ONES/WATCHING`;
    const token = ++viewToken;
    const swap = () => {
      if (token !== viewToken) return;
      Object.values(sections).forEach((s) => s.classList.remove('is-leaving', 'is-entering'));
      body.dataset.view = view;
      sections.list.hidden = view !== 'list';
      sections.info.hidden = view !== 'info';
      if (view === 'grid') { if (lenis) lenis.stop(); canvas.resume(); }
      else { if (lenis) lenis.start(); canvas.pause(); if (scroll && changed) scrollTop(); }
      if (view === 'list') listView.refresh(changed && animate && !reduced);
      if (changed && animate && !reduced) {
        const inc = sections[view];
        inc.classList.add('is-entering');
        inc.addEventListener('animationend', () => inc.classList.remove('is-entering'), { once: true });
      }
    };
    if (changed && animate && !reduced) {
      // outgoing view fades first, then the incoming one rises in
      sections[prev].classList.add('is-leaving');
      setTimeout(swap, 150);
    } else swap();
    if (doPush) push();
  }

  // ---- sheets (filter + view) -------------------------------------------------
  const dock = $('dock'), dockBtn = $('dock-btn'), filterSheet = $('filter-sheet');
  const views = $('views'), viewsBtn = $('views-btn'), viewSheet = $('view-sheet');
  const scrim = $('scrim');
  let openSheet = null;
  function showSheet(which) {
    closeSheet(true);
    const [wrap, btn, sheet] = which === 'filter' ? [dock, dockBtn, filterSheet] : [views, viewsBtn, viewSheet];
    openSheet = which;
    sheet.hidden = false;
    sheet.classList.remove('is-closing');
    sheet.classList.add('is-open');
    wrap.classList.add('is-open');
    btn.setAttribute('aria-expanded', 'true');
    scrim.classList.remove('is-closing');
    scrim.hidden = false;
    const active = sheet.querySelector('.sheet__row.is-active') || sheet.querySelector('.sheet__row');
    if (active) active.focus({ preventScroll: true });
  }
  function closeSheet(instant = false) {
    if (!openSheet) return;
    const [wrap, btn, sheet] = openSheet === 'filter' ? [dock, dockBtn, filterSheet] : [views, viewsBtn, viewSheet];
    openSheet = null;
    wrap.classList.remove('is-open');
    btn.setAttribute('aria-expanded', 'false');
    sheet.classList.remove('is-open');
    if (instant || reduced) { sheet.hidden = true; scrim.hidden = true; return; }
    sheet.classList.add('is-closing');
    scrim.classList.add('is-closing');
    setTimeout(() => {
      if (!sheet.classList.contains('is-open')) { sheet.hidden = true; sheet.classList.remove('is-closing'); }
      if (!openSheet) { scrim.hidden = true; scrim.classList.remove('is-closing'); }
    }, 220);
  }
  dockBtn.addEventListener('click', () => (openSheet === 'filter' ? closeSheet() : showSheet('filter')));
  viewsBtn.addEventListener('click', () => (openSheet === 'view' ? closeSheet() : showSheet('view')));
  scrim.addEventListener('click', () => closeSheet());
  document.addEventListener('pointerdown', (e) => {
    if (openSheet && !e.target.closest('.dock, .views')) closeSheet();
  }, true);

  // ---- filters ----------------------------------------------------------------
  function setFilter(id, { push: doPush = true, animate = true } = {}) {
    const f = filterById[id] || filters[0];
    const changed = state.filter !== f.id;
    state.filter = f.id;
    body.dataset.filter = f.id;
    const swapDock = () => {
      $('dock-name').textContent = f.name;
      $('dock-count').textContent = f.sub;
      if (f.thumb) $('dock-thumb').src = f.thumb;
    };
    if (changed && animate && !reduced) {
      const parts = dockBtn.querySelectorAll('.dock__thumb, .dock__text');
      const outs = [...parts].map((el) => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' }));
      setTimeout(() => { outs.forEach((a) => a.cancel()); swapDock(); parts.forEach((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' })); }, 120);
    } else swapDock();
    filterSheet.querySelectorAll('.sheet__row').forEach((row) => {
      const on = row.dataset.filter === f.id;
      row.classList.toggle('is-active', on);
      row.closest('li').setAttribute('aria-selected', String(on));
    });
    canvas.setItems(f.ids, animate && changed);
    listView.apply();
    if (doPush) push();
  }
  filterSheet.addEventListener('click', (e) => {
    const row = e.target.closest('[data-filter]');
    if (!row) return;
    setFilter(row.dataset.filter);
    closeSheet();
  });

  // ---- view links (segmented control, mobile sheet, logo) ----------------------
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-view-link]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    e.preventDefault();
    closeSheet();
    if (lb.isOpen()) lb.close({ push: false });
    if (cs.isOpen()) cs.close({ push: false });
    setView(a.dataset.viewLink);
  });

  // ---- canvas ------------------------------------------------------------------
  class Canvas {
    constructor(root, layer) {
      this.root = root; this.layer = layer;
      this.tiles = new Map();
      this.ids = [];
      this.tx = 0; this.ty = 0; this.vx = 0; this.vy = 0;
      this.paused = false; this.raf = 0; this.dirty = true; this.dragging = false;
      this.enterUntil = 0; this.gen = 0;
      this.metrics();
      this.bind();
      this.loop = this.loop.bind(this);
      this.raf = requestAnimationFrame(this.loop);
    }
    metrics() {
      const cs = getComputedStyle(document.documentElement);
      this.w = parseFloat(cs.getPropertyValue('--tw')); this.h = parseFloat(cs.getPropertyValue('--th')); this.g = parseFloat(cs.getPropertyValue('--tg'));
      this.cw = this.w + this.g;
      this.vw = this.root.clientWidth; this.vh = this.root.clientHeight;
    }
    // Block of C columns x R rows that repeats in both directions. C is even so the
    // half-row stagger lines up across repeats.
    // Masonry: fixed column width, every tile at its asset's natural aspect ratio, each
    // piece dropped into the shortest column. Each column then repeats vertically with its
    // own period, and the block of C columns repeats sideways (shifted so no two
    // neighbouring blocks line up), which keeps the canvas endless in both directions.
    heightOf(id) {
      const m = assets[id].media;
      const r = m.width && m.height ? m.width / m.height : 4 / 3;
      return Math.round(this.w / r); // never cropped: the tile is the asset's exact ratio
    }
    plan() {
      const n = this.ids.length;
      this.cols = []; this.C = 1; this.h = this.w * 0.7;
      if (!n) return;
      const hs = this.ids.map((id) => this.heightOf(id));
      const avg = hs.reduce((a, b) => a + b, 0) / n + this.g;
      this.finite = !REPEAT_SMALL_SETS && n < 24;
      // roughly square block of columns
      const C = Math.max(2, Math.round(Math.sqrt(n * avg / this.cw)));
      this.C = C;
      const cols = Array.from({ length: C }, () => ({ items: [], y: 0 }));
      this.ids.forEach((id, i) => {
        let c = cols[0];
        for (const x of cols) if (x.y < c.y) c = x;
        c.items.push({ id, h: hs[i], y0: c.y });
        c.y += hs[i] + this.g;
      });
      this.cols = cols.map((c) => ({ items: c.items, period: c.y }));
      this.h = hs[0];
    }
    // every tile instance of a column that overlaps [yMin, yMax]
    *instances(col, yMin, yMax) {
      const cb = mod(col, this.C), bx = Math.floor(col / this.C);
      if (this.finite && bx !== 0) return;
      const { items, period } = this.cols[cb];
      if (!items.length) return;
      const phase = this.finite ? 0 : bx * Math.round(period / 3);
      const k0 = this.finite ? 0 : Math.floor((yMin - phase) / period) - 1;
      const k1 = this.finite ? 0 : Math.floor((yMax - phase) / period);
      for (let k = k0; k <= k1; k++) for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const y = phase + k * period + it.y0;
        if (y + it.h > yMin && y < yMax) yield { key: `${col},${k},${i}`, id: it.id, x: col * this.cw, y, h: it.h };
      }
    }
    center() {
      // tile (0,0) sits in the middle of the viewport
      this.tx = (this.vw - this.w) / 2; this.ty = (this.vh - this.h) / 2; this.vx = this.vy = 0;
      this.dirty = true;
    }
    setItems(ids, animate) {
      const gen = ++this.gen;
      const apply = () => {
        if (gen !== this.gen) return;
        this.ids = ids; this.plan();
        for (const [k, el] of this.tiles) { this.stopVideo(el); el.remove(); }
        this.tiles.clear();
        this.center();
        this.enterUntil = performance.now() + 700;
        this.render(true);
      };
      if (animate && !reduced && this.tiles.size) {
        for (const el of this.tiles.values()) el.classList.add('is-out');
        setTimeout(apply, 230);
      } else apply();
    }
    bind() {
      const root = this.root;
      let down = null;
      root.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false, id: e.pointerId, samples: [], tile: e.target.closest('.tile') };
        this.vx = this.vy = 0;
        try { root.setPointerCapture(e.pointerId); } catch (_) {}   // ?bench drives this with a synthetic pointer
      });
      root.addEventListener('pointermove', (e) => {
        if (!down || e.pointerId !== down.id) return;
        down.moves = (down.moves || 0) + 1;
        const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
        if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) { down.moved = true; this.dragging = true; this._dragT0 = performance.now(); root.classList.add('is-dragging'); this.clearHover(); }
        if (!down.moved) return;
        down.lx = e.clientX; down.ly = e.clientY;
        this.tx += dx; this.ty += dy; this.dirty = true;
        const now = performance.now();
        down.samples.push({ dx, dy, t: now });
        down.samples = down.samples.filter((s) => now - s.t < 100);
      });
      const up = (e) => {
        if (!down || e.pointerId !== down.id) return;
        root.classList.remove('is-dragging');
        this.dragging = false; this.dirty = true;          // one more render: videos held back during the drag start now
        const d = down; down = null;
        d.end = { type: e.type, ms: Math.round(performance.now() - d.t), dist: Math.round(Math.hypot(e.clientX - d.x, e.clientY - d.y)), moves: d.moves || 0, pointer: e.pointerType };
        if (d.moved && 'diag' in document.body.dataset) setTimeout(() => {
          const t0 = this._dragT0, tUp = performance.now() - 1500;
          const frames = (this._hist || []).filter(([t]) => t >= t0), drag = frames.filter(([t]) => t <= tUp).map(([, x]) => x), glide = frames.filter(([t]) => t > tUp).map(([, x]) => x);
          const st = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return { n: a.length, avg: +(a.reduce((p, c) => p + c, 0) / a.length).toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(0), worst: +s[s.length - 1].toFixed(0), over50: a.filter((x) => x > 50).length }; };
          const r = { real: true, end: d.end, drag: st(drag), glide: st(glide), clips: this.layer.querySelectorAll('video').length, tiles: this.tiles.size, flags: Object.keys(document.body.dataset).join(',') };
          diag(`${d.end.type} after ${d.end.ms}ms, ${d.end.moves} moves, ${d.end.dist}px | worst frame ${r.drag && r.drag.worst}ms | clips ${r.clips}`);
          fetch('/__bench', { method: 'POST', body: JSON.stringify({ ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ...r }) }).catch(() => {});
        }, 1500);
        if (d.moved) {
          const now = performance.now();
          const recent = d.samples.filter((s) => now - s.t < 100);
          if (recent.length) {
            const dt = Math.max(16, now - recent[0].t);
            this.vx = recent.reduce((a, s) => a + s.dx, 0) / dt * 16;
            this.vy = recent.reduce((a, s) => a + s.dy, 0) / dt * 16;
          }
        } else if (d.tile && d.tile.isConnected) {
          // pointer capture makes the click event land on the canvas, so open from here
          openPiece(d.tile.dataset.id, { tile: d.tile });
        }
      };
      root.addEventListener('pointerup', up);
      root.addEventListener('pointercancel', up);
      root.addEventListener('click', (e) => {
        const tile = e.target.closest('.tile');
        if (!tile) return;
        e.preventDefault();
        if (e.detail === 0) openPiece(tile.dataset.id, { tile, keyboard: true }); // keyboard (Enter) on a focused tile
      });
      root.addEventListener('dragstart', (e) => e.preventDefault());
      root.addEventListener('wheel', (e) => {
        e.preventDefault();
        const k = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? this.vh : 1;
        this.tx -= e.deltaX * k; this.ty -= e.deltaY * k; this.vx = this.vy = 0; this.dirty = true;
      }, { passive: false });
      root.addEventListener('keydown', (e) => {
        const step = 160;
        if (e.key === 'ArrowLeft') this.tx += step; else if (e.key === 'ArrowRight') this.tx -= step;
        else if (e.key === 'ArrowUp') this.ty += step; else if (e.key === 'ArrowDown') this.ty -= step; else return;
        if (e.target !== root) return; // let focused tiles keep their keys
        e.preventDefault(); this.dirty = true;
      });
      if (hoverable) {
        root.addEventListener('pointerover', (e) => {
          if (down) return;
          const tile = e.target.closest('.tile');
          if (tile && tile !== this.hover) this.setHover(tile);
        });
        root.addEventListener('pointerout', (e) => {
          const tile = e.target.closest('.tile');
          if (tile && tile === this.hover && !tile.contains(e.relatedTarget)) this.clearHover();
        });
      }
      root.addEventListener('focusin', (e) => { const t = e.target.closest('.tile'); if (t) this.setHover(t); });
      root.addEventListener('focusout', (e) => { const t = e.target.closest('.tile'); if (t && t === this.hover) this.clearHover(); });
      addEventListener('resize', () => {
        const wasPhone = this.w === 168;
        this.metrics();
        if (wasPhone !== isPhone()) { this.setItems(this.ids, false); return; }
        this.dirty = true;
      });
      document.addEventListener('visibilitychange', () => { if (document.hidden) this.pauseVideos(); else this.dirty = true; });
    }
    setHover(tile) {
      this.clearHover();
      this.hover = tile; tile.classList.add('is-hover'); this.root.classList.add('has-hover');
      if (!tile.querySelector('.tile__label')) {
        const a = assets[tile.dataset.id];
        const p = a.inProject ? projectById[a.projectId] : null;
        const label = document.createElement('span');
        label.className = 'tile__label';
        const isCover = state.filter === 'projects';
        label.innerHTML = `<span>${esc(isCover && p ? p.title : a.title)}</span>${p ? `<span class="tile__chip">Project · ${p.assets.length}</span>` : ''}`;
        tile.appendChild(label);
      }
    }
    clearHover() {
      if (!this.hover) return;
      this.hover.classList.remove('is-hover'); this.hover = null; this.root.classList.remove('has-hover');
    }
    // the tile the lightbox opened from stays hidden under the box until the close has landed
    hideTile(id) { this.hiddenId = id; for (const el of this.tiles.values()) el.classList.toggle('is-opened', el.dataset.id === id); }
    showTiles() { this.hiddenId = null; for (const el of this.tiles.values()) el.classList.remove('is-opened'); }
    makeTile(id, x, y, h) {
      const a = assets[id];
      const el = document.createElement('a');
      el.className = 'tile';
      if (id === this.hiddenId) el.classList.add('is-opened');
      el.href = a.url;
      el.dataset.id = id;
      el.setAttribute('aria-label', a.inProject ? `${a.title}, ${projectById[a.projectId].title}` : a.title);
      if (a.media.bg) el.style.background = a.media.bg;
      const m = a.media;
      if (m.type === 'placeholder') {
        el.innerHTML = `<span class="tile__ph">${esc(m.label || a.title)}</span>`;
      } else if (m.type === 'video') {
        el.innerHTML = `<img src="${m.thumb}" alt="" loading="lazy" decoding="async">`;
        el.dataset.video = m.tile || m.src;           // the 640px proxy; the lightbox plays the master
      } else {
        el.innerHTML = `<img src="${m.thumb}" alt="${esc(a.title)}" loading="lazy" decoding="async">`;
      }
      el.style.left = `${x}px`; el.style.top = `${y}px`; el.style.height = `${h}px`;
      return el;
    }
    // Videos only exist in the DOM while their tile is on screen.
    startVideo(el) {
      if (!el.dataset.video || el.querySelector('video')) return;
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.setAttribute('muted', '');
      v.src = el.dataset.video; v.poster = el.querySelector('img')?.src || '';
      el.appendChild(v);
      const p = v.play(); if (p && p.catch) p.catch(() => {});
    }
    stopVideo(el) { const v = el.querySelector('video'); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }
    pauseVideos() { for (const el of this.tiles.values()) { const v = el.querySelector('video'); if (v) v.pause(); } }
    render(entering = false) {
      if (!this.ids.length) { this.layer.style.transform = `translate3d(${this.tx}px,${this.ty}px,0)`; return; }
      const margin = this.cw;
      const c0 = Math.floor((-this.tx - margin) / this.cw), c1 = Math.ceil((-this.tx + this.vw + margin) / this.cw);
      const yMin = -this.ty - margin, yMax = -this.ty + this.vh + margin;
      const keep = new Set();
      const now = performance.now();
      const enter = entering || now < this.enterUntil;
      const cx = this.vw / 2 - this.tx, cy = this.vh / 2 - this.ty;
      const maxD = Math.hypot(this.vw, this.vh) / 2;
      const frag = document.createDocumentFragment();
      for (let col = c0; col <= c1; col++) for (const inst of this.instances(col, yMin, yMax)) {
        keep.add(inst.key);
        if (this.tiles.has(inst.key)) continue;
        const el = this.makeTile(inst.id, inst.x, inst.y, inst.h);
        el.dataset.key = inst.key;
        if (enter && !reduced) {
          const d = Math.hypot(inst.x + this.w / 2 - cx, inst.y + inst.h / 2 - cy);
          el.style.setProperty('--d', `${(clamp(d / maxD, 0, 1.2) * 0.25).toFixed(3)}s`);
          el.classList.add('is-in');
          el.addEventListener('animationend', () => { el.classList.remove('is-in'); el.style.removeProperty('--d'); }, { once: true });
        }
        this.tiles.set(inst.key, el);
        frag.appendChild(el);
      }
      if (frag.childNodes.length) this.layer.appendChild(frag);
      for (const [key, el] of this.tiles) if (!keep.has(key)) { if (el === this.hover) this.clearHover(); this.stopVideo(el); el.remove(); this.tiles.delete(key); }
      this.layer.style.transform = `translate3d(${this.tx}px,${this.ty}px,0)`;
      // play videos that are actually in view. New clips are only created once the drag has
      // settled (pointer up and the glide nearly over): spinning up a decoder mid-gesture is
      // what stalls Safari. Clips already playing carry on through the drag.
      const settled = !this.dragging && Math.hypot(this.vx, this.vy) < 1;
      let budget = 1;                                       // at most one new clip per frame: no burst stall on release
      for (const el of this.tiles.values()) {
        if (!el.dataset.video || 'novideo' in document.body.dataset) continue;
        const x = parseFloat(el.style.left) + this.tx, y = parseFloat(el.style.top) + this.ty, h = parseFloat(el.style.height);
        const inView = x + this.w > 0 && x < this.vw && y + h > 0 && y < this.vh;
        if (inView && !this.paused && !document.hidden) { if (settled && !el.querySelector('video')) { if (budget > 0) { budget--; this.startVideo(el); } else this.dirty = true; } } else { const v = el.querySelector('video'); if (v) v.pause(); if (!inView) this.stopVideo(el); }
      }
    }
    loop() {
      this.raf = requestAnimationFrame(this.loop);
      if (this.paused) return;
      if ('diag' in document.body.dataset) {
        const now = performance.now(), dt = now - (this._last || now); this._last = now;
        this._worst = Math.max(this._worst || 0, dt); this._sum = (this._sum || 0) + dt; this._n = (this._n || 0) + 1;
        (this._hist || (this._hist = [])).push([now, dt]); if (this._hist.length > 600) this._hist.splice(0, this._hist.length - 600);
        if (now - (this._rep || 0) > 500) { this._rep = now; diag(`frame avg ${(this._sum / this._n).toFixed(1)}ms, worst ${Math.round(this._worst)}ms, clips ${this.layer.querySelectorAll('video').length}, tiles ${this.tiles.size}`); this._worst = 0; this._sum = 0; this._n = 0; }
      }
      if (Math.abs(this.vx) > .05 || Math.abs(this.vy) > .05) {
        this.tx += this.vx; this.ty += this.vy;
        this.vx *= .94; this.vy *= .94;
        this.dirty = true;
      } else { this.vx = this.vy = 0; }
      if (this.finite) {
        // keep a finite canvas on screen
        const W = this.C * this.cw - this.g, H = Math.max(...this.cols.map((c) => c.period)) - this.g;
        this.tx = clamp(this.tx, Math.min(this.vw - W - 24, (this.vw - W) / 2), Math.max(24, (this.vw - W) / 2));
        this.ty = clamp(this.ty, Math.min(this.vh - H - 24, (this.vh - H) / 2), Math.max(24, (this.vh - H) / 2));
      }
      if (this.dirty) { this.dirty = false; this.render(); }
    }
    pause() { this.paused = true; this.pauseVideos(); }
    resume() { if (!this.paused) return; this.paused = false; this.metrics(); this.dirty = true; }
    // The canvas zooms in around the tile that opens (like the reference moodboard app):
    // neighbours fly outward, faster the farther they are, and settle back on close.
    // The lightbox drives the scale per frame so the asset and its tile stay glued.
    setZoom(ox, oy, z) {
      this.zoom = z > 1 ? { ox, oy, s: z } : null;
      this.root.style.transformOrigin = `${ox}px ${oy}px`;
      this.root.style.transform = z > 1 ? `scale(${z})` : '';
    }
    release() { this.zoom = null; this.root.style.transform = ''; this.root.style.transformOrigin = ''; }
    // a tile's rect as it will be once the zoom is released (FLIP target on close)
    restRect(el) {
      const r = el.getBoundingClientRect();
      if (!this.zoom) return r;
      const { ox, oy, s } = this.zoom;
      return { left: ox + (r.left - ox) / s, top: oy + (r.top - oy) / s, width: r.width / s, height: r.height / s };
    }
    tileFor(id, { visible = false } = {}) {
      // the tile closest to the centre for this asset (for FLIP); visible: its centre must be on screen
      let best = null, bd = Infinity;
      for (const el of this.tiles.values()) {
        if (el.dataset.id !== id) continue;
        const r = el.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        if (visible && (cx < 0 || cy < 0 || cx > this.vw || cy > this.vh)) continue;
        const d = Math.hypot(cx - this.vw / 2, cy - this.vh / 2);
        if (d < bd) { bd = d; best = el; }
      }
      return best;
    }
  }
  const canvas = new Canvas($('canvas'), $('layer'));


  // ---- index (list) view --------------------------------------------------------
  const listView = (() => {
    const table = $('table');
    const rows = [...table.querySelectorAll('.row')];
    const sortSeg = document.querySelector('.seg--sort');
    const preview = $('preview'), previewImg = preview.querySelector('img');
    let sort = 'newest';
    rows.forEach((r) => { r.querySelector('.row__client').dataset.disc = r.querySelector('.row__disc').textContent; });
    // The Index always lists everything: the filter is the grid's, and its dock is not shown here.
    const visible = () => rows.slice();
    const cmp = {
      newest: (a, b) => b.dataset.year - a.dataset.year || (a.dataset.kind === 'project' ? -1 : 1) - (b.dataset.kind === 'project' ? -1 : 1) || a.dataset.title.localeCompare(b.dataset.title),
      az: (a, b) => a.dataset.title.localeCompare(b.dataset.title),
      discipline: (a, b) => a.dataset.disc.localeCompare(b.dataset.disc) || b.dataset.year - a.dataset.year,
    };
    let applyToken = 0;
    // enter: the view is just appearing, so the rows rise in straight away (no fade-out first,
    // which would show the full table for a few frames before the entrance)
    const apply = (animate = true, enter = false) => {
      const vis = visible();
      const set = new Set(vis);
      const reorder = () => {
        rows.forEach((r) => r.classList.toggle('is-hidden', !set.has(r)));
        vis.sort(cmp[sort]).forEach((r) => table.appendChild(r));
      };
      const token = ++applyToken;
      const riseIn = () => {
        const vh = innerHeight;
        vis.forEach((r, i) => {
          if (r.getBoundingClientRect().top > vh) return;
          r.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 280, delay: Math.min(i, 14) * 18, easing: 'ease-out', fill: 'backwards' });
        });
      };
      if (enter && !reduced) { table.getAnimations().forEach((x) => x.cancel()); reorder(); riseIn(); }
      else if (animate && !reduced && !sections.list.hidden) {
        // quick fade out, reorder, then the rows that are on screen fade back in top to bottom
        const out = table.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, fill: 'forwards' });
        out.onfinish = () => {
          out.cancel();
          if (token !== applyToken) return;
          reorder(); riseIn();
        };
      } else reorder();
      const f = filterById.all;
      const nProjects = vis.filter((r) => r.dataset.kind === 'project').length;
      $('list-sub').textContent = `${f.count} ${f.count === 1 ? 'piece' : 'pieces'} · ${nProjects} ${nProjects === 1 ? 'project' : 'projects'}`;
    };
    sortSeg.addEventListener('click', (e) => {
      const b = e.target.closest('[data-sort]');
      if (!b || b.dataset.sort === sort) return;
      sort = b.dataset.sort;
      sortSeg.querySelectorAll('[data-sort]').forEach((x) => { const on = x === b; x.classList.toggle('is-active', on); x.setAttribute('aria-checked', String(on)); });
      placePill(sortSeg);
      apply();
    });
    table.addEventListener('click', (e) => {
      const row = e.target.closest('.row');
      if (!row || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      preview.classList.remove('is-on');
      const keyboard = e.detail === 0;
      if (row.dataset.kind === 'project') { const p = projectById[row.dataset.id]; openPiece(p.cover, { project: p.id, keyboard, top: true }); }
      else openPiece(row.dataset.id, { project: null, keyboard });
    });
    if (hoverable) {
      // The preview card follows the pointer, keeps the piece's own aspect ratio (within
      // 320 by 240) and leans with the pointer's horizontal motion, settling back when still.
      let raf = 0, px = 0, py = 0, lx = 0, lean = 0, target = 0, settleRaf = 0;
      const BASE = -4, MAXW = 320, MAXH = 240;
      const apply = () => { preview.style.setProperty('--pt', `translate(${px + 24}px, ${py - preview.offsetHeight / 2}px)`); preview.style.setProperty('--rot', `${(BASE + lean).toFixed(2)}deg`); };
      const settle = () => {
        settleRaf = 0;
        target *= .8; lean += (target - lean) * .18;
        if (Math.abs(lean) < .05 && Math.abs(target) < .05) { lean = target = 0; apply(); return; }
        apply(); settleRaf = requestAnimationFrame(settle);
      };
      const move = () => { raf = 0; lean += (target - lean) * .35; apply(); if (!settleRaf) settleRaf = requestAnimationFrame(settle); };
      table.addEventListener('pointermove', (e) => {
        const dx = e.clientX - lx; lx = e.clientX; px = e.clientX; py = e.clientY;
        target = clamp(target * .5 + dx * .6, -14, 14);                  // lean with the motion, up to 14deg
        if (!raf) raf = requestAnimationFrame(move);
      });
      table.addEventListener('pointerover', (e) => {
        const row = e.target.closest('.row');
        if (!row || !row.dataset.thumb) { preview.classList.remove('is-on'); return; }
        const r = Number(row.dataset.ratio) || 1.5;
        let w = MAXW, h = w / r; if (h > MAXH) { h = MAXH; w = h * r; }
        preview.style.width = `${Math.round(w)}px`; preview.style.height = `${Math.round(h)}px`;
        if (previewImg.src !== location.origin + row.dataset.thumb) previewImg.src = row.dataset.thumb;
        preview.classList.add('is-on'); apply();
      });
      table.addEventListener('pointerleave', () => preview.classList.remove('is-on'));
    }
    let ready = false;
    return { apply, refresh(enter = false) { apply(!enter, enter); if (!ready) { ready = true; readySeg(sortSeg); } else placePill(sortSeg, false); } };
  })();

  $('back-to-top').addEventListener('click', (e) => { e.preventDefault(); scrollTop(false); });

  // ---- lightbox ----------------------------------------------------------------
  const lb = (() => {
    const el = $('lb'), stage = $('lb-stage'), assetEl = $('lb-asset'), ui = $('lb-ui');
    const card = $('lb-card'), cardHead = $('lb-cardhead'), cardBody = $('lb-cardbody'), toggle = $('lb-toggle');
    const titleEl = $('lb-title'), subEl = $('lb-sub'), descEl = $('lb-desc'), metaEl = $('lb-meta');
    const strip = $('lb-strip'), thumbs = $('lb-thumbs'), countEl = $('lb-count');
    const dim = $('lb-dim');
    let cur = null;      // { id, project, navIds, pos, cardOpen }
    let media = null;    // current .lb__media element
    let idleTimer = 0, lastFocus = null, overUi = false, pointerSeen = false;

    const isOpen = () => !el.hidden;
    const navList = () => filterById[state.view === 'grid' ? state.filter : 'all'].ids;   // from the Index, walk everything

    // On phones the stage is sized from the real chrome rather than fixed bands: the
    // bottom edge sits just above the count/nav stack, and a picture narrow enough to
    // clear the close button may rise to the button's top edge, not only its bottom.
    const fit = (r, aw, ah) => { let w = aw, h = w / r; if (h > ah) { h = ah; w = h * r; } return { w, h }; };
    function sizeMedia(settle = true) {
      if (!media || !cur) return;
      const a = assets[cur.id], m = a.media;
      const r = m.width / m.height;
      const sw = stage.clientWidth, sh = stage.clientHeight;
      let top = 0, avail = sh, { w, h } = fit(r, sw, sh);
      if (isPhone()) {
        const gap = 12;
        const sr = stage.getBoundingClientRect(), cr = $('lb-close').getBoundingClientRect(), br = $('lb-bottom').getBoundingClientRect(), kr = card.getBoundingClientRect();
        const floor = (br.height ? br.top : sr.bottom) - gap;
        // the card (closed height, even while open) and the close button cap the top
        const cardBottom = card.offsetHeight ? kr.top + (parseFloat(el.style.getPropertyValue('--tray-h')) || kr.height) : 0;
        const lo = Math.max(sr.top, cr.bottom, cardBottom) + gap;
        top = lo - sr.top; avail = floor - lo; ({ w, h } = fit(r, sw, avail));
      }
      w = Math.round(w); h = Math.round(h);
      const next = { left: Math.round((sw - w) / 2), top: Math.round(top + (avail - h) / 2), width: w, height: h };
      const was = media._rest;
      if (was && media._flipping && (was.top !== next.top || was.left !== next.left || was.height !== next.height)) diag(`rest moved mid-flight: top ${was.top}->${next.top} h ${was.height}->${next.height} (vh ${innerHeight}, stage ${sh})`);
      media._rest = next;
      if (settle && !media._flipping) place(media, media._rest);
    }
    const place = (box, r) => { box.style.left = `${r.left}px`; box.style.top = `${r.top}px`; box.style.width = `${r.width}px`; box.style.height = `${r.height}px`; };

    // The lightbox shows the very same pixels the tile shows, so the scale up and down is
    // one continuous object: images start from the tile's thumbnail and upgrade to the full
    // file once it has decoded; a playing tile video is adopted mid-play and handed back.
    function buildMedia(a, tile = null, lite = false) {
      const box = document.createElement('div');
      box.className = 'lb__media';
      if (a.media.bg) box.style.background = a.media.bg;
      box.appendChild(buildLayer(a, tile, lite));
      return box;
    }
    // one picture inside the box: img, video (the tile's own, adopted) or placeholder
    function buildLayer(a, tile = null, lite = false) {
      const m = a.media;
      if (m.type === 'placeholder') { const ph = document.createElement('span'); ph.className = 'tile__ph'; ph.textContent = m.label || a.title; return ph; }
      if (lite) {                                               // scrubbing: the thumbnail only, no clip, no full file
        const img = document.createElement('img'); img.alt = a.title; img.decoding = 'sync'; img.src = m.thumb || m.poster || m.src; img.dataset.lite = ''; return img;
      }
      if (m.type === 'video') {
        // The tile's clip is the 640px grid proxy. Adopted, it is the very pixels that fly up,
        // so the open is seamless; the master then fades in over it, picking up at the same
        // moment of the loop. Without a tile (deep link, filmstrip) the thumbnail stands in.
        // A fresh clip paints nothing on iOS until it has loaded (or paints its poster at the
        // wrong size), which is why something always sits underneath.
        const layer = document.createElement('div');
        layer.className = 'lb__layer';
        const tv = tile && tile.querySelector('video');
        let under;
        if (tv) { tv._adoptedId = a.id; under = tv; const pl = tv.play(); if (pl && pl.catch) pl.catch(() => {}); } // reparenting pauses it
        else { under = document.createElement('img'); under.alt = ''; under.decoding = 'sync'; under.src = m.thumb || m.poster; }
        const v = document.createElement('video');
        v.className = 'lb__hi';
        v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true; v.preload = 'auto'; v.setAttribute('muted', '');
        let done = false;
        const ready = () => { if (done) return; done = true; layer.classList.add('is-ready'); if (!tv) setTimeout(() => under.remove(), 400); };
        // Fade the master in only once a frame of it has actually been presented. Safari fires
        // loadeddata/canplay (and canplay after a seek) before it has painted anything, which
        // showed as a black or mis-sized flash over the proxy. rVFC is the honest signal.
        const armReady = () => { if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => ready()); else v.addEventListener('playing', () => requestAnimationFrame(ready), { once: true }); };
        // pick the clip up at the proxy's moment of the loop; a seek to ~0 is no seek at all
        if (tv) v.addEventListener('loadedmetadata', () => { const t = tv.currentTime; if (t > 0.05) { v.addEventListener('seeked', armReady, { once: true }); try { v.currentTime = t; } catch (_) { armReady(); } } else armReady(); }, { once: true });
        else armReady();
        setTimeout(ready, 6000);                              // never leave the master invisible
        // With an adopted tile clip the master's load waits until the zoom flight has landed
        // (420ms): spinning up a 4K decoder in the flight's first frames made it hitch.
        setTimeout(() => { if (layer.isConnected) v.src = m.src; }, tv ? 450 : 0);
        layer.append(under, v);
        return layer;
      }
      const img = document.createElement('img');
      img.alt = a.title; img.decoding = 'sync';      // the cached thumbnail paints at once
      img.src = m.thumb || m.src;
      if (m.thumb && m.src !== m.thumb) {
        const hi = new Image();
        hi.src = m.src;
        (hi.decode ? hi.decode() : Promise.resolve()).then(() => { if (img.isConnected) img.src = m.src; }).catch(() => {});
      }
      return img;
    }
    // give adopted videos back to a tile showing the same piece, so the grid keeps playing
    function returnVideo(node) {
      if (!node) return;
      const vids = node.tagName === 'VIDEO' ? [node] : [...node.querySelectorAll('video')];
      for (const v of vids) {
        if (!v._adoptedId) continue;
        const id = v._adoptedId; v._adoptedId = null;
        const tile = state.view === 'grid' ? canvas.tileFor(id) : null;
        if (tile && !tile.querySelector('video')) { tile.appendChild(v); const pl = v.play(); if (pl && pl.catch) pl.catch(() => {}); }
        else { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); }
      }
    }

    function render({ fromTile = null, lite = false } = {}) {
      const a = assets[cur.id];
      const p = cur.project ? projectById[cur.project] : null;
      el.classList.toggle('is-single', !p);
      el.classList.toggle('has-strip', !!p);
      const newTitle = p ? p.title : a.title;
      if (titleEl.textContent && titleEl.textContent !== newTitle && !reduced) cardHead.querySelector('.lb__cardtext').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
      // card
      if (p) {
        titleEl.textContent = p.title;
        subEl.textContent = `${p.client} · ${p.year}`;
        descEl.textContent = p.description;
        metaEl.innerHTML = [['Role', p.role], ['Agency', p.agency], ['Discipline', p.disciplines.map(cap).join(', ')]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
        setCard(cur.cardOpen, false);
      } else {
        titleEl.textContent = a.title;
        const link = a.projectId ? projectById[a.projectId] : null;
        subEl.innerHTML = `${esc(a.caption || a.client)}${link ? ` · <a href="${link.url}" data-open-project="${link.id}">From ${esc(link.title)} ↗</a>` : ''}`;
        setCard(false, false);
      }
      // filmstrip + count
      const hadThumbFocus = document.activeElement && document.activeElement.classList.contains('lb__thumb');
      if (p) {
        if (thumbs.dataset.project !== p.id) {
          thumbs.dataset.project = p.id;
          thumbs.innerHTML = p.assets.map((id, i) => {
            const x = assets[id];
            return `<button type="button" class="lb__thumb" data-id="${id}" role="listitem" aria-label="${esc(x.title)} ${i + 1} of ${p.assets.length}">${x.media.thumb ? `<img src="${x.media.thumb}" alt="" draggable="false">` : ''}</button>`;
          }).join('');
        }
        for (const t of thumbs.children) { const on = t.dataset.id === cur.id; t.classList.toggle('is-active', on); if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); }
        strip.hidden = false;
        countEl.textContent = `${p.assets.indexOf(cur.id) + 1} / ${p.assets.length}`;
        const active = thumbs.querySelector('.is-active');
        strip.classList.toggle('is-scrollable', thumbs.scrollWidth > thumbs.clientWidth + 1);
        if (active && !scrub.on) requestAnimationFrame(() => active.scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduced ? 'auto' : 'smooth' }));
        // rebuilding the strip drops a focused thumb; keep the keys working
        if (hadThumbFocus && active) active.focus({ preventScroll: true });
      } else { strip.hidden = true; thumbs.innerHTML = ''; delete thumbs.dataset.project; countEl.textContent = ''; }
      if (isOpen() && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
      syncTray();                                               // the bottom row sits on the tray: measure it now, not a frame later
      // media: the same box stays and morphs to the next piece's shape while the picture
      // crossfades inside it, so moving between pieces reads as one object changing
      if (media && !fromTile) {
        // Switching pieces: a new box, sized for the next piece from its first frame, fades
        // in over the old one, which keeps its own size until it is gone. Boxes are never
        // resized in place: iOS keeps a stale clip on a resized box for several frames.
        const olds = [...assetEl.children];
        const nb = buildMedia(a, null, lite);
        media = nb;
        assetEl.appendChild(nb);
        sizeMedia();
        const drop = () => olds.forEach((o) => { if (o.isConnected) { returnVideo(o); o.remove(); } });
        if (!reduced) {
          const dur = lite ? 110 : 240;                           // scrubbing: quick, it has to feel live
          olds.forEach((o) => {
            o._flipping = false;
            if (o._out) return;                                   // already fading out
            if (o._in) o._in.cancel();
            o._out = o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'ease-in', fill: 'forwards' });
          });
          nb._in = nb.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: 'ease' });
          nb._in.onfinish = () => { nb._in = null; drop(); };
        } else drop();
      } else {
        const old = media;
        media = buildMedia(a, fromTile);
        assetEl.appendChild(media);
        sizeMedia();
        if (old) { returnVideo(old); old.remove(); }
        if (fromTile && !reduced) flipIn(fromTile);
      }
      if (cur.originId && cur.id !== cur.originId && canvas.hiddenId) canvas.showTiles();   // nothing sits blank behind the blur while browsing
      document.title = `${p ? p.title : a.title} · NO/ONES/WATCHING`;
    }

    // One rAF loop moves the canvas zoom and the asset together: each frame the asset is
    // placed exactly where the tile is at that moment, so there is never a handoff jump.
    // phones: keep the nav row clear of the tray whatever its (closed) height
    const syncTray = () => { if (!card.classList.contains('is-open')) el.style.setProperty('--tray-h', `${card.offsetHeight}px`); };
    if (window.ResizeObserver) {
      new ResizeObserver(() => { syncTray(); sizeMedia(); }).observe(card);
      new ResizeObserver(() => sizeMedia()).observe($('lb-bottom'));
    }
    let flipRaf = 0;
    const easeOut = (p) => 1 - Math.pow(1 - p, 4);
    function zoomFlip(tile, opening, done) {
      cancelAnimationFrame(flipRaf);
      const Z = isPhone() ? ZOOM_PHONE : ZOOM;
      const rest = canvas.restRect(tile);                       // tile at zoom 1 (viewport)
      const sr = stage.getBoundingClientRect();
      // open rect (stage coords). It can move mid-flight (Safari's viewport, the tray), so the
      // flight follows it through a short lag rather than snapping to it at the end.
      let full = { ...media._rest };
      const chase = () => { const r = media._rest; let d = 0; for (const k of ['left', 'top', 'width', 'height']) { const n = full[k] + (r[k] - full[k]) * .3; d = Math.max(d, Math.abs(r[k] - n)); full[k] = n; } return d; };
      const ox = rest.left + rest.width / 2, oy = rest.top + rest.height / 2;
      const r0 = parseFloat(getComputedStyle(tile).borderRadius) || 8;
      const r1 = parseFloat(getComputedStyle(media).borderRadius) || 14;
      const duration = opening ? 420 : 360;
      const box = media;
      box._flipping = true; box.classList.add('is-flipping');
      // the clock advances at most 50ms per frame: a raster stall (the blur on phones) then
      // delays the zoom instead of swallowing its first half
      let last = performance.now(), t = 0, worst = 0, frames = 0;
      const frame = (now) => {
        worst = Math.max(worst, now - last); frames++;
        t += Math.min(50, Math.max(0, now - last)); last = now;
        const p = Math.min(1, t / duration);
        const e = easeOut(p);
        const k = opening ? e : 1 - e;                          // 0 = in the grid, 1 = open
        const z = 1 + (Z - 1) * k;
        canvas.setZoom(ox, oy, z);
        // where the tile is right now, zoom included (stage coords)
        const tl = ox + (rest.left - ox) * z - sr.left, tt = oy + (rest.top - oy) * z - sr.top, tw = rest.width * z, th = rest.height * z;
        const lag = chase(); const f = full;
        place(box, { left: tl + (f.left - tl) * k, top: tt + (f.top - tt) * k, width: tw + (f.width - tw) * k, height: th + (f.height - th) * k });
        box.style.borderRadius = `${(r0 + (r1 - r0) * k).toFixed(2)}px`;
        if (p < 1 || (opening && lag > .5)) flipRaf = requestAnimationFrame(frame);   // opening: run on until the target is reached
        else {
          box._flipping = false; box.classList.remove('is-flipping');
          diag(`${opening ? 'open' : 'close'}: ${frames} frames, longest ${Math.round(worst)}ms`);
          if (opening) { box.style.borderRadius = ''; place(box, box._rest); } else canvas.release();
          if (done) done();
        }
      };
      frame(last);
    }

    function flipIn(tile) {
      zoomFlip(tile, true);
      ui.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 120, easing: 'ease', fill: 'backwards' });
      // the dim ramps in with the zoom so the neighbours are seen flying outward
      el.querySelector('.lb__bg').animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, easing: 'ease-in' });
    }

    function setCard(open, animate = true) {
      const wasOpen = !cardBody.hidden;
      cur.cardOpen = open;
      const h0 = card.offsetHeight;
      cardBody.hidden = !open;
      card.classList.toggle('is-open', open);
      el.classList.toggle('is-card-open', open);
      cardHead.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Hide project info' : 'Show project info');
      if (open) wake();
      if (animate && !reduced && wasOpen !== open) {
        // grow or shrink from the anchored edge (top-left on desktop, bottom on phones)
        const h1 = card.offsetHeight;
        if (h0 !== h1) { card.classList.add('is-sizing'); card.animate([{ height: `${h0}px` }, { height: `${h1}px` }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' }).onfinish = () => card.classList.remove('is-sizing'); }
        if (open) cardBody.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 240, delay: 100, easing: 'ease-out', fill: 'backwards' });
      }
    }

    function open(id, { tile = null, project, push: doPush = true, keyboard = false } = {}) {
      const a = assets[id];
      const list = navList();
      let pos = list.indexOf(id);
      const projId = project !== undefined ? project : (a.inProject ? a.projectId : null);
      if (pos < 0 && projId) { pos = list.findIndex((x) => assets[x].projectId === projId); }
      cur = { id, project: projId, pos: Math.max(0, pos), cardOpen: cur?.cardOpen || false, originId: isOpen() ? cur?.originId : (tile ? id : null) };
      state.open = { id, project: projId };
      const wasOpen = isOpen();
      if (!wasOpen) {
        pointerSeen = false;
        // the close fades leave fill:forwards animations behind; clear them before reopening
        [ui, el.querySelector('.lb__bg')].forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
        if (!tile) canvas.release();
        if (tile) { canvas.clearHover(); canvas.hideTile(id); }   // the box shows its pixels from the first frame
        lastFocus = document.activeElement;
        el.hidden = false;
        // the blur behind the lightbox is the expensive raster; let the first zoom frame
        // paint before it lands
        if (tile && !reduced) requestAnimationFrame(() => requestAnimationFrame(() => { if (isOpen()) body.classList.add('lb-open'); }));
        else body.classList.add('lb-open');
        canvas.pause();
        if (lenis) lenis.stop();
        if (!reduced && !tile) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: 'ease' });
      }
      render({ fromTile: tile });
      // keyboard users land on the close button; everyone else gets the dialog itself so
      // no focus ring appears, while Esc and the arrows still work
      if (!wasOpen) (keyboard ? $('lb-close') : el).focus({ preventScroll: true });
      wake();
      if (doPush) push(!wasOpen && !tile && !state.open ? true : false);
    }

    function close({ push: doPush = true } = {}) {
      if (!isOpen()) return;
      const id = cur.id;
      clearTimeout(idleTimer);
      el.classList.remove('is-idle', 'is-card-open');
      state.open = null;
      body.classList.remove('lb-open');
      // Landing: the current asset's tile if it is on screen; otherwise the tile the lightbox
      // opened from, the box crossfading to that tile's thumbnail on the way down.
      let tile = null, foldBack = false;
      if (state.view === 'grid') {
        tile = canvas.tileFor(id, { visible: true });
        if (!tile && cur.originId && cur.originId !== id) { tile = canvas.tileFor(cur.originId, { visible: true }); foldBack = !!tile; }
      }
      if (tile) { canvas.clearHover(); canvas.hideTile(tile.dataset.id); }   // the box stands in for it during the flight
      if (!tile || reduced) canvas.release();
      // a box still fading out from the last switch goes now; only the current one flies back
      [...assetEl.children].forEach((o) => { if (o !== media) { o.getAnimations().forEach((x) => x.cancel()); returnVideo(o); o.remove(); } });
      const finish = () => {
        el.hidden = true;
        [...assetEl.children].forEach((o) => { returnVideo(o); o.remove(); }); media = null;
        canvas.showTiles();                                     // the box is gone: the tile takes over in the same frame
        [ui, el.querySelector('.lb__bg')].forEach((x) => x.getAnimations().forEach((a) => a.cancel()));
        if (state.view === 'grid') canvas.resume(); else if (lenis) lenis.start();
        if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); else $('canvas').focus({ preventScroll: true });
      };
      if (tile && !reduced && media) {
        if (foldBack) {
          // the origin's thumbnail fades in over the current picture as the box shrinks home
          const o = assets[cur.originId].media;
          const back = document.createElement('img'); back.className = 'lb__fold'; back.alt = ''; back.decoding = 'sync'; back.src = o.thumb || o.src;
          media.appendChild(back);
          back.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
        }
        ui.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
        el.querySelector('.lb__bg').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
        zoomFlip(tile, false, finish);
      } else if (!reduced) {
        el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease' }).onfinish = finish;
      } else finish();
      cur = null;
      document.title = state.view === 'grid' ? 'NO/ONES/WATCHING' : `${state.view === 'list' ? 'Index' : 'Info'} · NO/ONES/WATCHING`;
      if (doPush) push();
    }

    // Left/right walk the whole filmstrip first; past its ends they move on through the
    // grid order, skipping further tiles of the project just finished, and enter the next
    // project at its first asset (forward) or its last (backward).
    function step(dir) {
      if (!cur) return;
      const p = cur.project ? projectById[cur.project] : null;
      if (p) {
        const j = p.assets.indexOf(cur.id) + dir;
        if (j >= 0 && j < p.assets.length) { jump(p.assets[j]); wake(); return; }
      }
      const list = navList();
      if (!list.length) return;
      let pos = cur.pos, guard = 0;
      do { pos = mod(pos + dir, list.length); guard++; } while (p && assets[list[pos]].inProject && assets[list[pos]].projectId === p.id && guard < list.length);
      const a = assets[list[pos]];
      let id = list[pos];
      const project = a.inProject ? a.projectId : null;
      if (project) { const np = projectById[project]; id = dir > 0 ? np.assets[0] : np.assets[np.assets.length - 1]; }
      cur.pos = pos; cur.id = id; cur.project = project;
      state.open = { id, project };
      render();
      push(true);
      wake();
    }
    function jump(id, { lite = false, push: doPush = true } = {}) {
      if (!cur) return;
      cur.id = id;
      state.open = { id, project: cur.project };
      render({ lite });
      if (doPush) push(true);
    }

    // Phones: press and hold a thumb, then drag along the strip to scrub the project. The
    // thumb under the finger grows and its neighbours spread away (dock style), the piece
    // follows in real time (thumbnail only while moving), the chrome fades, and near the
    // strip's ends the row creeps along so every thumb can be reached.
    const scrub = { on: false };
    {
      const HOLD = 220, GROW = .9, REACH = 96, EDGE = 40, CREEP = 5;
      let timer = 0, start = null, base = 0, px = 0, raf = 0, activeId = null, justScrubbed = 0;
      const layout = () => {
        const kids = [...thumbs.children]; if (!kids.length) return;
        const tr = thumbs.getBoundingClientRect();              // includes the current translate
        const cs = getComputedStyle(thumbs);
        const w = kids[0].offsetWidth, gap = parseFloat(cs.gap) || 6, pitch = w + gap, pad = parseFloat(cs.paddingLeft) || 0;
        const centre = (i) => tr.left + pad + i * pitch + w / 2;  // each thumb's untransformed centre on screen
        // scale from distance to the finger (cosine falloff), extra width per thumb
        const sc = kids.map((_, i) => { const d = Math.abs(px - centre(i)); return d >= REACH ? 1 : 1 + GROW * (0.5 + 0.5 * Math.cos(Math.PI * d / REACH)); });
        const extra = sc.map((v) => (v - 1) * w);
        let left = 0, right = extra.reduce((p, c) => p + c, 0);
        let best = 0, bd = 1e9;
        kids.forEach((k, i) => {
          right -= extra[i];
          const shift = (left - right) / 2;                     // neighbours pushed away from the finger
          k.style.transform = `translateX(${shift.toFixed(1)}px) scale(${sc[i].toFixed(3)})`;
          k.style.zIndex = sc[i] > 1.01 ? String(10 + Math.round(sc[i] * 10)) : '';
          left += extra[i];
          const d = Math.abs(px - centre(i)); if (d < bd) { bd = d; best = i; }
        });
        const id = kids[best].dataset.id;
        if (id !== activeId) { activeId = id; jump(id, { lite: true, push: false }); }
      };
      const tick = () => {
        raf = requestAnimationFrame(tick);
        const sr = strip.getBoundingClientRect();
        const max = Math.max(0, thumbs.scrollWidth - thumbs.clientWidth);
        if (px < sr.left + EDGE) base = Math.max(0, base - CREEP); else if (px > sr.right - EDGE) base = Math.min(max, base + CREEP);
        thumbs.style.transform = `translateX(${-base}px)`;
        layout();
      };
      const begin = () => {
        timer = 0; scrub.on = true; activeId = cur ? cur.id : null;
        base = thumbs.scrollLeft;                               // carry the scroll into a transform so the row can overflow
        thumbs.classList.add('is-scrubbing'); el.classList.add('is-scrubbing');
        thumbs.scrollLeft = 0; thumbs.style.transform = `translateX(${-base}px)`;
        try { strip.setPointerCapture(start.pid); } catch (_) {}
        wake(); tick();
      };
      const end = () => {
        if (timer) { clearTimeout(timer); timer = 0; }
        start = null;
        if (!scrub.on) return;
        scrub.on = false; cancelAnimationFrame(raf);
        el.classList.remove('is-scrubbing'); thumbs.classList.remove('is-scrubbing'); thumbs.classList.add('is-settling');
        for (const k of thumbs.children) { k.style.transform = ''; k.style.zIndex = ''; }
        thumbs.style.transform = ''; thumbs.scrollLeft = base;  // hand the position back to the scroller
        setTimeout(() => thumbs.classList.remove('is-settling'), 300);
        justScrubbed = setTimeout(() => { justScrubbed = 0; }, 400);   // the click that follows the release is not a jump
        if (cur) { jump(cur.id); }                              // the real layer for where we landed, and the URL
      };
      // the whole strip is the hit area, not just a thumb
      strip.addEventListener('pointerdown', (e) => {
        if (hoverable || e.pointerType === 'mouse' || !thumbs.children.length) return;
        start = { x: e.clientX, y: e.clientY, pid: e.pointerId }; px = e.clientX;
        timer = setTimeout(begin, HOLD);
      });
      strip.addEventListener('pointermove', (e) => {
        if (!start) return;
        px = e.clientX;
        if (!scrub.on && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 8) { clearTimeout(timer); timer = 0; start = null; }   // a scroll, not a hold
      });
      strip.addEventListener('touchmove', (e) => { if (scrub.on) e.preventDefault(); }, { passive: false });
      strip.addEventListener('pointerup', end); strip.addEventListener('pointercancel', end);
      thumbs.addEventListener('click', (e) => { if (scrub.on || justScrubbed) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
    }

    // auto-hide
    function wake(e) {
      el.classList.remove('is-idle');
      clearTimeout(idleTimer);
      if (e && e.type === 'pointermove') pointerSeen = true;
      // nothing hides until the pointer has moved at least once (deep links land with it still)
      if (isPhone() || !pointerSeen) return;
      idleTimer = setTimeout(() => { if (isOpen() && !cur?.cardOpen && !overUi) el.classList.add('is-idle'); }, 2000);
    }
    ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((t) => el.addEventListener(t, wake, { passive: true }));
    ui.addEventListener('pointerover', (e) => { overUi = !!e.target.closest('.lb__ui > :not(.lb__dim)'); if (overUi) el.classList.remove('is-idle'); });
    ui.addEventListener('pointerout', (e) => { if (!e.relatedTarget || !ui.contains(e.relatedTarget)) overUi = false; });

    // controls
    $('lb-close').addEventListener('click', () => close());
    el.querySelector('.lb__bg').addEventListener('click', () => { if (cur?.cardOpen && isPhone()) setCard(false); else close(); });
    $('lb-prev').addEventListener('click', () => step(-1));
    $('lb-next').addEventListener('click', () => step(1));
    $('lb-mprev').addEventListener('click', () => step(-1));
    $('lb-mnext').addEventListener('click', () => step(1));
    thumbs.addEventListener('click', (e) => { const t = e.target.closest('[data-id]'); if (t) jump(t.dataset.id); });
    // a mouse wheel scrolls the strip sideways (trackpads already do)
    thumbs.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && thumbs.scrollWidth > thumbs.clientWidth) { thumbs.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    addEventListener('resize', () => strip.classList.toggle('is-scrollable', thumbs.scrollWidth > thumbs.clientWidth + 1));
    cardHead.addEventListener('click', (e) => {
      if (e.target.closest('a')) return;
      if (!cur?.project) return;
      setCard(!cur.cardOpen);
    });
    dim.addEventListener('click', () => setCard(false));
    subEl.addEventListener('click', (e) => {
      const a = e.target.closest('[data-open-project]');
      if (!a) return;
      e.preventDefault();
      const p = projectById[a.dataset.openProject];
      openPiece(p.assets[0], { project: p.id, top: true });
    });
    // swipe the asset to navigate (controls never hide on phones)
    let sw = null;
    stage.addEventListener('pointerdown', (e) => { sw = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
    stage.addEventListener('pointerup', (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y, dt = performance.now() - sw.t;
      sw = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && dt < 600 && e.pointerType === 'touch') { step(dx < 0 ? 1 : -1); return; }
      if (Math.hypot(dx, dy) < 8) {
        if (cur?.cardOpen) { if (isPhone()) setCard(false); return; }
        if (!e.target.closest('.lb__media')) close(); // tap beside the asset closes
      }
    });
    // swipe the tray down to close it
    let ty = null;
    card.addEventListener('pointerdown', (e) => { if (isPhone() && cur?.cardOpen) ty = { y: e.clientY, id: e.pointerId }; });
    card.addEventListener('pointerup', (e) => { if (ty && e.pointerId === ty.id && ty.y - e.clientY > 40) setCard(false); ty = null; });   // swipe up closes the card (it hangs from the top)

    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); if (cur?.cardOpen) setCard(false); else close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
      else if (e.key === 'Tab') {
        const f = [...el.querySelectorAll('button:not([hidden]), a[href]')].filter((x) => x.offsetParent !== null && !x.closest('[hidden]'));
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    addEventListener('resize', () => sizeMedia());

    return { open, close, isOpen, step };
  })();

  // ---- case study: a project opens as a scrolling page ----------------------------
  // The same layer as the lightbox (dim over the blurred, zoomed canvas; close, count and
  // filmstrip) but the stage is a page: header, every piece at its own ratio, the next
  // project. The piece on show is whichever figure is under a line a third of the way
  // down; the count, the strip and the URL (/work/<project>/<n>) follow it. A piece
  // clicked on the grid opens the page scrolled to that piece; a cover, an Index row
  // or a "From <project>" link opens it at the top.
  const cs = (() => {
    const el = $('cs'), scroll = $('cs-scroll'), page = $('cs-page'), list = $('cs-list');
    const strip = $('cs-strip'), thumbs = $('cs-thumbs'), side = $('cs-side'), counts = [$('cs-count'), $('cs-count-m')];
    let cur = null;        // { project, n, originTile }
    let scroller = null, lastFocus = null, io = null, raf = 0, closing = 0, zoomRaf = 0;
    const isOpen = () => !el.hidden;
    const figs = () => [...list.querySelectorAll('.cs__fig')];
    const topPad = () => (isPhone() ? 84 : 56);               // where a scrolled-to piece's top lands
    const topOf = (el) => el.getBoundingClientRect().top - scroll.getBoundingClientRect().top + scroll.scrollTop;   // in the page, whatever the piece sits in
    // rows are the unit of scrolling and of "which piece is on show": a pair's cells and a
    // panel's kids share their row, whose first piece stands for it
    const rowsOf = () => [...list.querySelectorAll('.cs__row')].map((r) => ({ top: topOf(r), n: +r.querySelector('.cs__fig').dataset.n }));
    const yOf = (n) => { const f = list.querySelector(`.cs__fig[data-n="${n}"]`), r = f && f.closest('.cs__row'); return r ? Math.max(0, topOf(r) - topPad()) : 0; };
    const go = (y, immediate = false) => { if (scroller) scroller.scrollTo(y, { immediate }); else scroll.scrollTo({ top: y, behavior: immediate || reduced ? 'auto' : 'smooth' }); };

    function build(p) {
      $('cs-eyebrow').textContent = `${p.client} · ${p.year}`;
      $('cs-title').textContent = p.title;
      $('cs-desc').textContent = p.description;
      $('cs-meta').innerHTML = [['Role', p.role], ['Agency', p.agency], ['Discipline', p.disciplines.map(cap).join(', ')]].filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
      // Rows: a project's `layout` (the v1 page's rows, src/work.mjs) first, then any piece
      // it leaves out by rule: a wide piece takes the row, squarer ones go two to a row at
      // one shared ratio; small, phone-shaped and `bg` pieces sit contained in a panel.
      const nOf = Object.fromEntries(p.assets.map((id, i) => [id, i + 1]));
      const media = (a) => {
        const m = a.media;
        if (m.type === 'placeholder') return `<span class="tile__ph">${esc(m.label || a.title)}</span>`;
        if (m.type === 'video') return `<video muted loop playsinline preload="none" poster="${m.poster || m.thumb}" data-src="${m.src}"></video>`;
        return `<img src="${m.thumb || m.src}" data-src="${m.src}" alt="${esc(a.title)}" decoding="async">`;
      };
      // a piece on its own: `ar` fixes the cell's ratio (pairs), else the piece's own
      const piece = (id, { ar = null, panel = false, w = 0 } = {}) => {
        const a = assets[id], m = a.media, r = (m.width || 1600) / (m.height || 1200);
        const cls = `cs__media${panel ? ` cs__media--panel${r < .8 ? ' is-tall' : ''}` : ''}`;
        const st = panel ? `${m.bg ? `background:${m.bg};` : ''}--w:${w || (r >= 1.4 ? 64 : 56)}%` : `aspect-ratio:${ar || `${m.width}/${m.height}`}${m.bg ? `;background:${m.bg}` : ''}`;
        return `<figure class="cs__fig" data-id="${id}" data-n="${nOf[id]}"><div class="${cls}" style="${st}">${media(a)}</div></figure>`;
      };
      // a v1 panel: a colour with its kids centred, each a piece of its own
      const panelCell = ({ bg, w, h, kids, gap }) => `<div class="cs__fig-panel"><div class="cs__media cs__media--v1" style="aspect-ratio:${w}/${h};background:${bg};gap:${(gap / w * 100).toFixed(2)}%">${kids.map((k) => `<figure class="cs__fig cs__kid" data-id="${k.id}" data-n="${nOf[k.id]}" style="width:${(k.w / w * 100).toFixed(2)}%;aspect-ratio:${k.w}/${k.h};border-radius:${k.br}px">${media(assets[k.id])}</figure>`).join('')}</div></div>`;
      const rows = [], placed = new Set();
      for (const row of p.layout || []) {
        const pair = row.cells.length > 1 || row.w < 1000;
        rows.push(`<div class="cs__row cs__row--${pair ? 'pair' : 'full'}">${row.cells.map((c) => { if (c.panel) { c.panel.kids.forEach((k) => placed.add(k.id)); return panelCell(c.panel); } placed.add(c.id); return piece(c.id, { ar: pair || row.crop ? `${row.w}/${row.h}` : null }); }).join('')}</div>`);
      }
      const items = p.assets.filter((id) => !placed.has(id)).map((id) => {
        const m = assets[id].media, w = m.width || 1600, h = m.height || 1200, r = w / h;
        const small = Math.max(w, h) <= 1200, tall = r < .8;
        return { id, r, full: r >= 1.5 && !small, panel: small || tall || !!m.bg || r < .85 || r > 1.2 };
      });
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.full) { rows.push(`<div class="cs__row cs__row--full">${piece(it.id)}</div>`); continue; }
        const pair = [it]; if (items[i + 1] && !items[i + 1].full) pair.push(items[++i]);
        const own = pair.filter((x) => !x.panel).map((x) => x.r);
        const ar = own.length ? clamp(own.reduce((s, x) => s + x, 0) / own.length, .85, 1.15) : 1;
        rows.push(`<div class="cs__row cs__row--pair">${pair.map((x) => piece(x.id, { ar: ar.toFixed(3), panel: x.panel })).join('')}</div>`);
      }
      list.innerHTML = rows.join('');
      thumbs.innerHTML = side.innerHTML = p.assets.map((id, i) => { const x = assets[id]; return `<button type="button" class="lb__thumb" data-n="${i + 1}" role="listitem" aria-label="${esc(x.title)} ${i + 1} of ${p.assets.length}">${x.media.thumb ? `<img src="${x.media.thumb}" alt="" draggable="false">` : ''}</button>`; }).join('');
      side.scrollTop = 0;
      strip.classList.toggle('is-scrollable', thumbs.scrollWidth > thumbs.clientWidth + 1);
      const next = projects[(projects.indexOf(p) + 1) % projects.length], c = assets[next.cover];
      const link = $('cs-next-link');
      link.href = next.url; link.dataset.project = next.id;
      $('cs-next-thumb').src = c.media.thumb || ''; $('cs-next-title').textContent = next.title; $('cs-next-sub').textContent = `${next.client} · ${next.year}`;
      watch();
    }
    // media loads as it nears the viewport: images upgrade from the thumbnail to the master
    // once it has decoded, videos get their master and play only while on screen
    function watch() {
      if (io) io.disconnect();
      io = new IntersectionObserver((entries) => entries.forEach(({ target: m, isIntersecting }) => {
        if (m.tagName === 'IMG') {
          if (!isIntersecting || !m.dataset.src) return;
          const src = m.dataset.src; delete m.dataset.src;
          const hi = new Image(); hi.src = src;
          (hi.decode ? hi.decode() : Promise.resolve()).then(() => { if (m.isConnected) m.src = src; }).catch(() => { if (m.isConnected) m.src = src; });
          return;
        }
        if (isIntersecting) { if (m.dataset.src) { m.src = m.dataset.src; delete m.dataset.src; } const pl = m.play(); if (pl && pl.catch) pl.catch(() => {}); }
        else m.pause();
      }), { root: scroll, rootMargin: '40% 0px' });
      list.querySelectorAll('img, video').forEach((m) => io.observe(m));
    }
    // which piece is on show
    function track() {
      raf = 0;
      if (!cur) return;
      const p = projectById[cur.project];
      const line = scroll.scrollTop + scroll.clientHeight * .38;
      let n = 0;
      for (const r of rowsOf()) { if (r.top > line) break; n = r.n; }
      if (n === cur.n) return;
      cur.n = n;
      const N = p.assets.length, shown = Math.max(1, n);   // above the first piece the header counts as piece 1
      for (const c of counts) c.textContent = `${shown} / ${N}`;
      for (const box of [thumbs, side]) {
        for (const t of box.children) { const on = +t.dataset.n === shown; t.classList.toggle('is-active', on); if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); }
        const active = box.querySelector('.is-active');
        if (!active) continue;
        // keep the active thumb in its strip's view without touching the page scroll
        const vertical = box === side, size = vertical ? box.clientHeight : box.clientWidth, pos = vertical ? active.offsetTop : active.offsetLeft, len = vertical ? active.offsetHeight : active.offsetWidth;
        const cur = vertical ? box.scrollTop : box.scrollLeft;
        let to = cur;
        if (vertical) { if (pos < cur + 8) to = pos - 8; else if (pos + len > cur + size - 32) to = pos + len - size + 32; }
        else to = pos + len / 2 - size / 2;
        if (to !== cur) box.scrollTo({ [vertical ? 'top' : 'left']: to, behavior: reduced ? 'auto' : 'smooth' });
      }
      state.open = { id: p.assets[shown - 1], project: p.id };
      push(true);
    }
    scroll.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(track); }, { passive: true });

    // the canvas zooms in around the tile that opened the page (and back out on close)
    function zoomCanvas(tile, opening, done) {
      cancelAnimationFrame(zoomRaf);
      const Z = isPhone() ? ZOOM_PHONE : ZOOM;
      const rest = canvas.restRect(tile);
      const ox = rest.left + rest.width / 2, oy = rest.top + rest.height / 2;
      const duration = opening ? 420 : 360;
      let last = performance.now(), t = 0;
      const frame = (now) => {
        t += Math.min(50, Math.max(0, now - last)); last = now;
        const pr = Math.min(1, t / duration), e = 1 - Math.pow(1 - pr, 4), k = opening ? e : 1 - e;
        canvas.setZoom(ox, oy, 1 + (Z - 1) * k);
        if (pr < 1) zoomRaf = requestAnimationFrame(frame); else { if (!opening) canvas.release(); if (done) done(); }
      };
      frame(last);
    }

    function open(id, { project, tile = null, push: doPush = true, keyboard = false, top = false } = {}) {
      const p = projectById[project];
      if (!p) return;
      const wasOpen = isOpen();
      const samePage = wasOpen && cur && cur.project === p.id;
      let n = Math.max(1, p.assets.indexOf(id) + 1);
      // the cover and the first piece open the page from its head; any other piece opens scrolled to it
      if (n === 1 || id === p.cover) top = true;
      if (top) { n = 1; id = p.assets[0]; }
      if (!wasOpen) {
        clearTimeout(closing); el.classList.remove('is-closing');
        lastFocus = document.activeElement;
        el.getAnimations().forEach((x) => x.cancel());
        if (tile) canvas.clearHover(); else canvas.release();
        el.hidden = false;
        // like the lightbox: let the first zoom frame paint before the blur lands
        if (tile && !reduced) requestAnimationFrame(() => requestAnimationFrame(() => { if (isOpen()) body.classList.add('lb-open'); }));
        else body.classList.add('lb-open');
        canvas.pause();
        if (lenis) lenis.stop();
        if (!scroller && window.Lenis && !reduced) scroller = new Lenis({ wrapper: scroll, content: page, duration: 1, autoRaf: true });
        if (!reduced) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' });
        if (tile && !reduced) zoomCanvas(tile, true);
      }
      cur = { project: p.id, n: -1, originTile: wasOpen && cur ? cur.originTile : tile };
      state.open = { id, project: p.id };
      if (doPush) push();   // before the first track(), whose replaceState would otherwise overwrite the entry we came from
      const enter = () => { page.classList.remove('is-entering'); void page.offsetWidth; page.classList.add('is-entering'); page.addEventListener('animationend', () => page.classList.remove('is-entering'), { once: true }); };
      const render = () => { build(p); go(top ? 0 : yOf(n), true); scroll.scrollTop = top ? 0 : yOf(n); cur.n = -1; track(); };
      if (samePage) go(top ? 0 : yOf(n), !wasOpen);
      else if (wasOpen && !reduced) {
        // next project from the foot of the page: the page fades out and the new one rises in
        const out = page.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, fill: 'forwards' });
        out.onfinish = () => { out.cancel(); render(); enter(); };
      } else { render(); if (!reduced) enter(); }
      document.title = `${p.title} · NO/ONES/WATCHING`;
      (keyboard ? $('cs-close') : el).focus({ preventScroll: true });
    }

    function close({ push: doPush = true } = {}) {
      if (!isOpen()) return;
      state.open = null;
      body.classList.remove('lb-open');
      const tile = state.view === 'grid' && cur && cur.originTile && cur.originTile.isConnected ? cur.originTile : null;
      cur = null;
      const finish = () => {
        el.hidden = true; el.classList.remove('is-closing');
        list.querySelectorAll('video').forEach((v) => { v.pause(); v.removeAttribute('src'); v.load(); });
        if (io) { io.disconnect(); io = null; }
        if (state.view === 'grid') canvas.resume(); else if (lenis) lenis.start();
        if (lastFocus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true }); else $('canvas').focus({ preventScroll: true });
      };
      if (!reduced) {
        el.classList.add('is-closing');
        if (tile) zoomCanvas(tile, false); else canvas.release();
        closing = setTimeout(finish, 260);
      } else { canvas.release(); finish(); }
      document.title = state.view === 'grid' ? 'NO/ONES/WATCHING' : `${state.view === 'list' ? 'Index' : 'Info'} · NO/ONES/WATCHING`;
      if (doPush) push();
    }
    // left/right: the previous or next row of pieces (a pair or a panel's kids share a row)
    function step(dir) {
      if (!cur) return;
      const rows = rowsOf().map((r) => r.n);
      if (!rows.length) return;
      let i = -1;
      for (let k = 0; k < rows.length; k++) if (rows[k] <= Math.max(1, cur.n)) i = k;   // the row the current piece is in
      const j = clamp(cur.n < 1 ? (dir > 0 ? 0 : 0) : i + dir, 0, rows.length - 1);
      go(yOf(rows[j]));
    }

    $('cs-close').addEventListener('click', () => close());
    $('cs-mprev').addEventListener('click', () => step(-1));
    $('cs-mnext').addEventListener('click', () => step(1));
    for (const box of [thumbs, side]) box.addEventListener('click', (e) => { const t = e.target.closest('[data-n]'); if (t) go(yOf(+t.dataset.n)); });
    thumbs.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && thumbs.scrollWidth > thumbs.clientWidth) { thumbs.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    $('cs-next-link').addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
      e.preventDefault();
      const p = projectById[e.currentTarget.dataset.project];
      if (p) open(p.assets[0], { project: p.id, top: true });
    });
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
    });
    addEventListener('resize', () => { strip.classList.toggle('is-scrollable', thumbs.scrollWidth > thumbs.clientWidth + 1); if (cur) { cur.n = -1; track(); } });
    // the layout tool (scripts/layout-tool.html, dev only) previews in this page: it posts a
    // project's rows and the page lays them out again in place
    addEventListener('message', (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== 'cs-layout' || !cur || e.data.project !== cur.project) return;
      const p = projectById[cur.project];
      for (const [id, a] of Object.entries(e.data.extra || {})) if (!assets[id]) assets[id] = a;   // pieces the built page does not have yet (new files, placeholders)
      if (e.data.assets) p.assets = e.data.assets.filter((id) => assets[id]);
      p.layout = e.data.layout && e.data.layout.length ? e.data.layout : null;
      const y = scroll.scrollTop; build(p); scroll.scrollTop = y; cur.n = -1; track();
    });

    return { open, close, isOpen, step };
  })();

  // A piece that belongs to a project opens the case study page; anything else (a single,
  // even one that points at a project) opens the lightbox. Switching between the two lets
  // the open one fade out first.
  function openPiece(id, { project, tile = null, keyboard = false, push: doPush = true, top = false } = {}) {
    const a = assets[id];
    if (!a) return;
    const projId = project !== undefined ? project : (a.inProject ? a.projectId : null);
    if (projId) {
      if (lb.isOpen()) { lb.close({ push: false }); setTimeout(() => cs.open(id, { project: projId, keyboard, push: doPush, top }), 230); return; }
      cs.open(id, { project: projId, tile, keyboard, push: doPush, top });
    } else {
      if (cs.isOpen()) { cs.close({ push: false }); setTimeout(() => lb.open(id, { project: null, keyboard, push: doPush }), 280); return; }
      lb.open(id, { tile, project: null, keyboard, push: doPush });
    }
  }

  // ---- global keys ----------------------------------------------------------------
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openSheet) { closeSheet(); return; }
    if (cs.isOpen()) {
      if ($('cs').contains(e.target)) return;
      if (e.key === 'Escape') { e.preventDefault(); cs.close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); cs.step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); cs.step(1); }
      return;
    }
    if (lb.isOpen()) {
      // focus outside the dialog (it handles its own keys when focused)
      if ($('lb').contains(e.target)) return;
      if (e.key === 'Escape') { e.preventDefault(); lb.close(); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); lb.step(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); lb.step(1); }
      return;
    }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { /* canvas handles when focused */ }
  });

  // ---- history ----------------------------------------------------------------------
  function applyState(s, { push: doPush = false } = {}) {
    if (s.filter !== state.filter) setFilter(s.filter, { push: false, animate: state.view === 'grid' });
    if (s.view !== state.view) setView(s.view, { push: false });
    if (s.open) openPiece(s.open.id, { project: s.open.project, push: false });
    else { if (lb.isOpen()) lb.close({ push: false }); if (cs.isOpen()) cs.close({ push: false }); }
    if (doPush) push();
  }
  addEventListener('popstate', () => applyState(parseUrl()));

  // ---- init -------------------------------------------------------------------------
  if (seg) readySeg(seg);
  const initial = parseUrl();
  state.view = initial.view;
  setFilter(initial.filter, { push: false, animate: false });
  setView(initial.view, { push: false, scroll: false });
  if (initial.open) openPiece(initial.open.id, { project: initial.open.project, push: false });
  push(true);
  phone.addEventListener('change', () => { if (seg) placePill(seg, false); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (seg) placePill(seg, false); });

  // ---- ?bench: the page measures its own grid drag ---------------------------------
  // For browsers I cannot drive (Safari). Each variant: set the A/B flags at runtime, let
  // the grid settle, drag the canvas with synthetic pointer events for ~600ms, let it glide,
  // and record every animation frame's duration meanwhile. Results go to the dev server
  // (POST /__bench, printed in its log) and into the ?diag readout.
  if (BENCH && state.view === 'grid') {
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    const root = $('canvas');
    const ev = (type, x, y) => root.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }));
    const stat = (a) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); return { n: a.length, avg: +(a.reduce((p, c) => p + c, 0) / a.length).toFixed(1), p95: +s[Math.floor(s.length * .95)].toFixed(0), worst: +s[s.length - 1].toFixed(0), over50: a.filter((x) => x > 50).length }; };
    const variants = [['base', []], ['novideo', ['novideo']], ['noglass', ['noglass']], ['nohover', ['nohover']], ['all', ['novideo', 'noglass', 'nohover']]];
    (async () => {
      await sleep(2500);
      const out = [];
      for (const [name, flags] of variants) {
        for (const f of ['novideo', 'noglass', 'nohover']) { if (flags.includes(f)) body.dataset[f] = ''; else delete body.dataset[f]; }
        if (flags.includes('novideo')) for (const el of canvas.tiles.values()) canvas.stopVideo(el);
        canvas.dirty = true;
        await sleep(2000);                                   // clips (re)start, hover state clears
        const clipsBefore = root.querySelectorAll('video').length;
        const frames = []; let last = 0, on = true;
        const tick = (now) => { if (last) frames.push(now - last); last = now; if (on) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
        await sleep(300);
        const dragStart = frames.length;
        let x = Math.round(innerWidth * .7), y = Math.round(innerHeight * .5);
        ev('pointerdown', x, y);
        for (let i = 0; i < 36; i++) { await new Promise((r) => requestAnimationFrame(r)); x -= 18; y += Math.round(Math.sin(i / 5) * 2); ev('pointermove', x, y); }
        ev('pointerup', x, y);
        const dragEnd = frames.length;
        await sleep(1800);                                   // glide, then deferred clip start-up
        on = false;
        const r = { variant: name, drag: stat(frames.slice(dragStart, dragEnd)), glide: stat(frames.slice(dragEnd)), clipsBefore, clipsAfter: root.querySelectorAll('video').length, tiles: canvas.tiles.size };
        out.push(r);
        diag(`${name}: drag worst ${r.drag && r.drag.worst}ms avg ${r.drag && r.drag.avg}ms | glide worst ${r.glide && r.glide.worst}ms | clips ${clipsBefore}->${r.clipsAfter}`);
        fetch('/__bench', { method: 'POST', body: JSON.stringify({ ua: navigator.userAgent, w: innerWidth, h: innerHeight, dpr: devicePixelRatio, ...r }) }).catch(() => {});
      }
      for (const f of ['novideo', 'noglass', 'nohover']) delete body.dataset[f];
      canvas.dirty = true;
      fetch('/__bench', { method: 'POST', body: JSON.stringify({ done: true, summary: out.map((r) => `${r.variant}: drag worst ${r.drag && r.drag.worst} avg ${r.drag && r.drag.avg} over50 ${r.drag && r.drag.over50} | glide worst ${r.glide && r.glide.worst}`) }) }).catch(() => {});
    })();
  }
})();
