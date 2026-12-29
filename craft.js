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

  /* ---------- Next: rain made of 2×2 quadrant blocks. Click and it blows away from where you clicked ---------- */
  (function rain() {
    const sec = document.querySelector('#next');
    if (!sec || reduced) return;
    const cv = document.createElement('canvas');
    cv.className = 'rain';
    cv.setAttribute('aria-hidden', 'true');
    sec.prepend(cv);
    const g = cv.getContext('2d'), F = 16;
    let W = 0, H = 0, streams = [], sparks = [], on = false, raf = 0, last = 0;
    let ang = Math.PI / 2, aim = ang, gust = 1; // straight down to start
    const pick = () => QUAD[(Math.random() * QUAD.length) | 0];
    const snap = (v) => Math.round(v / F) * F;

    // Put a stream somewhere on the screen (fresh) or just upwind of it, so it flows in
    function spawn(st, fresh) {
      const dx = Math.cos(ang), dy = Math.sin(ang);
      let x = Math.random() * W, y = Math.random() * H;
      if (!fresh) {
        const tx = dx > 0.01 ? x / dx : dx < -0.01 ? (W - x) / -dx : Infinity;
        const ty = dy > 0.01 ? y / dy : dy < -0.01 ? (H - y) / -dy : Infinity;
        const t = Math.min(tx, ty) + Math.random() * 220;
        x -= dx * t; y -= dy * t;
      }
      st.x = x; st.y = y; st.tr = 0;
      st.sp = 0.4 + Math.random() * 0.9;
      st.len = 6 + ((Math.random() * 20) | 0);
    }
    function size() {
      W = cv.offsetWidth; H = cv.offsetHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.font = `${F - 3}px ui-monospace, Menlo, Consolas, monospace`;
      g.textBaseline = 'top';
      streams = Array.from({ length: Math.ceil(Math.max(W, H) / F) }, () => {
        const st = { gl: Array.from({ length: 40 }, pick) };
        spawn(st, true);
        return st;
      });
    }
    function frame(t) {
      raf = on ? requestAnimationFrame(frame) : 0;
      if (t - last < 60) return; // a stepped, terminal-like frame rate
      last = t;
      // swing toward the new direction the short way round, and let the gust die down
      let turn = aim - ang;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      ang += turn * 0.22;
      gust += (1 - gust) * 0.08;
      const dx = Math.cos(ang), dy = Math.sin(ang);
      const far = Math.max(0, W * dx) + Math.max(0, H * dy); // furthest corner along the flow
      g.clearRect(0, 0, W, H);
      g.fillStyle = '#fff';
      const r = cv.getBoundingClientRect(), px = mx - r.left, py = my - r.top;
      for (const st of streams) {
        const step = st.sp * F * 0.5 * gust;
        st.x += dx * step; st.y += dy * step; st.tr += step;
        // done once the tail is past the far edge, measured along the direction of travel
        if ((st.x - dx * st.len * F) * dx + (st.y - dy * st.len * F) * dy > far + F) spawn(st, false);
        if (Math.random() < 0.3) st.gl[(Math.random() * 40) | 0] = pick();
        const head = Math.floor(st.tr / F);
        let lx = NaN, ly = NaN;
        for (let k = 0; k < st.len; k++) {
          const x = snap(st.x - dx * k * F), y = snap(st.y - dy * k * F);
          if (x === lx && y === ly) continue;
          lx = x; ly = y;
          if (x < -F || x > W || y < -F || y > H) continue;
          const d = Math.hypot(x + F / 2 - px, y + F / 2 - py);
          if (d < 80) continue;
          const fade = d < 130 ? (d - 80) / 50 : 1;
          g.globalAlpha = (k === 0 ? 0.85 : (1 - k / st.len) * 0.3) * fade;
          g.fillText(st.gl[(head - k + 4000) % 40], x, y);
        }
      }
      // the little burst where you clicked
      sparks = sparks.filter((p) => {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.86; p.vy *= 0.86; p.a *= 0.8;
        g.globalAlpha = p.a;
        g.fillText(p.ch, snap(p.x), snap(p.y));
        return p.a > 0.04;
      });
      g.globalAlpha = 1;
    }

    // Click anywhere in the section (not on a link or button) and the rain heads the other way
    sec.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('a, button, input, textarea, select, summary, label')) return;
      const r = cv.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      // compare with the middle of what's on screen, so a click on the left always sends it right
      const vis = sec.getBoundingClientRect();
      const midX = W / 2, midY = (Math.max(0, -vis.top) + Math.min(H, innerHeight - vis.top)) / 2;
      const vx = midX - cx, vy = midY - cy;
      aim = Math.hypot(vx, vy) < 40 ? aim + Math.PI : Math.atan2(vy, vx);
      gust = 2.6;
      for (let i = 0; i < 14; i++) {
        const a = aim + (Math.random() - 0.5) * 1.6, sp = 6 + Math.random() * 10;
        sparks.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, a: 0.9, ch: pick() });
      }
    });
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
      ['rotateY(180deg) translateZ(32px)', [0, 0, -1], [-1, 0, 0], [0, 1, 0], 'w'],
      ['rotateY(90deg) translateZ(32px)', [1, 0, 0], [0, 0, -1], [0, 1, 0], 'k'],
      ['rotateY(-90deg) translateZ(32px)', [-1, 0, 0], [0, 0, 1], [0, 1, 0], 'k'],
      ['rotateX(90deg) translateZ(32px)', [0, -1, 0], [1, 0, 0], [0, 0, 1], 'k'],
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
      const stickers = [];
      FACES.forEach(([tf, n, fx, fy, tone]) => {
        const f = document.createElement('i');
        f.className = 'cf';
        f.style.transform = tf;
        if (dot(n, p0) > 0) {
          const st = document.createElement('b');
          const qx = Math.sign(dot(fx, p0)), qy = Math.sign(dot(fy, p0));
          const two = qx !== qy; // top-right and bottom-left: two 2s on opposite corners of every side
          st.className = `st st-${tone}${two ? ' st-2' : ''}`;
          f.appendChild(st);
          stickers.push({ n, fx, fy, tone, two });
        }
        el.appendChild(f);
      });
      cube.appendChild(el);
      cubies.push({ el, M: I(), p: p0.slice(), p0, stickers });
    }

    // Stood on a corner at 45°, the front side reads like the 2×2 mark: four diamonds, a 2 in the left and right ones.
    // A little tilt back and to the side shows the two upper faces, so it still reads as a cube.
    const TILT = 45, REST_X = -16, REST_Y = 16;
    let rx = REST_X, ry = REST_Y, explode = 1, explodeTo = 1, twist = null, queue = [], drag = null, vy = 0;
    let on = false, raf = 0, moves = 0, poked = 0, intro = false;

    function settle(t) {
      const R = round(rot(t.ax, t.dir * Math.PI / 2));
      cubies.forEach((c) => {
        if (Math.sign(c.p[t.ax]) === t.side) { c.M = round(mul(R, c.M)); c.p = app(R, c.p).map(Math.round); }
      });
    }
    // Solved means every side is one tone, with its two 2s upright, turned the same way, on opposite corners.
    // Blank stickers can face any way. Opposite sides share a tone, so this checks the picture, not piece positions.
    const solved = () => {
      const sides = {};
      for (const c of cubies) for (const st of c.stickers) {
        const key = app(c.M, st.n).join(',');
        const side = sides[key] || (sides[key] = { tone: st.tone, twos: [] });
        if (side.tone !== st.tone) return false;
        if (st.two) {
          const fx = app(c.M, st.fx), fy = app(c.M, st.fy);
          side.twos.push({ o: `${fx.join(',')}|${fy.join(',')}`, a: Math.sign(dot(fx, c.p)), b: Math.sign(dot(fy, c.p)) });
        }
      }
      return Object.values(sides).every(({ twos }) => twos.length === 2 && twos[0].o === twos[1].o
        && twos.every((t) => t.a * t.b === -1) && twos[0].a !== twos[1].a);
    };
    function say(text) { if (status) status.textContent = text; }
    function count() { if (counter) counter.textContent = `${moves} ${moves === 1 ? 'move' : 'moves'}`; }

    // Which cube face sits on the upper-left edge, the upper-right edge and the front, from where you're looking now
    function facing(which) {
      const V = mul(rot(2, TILT * Math.PI / 180), mul(rot(0, rx * Math.PI / 180), rot(1, ry * Math.PI / 180)));
      let best = null, score = -Infinity;
      for (let ax = 0; ax < 3; ax++) for (const side of [-1, 1]) {
        const d = [0, 0, 0]; d[ax] = side;
        const w = app(V, d);
        const sc = which === 'front' ? w[2] : which === 'ur' ? w[0] - w[1] : -w[0] - w[1];
        if (sc > score) { score = sc; best = { ax, side }; }
      }
      return best;
    }
    function turn(which, cw) {
      const f = facing(which);
      queue.push({ ax: f.ax, side: f.side, dir: f.side * (cw ? 1 : -1), ms: 420, user: true });
      poked = performance.now();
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
      say('Solve it: one colour per side, with its two 2s on opposite corners.');
      kick();
    }

    function draw() {
      cube.style.transform = `rotateZ(${TILT}deg) rotateX(${rx}deg) rotateY(${ry}deg)`;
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
        // Left alone, it settles back into the logo pose with whichever side is facing you
        const ty = Math.round((ry - REST_Y) / 90) * 90 + REST_Y;
        if (Math.abs(rx - REST_X) > 0.05 || Math.abs(ry - ty) > 0.05) {
          busy = true;
          if (now - poked > 1600) { rx += (REST_X - rx) * 0.07; ry += (ty - ry) * 0.07; }
        }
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
            say(`Solved in ${moves} ${moves === 1 ? 'move' : 'moves'}. Two 2s on every side.`);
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
      poked = performance.now();
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('grab');
      kick();
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      ry += dx * 0.6; rx = Math.max(-80, Math.min(80, rx - dy * 0.6)); vy = dx * 0.4;
      poked = performance.now();
      draw();
    });
    const end = () => { drag = null; poked = performance.now(); stage.classList.remove('grab'); kick(); };
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);

    // Keyboard on the cube: L, R, F turn the upper-left, upper-right and front layers (Shift for the other way); arrows look around
    stage.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      const map = { l: 'ul', r: 'ur', f: 'front' };
      if (map[k]) { e.preventDefault(); turn(map[k], !e.shiftKey); return; }
      const look = { arrowleft: [0, -20], arrowright: [0, 20], arrowup: [12, 0], arrowdown: [-12, 0] }[k];
      if (look) { e.preventDefault(); poked = performance.now(); rx = Math.max(-80, Math.min(80, rx + look[0])); ry += look[1]; kick(); }
    });

    if (ui) {
      ui.querySelectorAll('[data-face]').forEach((b) => b.addEventListener('click', () => turn(b.dataset.face, b.dataset.cw === '1')));
      const mix = ui.querySelector('.cube-mix'), reset = ui.querySelector('.cube-reset');
      mix && mix.addEventListener('click', () => { intro = true; scramble(true); });
      reset && reset.addEventListener('click', () => {
        queue = []; twist = null;
        cubies.forEach((c) => { c.M = I(); c.p = c.p0.slice(); });
        moves = 0; count();
        say('That\'s what solved looks like. Scramble it and try.');
        explodeTo = 1.25; setTimeout(() => { explodeTo = 1; kick(); }, 420);
        kick();
      });
    }

    // It arrives solved, showing the mark, then mixes itself up the first time you see it
    if (reduced) scramble(false);
    else say('This is the 2×2 mark on a cube. Watch.');
    draw();
    watch(stage, (v) => {
      on = v;
      if (v && !intro && !reduced) { intro = true; setTimeout(() => { if (!moves && !queue.length) scramble(true); }, 1800); }
      if (v) kick();
    });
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
