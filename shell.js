/* The shell every page shares: theme, the top bar, reveal-on-scroll and the dock. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  /* ---------- theme ---------- */
  const isDark = () => {
    const set = root.getAttribute('data-theme');
    return set ? set === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  };
  const meta = $('meta[name="theme-color"]');
  const syncMeta = () => meta && meta.setAttribute('content', isDark() ? '#0e0e0e' : '#f4f4f1');
  syncMeta();
  const themeBtn = $('#theme');
  if (themeBtn) themeBtn.addEventListener('click', () => {
    const next = isDark() ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('2x2-theme', next); } catch (e) {}
    syncMeta();
  });

  /* ---------- top bar tucks away on the way down, comes back on the way up ---------- */
  const top = $('#nav');
  if (top) {
    let lastY = scrollY, ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = scrollY;
        top.classList.toggle('hide', y > lastY + 4 && y > 240);
        if (y < lastY - 4 || y < 240) top.classList.remove('hide');
        lastY = y;
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- reveal on scroll ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  /* ---------- dock: a white capsule slides to where you are ---------- */
  const dock = $('#dock');
  if (!dock) return;
  const ind = $('.dk-ind', dock), links = $$('.dk', dock);
  let current = null;

  function mark(key) {
    if (key === current) return;
    current = key;
    const el = links.find((a) => a.dataset.s === key);
    links.forEach((a) => {
      a.classList.toggle('on', a === el);
      if (a === el) a.setAttribute('aria-current', document.body.dataset.home ? 'location' : 'page');
      else a.removeAttribute('aria-current');
    });
    dock.classList.toggle('has-on', !!el);
    if (el) place(el);
  }
  function place(el) {
    ind.style.width = el.offsetWidth + 'px';
    ind.style.transform = `translateX(${el.offsetLeft}px)`;
  }
  addEventListener('resize', () => { const el = links.find((a) => a.dataset.s === current); if (el) place(el); });
  if (document.fonts) document.fonts.ready.then(() => { const el = links.find((a) => a.dataset.s === current); if (el) place(el); });

  // on the home page, follow the section in the middle of the screen
  const spies = $$('[data-spy]');
  if (spies.length) {
    const seen = new Map();
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.dataset.spy, e.isIntersecting));
      const hit = spies.find((s) => seen.get(s.dataset.spy));
      mark(hit ? hit.dataset.spy : null);
    }, { rootMargin: '-45% 0px -50% 0px' });
    spies.forEach((s) => spy.observe(s));
  } else if (document.body.dataset.dock) {
    // other pages say which place they belong to
    ind.style.transition = 'none';
    mark(document.body.dataset.dock);
    requestAnimationFrame(() => { ind.style.transition = ''; });
  }
})();
