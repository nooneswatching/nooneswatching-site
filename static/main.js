(() => {
  // Smooth scroll: Lenis, the same library behind Framer's "smooth scroll" setting.
  // Framer ran it with duration = intensity / 10 (intensity 10).
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const smooth = !!window.Lenis && !reduced;
  if (smooth) window.lenis = new Lenis({ duration: 1, autoRaf: true });

  const io = 'IntersectionObserver' in window;
  const html = document.documentElement;

  // ---- menu overlay ------------------------------------------------------
  const btn = document.querySelector('.menu-btn');
  const menu = document.getElementById('menu');
  const label = btn && btn.querySelector('.menu-btn__label');
  const menuOpen = () => btn && btn.getAttribute('aria-expanded') === 'true';
  const setMenu = (open) => {
    btn.setAttribute('aria-expanded', String(open));
    label.textContent = open ? label.dataset.open : label.dataset.closed;
    html.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 300); }
  };
  if (btn && menu) btn.addEventListener('click', () => setMenu(!menuOpen()));

  // ---- per-element behaviours (run on the page, and again on each fetched case) --
  // Appear effects: fade + rise once an element enters the viewport (Framer "Appear")
  const ao = io && new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) { target.classList.add('is-in'); ao.unobserve(target); }
  }), { threshold: 0.01 });
  const observeAppear = (el) => (ao ? ao.observe(el) : el.classList.add('is-in'));

  // Videos: play only while on screen (matches Framer's behaviour). While a case study
  // is open the page underneath is covered, so its videos are held until it closes.
  const layer = document.getElementById('case-layer');
  const onScreen = new Set();
  const inLayer = (el) => layer && layer.contains(el);
  const playVid = (v) => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
  const vo = io && new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => {
    if (isIntersecting) { onScreen.add(target); if (!html.classList.contains('case-open') || inLayer(target)) playVid(target); }
    else { onScreen.delete(target); target.pause(); }
  }), { threshold: 0.05 });
  const holdPageVideos = () => onScreen.forEach((v) => { if (!inLayer(v)) v.pause(); });
  const resumePageVideos = () => onScreen.forEach((v) => { if (!inLayer(v)) playVid(v); });

  // Lottie animations (lottie_light loads async from the CDN)
  const initLottie = (el) => window.lottie && !el.dataset.ready && (el.dataset.ready = 1) && window.lottie.loadAnimation({
    container: el, path: el.dataset.lottie, renderer: 'svg', loop: true, autoplay: true,
    rendererSettings: { preserveAspectRatio: 'xMidYMid slice' },
  });
  let pendingLottie = [];
  window.addEventListener('load', () => { pendingLottie.forEach(initLottie); pendingLottie = []; });

  const enhance = (root) => {
    root.querySelectorAll('[data-appear]').forEach(observeAppear);
    root.querySelectorAll('video[data-autoplay]').forEach((v) => (vo ? vo.observe(v) : (v.autoplay = true, playVid(v))));
    root.querySelectorAll('[data-lottie]').forEach((el) => (window.lottie ? initLottie(el) : pendingLottie.push(el)));
  };
  enhance(document);

  // Feed slideshow: hard cut every 500ms while visible
  document.querySelectorAll('.slideshow').forEach((el) => {
    const slides = [...el.querySelectorAll('img')];
    if (slides.length < 2) return;
    slides.forEach((s) => { s.loading = 'eager'; });
    let i = 0, timer = null;
    const show = () => { slides.forEach((s, n) => s.classList.toggle('is-active', n === i)); };
    el.classList.add('is-running'); show();
    const start = () => { if (!timer) timer = setInterval(() => { i = (i + 1) % slides.length; show(); }, 500); };
    const stop = () => { clearInterval(timer); timer = null; };
    if (io) new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop())).observe(el); else start();
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  });

  // ---- Feed / Projects: one page, two grids ------------------------------
  // The dock swaps them in place, slides the pill, and keeps the URLs (/ and
  // /Projects) in the address bar and history.
  const home = document.querySelector('main.home');
  const tabs = document.querySelector('.dock__inner--tabs');
  const pill = tabs && tabs.querySelector('.dock__pill');
  const dockTabs = tabs && tabs.closest('.dock');
  const paths = { feed: '/', projects: '/Projects' };
  const viewFromPath = (path) => (path.replace(/\/$/, '').toLowerCase() === '/projects' ? 'projects' : 'feed');
  let placePill = () => {};
  let setView = () => {};
  if (tabs && pill) {
    placePill = (animate = true) => {
      const a = tabs.querySelector('a.is-active');
      if (!a || dockTabs.hidden) return;
      const r = a.getBoundingClientRect(), d = tabs.getBoundingClientRect();
      if (!animate) pill.style.transition = 'none';
      pill.style.width = `${r.width}px`;
      pill.style.transform = `translateX(${r.left - d.left}px)`;
      if (!animate) { void pill.offsetWidth; pill.style.transition = ''; }
    };
    placePill(false);
    dockTabs.classList.add('is-ready');
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => placePill(false));
    addEventListener('resize', () => placePill(false));

    if (home) {
      const views = { feed: home.querySelector('.view--feed'), projects: home.querySelector('.view--projects') };
      let busy = false;
      setView = (view, push) => {
        const cur = home.dataset.view;
        if (view === cur || busy || !views[view]) return;
        busy = true;
        tabs.querySelectorAll('a[data-view]').forEach((a) => {
          const on = a.dataset.view === view;
          a.classList.toggle('is-active', on);
          if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
        });
        placePill();
        if (push) history.pushState({ view }, '', paths[view]);
        const out = views[cur], inc = views[view];
        out.classList.add('is-leaving');
        setTimeout(() => {
          out.classList.remove('is-leaving');
          // the incoming grid rises in again, like a fresh page did on Framer
          inc.querySelectorAll('[data-appear]').forEach((el) => { el.classList.remove('is-in'); observeAppear(el); });
          home.dataset.view = view;
          // if the reader had scrolled into the old grid, start them at the top of the new one
          const top = inc.getBoundingClientRect().top + scrollY - 64;
          if (scrollY > top) { if (window.lenis) window.lenis.scrollTo(top, { immediate: true }); else window.scrollTo(0, top); }
          if (typeof gtag === 'function') gtag('event', 'page_view', { page_path: paths[view], page_title: document.title });
          busy = false;
        }, 150);
      };
      tabs.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-view]');
        if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
        e.preventDefault();
        setView(a.dataset.view, true);
      });
    }
  }

  // ---- case study layer --------------------------------------------------
  // A tile, card, menu row or dock arrow with data-project opens that case study in
  // a fixed layer over the page (which keeps its scroll position and view). The URL
  // becomes /projects/<slug>, so it's shareable, and Back / Escape / Close return to
  // where the reader was. A direct visit to /projects/<slug> is the same page with
  // the layer already open, which is also where the article is fetched from.
  const content = layer && layer.querySelector('.layer__content');
  const dockCase = document.querySelector('.dock--case');
  const cache = new Map();
  let open = null, layerLenis = null, closing = 0, opener = null;

  const fetchCase = async (slug) => {
    if (cache.has(slug)) return cache.get(slug);
    const res = await fetch(`/projects/${slug}`, { headers: { Accept: 'text/html' } });
    if (!res.ok) throw new Error(res.status);
    const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
    const art = doc.querySelector('article.case');
    if (!art) throw new Error('no case');
    cache.set(slug, art);
    return art;
  };
  const prefetch = (slug) => { if (!cache.has(slug)) fetchCase(slug).catch(() => {}); };

  const showDock = (which) => {
    const [show, hide] = which === 'case' ? [dockCase, dockTabs] : [dockTabs, dockCase];
    if (!show || !hide || !show.hidden) return;
    hide.hidden = true;
    show.hidden = false;
    show.classList.add('is-entering');
    setTimeout(() => show.classList.remove('is-entering'), 300);
    if (show === dockTabs) placePill(false);
  };
  const pointDock = (art) => {
    if (!dockCase) return;
    [['prev', '.dock__arrow--prev'], ['next', '.dock__arrow--next']].forEach(([k, sel]) => {
      const a = dockCase.querySelector(sel);
      a.dataset.project = art.dataset[k];
      a.href = `/projects/${art.dataset[k]}`;
    });
  };
  const trackView = (path) => { if (typeof gtag === 'function') gtag('event', 'page_view', { page_path: path, page_title: document.title }); };

  const mountCase = (art, first) => {
    const prev = content.firstElementChild;
    if (prev && prev !== art) { prev.querySelectorAll('video').forEach((v) => v.pause()); cache.set(prev.dataset.slug, prev); }
    art.querySelectorAll('.is-in').forEach((el) => el.classList.remove('is-in'));
    content.replaceChildren(art);
    if (layerLenis) layerLenis.scrollTo(0, { immediate: true }); else layer.scrollTop = 0;
    enhance(art);
    pointDock(art);
    open = art.dataset.slug;
    if (first) {
      clearTimeout(closing);
      layer.classList.remove('is-closing');
      layer.hidden = false;
      html.classList.add('case-open');
      if (window.lenis) window.lenis.stop();
      holdPageVideos();
      requestAnimationFrame(() => layer.classList.add('is-open'));
      opener = document.activeElement;
      layer.tabIndex = -1;
      layer.focus({ preventScroll: true });
      if (smooth && !layerLenis) layerLenis = new Lenis({ wrapper: layer, content, duration: 1, autoRaf: true });
      showDock('case');
    }
  };

  const openCase = async (slug, { push = true } = {}) => {
    if (!layer || !content) { location.href = `/projects/${slug}`; return; }
    if (slug === open) { if (layerLenis) layerLenis.scrollTo(0); else layer.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    if (menuOpen()) setMenu(false);
    let art;
    try { art = await fetchCase(slug); } catch { location.href = `/projects/${slug}`; return; }
    const first = !open;
    mountCase(art, first);
    const state = { case: slug, view: home ? home.dataset.view : 'feed', pushed: first ? push : (history.state && history.state.pushed) };
    if (push) history[first ? 'pushState' : 'replaceState'](state, '', `/projects/${slug}`);
    trackView(`/projects/${slug}`);
  };

  const closeCase = ({ push = true } = {}) => {
    if (!open) return;
    open = null;
    layer.classList.remove('is-open');
    layer.classList.add('is-closing');
    if (layerLenis) { layerLenis.destroy(); layerLenis = null; }
    html.classList.remove('case-open');
    if (window.lenis) window.lenis.start();
    resumePageVideos();
    showDock('tabs');
    if (opener && opener.isConnected && document.body.contains(opener)) opener.focus({ preventScroll: true });
    opener = null;
    closing = setTimeout(() => {
      layer.classList.remove('is-closing');
      layer.hidden = true;
      const art = content.firstElementChild;
      if (art) { art.querySelectorAll('video').forEach((v) => v.pause()); cache.set(art.dataset.slug, art); content.replaceChildren(); }
    }, 250);
    if (push) {
      const view = home ? home.dataset.view : 'feed';
      // opened from the page: go back to it. Arrived directly: there's nothing behind, so rewrite the URL.
      if (history.state && history.state.pushed) history.back(); else history.replaceState({ view }, '', paths[view]);
    }
  };

  // Clicks: project links open the layer; "/" and "/Projects" close it and show that grid
  document.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
    const a = e.target.closest('a[href]');
    if (!a || !layer) return;
    if (a.dataset.project) { e.preventDefault(); openCase(a.dataset.project); return; }
    if (a.hasAttribute('data-close')) { e.preventDefault(); closeCase(); return; }
    if (a.origin === location.origin && (a.pathname === '/' || a.pathname.toLowerCase() === '/projects') && !a.dataset.view) {
      if (!open && !menuOpen()) return; // plain link on the feed, let it be
      e.preventDefault();
      const view = viewFromPath(a.pathname);
      if (menuOpen()) setMenu(false);
      if (open) closeCase({ push: false });
      if (home && home.dataset.view !== view) setView(view, false);
      history.pushState({ view }, '', paths[view]);
      if (window.lenis) window.lenis.scrollTo(0, { immediate: true }); else window.scrollTo(0, 0);
    }
  });
  // Warm the cache as soon as a tile is hovered or focused
  const warm = (e) => { const a = e.target.closest && e.target.closest('a[data-project]'); if (a) prefetch(a.dataset.project); };
  document.addEventListener('pointerenter', warm, true);
  document.addEventListener('focusin', warm);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (menuOpen()) setMenu(false); else if (open) closeCase();
  });

  // History: a state with a case opens it (no push); otherwise close and show the view
  addEventListener('popstate', (e) => {
    const st = e.state || {};
    if (st.case) { openCase(st.case, { push: false }); return; }
    if (open) closeCase({ push: false });
    setView(st.view || viewFromPath(location.pathname), false);
  });

  // Direct visit to a project URL: the layer is already open and filled by the build
  const preopened = content && content.querySelector('article.case');
  if (preopened) {
    mountCase(preopened, true);
    layer.classList.add('is-open');
    history.replaceState({ case: preopened.dataset.slug, view: home ? home.dataset.view : 'feed', pushed: false }, '');
    if (dockCase) dockCase.classList.remove('is-entering');
  } else if (home) {
    history.replaceState({ view: home.dataset.view }, '');
  }
})();
