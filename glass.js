// Liquid glass on the floating bars (logo, section links, search and theme, and the phone dock).
// Chromium can bend the page behind an element with an SVG filter, so each bar gets a refraction map
// sized to it: the page bends in towards the middle near the rounded edges, with a slight colour split.
// Other browsers keep the frosted fallback from the CSS.
(() => {
  const chromium = !!(navigator.userAgentData && navigator.userAgentData.brands.some((b) => /Chromium/.test(b.brand)));
  if (!chromium || !('ResizeObserver' in window)) return;
  const bars = [...document.querySelectorAll('.top .brand, .top-links, .top-end, .dock')];
  if (!bars.length) return;

  const NS = 'http://www.w3.org/2000/svg';
  const holder = document.createElement('div');
  holder.setAttribute('aria-hidden', 'true');
  holder.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  holder.appendChild(svg);
  document.body.appendChild(holder);
  const made = new Map();

  function map(W, H) {
    const r = Math.min(W, H) / 2, band = Math.min(18, r);
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d'), img = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const px = x + 0.5, py = y + 0.5;
      const cx = W >= H ? Math.max(r, Math.min(W - r, px)) : W / 2;
      const cy = W >= H ? H / 2 : Math.max(r, Math.min(H - r, py));
      const vx = px - cx, vy = py - cy, len = Math.hypot(vx, vy) || 1, d = r - len;
      let dx = 0, dy = 0;
      if (d >= 0 && d < band) {
        const t = 1 - d / band, f = t * t;
        dx = -(vx / len) * f; dy = -(vy / len) * f;
      }
      const o = (y * W + x) * 4;
      img.data[o] = 128 + dx * 127; img.data[o + 1] = 128 + dy * 127; img.data[o + 2] = 128; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    return cv.toDataURL();
  }

  function filterFor(W, H) {
    const id = `glass-${W}x${H}`;
    if (made.has(id)) return id;
    const ch = (c, sc) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${sc}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/>` +
      `<feColorMatrix in="d${c}" type="matrix" values="${c === 'r' ? '1 0 0 0 0' : '0 0 0 0 0'} ${c === 'g' ? '0 1 0 0 0' : '0 0 0 0 0'} ${c === 'b' ? '0 0 1 0 0' : '0 0 0 0 0'} 0 0 0 1 0" result="${c}"/>`;
    const tmp = document.createElement('div');
    tmp.innerHTML = `<svg xmlns="${NS}"><filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB">` +
      `<feImage href="${map(W, H)}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="none" result="map"/>` +
      ch('r', 22) + ch('g', 26) + ch('b', 30) +
      '<feBlend in="r" in2="g" mode="screen" result="rg"/><feBlend in="rg" in2="b" mode="screen"/></filter></svg>';
    svg.appendChild(tmp.firstChild.firstChild);
    made.set(id, true);
    return id;
  }

  const ro = new ResizeObserver((entries) => entries.forEach((e) => {
    const el = e.target;
    const W = Math.round(el.offsetWidth), H = Math.round(el.offsetHeight);
    if (!W || !H) return;
    el.style.setProperty('--glass', `url(#${filterFor(W, H)})`);
  }));
  bars.forEach((el) => ro.observe(el));
  document.documentElement.classList.add('glass');
})();
