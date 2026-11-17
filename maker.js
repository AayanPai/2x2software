/* The 2×2 Maker: sort anything into four boxes, then download it or share a link.
   Everything stays in the browser. The board is saved in localStorage and a share
   link carries the board inside the link's #fragment, which never reaches a server. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const MAX = 24, KEY = '2x2-maker';
  const QS = ['hl', 'hh', 'll', 'lh']; // top-left, top-right, bottom-left, bottom-right

  /* templates: one for the studio, one for each product */
  const PRESETS = {
    build: {
      by: '2×2 Software', t: 'Should we build it?',
      x: ['Less work', 'More work'], y: ['Less payoff', 'More payoff'],
      q: { hl: 'Do it this week', hh: 'Build it properly', ll: 'Weekend experiment', lh: 'Politely pass' },
      from: 'The grid we use to decide what 2×2 Software builds.',
      ex: [['A gaming journal', 80, 68], ["A tool we'd use daily", 24, 72], ['Another to-do app', 28, 30], ['A feature nobody asked for', 78, 26]],
    },
    play: {
      by: 'Bifrost', t: 'What should I play next?',
      x: ['Short', 'Long'], y: ['Meh', 'Hyped'],
      q: { hl: 'Play tonight', hh: 'Clear a weekend', ll: 'Palate cleanser', lh: 'Backlog forever' },
      from: 'For your backlog. Bifrost does this with your real library.',
      ex: [['Hades', 30, 82], ['Elden Ring', 84, 78], ['Undertale', 22, 38], ['That 200-hour RPG', 86, 22]],
    },
    post: {
      by: 'Cadencely', t: 'What should we post?',
      x: ['Quick to make', 'Takes work'], y: ['Low reach', 'High reach'],
      q: { hl: 'Post it today', hh: 'Plan a campaign', ll: 'Filler', lh: 'Skip it' },
      from: 'For your feed. Cadencely plans, makes and posts it for you.',
      ex: [['Behind-the-scenes reel', 26, 78], ['Launch video', 80, 84], ['Festive greeting', 22, 34], ['Stock-photo quote', 74, 20]],
    },
    blank: {
      by: '', t: 'My 2×2',
      x: ['Low', 'High'], y: ['Low', 'High'],
      q: { hl: 'Top left', hh: 'Top right', ll: 'Bottom left', lh: 'Bottom right' },
      from: 'Name the axes and boxes yourself.',
      ex: [],
    },
  };

  const board = $('#board'), title = $('#mk-title'), status = $('#mk-status');
  const fields = $$('[data-f]');
  let S, statusTimer;

  /* ---------- state ---------- */
  const fromPreset = (p) => {
    const P = PRESETS[p];
    return { p, t: P.t, x: [...P.x], y: [...P.y], q: { ...P.q }, ex: P.ex.length > 0, i: P.ex.map(([t, x, y]) => ({ t, x, y })) };
  };
  const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  function clean(o) {
    if (!o || typeof o !== 'object') return null;
    const p = PRESETS[o.p] ? o.p : 'blank';
    const s = fromPreset(p);
    s.t = str(o.t, 48);
    if (Array.isArray(o.x)) s.x = [str(o.x[0], 24), str(o.x[1], 24)];
    if (Array.isArray(o.y)) s.y = [str(o.y[0], 24), str(o.y[1], 24)];
    if (o.q && typeof o.q === 'object') QS.forEach((k) => { s.q[k] = str(o.q[k], 28); });
    s.ex = !!o.ex;
    s.i = Array.isArray(o.i) ? o.i.slice(0, MAX).filter((it) => it && typeof it.t === 'string' && it.t.trim())
      .map((it) => ({ t: str(it.t, 40), x: clamp(Math.round(+it.x) || 50, 3, 97), y: clamp(Math.round(+it.y) || 50, 3, 97) })) : [];
    return s;
  }

  const enc = (o) => {
    const bytes = new TextEncoder().encode(JSON.stringify(o));
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const dec = (s) => {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
  };

  function load() {
    const m = location.hash.match(/^#b=([\w-]+)$/);
    if (m) {
      try {
        const s = clean(dec(m[1]));
        if (s) { history.replaceState(null, '', location.pathname); say('Opened a shared board. It is now saved in this browser.'); return s; }
      } catch (e) { say('That share link looks broken, so here is a fresh board.'); }
    }
    try { const s = clean(JSON.parse(localStorage.getItem(KEY))); if (s) return s; } catch (e) {}
    return fromPreset('build');
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };

  function say(msg, undo) {
    clearTimeout(statusTimer);
    status.textContent = msg;
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'mk-undo';
      b.textContent = 'Undo';
      b.addEventListener('click', () => { undo(); say('Back as it was.'); });
      status.append(' ', b);
    }
    statusTimer = setTimeout(() => { status.textContent = ''; }, undo ? 8000 : 4000);
  }

  /* ---------- render ---------- */
  const quadOf = (it) => (it.y >= 50 ? 'h' : 'l') + (it.x >= 50 ? 'h' : 'l');
  const label = (v, d) => v.trim() || d;

  function renderLabels() {
    if (document.activeElement !== title) title.value = S.t;
    $('#ax-xl').textContent = '← ' + label(S.x[0], 'Low');
    $('#ax-xr').textContent = label(S.x[1], 'High') + ' →';
    $('#ax-yt').textContent = label(S.y[1], 'High') + ' ↑';
    $('#ax-yb').textContent = label(S.y[0], 'Low');
    QS.forEach((k) => { $(`.q[data-q="${k}"] b`, board).textContent = S.q[k] || ' '; });
    fields.forEach((f) => {
      if (document.activeElement === f) return;
      const k = f.dataset.f;
      f.value = k[0] === 'x' ? S.x[+k[1]] : k[0] === 'y' ? S.y[+k[1]] : S.q[k];
    });
    $$('#mk-presets button').forEach((b) => b.setAttribute('aria-checked', b.dataset.p === S.p));
    $('#mk-from').textContent = PRESETS[S.p].from;
  }

  // keep a pill fully inside the board, even when it sits right at an edge
  function place(el, it) {
    const W = board.clientWidth, H = board.clientHeight, w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = clamp((it.x / 100) * W, w / 2 + 6, W - w / 2 - 6) + 'px';
    el.style.top = clamp((1 - it.y / 100) * H, h / 2 + 6, H - h / 2 - 6) + 'px';
  }
  const replace = () => $$('.it', board).forEach((el) => place(el, S.i[+el.dataset.n]));
  addEventListener('resize', replace);
  if (document.fonts) document.fonts.ready.then(replace);

  function renderItems() {
    $$('.it', board).forEach((n) => n.remove());
    S.i.forEach((it, n) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'it';
      b.textContent = it.t;
      b.title = it.t + ' (drag to move, Delete to remove)';
      b.setAttribute('aria-label', `${it.t}. Arrow keys move it, Delete removes it.`);
      b.dataset.n = n;
      board.appendChild(b);
      place(b, it);
    });
    $('#mk-empty').hidden = S.i.length > 0;
    $('#mk-count').textContent = `${S.i.length} / ${MAX}`;
    renderSummary();
  }

  function renderSummary() {
    const sum = $('#mk-sum');
    sum.innerHTML = '';
    QS.forEach((k) => {
      const its = S.i.map((it, n) => [it, n]).filter(([it]) => quadOf(it) === k);
      $(`.q[data-q="${k}"] .cnt`, board).textContent = its.length ? String(its.length) : '';
      const g = document.createElement('div');
      g.className = 'mk-g';
      const h = document.createElement('p');
      h.className = 'mk-gh';
      h.textContent = S.q[k] || '—';
      const c = document.createElement('span');
      c.textContent = its.length;
      h.appendChild(c);
      g.appendChild(h);
      if (its.length) {
        const ul = document.createElement('ul');
        its.forEach(([it, n]) => {
          const li = document.createElement('li');
          const s = document.createElement('span');
          s.textContent = it.t;
          const x = document.createElement('button');
          x.type = 'button';
          x.className = 'mk-x';
          x.setAttribute('aria-label', 'Remove ' + it.t);
          x.textContent = '×';
          x.addEventListener('click', () => remove(n));
          li.append(s, x);
          ul.appendChild(li);
        });
        g.appendChild(ul);
      }
      sum.appendChild(g);
    });
  }

  const render = () => { renderLabels(); renderItems(); };
  const commit = () => { save(); render(); };

  /* ---------- editing ---------- */
  function remove(n) {
    const before = JSON.stringify(S);
    const [it] = S.i.splice(n, 1);
    commit();
    say(`Removed “${it.t}”.`, () => { S = JSON.parse(before); commit(); });
  }

  $('#mk-add').addEventListener('submit', (e) => {
    e.preventDefault();
    const inp = $('#mk-new'), t = inp.value.trim();
    if (!t) { inp.focus(); return; }
    if (S.ex) { S.i = []; S.ex = false; }
    if (S.i.length >= MAX) { say(`That's ${MAX}. A 2×2 works best with fewer things on it.`); return; }
    // drop new items near the middle, nudged so they don't stack exactly
    const k = S.i.length;
    S.i.push({ t: t.slice(0, 40), x: clamp(50 + ((k * 37) % 30) - 15, 6, 94), y: clamp(50 + ((k * 23) % 26) - 13, 6, 94) });
    inp.value = '';
    commit();
    const last = $$('.it', board).pop();
    if (last) { last.classList.add('new'); setTimeout(() => last.classList.remove('new'), 900); }
    say('Added. Now drag it where it belongs.');
  });

  $$('#mk-presets button').forEach((b) => b.addEventListener('click', () => {
    const p = b.dataset.p;
    const keep = S.ex || !S.i.length ? null : S.i;
    S = fromPreset(p);
    if (keep) { S.i = keep; S.ex = false; }
    commit();
    say(keep ? `Switched to “${PRESETS[p].t}”. Your items stayed put.` : `Loaded “${PRESETS[p].t}” with a few examples. They clear when you add your own.`);
  }));

  title.addEventListener('input', () => { S.t = title.value; save(); });
  title.addEventListener('blur', () => { if (!S.t.trim()) { S.t = PRESETS[S.p].t; commit(); } });
  fields.forEach((f) => f.addEventListener('input', () => {
    const k = f.dataset.f;
    if (k[0] === 'x') S.x[+k[1]] = f.value;
    else if (k[0] === 'y') S.y[+k[1]] = f.value;
    else S.q[k] = f.value;
    save();
    renderLabels();
    renderSummary();
  }));

  /* ---------- dragging ---------- */
  let drag = null;
  const posOf = (e) => {
    const r = board.getBoundingClientRect();
    return {
      x: Math.round(clamp(((e.clientX - r.left) / r.width) * 100, 3, 97)),
      y: Math.round(clamp(100 - ((e.clientY - r.top) / r.height) * 100, 3, 97)),
    };
  };
  board.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.it');
    if (!el) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
    el.focus({ preventScroll: true });
    drag = { el, n: +el.dataset.n };
  });
  board.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const p = posOf(e), it = S.i[drag.n];
    it.x = p.x; it.y = p.y;
    place(drag.el, it);
    QS.forEach((k) => $(`.q[data-q="${k}"]`, board).classList.toggle('active', k === quadOf(it)));
  });
  const drop = () => {
    if (!drag) return;
    const n = drag.n;
    drag.el.classList.remove('drag');
    drag = null;
    $$('.q', board).forEach((q) => q.classList.remove('active'));
    save();
    renderItems();
    const el = $$('.it', board)[n];
    if (el) el.focus({ preventScroll: true });
  };
  board.addEventListener('pointerup', drop);
  board.addEventListener('pointercancel', drop);
  board.addEventListener('keydown', (e) => {
    const el = e.target.closest('.it');
    if (!el) return;
    const n = +el.dataset.n;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(n); return; }
    const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
    if (!d) return;
    e.preventDefault();
    const it = S.i[n];
    it.x = clamp(it.x + d[0], 3, 97);
    it.y = clamp(it.y + d[1], 3, 97);
    save();
    renderItems();
    $$('.it', board)[n].focus({ preventScroll: true });
  });

  /* ---------- clear, share ---------- */
  $('#mk-clear').addEventListener('click', () => {
    if (!S.i.length) { say('The board is already empty.'); return; }
    const before = JSON.stringify(S);
    S.i = []; S.ex = false;
    commit();
    say('Cleared.', () => { S = JSON.parse(before); commit(); });
  });

  $('#mk-link').addEventListener('click', async () => {
    const url = `${location.origin}${location.pathname}#b=${enc(S)}`;
    try {
      await navigator.clipboard.writeText(url);
      say('Link copied. Anyone who opens it gets a copy of this board.');
    } catch (e) {
      window.prompt('Copy this link:', url);
    }
  });

  /* ---------- download as an image ---------- */
  const mark = new Image();
  mark.src = 'assets/2x2-mark.png';

  function pill(ctx, x, y, w, h) {
    const r = h / 2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
    else { ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  }
  function fit(ctx, t, max) {
    if (ctx.measureText(t).width <= max) return t;
    while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
    return t + '…';
  }

  $('#mk-png').addEventListener('click', async () => {
    try { await document.fonts.ready; } catch (e) {}
    const W = 1600, H = 1900, G = 1240, gx = 240, gy = 300;
    const INK = '#111111', MUTED = '#6d6d68', LINE = '#dadad5', BLUE = '#168bff', BG = '#f7f7f5';
    const F = 'Inter, -apple-system, "Segoe UI", system-ui, sans-serif';
    const M = '"DM Mono", ui-monospace, Consolas, monospace';
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);

    // title
    ctx.fillStyle = MUTED; ctx.font = `500 26px ${M}`;
    ctx.fillText((PRESETS[S.p].by ? PRESETS[S.p].by.toUpperCase() + ' TEMPLATE' : 'A 2×2'), gx, 150);
    ctx.fillStyle = INK; ctx.font = `700 76px ${F}`;
    ctx.fillText(fit(ctx, label(S.t, 'My 2×2'), W - gx - 120), gx, 236);

    // grid
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gx, gy, G, G, 36); else ctx.rect(gx, gy, G, G);
    ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx + G / 2, gy); ctx.lineTo(gx + G / 2, gy + G); ctx.moveTo(gx, gy + G / 2); ctx.lineTo(gx + G, gy + G / 2); ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(gx, gy, G, G, 36); else ctx.rect(gx, gy, G, G);
    ctx.stroke();

    // box names
    ctx.font = `700 34px ${F}`; ctx.fillStyle = INK;
    const pad = 36, half = G / 2;
    ctx.fillText(fit(ctx, S.q.hl, half - pad * 2), gx + pad, gy + pad + 30);
    ctx.fillText(fit(ctx, S.q.hh, half - pad * 2), gx + half + pad, gy + pad + 30);
    ctx.fillText(fit(ctx, S.q.ll, half - pad * 2), gx + pad, gy + G - pad);
    ctx.fillText(fit(ctx, S.q.lh, half - pad * 2), gx + half + pad, gy + G - pad);

    // axes
    ctx.fillStyle = INK; ctx.font = `500 26px ${M}`;
    ctx.fillText(('← ' + label(S.x[0], 'Low')).toUpperCase(), gx, gy + G + 60);
    const xr = (label(S.x[1], 'High') + ' →').toUpperCase();
    ctx.fillText(xr, gx + G - ctx.measureText(xr).width, gy + G + 60);
    ctx.save();
    ctx.translate(gx - 44, gy);
    ctx.rotate(-Math.PI / 2);
    const yt = (label(S.y[1], 'High') + ' ↑').toUpperCase();
    ctx.fillText(yt, -ctx.measureText(yt).width, 0);
    ctx.fillText(label(S.y[0], 'Low').toUpperCase(), -G, 0);
    ctx.restore();

    // items
    ctx.font = `600 28px ${F}`;
    S.i.forEach((it) => {
      const t = fit(ctx, it.t, 440);
      const w = ctx.measureText(t).width + 76, h = 60;
      const cx = gx + (it.x / 100) * G, cy = gy + (1 - it.y / 100) * G;
      const x = clamp(cx - w / 2, gx + 12, gx + G - w - 12), y = clamp(cy - h / 2, gy + 12, gy + G - h - 12);
      ctx.fillStyle = INK; pill(ctx, x, y, w, h); ctx.fill();
      ctx.fillStyle = BLUE; ctx.beginPath(); ctx.arc(x + 30, y + h / 2, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.fillText(t, x + 50, y + h / 2 + 10);
    });

    // footer: the brand
    const fy = H - 110;
    ctx.strokeStyle = INK; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(gx, fy - 50); ctx.lineTo(gx + G, fy - 50); ctx.stroke();
    if (mark.complete && mark.naturalWidth) ctx.drawImage(mark, gx, fy - 22, 52, 52);
    ctx.fillStyle = INK; ctx.font = `700 32px ${F}`;
    ctx.fillText('2×2 Software', gx + 70, fy + 14);
    ctx.fillStyle = MUTED; ctx.font = `500 24px ${M}`;
    const site = 'MADE WITH THE 2×2 MAKER · 2X2SOFTWARE.COM';
    ctx.fillText(site, gx + G - ctx.measureText(site).width, fy + 12);

    const slug = label(S.t, '2x2').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || '2x2';
    c.toBlob((blob) => {
      if (!blob) { say("Your browser couldn't make the image."); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `2x2-${slug}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      say('Image downloaded.');
    }, 'image/png');
  });

  /* ---------- start ---------- */
  S = load();
  save();
  render();
})();
