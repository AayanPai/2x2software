// The 2×2 map. The logo in the middle of the header opens the site as four quadrants.
// Click the logo (or press M) and pick a quadrant, or press on the logo, drag into a quadrant and let go.
(() => {
  const brand = document.querySelector('.top .brand');
  if (!brand) return;
  const root = document.documentElement;
  const top = document.querySelector('.top');
  const home = document.body.hasAttribute('data-home');
  const touch = matchMedia('(hover: none)').matches;
  const at = (id) => (home ? '#' : 'index.html#') + id;

  const Q = [
    { id: 'work', n: '01', t: 'Work', s: 'Bifrost and Frostfeed, the two products we have out.',
      art: '<img src="assets/bifrost-mark.png" alt=""><img src="assets/frostfeed-icon-white.png" alt="">' },
    { id: 'next', n: '02', t: 'Next', s: 'Two of four slots taken. The 2×2 Maker is free while you wait.',
      art: '<span class="q-slots"><i></i><i></i><i></i><i></i></span>' },
    { id: 'studio', n: '03', t: 'Studio', s: 'Two founders running one small studio. Come say hello.',
      art: '<span class="q-chip">Say hello</span>' },
    { id: 'faq', n: '04', t: 'FAQ', s: 'Straight answers to what people ask us most.',
      art: '<span class="q-chip">9 answers</span>' },
  ];

  const quad = document.createElement('div');
  quad.className = 'qmap';
  quad.id = 'qmap';
  quad.hidden = true;
  quad.setAttribute('role', 'dialog');
  quad.setAttribute('aria-modal', 'true');
  quad.setAttribute('aria-label', 'Site map');
  quad.innerHTML =
    '<nav class="qmap-grid" aria-label="Sections">' +
    Q.map((q, i) =>
      `<a class="qd qd-${q.id}" href="${at(q.id)}" data-i="${i}">` +
      `<span class="qd-n">${q.n}</span><span class="qd-art" aria-hidden="true">${q.art}</span>` +
      `<span class="qd-t">${q.t}</span><span class="qd-s">${q.s}</span>` +
      '<span class="qd-go" aria-hidden="true">&rarr;</span></a>').join('') +
    '</nav>' +
    `<a class="qmap-hub" href="${home ? '#top' : 'index.html'}"><img src="assets/2x2-mark.png" alt="">${home ? 'Top' : 'Home'}</a>` +
    '<p class="qmap-hint">Point, drag or use the arrow keys. 1 to 4 jumps straight there. Esc closes.</p>';
  document.body.appendChild(quad);
  const cells = [...qmap.querySelectorAll('.qd')];
  const hub = quad.querySelector('.qmap-hub');

  const tip = document.createElement('span');
  tip.className = 'brand-tip';
  tip.setAttribute('aria-hidden', 'true');
  tip.textContent = touch ? 'Tap or drag to explore' : 'Click or drag to explore · M';
  brand.appendChild(tip);
  brand.setAttribute('aria-haspopup', 'dialog');
  brand.setAttribute('aria-controls', 'qmap');
  brand.setAttribute('aria-expanded', 'false');
  brand.setAttribute('aria-label', '2×2 Software. Open the site map');

  let open = false, sel = -1, closing = 0, lastFocus = null;

  function select(i) {
    sel = i;
    cells.forEach((c, k) => c.classList.toggle('sel', k === i));
    quad.classList.toggle('has-sel', i >= 0);
    const col = i < 0 ? -1 : i % 2, row = i < 0 ? -1 : (i < 2 ? 0 : 1);
    const big = '1.5fr', sm = '1fr';
    quad.style.setProperty('--qc', col < 0 ? '1fr 1fr' : col === 0 ? `${big} ${sm}` : `${sm} ${big}`);
    quad.style.setProperty('--qr', row < 0 ? '1fr 1fr' : row === 0 ? `${big} ${sm}` : `${sm} ${big}`);
    quad.style.setProperty('--hx', col < 0 ? '50%' : col === 0 ? '60%' : '40%');
    quad.style.setProperty('--hy', row < 0 ? '50%' : row === 0 ? '60%' : '40%');
  }

  function show() {
    if (open) return;
    clearTimeout(closing);
    open = true;
    lastFocus = document.activeElement;
    const b = brand.getBoundingClientRect();
    quad.style.setProperty('--ox', `${b.left + b.width / 2}px`);
    quad.style.setProperty('--oy', `${b.top + b.height / 2}px`);
    top && top.classList.remove('hide');
    select(-1);
    quad.hidden = false;
    root.classList.add('qmap-open');
    root.style.overflow = 'hidden';
    brand.setAttribute('aria-expanded', 'true');
    brand.classList.remove('nudge');
    try { localStorage.setItem('2x2-map', '1'); } catch (e) { /* storage off */ }
    requestAnimationFrame(() => requestAnimationFrame(() => quad.classList.add('on')));
  }

  function hide(refocus = true) {
    if (!open) return;
    open = false;
    quad.classList.remove('on');
    root.classList.remove('qmap-open');
    root.style.overflow = '';
    brand.setAttribute('aria-expanded', 'false');
    closing = setTimeout(() => { quad.hidden = true; select(-1); }, 600);
    if (refocus && lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }

  function go(href) {
    hide(false);
    if (!href.startsWith('#')) { location.href = href; return; }
    // Same page: let the browser follow the anchor so it scrolls just like the section links do
    requestAnimationFrame(() => {
      const a = document.createElement('a');
      a.href = href;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
  }

  // Work out the quadrant from geometry: while the map is still opening, its clip-path hides it from hit-testing
  const cellAt = (x, y) => {
    const h = hub.getBoundingClientRect();
    if (Math.hypot(x - (h.left + h.width / 2), y - (h.top + h.height / 2)) < h.width / 2) return -1;
    const g = quad.querySelector('.qmap-grid').getBoundingClientRect();
    if (y < g.top + 4) return -1;
    const c = cells.findIndex((el) => {
      const r = el.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    return c;
  };

  // Press on the logo and drag into a quadrant; let go to jump there. A plain click just opens the map.
  let press = null, dragged = false, swallow = false;
  // The logo is a link: stop the browser starting its own link drag, which would cancel the gesture
  brand.setAttribute('draggable', 'false');
  brand.querySelectorAll('img').forEach((im) => im.setAttribute('draggable', 'false'));
  brand.addEventListener('dragstart', (e) => e.preventDefault());
  brand.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, was: open };
    dragged = false;
    brand.setPointerCapture(e.pointerId);
  });
  brand.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id) return;
    if (!dragged && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 14) {
      dragged = true;
      show();
    }
    if (dragged) select(cellAt(e.clientX, e.clientY));
  });
  const release = (e) => {
    if (!press || e.pointerId !== press.id) return;
    press = null;
    if (!dragged) return;
    swallow = true;
    const i = cellAt(e.clientX, e.clientY);
    if (i >= 0) go(cells[i].getAttribute('href'));
  };
  brand.addEventListener('pointerup', release);
  brand.addEventListener('pointercancel', () => { press = null; });
  brand.addEventListener('lostpointercapture', () => { press = null; });

  brand.addEventListener('click', (e) => {
    e.preventDefault();
    if (swallow) { swallow = false; return; }
    if (open) hide(); else { show(); if (e.detail === 0) setTimeout(() => cells[0].focus(), 350); }
  });

  // While open: point to pick, click to go
  quad.addEventListener('pointermove', (e) => { if (!press) select(cellAt(e.clientX, e.clientY)); });
  quad.addEventListener('pointerleave', () => { if (!press) select(-1); });
  quad.addEventListener('click', (e) => {
    const a = e.target.closest('a');
    if (!a) { hide(); return; }
    e.preventDefault();
    go(a.getAttribute('href'));
  });
  cells.forEach((c, i) => c.addEventListener('focus', () => select(i)));

  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (!open) {
      if (e.key.toLowerCase() === 'm' && !typing(e.target) && !document.querySelector('dialog[open]')) {
        e.preventDefault();
        show();
        setTimeout(() => cells[0].focus(), 350);
      }
      return;
    }
    const k = e.key;
    if (k === 'Escape' || k.toLowerCase() === 'm') { e.preventDefault(); hide(); return; }
    if (/^[1-4]$/.test(k)) { e.preventDefault(); go(cells[+k - 1].getAttribute('href')); return; }
    const i = sel < 0 ? 0 : sel;
    const moves = { ArrowLeft: i - (i % 2), ArrowRight: i - (i % 2) + 1, ArrowUp: i % 2, ArrowDown: (i % 2) + 2 };
    if (k in moves) { e.preventDefault(); cells[moves[k]].focus(); return; }
    if (k === 'Tab') {
      const f = [...cells, hub];
      const n = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(n + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  });

  // First visit: give the logo a nudge so people find the map
  let seen = false;
  try { seen = !!localStorage.getItem('2x2-map'); } catch (e) { seen = true; }
  if (!seen && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    setTimeout(() => { if (!open) brand.classList.add('nudge'); }, 1800);
    setTimeout(() => brand.classList.remove('nudge'), 5200);
  }
})();
