/* The "Next" section is built out of particles as you scroll into it.
   The particles are sampled from the section's real layout, so when they land, the page swaps
   in underneath and lines up exactly. Progress follows the scroll position, so they move as fast
   as you scroll, and come apart again if you scroll back up. */
(() => {
  const zone = document.getElementById('next');
  if (!zone || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pin = zone.querySelector('.forge-pin');
  const page = zone.querySelector('.next');
  const run = zone.querySelector('.forge-run');
  if (!pin || !page || !run) return;

  const cv = document.createElement('canvas');
  cv.className = 'forge-cv';
  cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  zone.classList.add('forge-on');

  const small = () => innerWidth < 700;
  let vw = 0, vh = 0, dpr = 1;
  let pinned = false, pinTop = 0, pinOff = 0, extra = 0;
  // in the boxes layout the Next box tears open first; the particles wait for that
  const start = parseFloat(zone.dataset.forgeStart) || 0;
  let buckets = [];          // [{ color, size, ps: Float32Array }], per particle: ox, oy, sx, sy, delay, curl, ex, ey, piece
  let pieces = [], boxes = [], pp = [];  // the heading and each tile build on their own
  let count = 0;
  let visible = false, raf = 0, forced = false, lastP = -1;
  let px = -1e4, py = -1e4, pAge = 99; // pointer, for pushing particles about

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10); // smootherstep

  /* ---------- 1. draw the real layout into two offscreen layers ---------- */
  function paint(fine, coarse, W, H, rect) {
    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const fc = fine.getContext('2d'), cc = coarse.getContext('2d');
    fc.clearRect(0, 0, W, H); cc.clearRect(0, 0, W, H);
    const shown = (el) => {
      for (let n = el; n && n !== page; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.opacity === '0' || cs.visibility === 'hidden' || cs.display === 'none') return false;
      }
      return true;
    };
    const transparent = (c) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);

    // boxes: fills, borders, images
    page.querySelectorAll('*').forEach((el) => {
      if (!shown(el)) return;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x = r.left - rect.left, y = r.top - rect.top, w = r.width, h = r.height;
      const rad = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, w / 2, h / 2);

      if (el.tagName === 'IMG' && el.complete && el.naturalWidth) {
        fc.save();
        fc.beginPath(); fc.roundRect(x, y, w, h, rad); fc.clip();
        fc.drawImage(el, x, y, w, h);
        fc.restore();
        return;
      }
      const bg = cs.backgroundColor;
      if (!transparent(bg) && bg !== bodyBg) {
        const layer = w * h > 2400 ? cc : fc;
        layer.fillStyle = bg;
        layer.beginPath(); layer.roundRect(x, y, w, h, rad); layer.fill();
      }
      const bw = parseFloat(cs.borderTopWidth) || 0;
      const same = cs.borderTopWidth === cs.borderBottomWidth && cs.borderLeftWidth === cs.borderTopWidth;
      fc.setLineDash(cs.borderTopStyle === 'dashed' ? [5, 4] : []);
      if (bw && same && cs.borderTopStyle !== 'none' && !transparent(cs.borderTopColor)) {
        fc.strokeStyle = cs.borderTopColor; fc.lineWidth = Math.max(bw, 1.5);
        fc.beginPath(); fc.roundRect(x + bw / 2, y + bw / 2, w - bw, h - bw, Math.max(rad - bw / 2, 0)); fc.stroke();
      } else {
        // single edges, like the line above each heading or the dashes under "Slot open"
        [['Top', y], ['Bottom', y + h]].forEach(([side, ly]) => {
          const sw = parseFloat(cs[`border${side}Width`]) || 0;
          if (!sw || cs[`border${side}Style`] === 'none' || transparent(cs[`border${side}Color`])) return;
          fc.setLineDash(cs[`border${side}Style`] === 'dashed' ? [5, 4] : []);
          fc.strokeStyle = cs[`border${side}Color`]; fc.lineWidth = Math.max(sw, 1.5);
          fc.beginPath(); fc.moveTo(x, ly); fc.lineTo(x + w, ly); fc.stroke();
        });
      }
      fc.setLineDash([]);
    });

    // words, drawn where the browser actually put them
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const hasSpacing = 'letterSpacing' in fc;
    for (let node; (node = walker.nextNode());) {
      const el = node.parentElement;
      if (!el || !shown(el)) continue;
      const cs = getComputedStyle(el);
      fc.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      if (hasSpacing) fc.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
      fc.fillStyle = cs.color;
      fc.textBaseline = 'alphabetic';
      const m = fc.measureText('Hg');
      const asc = m.fontBoundingBoxAscent || parseFloat(cs.fontSize) * 0.8;
      const desc = m.fontBoundingBoxDescent || parseFloat(cs.fontSize) * 0.2;
      const upper = cs.textTransform === 'uppercase';
      const text = node.textContent;
      const re = /\S+/g;
      for (let hit; (hit = re.exec(text));) {
        range.setStart(node, hit.index);
        range.setEnd(node, hit.index + hit[0].length);
        const rs = range.getClientRects();
        if (!rs.length) continue;
        const r = rs[0];
        const word = upper ? hit[0].toUpperCase() : hit[0];
        const base = r.top - rect.top + (r.height - (asc + desc)) / 2 + asc;
        fc.fillText(word, r.left - rect.left, base);
      }
    }
  }

  /* ---------- 2. turn the layers into particles ---------- */
  function sample(layer, W, H, step, fineLayer, map) {
    const data = layer.getContext('2d').getImageData(0, 0, W, H).data;
    let n = 0;
    for (let y = Math.floor(step / 2); y < H; y += step) {
      for (let x = Math.floor(step / 2); x < W; x += step) {
        const i = (y * W + x) * 4;
        const a = data[i + 3];
        if (a < 90) continue;
        // a few shared colours keeps drawing fast
        const q = (v) => Math.min(255, Math.round(v / 24) * 24);
        const key = `${fineLayer ? 'f' : 'c'}${q(data[i])},${q(data[i + 1])},${q(data[i + 2])},${a > 200 ? 1 : 0.6}`;
        let b = map.get(key);
        if (!b) { b = { color: `rgba(${q(data[i])},${q(data[i + 1])},${q(data[i + 2])},${a > 200 ? 1 : 0.6})`, fine: fineLayer, pts: [] }; map.set(key, b); }
        b.pts.push(x, y);
        n++;
      }
    }
    return n;
  }

  function build() {
    vw = innerWidth; vh = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(vw * dpr); cv.height = Math.round(vh * dpr);

    // pin the section in the middle of the screen while it builds, if it fits
    run.style.height = '0px';
    const h = pin.offsetHeight;
    pinned = h < vh - 90;
    pinTop = pinned ? Math.max(70, Math.round((vh - h) / 2)) : 0;
    extra = pinned ? Math.round(vh * ((small() ? 0.75 : 0.95) + start)) : 0;
    zone.classList.toggle('pinned', pinned);
    pin.style.top = pinned ? pinTop + 'px' : '';
    run.style.height = extra + 'px';
    // measure where the pin sits unstuck: the page may load already scrolled (reload, back button)
    pin.style.position = 'static';
    pinOff = pin.getBoundingClientRect().top - zone.getBoundingClientRect().top;
    pin.style.position = '';

    // paint the layout with the page shown and still, then hide it again
    zone.classList.add('forge-measure');
    pieces = [...page.querySelectorAll(':scope > .head, .slots > .hub, .slots > .tile')];
    pieces.forEach((el) => { el.style.opacity = ''; });
    const rect = page.getBoundingClientRect();
    boxes = pieces.map((el) => {
      const r = el.getBoundingClientRect();
      return { x: r.left - rect.left, y: r.top - rect.top, w: r.width, h: r.height };
    });
    pp = pieces.map(() => -1);
    const W = Math.ceil(rect.width), H = Math.ceil(rect.height);
    const fine = document.createElement('canvas'), coarse = document.createElement('canvas');
    fine.width = coarse.width = W; fine.height = coarse.height = H;
    paint(fine, coarse, W, H, rect);
    zone.classList.remove('forge-measure');

    const cap = small() ? 3200 : 7000;
    let step = small() ? 3 : 3, map, n;
    do {
      map = new Map();
      n = sample(fine, W, H, step, true, map);
      n += sample(coarse, W, H, step * 3, false, map);
      step++;
    } while (n > cap && step < 9);
    const size = step - 1;

    // give each particle somewhere to come from, and when to leave
    count = n;
    buckets = [...map.values()].sort((a, b) => a.fine - b.fine).map((b) => {
      const k = b.pts.length / 2, ps = new Float32Array(k * 9);
      for (let j = 0; j < k; j++) {
        const ox = b.pts[j * 2], oy = b.pts[j * 2 + 1];
        const o = j * 9;
        let pc = boxes.findIndex((q) => ox >= q.x && ox <= q.x + q.w && oy >= q.y && oy <= q.y + q.h);
        if (pc < 0) pc = 0;
        const q = boxes[pc] || { x: 0, y: 0, w: W, h: H };
        ps[o] = ox; ps[o + 1] = oy;
        ps[o + 2] = (Math.random() - 0.5) * vw * 0.9 + (ox - W / 2) * 0.4; // start, relative to target
        ps[o + 3] = vh * (0.3 + Math.random() * 0.55);
        ps[o + 4] = ((oy - q.y) / q.h) * 0.28 + ((ox - q.x) / q.w) * 0.1 + Math.random() * 0.14; // when it sets off
        ps[o + 5] = (Math.random() - 0.5) * 140; // a little sideways drift on the way
        ps[o + 6] = 0; ps[o + 7] = 0; // pushed by the pointer
        ps[o + 8] = pc;
      }
      return { color: b.color, size: b.fine ? Math.max(size * 0.78, 1.6) : 2, ps };
    });
    lastP = -1;
    pp = pieces.map(() => -1);
    frame();
  }

  /* ---------- 3. scroll position → how built each piece is ---------- */
  // If the section fits on screen it pins in place and builds as one piece while you scroll.
  // If it's taller than the screen, each piece builds as it rises into view instead.
  function progress(by) {
    if (forced) return pieces.map(() => 1);
    if (pinned) {
      const t = -(zone.getBoundingClientRect().top + pinOff);
      const t0 = start ? start * vh - pinOff : -vh * 0.92, t1 = -pinTop + extra * 0.82;
      const p = clamp((t - t0) / (t1 - t0), 0, 1);
      return pieces.map(() => p);
    }
    const gate = start ? clamp((-zone.getBoundingClientRect().top - start * vh * 0.5) / (vh * 0.4), 0, 1) : 1;
    return boxes.map((q) => Math.min(gate, clamp((vh * 0.96 - (by + q.y)) / (vh * 0.5), 0, 1)));
  }

  function frame() {
    raf = 0;
    const rect = page.getBoundingClientRect();
    const bx = rect.left, by = rect.top;
    const now = progress(by);
    let live = false, done = true, changed = false;
    now.forEach((p, i) => {
      if (p > 0 && p < 1) live = true;
      if (p < 1) done = false;
      if (p !== pp[i]) {
        changed = true;
        pp[i] = p;
        const o = smooth(0.9, 1, p);
        pieces[i].style.opacity = o.toFixed(3);
      }
    });
    zone.classList.toggle('formed', done);

    const moving = pAge < 40;
    if (!live) {
      if (changed || lastP !== 0) ctx.clearRect(0, 0, cv.width, cv.height);
      lastP = 0;
      if (visible && moving) { pAge++; raf = requestAnimationFrame(frame); }
      return;
    }
    lastP = 1;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);
    const fade = now.map((p) => 1 - smooth(0.93, 1, p));
    const R = small() ? 60 : 80, R2 = R * R;
    let settling = false;

    for (const b of buckets) {
      ctx.fillStyle = b.color;
      const ps = b.ps, s = b.size, hs = s / 2;
      for (let o = 0; o < ps.length; o += 9) {
        const pc = ps[o + 8], p = now[pc];
        if (p <= 0 || p >= 1) continue;
        const k = ease(clamp((p - ps[o + 4]) / (0.88 - ps[o + 4]), 0, 1)); // every particle has landed by 0.88
        const inv = 1 - k;
        let x = bx + ps[o] + ps[o + 2] * inv + ps[o + 5] * Math.sin(k * Math.PI);
        let y = by + ps[o + 1] + ps[o + 3] * inv;
        // the pointer nudges particles out of the way, and they drift back
        const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
        if (d2 < R2) {
          const d = Math.sqrt(d2) || 1;
          const f = (1 - d / R) * 6;
          ps[o + 6] += (dx / d) * f; ps[o + 7] += (dy / d) * f;
        }
        ps[o + 6] *= 0.9; ps[o + 7] *= 0.9;
        if (ps[o + 6] > 0.1 || ps[o + 6] < -0.1 || ps[o + 7] > 0.1 || ps[o + 7] < -0.1) settling = true;
        x += ps[o + 6]; y += ps[o + 7];
        if (x < -4 || y < -4 || x > vw + 4 || y > vh + 4) continue;
        ctx.globalAlpha = fade[pc] * Math.min(1, k * 4 + 0.15);
        ctx.fillRect(x - hs, y - hs, s, s);
      }
    }
    ctx.globalAlpha = 1;
    pAge++;
    if (visible && (settling || moving)) raf = requestAnimationFrame(frame);
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };

  /* ---------- wiring ---------- */
  new IntersectionObserver((es) => {
    visible = es[0].isIntersecting;
    if (visible) ask();
    else { ctx.clearRect(0, 0, cv.width, cv.height); lastP = -1; }
  }, { rootMargin: '20% 0px 20% 0px' }).observe(zone);

  addEventListener('scroll', () => { if (visible) ask(); }, { passive: true });
  addEventListener('pointermove', (e) => { px = e.clientX; py = e.clientY; pAge = 0; if (visible) ask(); }, { passive: true });
  addEventListener('pointerdown', (e) => { px = e.clientX; py = e.clientY; pAge = 0; if (visible) ask(); }, { passive: true });
  document.addEventListener('pointerleave', () => { px = py = -1e4; });

  // keyboard users land on a finished section, never a half-built one
  zone.addEventListener('focusin', () => { forced = true; ask(); });
  zone.addEventListener('focusout', (e) => { if (!zone.contains(e.relatedTarget)) { forced = false; ask(); } });

  let rt = 0;
  const rebuild = () => { clearTimeout(rt); rt = setTimeout(build, 180); };
  let lastW = innerWidth;
  addEventListener('resize', () => {
    // phones fire resize when the address bar slides; only rebuild on a real width change or a big height change
    if (innerWidth !== lastW || Math.abs(innerHeight - vh) > 120) { lastW = innerWidth; rebuild(); }
  });
  new MutationObserver(rebuild).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', rebuild);
  zone.addEventListener('click', (e) => { if (e.target.closest('.slot.open')) setTimeout(rebuild, 700); });

  const go = () => (document.fonts ? document.fonts.ready : Promise.resolve()).then(build);
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
  build(); // a first pass straight away so nothing flashes, refined once fonts and images are in
})();
