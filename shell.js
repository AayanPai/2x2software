(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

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

  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  $$('.reveal').forEach((el) => io.observe(el));

  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ring = document.createElement('i');
    ring.className = 'cur';
    ring.setAttribute('aria-hidden', 'true');
    document.body.appendChild(ring);

    const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
    if (chromium) {
      const S = 46, cv = document.createElement('canvas');
      cv.width = cv.height = S;
      const g = cv.getContext('2d'), img = g.createImageData(S, S);
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const nx = (x + 0.5) / S * 2 - 1, ny = (y + 0.5) / S * 2 - 1, d = Math.hypot(nx, ny);
        let dx = 0, dy = 0;
        if (d < 1) {

          const f = -0.84 * (1 - d * d);
          dx = nx * f; dy = ny * f;
        }
        const o = (y * S + x) * 4;
        img.data[o] = 128 + dx * 127; img.data[o + 1] = 128 + dy * 127; img.data[o + 2] = 128; img.data[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
      const map = cv.toDataURL();
      const ch = (c, sc) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/>` +
        `<feColorMatrix in="d${c}" type="matrix" values="${c === 'r' ? '1 0 0 0 0' : '0 0 0 0 0'} ${c === 'g' ? '0 1 0 0 0' : '0 0 0 0 0'} ${c === 'b' ? '0 0 1 0 0' : '0 0 0 0 0'} 0 0 0 1 0" result="${c}"/>`;
      const box = document.createElement('div');
      box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
      box.innerHTML = `<svg width="0" height="0"><filter id="cur-lens" x="0" y="0" width="${S}" height="${S}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
        `<feImage href="${map}" x="0" y="0" width="${S}" height="${S}" preserveAspectRatio="none" result="map"/>` +
        ch('r', 30) + ch('g', 34) + ch('b', 38) +
        `<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/></filter></svg>`;
      document.body.appendChild(box);
      document.documentElement.classList.add('lens');
    }
    const HOT = 'a, button, summary, label, select, [role="tab"], [role="radio"], .shot';
    const TYPE = 'input, textarea, [contenteditable="true"]';
    let mx = 0, my = 0, rx = 0, ry = 0, seen = false;

    const mags = new Map();
    const MAG = '.btn, .hub, .theme, .cmd-open, .seg-b, .zoom-btn';

    let raf = 0;
    const loop = () => {
      raf = 0;
      let busy = false;
      const vx = (mx - rx) * 0.2, vy = (my - ry) * 0.2;
      rx += vx; ry += vy;

      const sp = Math.hypot(vx, vy), k = Math.min(0.28, sp / 90);
      const ang = Math.atan2(vy, vx) * 57.2958;
      ring.style.transform = k > 0.01
        ? `translate3d(${rx}px, ${ry}px, 0) rotate(${ang.toFixed(1)}deg) scale(${(1 + k).toFixed(3)}, ${(1 - k * 0.6).toFixed(3)}) rotate(${(-ang).toFixed(1)}deg)`
        : `translate3d(${rx}px, ${ry}px, 0)`;
      if (Math.abs(mx - rx) + Math.abs(my - ry) > 0.2) busy = true;
      mags.forEach((m, el) => {
        m.x += (m.tx - m.x) * 0.18; m.y += (m.ty - m.y) * 0.18;
        el.style.translate = `${m.x.toFixed(2)}px ${m.y.toFixed(2)}px`;
        if (Math.abs(m.tx - m.x) + Math.abs(m.ty - m.y) > 0.05) busy = true;
        else if (!m.tx && !m.ty) { el.style.translate = ''; mags.delete(el); }
      });
      if (busy) raf = requestAnimationFrame(loop);
    };
    const kick = () => { if (!raf) raf = requestAnimationFrame(loop); };

    let magEl = null;
    const release = () => { if (magEl) { const m = mags.get(magEl); if (m) { m.tx = 0; m.ty = 0; } magEl = null; } };

    const ISLAND = '.dock, .top';
    const MEDIA = 'img, svg, video, picture, canvas:not(.warp):not(.cells):not(.forge-cv)';
    const STOP = new Set(['BODY', 'HTML', 'MAIN', 'SECTION', 'FOOTER']);
    const textAt = (x, y) => {
      let node = null, off = 0;
      if (document.caretPositionFromPoint) {
        const p = document.caretPositionFromPoint(x, y);
        if (p) { node = p.offsetNode; off = p.offset; }
      } else if (document.caretRangeFromPoint) {
        const r = document.caretRangeFromPoint(x, y);
        if (r) { node = r.startContainer; off = r.startOffset; }
      }
      if (!node || node.nodeType !== 3) return false;
      const rg = document.createRange();
      for (const o of [off - 1, off]) {
        if (o < 0 || o >= node.length || !node.data[o].trim()) continue;
        rg.setStart(node, o); rg.setEnd(node, o + 1);
        const b = rg.getBoundingClientRect();
        if (x >= b.left - 3 && x <= b.right + 3 && y >= b.top - 2 && y <= b.bottom + 2) return true;
      }
      return false;
    };
    const solid = (el) => {
      for (; el && !STOP.has(el.tagName) && !el.classList.contains('box') && !el.classList.contains('wrap') && !el.classList.contains('gate'); el = el.parentElement) {
        const cs = getComputedStyle(el);
        const bg = cs.backgroundColor;
        if ((bg && bg !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(bg)) || cs.backgroundImage !== 'none') return true;
        if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && !/rgba\([^)]*,\s*0\)$/.test(cs.borderTopColor)) return true;
      }
      return false;
    };
    const touching = (t, x, y) => !!t && (t.closest(HOT) || t.closest(MEDIA) || textAt(x, y) || solid(t));
    const sense = (t, x, y) => {
      const island = !!(t && t.closest(ISLAND));
      ring.classList.toggle('isl', island);
      ring.classList.toggle('obj', !island && touching(t, x, y));
      ring.classList.toggle('hot', !island && !!(t && t.closest(HOT)));
      ring.classList.toggle('txt', !!(t && t.closest(TYPE)));
      ring.classList.toggle('dark', !!(t && t.closest('.t-bif, .t-cad, .cad-end, .cad-banner, .lb, .btn-solid, .box-work, .box-next')));
    };
    let senseRaf = 0;
    addEventListener('scroll', () => {
      if (!seen || senseRaf) return;
      senseRaf = requestAnimationFrame(() => { senseRaf = 0; sense(document.elementFromPoint(mx, my), mx, my); });
    }, { passive: true });

    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      mx = e.clientX; my = e.clientY;
      if (!seen) { rx = mx; ry = my; seen = true; }
      ring.classList.add('on');
      const t = e.target instanceof Element ? e.target : null;
      sense(t, mx, my);

      const el = t && t.closest(MAG);
      if (el !== magEl) release();
      if (el) {
        magEl = el;
        const r = el.getBoundingClientRect();
        const pull = el.classList.contains('hub') ? 0.12 : 0.22;
        const m = mags.get(el) || { x: 0, y: 0, tx: 0, ty: 0 };
        m.tx = Math.max(-9, Math.min(9, (mx - (r.left + r.width / 2)) * pull));
        m.ty = Math.max(-7, Math.min(7, (my - (r.top + r.height / 2)) * pull));
        mags.set(el, m);
      }
      kick();
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { ring.classList.remove('on'); release(); kick(); });
    addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') { ring.classList.add('down'); return; }

      const tap = document.createElement('i');
      tap.className = 'tap';
      tap.setAttribute('aria-hidden', 'true');
      tap.style.left = e.clientX + 'px';
      tap.style.top = e.clientY + 'px';
      document.body.appendChild(tap);
      tap.addEventListener('animationend', () => tap.remove());
    }, { passive: true });
    addEventListener('pointerup', () => ring.classList.remove('down'), { passive: true });

    const dia = $('.dia');
    const hero = $('.hero');
    if (dia && hero) {
      const lean = (x, y) => {
        const r = dia.getBoundingClientRect();
        const nx = Math.max(-1, Math.min(1, (x - (r.left + r.width / 2)) / (r.width * 0.9)));
        const ny = Math.max(-1, Math.min(1, (y - (r.top + r.height / 2)) / (r.height * 0.9)));
        dia.style.setProperty('--ry', (nx * 9).toFixed(2) + 'deg');
        dia.style.setProperty('--rx', (-ny * 9).toFixed(2) + 'deg');
      };
      const rest = () => { dia.style.setProperty('--ry', '0deg'); dia.style.setProperty('--rx', '0deg'); };
      hero.addEventListener('pointermove', (e) => lean(e.clientX, e.clientY), { passive: true });
      hero.addEventListener('pointerdown', (e) => lean(e.clientX, e.clientY), { passive: true });
      hero.addEventListener('pointerleave', rest);
      hero.addEventListener('pointercancel', rest);
      hero.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') setTimeout(rest, 450); });
    }
  }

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

    ind.style.transition = 'none';
    mark(document.body.dataset.dock);
    requestAnimationFrame(() => { ind.style.transition = ''; });
  }
})();

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const root = document.documentElement;
  let target = scrollY, cur = scrollY, raf = 0;
  const max = () => root.scrollHeight - innerHeight;
  const inner = (el) => {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      const o = getComputedStyle(el).overflowY;
      if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight + 1) return true;
    }
    return false;
  };
  function step() {
    cur += (target - cur) * 0.13;
    if (Math.abs(target - cur) < 0.4) cur = target;
    scrollTo({ top: cur, behavior: 'instant' });
    raf = cur !== target ? requestAnimationFrame(step) : 0;
  }
  addEventListener('wheel', (e) => {
    if (e.ctrlKey || e.defaultPrevented || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    if (root.style.overflow === 'hidden' || document.querySelector('dialog[open]') || inner(e.target)) return;
    const d = e.deltaY * (e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? innerHeight : 1);
    e.preventDefault();
    if (!raf) target = cur = scrollY;
    target = Math.max(0, Math.min(max(), target + d));
    if (!raf) raf = requestAnimationFrame(step);
  }, { passive: false });
  addEventListener('scroll', () => { if (!raf) target = cur = scrollY; }, { passive: true });
  addEventListener('keydown', () => { if (raf) { cancelAnimationFrame(raf); raf = 0; } });
})();
