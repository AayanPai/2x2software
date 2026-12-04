/* The dive. A page is the 2×2 logo, and scrolling takes you inside it.
   Each section marked data-box is one box of the four. Gates sit between them:
   a screen that stays put while you scroll, where the camera pulls back out,
   the 2×2 turns a quarter, and dives into the next box. Everything follows the
   scroll position, so it moves as fast as you scroll and runs backwards too.

   Markup:  <section data-box="Work" data-box-s="Bifrost and Cadencely" data-box-tone="dark" data-box-art="products">
            <div class="gate"></div>   (before the first box, between boxes, and class="gate gate-out" after the last)
   Pages with fewer than four sections can fill the other boxes with data-extra on the first gate. */
(() => {
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (p, a, b) => ease(clamp((p - a) / (b - a)));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- reading pages: a small 2×2 that fills in as you read ---------- */
  if (document.body.dataset.read !== undefined) {
    const hud = document.createElement('div');
    hud.className = 'hud read show';
    hud.setAttribute('aria-hidden', 'true');
    hud.innerHTML = '<div class="hud-q">' + [0, 1, 2, 3].map((i) => `<i class="hc" style="grid-area:${['1 / 1', '1 / 2', '2 / 2', '2 / 1'][i]}"></i>`).join('') + '</div>';
    document.body.appendChild(hud);
    const q = hud.firstChild, cs = [...q.children];
    let raf = 0;
    const f = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - innerHeight;
      const p = max > 0 ? clamp(scrollY / max) : 1;
      cs.forEach((c, i) => c.classList.toggle('on', p >= (i + 0.5) / 4 || p > 0.985));
      if (!reduced) q.style.transform = `rotate(${(p * 180).toFixed(1)}deg)`;
    };
    addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(f); }, { passive: true });
    f();
  }

  const gates = [...document.querySelectorAll('.gate')];
  const boxes = [...document.querySelectorAll('[data-box]')].slice(0, 4);
  if (!gates.length || !boxes.length || reduced) return;
  document.documentElement.classList.add('dive-on');

  // where each box sits in the 2×2, in quarter-cell units. A quarter turn clockwise
  // brings the next one round to the top left, which is where the camera dives in.
  const AT = [[-1, -1], [-1, 1], [1, 1], [1, -1]];
  const CELLS = boxes.map((b, i) => ({
    el: b, id: b.id, n: b.dataset.boxN || String(i + 1).padStart(2, '0'),
    t: b.dataset.box, s: b.dataset.boxS || '', tone: b.dataset.boxTone || ((b.className.match(/(?:^|\s)tone-(\w+)/) || [])[1]) || 'surface', art: b.dataset.boxArt || '',
  }));
  let extra = [];
  try { extra = JSON.parse(gates[0].dataset.extra || '[]'); } catch (e) {}
  extra.forEach((x, k) => { if (CELLS.length < 4) CELLS.push({ el: null, id: '', n: x.n || String(CELLS.length + 1).padStart(2, '0'), t: x.t, s: x.s || '', tone: x.tone || 'surface', art: x.art || '' }); });
  while (CELLS.length < 4) CELLS.push({ el: null, id: '', n: '', t: '', s: '', tone: 'empty', art: '' });
  CELLS.forEach((c, i) => { c.at = AT[i]; });

  /* ---------- small drawings that say what's inside each box ---------- */
  const img = (src, cls = '') => `<img class="${cls}" src="${src}" alt="" width="40" height="40" loading="lazy" decoding="async">`;
  const ART = {
    products: () => `<span class="art-pair"><span class="art-chip a-bif">${img('assets/bifrost-mark.png')}</span><span class="art-chip a-cad">${img('assets/cadencely-mark.webp', 'round')}</span></span>`,
    matrix: () => '<svg viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="6" class="s"/><path d="M20 1v38M1 20h38" class="s"/><rect x="21" y="2" width="17" height="17" rx="4" class="f2"/><circle cx="29" cy="11" r="4.2" class="acc"/></svg>',
    slots: () => '<svg viewBox="0 0 40 40"><rect x="1" y="1" width="18" height="18" rx="4" class="f"/><rect x="21" y="1" width="18" height="18" rx="4" class="f"/><rect x="1.5" y="21.5" width="17" height="17" rx="4" class="d"/><rect x="21.5" y="21.5" width="17" height="17" rx="4" class="d"/><circle cx="20" cy="20" r="3" class="acc"/></svg>',
    hello: () => '<svg viewBox="0 0 40 40"><rect x="2" y="7" width="36" height="26" rx="6" class="s"/><path d="M4 10l16 12 16-12" class="s"/><circle cx="34" cy="8" r="4.5" class="acc"/></svg>',
    steps: () => '<svg viewBox="0 0 40 40"><path d="M6 30 20 20 34 10" class="s"/><circle cx="6" cy="30" r="4" class="f"/><circle cx="20" cy="20" r="4" class="f"/><circle cx="34" cy="10" r="5" class="acc"/></svg>',
    plans: () => '<svg viewBox="0 0 40 40"><rect x="3" y="22" width="9" height="15" rx="2.5" class="f"/><rect x="15.5" y="14" width="9" height="23" rx="2.5" class="f"/><rect x="28" y="4" width="9" height="33" rx="2.5" class="acc"/></svg>',
    screens: () => '<svg viewBox="0 0 40 40"><rect x="2" y="4" width="26" height="20" rx="4" class="s"/><rect x="12" y="15" width="26" height="20" rx="4" class="f2 s"/><circle cx="17" cy="20" r="1.6" class="acc"/></svg>',
    status: () => '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" class="s"/><path d="M20 9v11l7 5" class="s"/><circle cx="20" cy="20" r="2.6" class="acc"/></svg>',
    board: () => '<svg viewBox="0 0 40 40"><rect x="1" y="1" width="38" height="38" rx="6" class="s"/><path d="M20 1v38M1 20h38" class="s"/><rect x="5" y="7" width="11" height="5" rx="2.5" class="f"/><rect x="24" y="26" width="12" height="5" rx="2.5" class="acc"/><rect x="23" y="8" width="9" height="5" rx="2.5" class="f"/></svg>',
    mark: () => img('assets/2x2-mark.png', 'art-mark'),
    bifrost: () => `<span class="art-chip a-bif">${img('assets/bifrost-mark.png')}</span>`,
    cadencely: () => `<span class="art-chip a-cad">${img('assets/cadencely-mark.webp', 'round')}</span>`,
  };

  let vw = innerWidth, vh = innerHeight;
  const last = CELLS.filter((c) => c.el).length - 1;

  /* ---------- build a stage inside every gate ---------- */
  const G = gates.map((gate) => {
    // which box is before this gate, and which comes after
    let from = -1, to = -1;
    CELLS.forEach((c, i) => {
      if (!c.el) return;
      if (c.el.compareDocumentPosition(gate) & Node.DOCUMENT_POSITION_FOLLOWING) from = i;
      else if (to < 0) to = i;
    });
    const kind = from < 0 ? 'in' : to < 0 ? 'out' : 'mid';
    const stage = document.createElement('div');
    stage.className = 'gate-stage';
    const dots = document.createElement('div');
    dots.className = 'gs-dots';
    stage.appendChild(dots);
    const tilt = document.createElement('div');
    tilt.className = 'dq-tilt';
    const dq = document.createElement('div');
    dq.className = 'dq';
    CELLS.forEach((c, i) => {
      const cell = document.createElement(c.id ? 'a' : 'div');
      // a sealed box stays black until you've been inside it; after that it stays open
      const tone = c.tone === 'sealed' ? (from >= i ? 'blue open' : 'dark sealed') : c.tone;
      cell.className = `dc tone-${tone}`;
      if (c.id) { cell.href = '#' + c.id; cell.tabIndex = -1; }
      cell.style.gridArea = `${c.at[1] < 0 ? 1 : 2} / ${c.at[0] < 0 ? 1 : 2}`;
      if (c.t) {
        cell.innerHTML = `<span class="dc-in">${ART[c.art] ? `<span class="dc-art">${ART[c.art]()}</span>` : ''}` +
          `<span class="dc-n">${c.n}</span><span class="dc-t">${c.t}</span>${c.s ? `<span class="dc-s">${c.s}</span>` : ''}</span>`;
      }
      dq.appendChild(cell);
    });
    const hub = document.createElement('span');
    hub.className = 'dq-hub';
    hub.innerHTML = '<img src="assets/2x2-mark.png" alt="" width="40" height="40">';
    dq.appendChild(hub);
    tilt.appendChild(dq);
    stage.appendChild(tilt);
    const cap = document.createElement('p');
    cap.className = 'gate-cap';
    cap.textContent = gate.dataset.cap || (kind === 'in' ? 'Scroll to step inside' : kind === 'out' ? "That's the whole 2×2." : `${CELLS[to].n} / 0${last + 1} · ${CELLS[to].t}`);
    stage.appendChild(cap);
    gate.appendChild(stage);
    if (kind === 'in') gate.classList.add('gate-in');
    if (kind === 'out') gate.classList.add('gate-out');
    return { gate, kind, from, to, stage, dots, tilt, dq, cap, Q: 0, d: 0, S: 1, dip: 0.07, last: '', rx: 0, ry: 0, tx: 0, ty: 0 };
  });

  function measure() {
    vw = innerWidth; vh = innerHeight;
    G.forEach((g) => {
      const Q = Math.min(vw * (vw < 700 ? 0.8 : 0.6), vh * 0.56, 560);
      const gap = Math.max(6, Q * 0.03);
      const c = (Q - gap) / 2;
      g.Q = Q;
      g.d = (c + gap) / 2; // from the middle of the 2×2 to the middle of a cell
      g.S = (Math.max(vw, vh) * 1.08) / c;
      // halfway through a turn the 2×2 is a diamond, wider than a square: shrink enough to fit
      g.dip = clamp(1 - (Math.min(vw, vh) * 0.94) / (Q * Math.SQRT2), 0.07, 0.4);
      g.stage.style.setProperty('--q', Q + 'px');
      g.stage.style.setProperty('--g', gap + 'px');
    });
  }

  /* ---------- the camera ---------- */
  // zoom u: 0 = whole 2×2 in view, 1 = cell `ci` fills the screen
  function cam(g, th, ci, u, base = 1) {
    const r = (th * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
    let tx = 0, ty = 0, s = base;
    if (ci != null && ci >= 0 && u > 0) {
      const fx = CELLS[ci].at[0] * g.d, fy = CELLS[ci].at[1] * g.d;
      const rx = fx * co - fy * si, ry = fx * si + fy * co;
      s = Math.pow(g.S, u);
      tx = rx * (1 - u - s); ty = ry * (1 - u - s);
    }
    return { th, s, tx, ty };
  }

  // what each gate shows at progress p (0 → 1)
  function state(g, p) {
    let st;
    if (g.kind === 'in') {
      // the logo as a diamond, squares up and turns to face the first box, then dives in
      const turn = seg(p, 0.1, 0.42), zin = seg(p, 0.42, 0.94);
      const end = g.to * 90;
      // turned 45° the 2×2 is wider, so it starts smaller and grows as it squares up
      st = cam(g, 45 + (end - 45) * turn, g.to, zin, 0.72 + 0.28 * turn);
      st.cap = 1 - smooth(0.06, 0.2, p);
    } else if (g.kind === 'out') {
      // back out of the last box, and turn the 2×2 back into the logo
      const zout = seg(p, 0.05, 0.42), turn = seg(p, 0.42, 0.78);
      const start = g.from * 90, end = Math.ceil((start + 1) / 360) * 360 + 45;
      st = cam(g, start + (end - start) * turn, g.from, 1 - zout, 1 - 0.28 * turn);
      st.cap = smooth(0.7, 0.86, p);
    } else {
      // between two boxes: pull back, turn to the next one, dive in
      const a = g.from * 90, b = g.to * 90;
      const zout = seg(p, 0.05, 0.37), turn = seg(p, 0.37, 0.63), zin = seg(p, 0.63, 0.95);
      if (p < 0.37) st = cam(g, a, g.from, 1 - zout);
      else if (p < 0.63) st = cam(g, a + (b - a) * turn, null, 0, 1 - g.dip * Math.sin(Math.PI * turn));
      else st = cam(g, b, g.to, zin);
      st.cap = smooth(0.3, 0.4, p) * (1 - smooth(0.6, 0.7, p));
    }
    return st;
  }

  function paint(g, p) {
    const st = state(g, p);
    const key = `${st.th.toFixed(2)}|${st.s.toFixed(4)}|${st.tx.toFixed(1)}|${st.ty.toFixed(1)}|${st.cap.toFixed(2)}`;
    if (key === g.last) return st;
    g.last = key;
    g.dq.style.transform = `translate(${st.tx.toFixed(2)}px, ${st.ty.toFixed(2)}px) scale(${st.s.toFixed(4)}) rotate(${st.th.toFixed(3)}deg)`;
    g.stage.style.setProperty('--th', st.th.toFixed(3) + 'deg');
    g.stage.style.setProperty('--lab', (1 - smooth(1.35, 2.4, st.s)).toFixed(3));
    // when the 2×2 stands as a diamond there's less room in each box, so the words shrink a little
    g.stage.style.setProperty('--ds', (1 - 0.2 * Math.abs(Math.sin((st.th * Math.PI) / 90))).toFixed(3));
    // the dotted floor turns and grows more slowly than the 2×2, so it feels further away
    g.dots.style.transform = `rotate(${(st.th * 0.25).toFixed(2)}deg) scale(${(1 + (st.s - 1) * 0.12).toFixed(4)})`;
    g.cap.style.opacity = st.cap.toFixed(3);
    return st;
  }

  /* ---------- the 2×2 leans toward the cursor ---------- */
  let tiltRaf = 0;
  const tiltLoop = () => {
    tiltRaf = 0;
    let busy = false;
    G.forEach((g) => {
      g.rx += (g.tx - g.rx) * 0.1; g.ry += (g.ty - g.ry) * 0.1;
      if (Math.abs(g.tx - g.rx) + Math.abs(g.ty - g.ry) > 0.01) busy = true;
      g.tilt.style.transform = `perspective(1400px) rotateX(${g.rx.toFixed(3)}deg) rotateY(${g.ry.toFixed(3)}deg)`;
    });
    if (busy) tiltRaf = requestAnimationFrame(tiltLoop);
  };
  G.forEach((g) => {
    g.stage.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      g.ty = ((e.clientX / vw) - 0.5) * 10;
      g.tx = -((e.clientY / vh) - 0.5) * 8;
      if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop);
    }, { passive: true });
    g.stage.addEventListener('pointerleave', () => { g.tx = 0; g.ty = 0; if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop); });
  });

  /* ---------- a small 2×2 at the side that turns with you and says where you are ---------- */
  const hud = document.createElement('nav');
  hud.className = 'hud';
  hud.setAttribute('aria-label', 'Sections');
  const hq = document.createElement('div');
  hq.className = 'hud-q';
  const hcs = CELLS.map((c) => {
    const a = document.createElement(c.id ? 'a' : 'i');
    a.className = 'hc' + (c.id ? '' : ' hc-x');
    if (c.id) { a.href = '#' + c.id; a.title = `${c.n} ${c.t}`; a.innerHTML = `<span class="sr">${c.n} ${c.t}</span>`; }
    a.style.gridArea = `${c.at[1] < 0 ? 1 : 2} / ${c.at[0] < 0 ? 1 : 2}`;
    hq.appendChild(a);
    return a;
  });
  hud.appendChild(hq);
  if (last > 0) document.body.appendChild(hud);
  let hudKey = '';

  /* ---------- the loop ---------- */
  let raf = 0;
  function frame() {
    raf = 0;
    let th = 45, on = -1;
    G.forEach((g) => {
      const r = g.gate.getBoundingClientRect();
      if (r.bottom < -50 || r.top > vh + 50) return;
      const run = r.height - vh;
      const p = clamp(-r.top / run);
      const st = paint(g, p);
      if (r.top <= 0 && r.bottom >= vh) {
        th = st.th;
        on = g.kind === 'in' ? (p > 0.6 ? g.to : -1) : g.kind === 'out' ? (p < 0.3 ? g.from : -1) : (p < 0.5 ? g.from : g.to);
      }
    });
    if (on < 0) {
      CELLS.forEach((c, i) => {
        if (!c.el) return;
        const r = c.el.getBoundingClientRect();
        if (r.top <= vh * 0.5 && r.bottom > vh * 0.5) { on = i; th = i * 90; }
      });
    }
    const k = th.toFixed(2) + on;
    if (k !== hudKey) {
      hudKey = k;
      hq.style.transform = `rotate(${th.toFixed(2)}deg)`;
      hcs.forEach((a, i) => a.classList.toggle('on', i === on));
      hud.classList.toggle('show', on >= 0);
    }
  }
  const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('scroll', ask, { passive: true });
  let lastW = vw;
  addEventListener('resize', () => {
    if (innerWidth !== lastW || Math.abs(innerHeight - vh) > 120) { lastW = innerWidth; measure(); G.forEach((g) => { g.last = ''; }); }
    ask();
  });
  measure();
  frame();
})();
