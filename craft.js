// Hand-built effects for the home page:
// a dot field in the hero you can push around, 2×2 rain and an agent build in Next,
// a 2×2×2 puzzle cube in FAQ that you can drag, and links and headings that decode.
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const root = document.documentElement;
  let mx = -1e4, my = -1e4;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener('pointerleave', () => { mx = my = -1e4; });
  const watch = (el, cb, margin = '120px') => {
    const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: margin });
    io.observe(el);
  };
  const ink = () => getComputedStyle(root).getPropertyValue('--ink').trim() || '#111';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const QUAD = '▖▗▘▝▚▞▙▛▜▟';

  /* ---------- Hero: a dot field. The pointer pushes dots aside; a click sends a ripple ---------- */
  (function field() {
    const hero = document.querySelector('.bn-hero');
    if (!hero || reduced) return;
    const cv = document.createElement('canvas');
    cv.className = 'dots';
    cv.setAttribute('aria-hidden', 'true');
    document.body.appendChild(cv);
    const g = cv.getContext('2d');
    let W = 0, H = 0, pts = [], on = false, raf = 0, col = ink(), waves = [];

    function size() {
      const top = hero.getBoundingClientRect().top + scrollY;
      W = document.body.clientWidth; H = hero.offsetHeight;
      cv.style.top = `${top}px`; cv.style.height = `${H}px`;
      cv.width = W * dpr; cv.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      pts = [];
      const step = 24;
      for (let y = step / 2; y < H; y += step) for (let x = step / 2; x < W; x += step) {
        const hx = x + (Math.random() - 0.5) * 4, hy = y + (Math.random() - 0.5) * 4;
        pts.push({ hx, hy, x: hx, y: hy, vx: 0, vy: 0, heat: 0 });
      }
    }
    function frame() {
      raf = on ? requestAnimationFrame(frame) : 0;
      g.clearRect(0, 0, W, H);
      const r = cv.getBoundingClientRect(), px = mx - r.left, py = my - r.top;
      g.fillStyle = col;
      for (const p of pts) {
        const dx = p.x - px, dy = p.y - py, d2 = dx * dx + dy * dy;
        if (d2 < 12100) {
          const d = Math.sqrt(d2) || 1, f = (1 - d / 110) * 2;
          p.vx += (dx / d) * f; p.vy += (dy / d) * f; p.heat = Math.min(1, p.heat + 0.12);
        }
        for (const w of waves) {
          const wx = p.hx - w.x, wy = p.hy - w.y, wd = Math.hypot(wx, wy) || 1, band = Math.abs(wd - w.r);
          if (band < 20) {
            const k = (1 - band / 20) * w.a * 2.4;
            p.vx += (wx / wd) * k; p.vy += (wy / wd) * k; p.heat = Math.min(1, p.heat + 0.25 * w.a);
          }
        }
        p.vx += (p.hx - p.x) * 0.06; p.vy += (p.hy - p.y) * 0.06;
        p.vx *= 0.8; p.vy *= 0.8;
        p.x += p.vx; p.y += p.vy; p.heat *= 0.94;
        const s = 2 + p.heat * 2;
        g.globalAlpha = 0.14 + p.heat * 0.6;
        g.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      g.globalAlpha = 1;
      waves = waves.filter((w) => { w.r += 8; w.a *= 0.965; return w.a > 0.05; });
    }
    hero.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button')) return;
      const r = cv.getBoundingClientRect();
      waves.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 0, a: 1 });
    });
    size();
    addEventListener('resize', size);
    new ResizeObserver(size).observe(hero);
    new MutationObserver(() => { col = ink(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { col = ink(); });
    watch(hero, (v) => { on = v; if (v && !raf) raf = requestAnimationFrame(frame); });
  })();

  /* ---------- Next: rain made of 2×2 quadrant blocks. It clears a pocket around the pointer ---------- */
  (function rain() {
    const sec = document.querySelector('#next');
    if (!sec || reduced) return;
    const cv = document.createElement('canvas');
    cv.className = 'rain';
    cv.setAttribute('aria-hidden', 'true');
    sec.prepend(cv);
    const g = cv.getContext('2d'), F = 16;
    let W = 0, H = 0, cols = [], on = false, raf = 0, last = 0;
    const pick = () => QUAD[(Math.random() * QUAD.length) | 0];
    function size() {
      W = cv.offsetWidth; H = cv.offsetHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = `${F - 3}px ui-monospace, Menlo, Consolas, monospace`;
      g.textBaseline = 'top';
      cols = Array.from({ length: Math.ceil(W / F) }, () => ({
        y: Math.random() * H * 1.6 - H * 0.6, sp: 0.4 + Math.random() * 0.9, len: 6 + ((Math.random() * 20) | 0),
        gl: Array.from({ length: 40 }, pick),
      }));
    }
    function frame(t) {
      raf = on ? requestAnimationFrame(frame) : 0;
      if (t - last < 60) return; // a stepped, terminal-like frame rate
      last = t;
      g.clearRect(0, 0, W, H);
      const r = cv.getBoundingClientRect(), px = mx - r.left, py = my - r.top;
      cols.forEach((c, i) => {
        c.y += c.sp * F * 0.5;
        if (c.y - c.len * F > H) { c.y = -Math.random() * 240; c.sp = 0.4 + Math.random() * 0.9; c.len = 6 + ((Math.random() * 20) | 0); }
        if (Math.random() < 0.3) c.gl[(Math.random() * 40) | 0] = pick();
        const x = i * F, head = Math.floor(c.y / F);
        for (let k = 0; k < c.len; k++) {
          const y = (head - k) * F;
          if (y < -F || y > H) continue;
          const d = Math.hypot(x + F / 2 - px, y + F / 2 - py);
          if (d < 80) continue;
          const fade = d < 130 ? (d - 80) / 50 : 1;
          g.globalAlpha = (k === 0 ? 0.85 : (1 - k / c.len) * 0.3) * fade;
          g.fillStyle = '#fff';
          g.fillText(c.gl[(head - k + 4000) % 40], x, y);
        }
      });
      g.globalAlpha = 1;
    }
    size();
    new ResizeObserver(size).observe(sec);
    watch(sec, (v) => { on = v; if (v && !raf) raf = requestAnimationFrame(frame); });
  })();

  /* ---------- Next: an agent builds the next slot, typing like a person (typo included) ---------- */
  (function agent() {
    const box = document.querySelector('.agent');
    if (!box) return;
    const out = box.querySelector('.agent-out');
    const board = box.querySelector('.agent-board');
    const cells = [...board.querySelectorAll('.ab')];
    let visible = false, waiters = [];
    watch(box, (v) => { visible = v; if (v) { waiters.forEach((w) => w()); waiters = []; } }, '0px');
    const ready = () => (visible ? Promise.resolve() : new Promise((r) => waiters.push(r)));
    const line = () => { const el = document.createElement('div'); out.appendChild(el); return el; };
    async function type(el, text, slow = 1) {
      for (const ch of text) {
        await ready();
        el.textContent += ch;
        await sleep((ch === ' ' ? 60 : 28 + Math.random() * 70) * slow);
      }
    }
    async function back(el, n) { for (let i = 0; i < n; i++) { el.textContent = el.textContent.slice(0, -1); await sleep(90); } }
    const stamp = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

    if (reduced) {
      out.textContent = '$ 2x2 build --slot 03\nslot 01  bifrost    shipped\nslot 02  frostfeed  taking bookings\nslot 03  building\nslot 04  queued\ndone. not telling yet.';
      board.classList.add('grid');
      cells[0].classList.add('on'); cells[1].classList.add('on'); cells[2].classList.add('busy'); cells[3].classList.add('wait');
      return;
    }

    async function run() {
      out.textContent = '';
      board.className = 'agent-board';
      cells.forEach((c) => { c.className = c.className.replace(/\s(on|busy|wait)\b/g, ''); c.style.setProperty('--p', 0); });
      await ready();
      let el = line(); el.className = 'ag-cmd';
      await type(el, '$ 2x2 build --slot 03', 1.3);
      await sleep(500);
      el = line(); el.textContent = `[${stamp()}] reading notes.md `; await type(el, '........ ', 0.6); el.textContent += 'ok';
      await sleep(250);
      el = line(); await type(el, `[${stamp()}] laying out a 2 × 2 grid`);
      board.classList.add('grid');
      await sleep(700);
      el = line(); await type(el, 'slot 01  bifrost    shipped', 0.5); cells[0].classList.add('on');
      await sleep(350);
      el = line(); await type(el, 'slot 02  frostfeed  taking bookings', 0.5); cells[1].classList.add('on');
      await sleep(450);
      el = line(); el.textContent = 'slot 03  '; cells[2].classList.add('busy');
      const bar = document.createElement('span'); el.appendChild(bar);
      for (let i = 0; i <= 12; i++) {
        await ready();
        bar.textContent = '█'.repeat(i) + '░'.repeat(12 - i) + `  ${Math.round(i / 12 * 100)}%`;
        cells[2].style.setProperty('--p', i / 12);
        await sleep(i === 9 ? 900 : 120 + Math.random() * 160);
      }
      el = line(); await type(el, 'naming slot 03: secer');
      await sleep(380); await back(el, 2); await sleep(200); await type(el, 'ret');
      await sleep(300);
      el = line(); await type(el, 'slot 04  queued', 0.5); cells[3].classList.add('wait');
      await sleep(500);
      el = line(); el.className = 'ag-end'; await type(el, 'done. not telling yet.', 1.2);
      await sleep(5200);
      run();
    }
    run();
  })();

  /* ---------- FAQ: a two-tone 2×2×2 cube to solve. Solved, every side shows the 2×2 mark ---------- */
  (function cube() {
    const stage = document.querySelector('.cube-stage');
    if (!stage) return;
    const cube = stage.querySelector('.cube');
    const ui = document.querySelector('.cube-ui');
    const status = ui && ui.querySelector('.cube-status');
    const counter = ui && ui.querySelector('.cube-moves');
    const C = 64; // one small cube
    // face: transform, outward normal, the face's own x and y axes in cube space, tone
    const FACES = [
      ['translateZ(32px)', [0, 0, 1], [1, 0, 0], [0, 1, 0], 'w'],
      ['rotateY(180deg) translateZ(32px)', [0, 0, -1], [-1, 0, 0], [0, 1, 0], 'k'],
      ['rotateY(90deg) translateZ(32px)', [1, 0, 0], [0, 0, -1], [0, 1, 0], 'k'],
      ['rotateY(-90deg) translateZ(32px)', [-1, 0, 0], [0, 0, 1], [0, 1, 0], 'w'],
      ['rotateX(90deg) translateZ(32px)', [0, -1, 0], [1, 0, 0], [0, 0, 1], 'w'],
      ['rotateX(-90deg) translateZ(32px)', [0, 1, 0], [1, 0, 0], [0, 0, -1], 'k'],
    ];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const I = () => [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const mul = (A, B) => A.map((r) => B[0].map((_, j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
    const app = (A, v) => A.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
    const rot = (ax, t) => {
      const c = Math.cos(t), s = Math.sin(t);
      return ax === 0 ? [[1, 0, 0], [0, c, -s], [0, s, c]] : ax === 1 ? [[c, 0, s], [0, 1, 0], [-s, 0, c]] : [[c, -s, 0], [s, c, 0], [0, 0, 1]];
    };
    const round = (A) => A.map((r) => r.map((x) => Math.round(x)));
    const same = (A, B) => A.every((r, i) => r.every((x, j) => x === B[i][j]));

    const cubies = [];
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const el = document.createElement('div');
      el.className = 'cb';
      const p0 = [x, y, z];
      FACES.forEach(([tf, n, fx, fy, tone]) => {
        const f = document.createElement('i');
        f.className = 'cf';
        f.style.transform = tf;
        if (dot(n, p0) > 0) {
          const st = document.createElement('b');
          st.className = `st st-${tone}`;
          st.style.backgroundPosition = `${dot(fx, p0) < 0 ? 0 : 100}% ${dot(fy, p0) < 0 ? 0 : 100}%`;
          f.appendChild(st);
        }
        el.appendChild(f);
      });
      cube.appendChild(el);
      cubies.push({ el, M: I(), p: p0.slice(), p0 });
    }

    let rx = -26, ry = 38, explode = 1, explodeTo = 1, twist = null, queue = [], drag = null, vy = 0;
    let on = false, raf = 0, touched = false, moves = 0, counting = false;

    function settle(t) {
      const R = round(rot(t.ax, t.dir * Math.PI / 2));
      cubies.forEach((c) => {
        if (Math.sign(c.p[t.ax]) === t.side) { c.M = round(mul(R, c.M)); c.p = app(R, c.p).map(Math.round); }
      });
    }
    const solved = () => {
      const G = cubies[0].M;
      return cubies.every((c) => same(c.M, G) && app(G, c.p0).every((v, i) => v === c.p[i]));
    };
    function say(text) { if (status) status.textContent = text; }
    function count() { if (counter) counter.textContent = `${moves} ${moves === 1 ? 'move' : 'moves'}`; }

    // Which cube face is on top, on the right and at the front, from where you're looking now
    function facing(which) {
      const V = mul(rot(0, rx * Math.PI / 180), rot(1, ry * Math.PI / 180));
      let best = null, score = -Infinity;
      for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) {
        const d = [0, 0, 0]; d[ax] = side;
        const w = app(V, d);
        const sc = which === 'front' ? w[2] : which === 'right' ? w[0] : -w[1];
        if (sc > score) { score = sc; best = { ax, side }; }
      }
      return best;
    }
    function turn(which, cw) {
      const f = facing(which);
      queue.push({ ax: f.ax, side: f.side, dir: f.side * (cw ? 1 : -1), ms: 420, user: true });
      touched = true;
      kick();
    }
    function scramble(animated) {
      const list = [];
      let last = -1;
      while (list.length < 14) {
        const ax = (Math.random() * 3) | 0;
        if (ax === last) continue;
        last = ax;
        list.push({ ax, side: Math.random() < 0.5 ? -1 : 1, dir: Math.random() < 0.5 ? -1 : 1, ms: 160 });
      }
      if (animated && !reduced) { queue.push(...list); }
      else { list.forEach(settle); if (solved()) settle(list[0]); }
      moves = 0; count();
      say('Solve it: get the 2×2 mark on every side.');
      kick();
    }

    function draw() {
      cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
      cubies.forEach((c) => {
        const inLayer = twist && Math.sign(c.p[twist.ax]) === twist.side;
        const R = inLayer ? rot(twist.ax, twist.t) : I();
        const A = mul(R, c.M);
        const t = app(R, c.p).map((v) => v * (C / 2) * explode);
        c.el.style.transform = `matrix3d(${A[0][0]},${A[1][0]},${A[2][0]},0,${A[0][1]},${A[1][1]},${A[2][1]},0,${A[0][2]},${A[1][2]},${A[2][2]},0,${t[0]},${t[1]},${t[2]},1)`;
      });
    }
    function frame(now) {
      raf = 0;
      let busy = false;
      if (!drag) {
        ry += vy; vy *= 0.92;
        if (Math.abs(vy) > 0.02) busy = true;
        if (!touched && !reduced) { ry += 0.12; busy = true; }
      }
      explode += (explodeTo - explode) * 0.14;
      if (Math.abs(explodeTo - explode) > 0.001) busy = true;
      if (!twist && queue.length) { twist = { ...queue.shift(), t: 0, start: now }; }
      if (twist) {
        busy = true;
        const k = Math.min(1, (now - twist.start) / twist.ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        twist.t = e * twist.dir * Math.PI / 2;
        if (k >= 1) {
          const t = twist;
          twist = null;
          settle(t);
          if (t.user) { moves += 1; count(); }
          if (!queue.length && t.user && solved()) {
            say(`Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}. That's a 2×2 from every side.`);
            explodeTo = 1.32;
            setTimeout(() => { explodeTo = 1; kick(); }, 520);
          }
        }
      }
      draw();
      if (on && busy) raf = requestAnimationFrame(frame);
    }
    function kick() { if (on && !raf) raf = requestAnimationFrame(frame); }

    stage.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY };
      touched = true;
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('grab');
      kick();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      ry += dx * 0.6; rx = Math.max(-80, Math.min(80, rx - dy * 0.6)); vy = dx * 0.4;
      draw();
    });
    const end = () => { drag = null; stage.classList.remove('grab'); kick(); };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);

    // Keyboard on the cube: T, R, F turn clockwise (Shift for the other way); arrows look around
    stage.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      const map = { t: 'top', u: 'top', r: 'right', f: 'front' };
      if (map[k]) { e.preventDefault(); turn(map[k], !e.shiftKey); return; }
      const look = { arrowleft: [0, -20], arrowright: [0, 20], arrowup: [12, 0], arrowdown: [-12, 0] }[k];
      if (look) { e.preventDefault(); touched = true; rx = Math.max(-80, Math.min(80, rx + look[0])); ry += look[1]; kick(); }
    });

    if (ui) {
      ui.querySelectorAll('[data-face]').forEach((b) => b.addEventListener('click', () => turn(b.dataset.face, b.dataset.cw === '1')));
      const mix = ui.querySelector('.cube-mix'), reset = ui.querySelector('.cube-reset');
      mix && mix.addEventListener('click', () => { touched = true; scramble(true); });
      reset && reset.addEventListener('click', () => {
        queue = []; twist = null;
        cubies.forEach((c) => { c.M = I(); c.p = c.p0.slice(); });
        moves = 0; count();
        say('That\'s what solved looks like. Scramble it and try.');
        explodeTo = 1.25; setTimeout(() => { explodeTo = 1; kick(); }, 420);
        kick();
      });
    }

    scramble(false);
    draw();
    watch(stage, (v) => { on = v; if (v) kick(); });
  })();

  /* ---------- Links and headings decode from scrambled letters ---------- */
  (function decode() {
    if (reduced) return;
    const LET = 'abcdefghijklmnopqrstuvwxyz';
    const plain = (el) => [...el.childNodes].every((n) => n.nodeType === 3);
    function run(el, ms) {
      if (el._dec) return;
      const txt = el.textContent;
      if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', txt);
      const t0 = performance.now();
      el._dec = true;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), n = Math.floor(k * txt.length);
        el.textContent = txt.split('').map((ch, i) => (i < n || ch === ' ' ? ch : (ch === ch.toUpperCase() ? LET[(Math.random() * 26) | 0].toUpperCase() : LET[(Math.random() * 26) | 0]))).join('');
        if (k < 1) requestAnimationFrame(step); else { el.textContent = txt; el._dec = false; }
      };
      requestAnimationFrame(step);
    }
    document.querySelectorAll('.top-links a, .dk span:last-child').forEach((el) => {
      if (!plain(el)) return;
      const host = el.closest('a') || el;
      host.addEventListener('mouseenter', () => run(el, 380));
    });
    document.querySelectorAll('.bn-sec .bn-head h2').forEach((el) => {
      if (!plain(el)) return;
      let done = false;
      watch(el, (v) => { if (v && !done) { done = true; run(el, 900); } }, '0px 0px -15% 0px');
    });
  })();
})();
