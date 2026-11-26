/* Jump-to menu: Ctrl K / ⌘K, or the button in the nav. Also the menu on phones. */
(() => {
  const opener = document.getElementById('cmd-open');
  if (!opener || typeof HTMLDialogElement !== 'function') return;

  const home = document.body.dataset.home ? '' : 'index.html';
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const key = opener.querySelector('.cmd-key');
  if (key) key.textContent = mac ? '⌘K' : 'Ctrl K';

  const items = [
    ['Go to', 'Home', home + '#top', ''],
    ['Go to', 'Work', home + '#work', '01'],
    ['Go to', 'Bifrost', home + '#bifrost', '01'],
    ['Go to', 'Cadencely', home + '#cadencely', '01'],
    ['Go to', 'Method: how we decide', home + '#method', '02'],
    ['Go to', "Next: what's coming", home + '#next', '03'],
    ['Go to', 'Studio and contact', home + '#studio', '04'],
    ['Products', 'Open Bifrost', 'https://bifrostd.netlify.app', 'New tab ↗'],
    ['Products', 'Cadencely page', 'cadencely.html', 'Page'],
    ['Free tools', 'The 2×2 Maker', 'maker.html', 'Free'],
    ['Studio', 'Switch light or dark', '#theme', 'Theme'],
    ['Studio', 'Email us', 'mailto:2x2software.com@gmail.com', 'Mail'],
    ['Legal', 'Terms of Service', 'terms.html', 'Page'],
    ['Legal', 'Privacy Policy', 'privacy.html', 'Page'],
  ];

  const dlg = document.createElement('dialog');
  dlg.className = 'cmd';
  dlg.setAttribute('aria-label', 'Jump to');
  dlg.innerHTML = `
    <div class="cmd-in">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/></svg>
      <input type="text" placeholder="Jump to…" autocomplete="off" spellcheck="false" aria-label="Search" role="combobox" aria-expanded="true" aria-controls="cmd-list">
      <kbd>Esc</kbd>
    </div>
    <div class="cmd-list" id="cmd-list" role="listbox"></div>
    <div class="cmd-foot"><kbd>↑</kbd><kbd>↓</kbd><span>to move</span><kbd>↵</kbd><span>to open</span><kbd>Esc</kbd><span>to close</span></div>`;
  document.body.appendChild(dlg);

  const input = dlg.querySelector('input'), list = dlg.querySelector('.cmd-list');
  let shown = [], at = 0;

  function draw() {
    const q = input.value.trim().toLowerCase();
    shown = items.filter(([g, t]) => !q || (g + ' ' + t).toLowerCase().includes(q));
    at = Math.min(at, Math.max(shown.length - 1, 0));
    list.innerHTML = '';
    if (!shown.length) {
      list.innerHTML = '<p class="cmd-empty">Nothing matches that.</p>';
      return;
    }
    let group = '';
    shown.forEach(([g, t, , hint], i) => {
      if (g !== group) {
        group = g;
        const h = document.createElement('p');
        h.className = 'cmd-g';
        h.textContent = g;
        list.appendChild(h);
      }
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'cmd-item' + (i === at ? ' on' : '');
      b.setAttribute('role', 'option');
      b.setAttribute('aria-selected', i === at);
      b.innerHTML = '<span></span><small></small>';
      b.firstChild.textContent = t;
      b.lastChild.textContent = hint;
      b.addEventListener('pointermove', () => { if (at !== i) { at = i; mark(); } });
      b.addEventListener('click', () => go(i));
      list.appendChild(b);
    });
  }
  function mark() {
    [...list.querySelectorAll('.cmd-item')].forEach((b, i) => {
      b.classList.toggle('on', i === at);
      b.setAttribute('aria-selected', i === at);
      if (i === at) b.scrollIntoView({ block: 'nearest' });
    });
  }
  function go(i) {
    const it = shown[i];
    if (!it) return;
    const href = it[2];
    dlg.close();
    if (href === '#theme') { document.getElementById('theme').click(); return; }
    if (/^https?:/.test(href)) { window.open(href, '_blank', 'noopener'); return; }
    location.href = href;
  }
  function open() {
    if (dlg.open) return;
    input.value = '';
    at = 0;
    draw();
    dlg.showModal();
    input.focus();
  }

  opener.addEventListener('click', open);
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      dlg.open ? dlg.close() : open();
    }
  });
  input.addEventListener('input', () => { at = 0; draw(); });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); at = (at + 1) % Math.max(shown.length, 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); at = (at - 1 + shown.length) % Math.max(shown.length, 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); go(at); }
  });
  // click on the dim backdrop closes it
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
})();
