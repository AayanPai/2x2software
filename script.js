/* Home page only. The shared shell (theme, top bar, reveal, dock) lives in shell.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- headline: typed out, one key at a time ---------- */
  const typed = $('#type');
  if (typed && !reduced) {
    const caret = $('.caret', typed);
    const lines = $$('.line > span', typed);
    const chars = [];
    typed.setAttribute('aria-label', lines.map((l) => l.textContent.trim()).join(' '));
    // every letter is laid out from the start (hidden), so nothing jumps while it types
    lines.forEach((l) => {
      const text = l.textContent;
      l.textContent = '';
      l.setAttribute('aria-hidden', 'true');
      [...text].forEach((c) => {
        const s = document.createElement('span');
        s.className = 'ch';
        s.textContent = c;
        l.appendChild(s);
        chars.push(s);
      });
    });
    const firstLine = lines[0].childNodes.length;
    lines[0].prepend(caret);
    typed.classList.add('typing');
    let i = 0;
    const key = () => {
      if (i >= chars.length) { typed.classList.remove('typing'); return; }
      const c = chars[i++];
      c.classList.add('on');
      c.after(caret);
      // uneven, human timing: a beat between words, a longer one at the line break
      let d = 42 + Math.random() * 58;
      if (c.textContent === ' ') d += 40;
      if (i === firstLine) { lines[1].prepend(caret); d = 420; }
      setTimeout(key, d);
    };
    setTimeout(key, 500);
  }

  /* ---------- the logo where the four tiles meet turns a quarter per click ---------- */
  const hub = $('#hub');
  if (hub) {
    let turn = 0;
    hub.addEventListener('click', () => {
      turn += 90;
      $('img', hub).style.transform = `rotate(${turn}deg)`;
    });
  }

  /* ---------- products: one switcher, deep links for each ---------- */
  const tabs = $$('.seg-b');
  const panels = Object.fromEntries(tabs.map((t) => [t.dataset.tab, $('#' + t.dataset.tab)]));
  function select(name, focus) {
    if (!panels[name]) return;
    tabs.forEach((t) => {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
    Object.entries(panels).forEach(([k, p]) => {
      if (k === name && p.hidden) {
        p.hidden = false;
        p.classList.add('in');
        p.classList.remove('enter'); void p.offsetWidth; p.classList.add('enter');
      } else if (k !== name) p.hidden = true;
    });
  }
  tabs.forEach((t) => t.addEventListener('click', () => {
    select(t.dataset.tab);
    history.replaceState(null, '', '#' + t.dataset.tab);
  }));
  $('.seg').addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.getAttribute('aria-selected') === 'true');
    const t = tabs[(i + d + tabs.length) % tabs.length];
    select(t.dataset.tab, true);
    history.replaceState(null, '', '#' + t.dataset.tab);
  });
  // links to #bifrost or #cadencely open that product, then bring Work into view
  function route(name, smooth) {
    select(name);
    $('#work').scrollIntoView({ behavior: smooth && !reduced ? 'smooth' : 'auto' });
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const name = a.getAttribute('href').slice(1);
    if (!panels[name]) return;
    e.preventDefault();
    history.replaceState(null, '', '#' + name);
    route(name, true);
  });
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (panels[h]) route(h, true); });
  if (panels[location.hash.slice(1)]) requestAnimationFrame(() => route(location.hash.slice(1), false));

  /* ---------- idea sorter ---------- */
  const matrix = $('#matrix'), puck = $('#puck');
  const chips = $$('#chips button');
  const ro = { box: $('.readout'), idea: $('#ro-idea'), verdict: $('#ro-verdict'), note: $('#ro-note') };
  const co = { x: $('#c-x'), y: $('#c-y'), mx: $('#m-x'), my: $('#m-y') };
  const quads = {
    hl: ['Do it this week', 'Little work, big payoff. Rare. We jump on it.'],
    hh: ['Build it properly', 'A lot of work, worth every bit. This is where real products come from.'],
    ll: ['Weekend experiment', "Little work, little payoff. Fun, but it won't become a product."],
    lh: ['Politely pass', 'A lot of work for little payoff. We write it down and walk away.'],
  };
  const special = { 'A gaming journal': 'A lot of work, worth it. This is how Bifrost started.' };
  let pos = { x: 80, y: 68 }, name = 'A gaming journal', current = '', swapTimer, isCustom = false;
  const quadOf = ({ x, y }) => (y >= 50 ? 'h' : 'l') + (x >= 50 ? 'h' : 'l');

  function render(animate) {
    if (animate) matrix.classList.add('moved');
    puck.style.left = pos.x + '%';
    puck.style.top = (100 - pos.y) + '%';
    co.x.textContent = String(pos.x).padStart(2, '0');
    co.y.textContent = String(pos.y).padStart(2, '0');
    co.mx.style.width = pos.x + '%';
    co.my.style.width = pos.y + '%';
    const q = quadOf(pos);
    $$('.q', matrix).forEach((el) => el.classList.toggle('active', el.dataset.q === q));
    const k = q + '|' + name;
    if (k === current) return;
    current = k;
    const write = () => {
      ro.idea.textContent = name;
      ro.verdict.textContent = quads[q][0];
      ro.note.textContent = (!isCustom && special[name]) || quads[q][1];
    };
    if (!animate) return write();
    clearTimeout(swapTimer);
    ro.box.classList.add('swap');
    swapTimer = setTimeout(() => { write(); ro.box.classList.remove('swap'); }, 170);
  }
  chips.forEach((c) => c.addEventListener('click', () => {
    chips.forEach((o) => o.setAttribute('aria-checked', o === c));
    isCustom = false;
    name = c.dataset.name;
    pos = { x: +c.dataset.x, y: +c.dataset.y };
    render(true);
  }));
  const custom = () => {
    if (isCustom) return;
    isCustom = true;
    name = 'Your idea';
    chips.forEach((o) => o.setAttribute('aria-checked', 'false'));
  };
  const toPos = (e) => {
    const r = matrix.getBoundingClientRect();
    return {
      x: Math.round(clamp(((e.clientX - r.left) / r.width) * 100, 4, 96)),
      y: Math.round(clamp(100 - ((e.clientY - r.top) / r.height) * 100, 4, 96)),
    };
  };
  matrix.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.puck')) return;
    custom(); pos = toPos(e); render(true);
  });
  puck.addEventListener('pointerdown', (e) => {
    puck.setPointerCapture(e.pointerId);
    puck.classList.add('drag');
    custom(); pos = toPos(e); render(true);
  });
  puck.addEventListener('pointermove', (e) => {
    if (!puck.hasPointerCapture(e.pointerId)) return;
    pos = toPos(e); render(true);
  });
  const drop = (e) => { puck.classList.remove('drag'); if (puck.hasPointerCapture(e.pointerId)) puck.releasePointerCapture(e.pointerId); };
  puck.addEventListener('pointerup', drop);
  puck.addEventListener('pointercancel', drop);
  puck.addEventListener('keydown', (e) => {
    const step = 5, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    custom();
    pos = { x: clamp(pos.x + d[0], 4, 96), y: clamp(pos.y + d[1], 4, 96) };
    render(true);
  });
  render(false);

  /* ---------- Bifrost screens ---------- */
  const feats = $('#feats'), ftabs = $$('.feat', feats), shots = $$('#bifrost .shot');
  const note = $('#feat-note'), body = $('#bifrost .product-body');
  let idx = 0, noteTimer;
  function show(i) {
    if (i === idx) return;
    const prev = shots[idx], next = shots[i];
    prev.classList.remove('on'); prev.classList.add('out');
    next.style.transition = 'none';
    next.classList.remove('out');
    void next.offsetWidth;
    next.style.transition = '';
    next.classList.add('on');
    ftabs[idx].classList.remove('on'); ftabs[idx].setAttribute('aria-selected', 'false');
    ftabs[i].classList.add('on'); ftabs[i].setAttribute('aria-selected', 'true');
    const t = ftabs[i];
    if (t.offsetLeft < feats.scrollLeft || t.offsetLeft + t.offsetWidth > feats.scrollLeft + feats.clientWidth) {
      feats.scrollTo({ left: t.offsetLeft - 24, behavior: reduced ? 'auto' : 'smooth' });
    }
    clearTimeout(noteTimer);
    note.classList.add('swap');
    noteTimer = setTimeout(() => { note.textContent = t.dataset.note; note.classList.remove('swap'); }, 200);
    idx = i;
  }
  ftabs.forEach((b, i) => b.addEventListener('click', () => {
    feats.dataset.manual = '1';
    feats.classList.remove('auto');
    show(i);
  }));
  feats.addEventListener('keydown', (e) => {
    const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!d) return;
    e.preventDefault();
    const i = (idx + d + ftabs.length) % ftabs.length;
    ftabs[i].focus();
    ftabs[i].click();
  });
  feats.addEventListener('animationend', (e) => { if (e.animationName === 'fill') show((idx + 1) % ftabs.length); });
  if (!reduced) {
    new IntersectionObserver(([en]) => feats.classList.toggle('auto', en.isIntersecting && !feats.dataset.manual)).observe(body);
    body.addEventListener('pointerenter', () => feats.classList.add('paused'));
    body.addEventListener('pointerleave', () => feats.classList.remove('paused'));
  }

  /* ---------- open slots flip to a hint ---------- */
  $$('.slot.open').forEach((s) => s.addEventListener('click', () => s.classList.toggle('flip')));

  /* ---------- copy the email ---------- */
  const copy = $('#copy-mail');
  if (copy) copy.addEventListener('click', async () => {
    const mail = copy.dataset.mail;
    try {
      await navigator.clipboard.writeText(mail);
      copy.textContent = 'Copied';
    } catch (e) {
      window.prompt('Copy this email:', mail);
    }
    setTimeout(() => { copy.textContent = 'Copy email'; }, 2000);
  });
})();
