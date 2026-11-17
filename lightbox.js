/* Full-screen viewer for product screenshots.
   Click a screenshot (or its "Full screen" button) to open it. Arrows, swipe or the
   buttons move through the set; Esc, the Close button or a click on the black closes it. */
(() => {
  if (typeof HTMLDialogElement !== 'function') return;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const sets = [];

  // Bifrost: the stage holds every screen; open whichever one is showing
  $$('.screen').forEach((screen) => {
    const imgs = $$('.shot', screen);
    if (imgs.length) sets.push({ box: screen, imgs, start: () => Math.max(0, imgs.findIndex((i) => i.classList.contains('on'))) });
  });
  // Cadencely: each window is one picture; all of them on the page form one set
  const wins = $$('.win img');
  wins.forEach((img, n) => sets.push({ box: img.closest('.win'), imgs: wins, start: () => n }));
  if (!sets.length) return;

  const dlg = document.createElement('dialog');
  dlg.className = 'lb';
  dlg.setAttribute('aria-label', 'Screenshot viewer');
  dlg.innerHTML = `
    <div class="lb-top">
      <span class="lb-n" aria-live="polite"></span>
      <button class="lb-btn lb-close" type="button">Close <span aria-hidden="true">✕</span></button>
    </div>
    <div class="lb-stage">
      <img class="lb-img" alt="">
      <button class="lb-btn lb-prev" type="button" aria-label="Previous screenshot">←</button>
      <button class="lb-btn lb-next" type="button" aria-label="Next screenshot">→</button>
    </div>
    <p class="lb-cap"></p>`;
  document.body.appendChild(dlg);

  const big = dlg.querySelector('.lb-img'), n = dlg.querySelector('.lb-n'), cap = dlg.querySelector('.lb-cap');
  const prev = dlg.querySelector('.lb-prev'), next = dlg.querySelector('.lb-next');
  let list = [], at = 0, swapT;

  function show(i, animate) {
    at = (i + list.length) % list.length;
    const src = list[at];
    const put = () => {
      big.src = src.currentSrc || src.src;
      big.alt = src.alt;
      big.classList.remove('swap');
    };
    clearTimeout(swapT);
    if (animate) { big.classList.add('swap'); swapT = setTimeout(put, 160); } else put();
    cap.textContent = src.alt;
    n.textContent = `${String(at + 1).padStart(2, '0')} / ${String(list.length).padStart(2, '0')}`;
    prev.disabled = next.disabled = list.length < 2;
  }
  function open(set) {
    list = set.imgs;
    show(set.start(), false);
    dlg.showModal();
    document.documentElement.style.overflow = 'hidden';
    dlg.querySelector('.lb-close').focus();
  }
  dlg.addEventListener('close', () => { document.documentElement.style.overflow = ''; });

  sets.forEach((set) => {
    if (set.box.classList.contains('zoomable')) {
      // a shared set (Cadencely windows): each box still opens at its own picture
      set.box.addEventListener('click', (e) => { if (e.target.tagName === 'IMG') open(set); });
      return;
    }
    set.box.classList.add('zoomable');
    set.box.addEventListener('click', (e) => { if (e.target.tagName === 'IMG') open(set); });
    const bar = set.box.querySelector('.screen-bar');
    if (bar) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'zoom-btn';
      b.innerHTML = '<span aria-hidden="true">⤢</span><span class="w">Full screen</span>';
      b.setAttribute('aria-label', 'Open screenshot full screen');
      b.addEventListener('click', () => open(set));
      bar.appendChild(b);
    }
  });

  prev.addEventListener('click', () => show(at - 1, true));
  next.addEventListener('click', () => show(at + 1, true));
  dlg.querySelector('.lb-close').addEventListener('click', () => dlg.close());
  dlg.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') { e.preventDefault(); show(at - 1, true); }
    if (e.key === 'ArrowRight') { e.preventDefault(); show(at + 1, true); }
  });
  // a click on the black around the picture closes it
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.classList.contains('lb-stage')) dlg.close();
  });
  // swipe on touch screens
  let sx = null;
  big.addEventListener('pointerdown', (e) => { sx = e.clientX; });
  big.addEventListener('pointerup', (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx;
    sx = null;
    if (Math.abs(dx) > 50 && list.length > 1) show(at + (dx < 0 ? 1 : -1), true);
  });
})();
