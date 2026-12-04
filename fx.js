/* One effect for each box, where it fits.
   01 Work    liquid distortion: the Bifrost screens melt into each other, and ripple under the cursor.
   02 Method  grid warp: the box is graph paper, and the idea dot weighs it down like a planet.
   02 Method  also a cross rift: the box cracks into four quarters that slide away.
   03 Next    a portal: the sealed box opens as a hole around your cursor, and grows as you scroll.
   04 Studio  a handshake: two silhouettes on a studio lot fill the screen, the view zooms into their hands,
              and the page opens inside the handshake. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const whenSeen = (el, cb, margin = '200px') => {
    const io = new IntersectionObserver((es) => es.forEach((e) => cb(e.isIntersecting)), { rootMargin: margin });
    io.observe(el);
  };
  const onTheme = (cb) => {
    new MutationObserver(cb).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', cb);
  };

  /* =========================================================
     01  liquid distortion
     ========================================================= */
  (function liquid() {
    const stage = document.querySelector('#bifrost .screen-stage');
    if (!stage) return;
    const screen = stage.closest('.screen');
    const shots = [...stage.querySelectorAll('.shot')];
    const cv = document.createElement('canvas');
    cv.className = 'liquid';
    cv.setAttribute('aria-hidden', 'true');
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, premultipliedAlpha: false });
    if (!gl) return;

    const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
    const FS = `precision mediump float;
varying vec2 v;
uniform sampler2D uA, uB;
uniform vec4 uFA, uFB;
uniform float uP, uT, uH, uAsp;
uniform vec2 uM;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)), f.x), mix(hash(i+vec2(0.,1.)), hash(i+vec2(1.,1.)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 4; i++) { s += a*noise(p); p = p*2.03 + 1.7; a *= .5; } return s; }
vec3 pick(sampler2D s, vec4 f, vec2 uv){
  vec2 t = uv*f.xy + f.zw;
  if (t.x < 0. || t.y < 0. || t.x > 1. || t.y > 1.) return vec3(.024, .039, .051);
  return texture2D(s, t).rgb;
}
void main(){
  vec2 uv = v;
  vec2 q = vec2(uv.x*uAsp, uv.y);
  // the cursor: a drop of water under the glass
  vec2 d = uv - uM; d.x *= uAsp; float r = length(d);
  float ring = uH * exp(-r*r*16.) * sin(r*48. - uT*5.) * .011;
  vec2 hv = (d / max(r, 1e-4)) * ring; hv.x /= uAsp;
  // the change between screens: one picture melts and flows into the next
  float n = fbm(q*2.4 + vec2(uT*.06, -uT*.05));
  vec2 flow = vec2(fbm(q*3. + 4.2 + uT*.1), fbm(q*3. + 9.7 - uT*.1)) - .5;
  float k = sin(uP*3.14159);
  float m = smoothstep(n - .17, n + .17, uP*1.34 - .17);
  vec3 a = pick(uA, uFA, uv + hv + flow*k*.2);
  vec3 b = pick(uB, uFB, uv + hv - flow*k*.2);
  vec3 col = mix(a, b, m);
  float edge = (1. - abs(m - .5)*2.) * k;
  col += vec3(.09, .34, .86) * edge * .45;
  gl_FragColor = vec4(col, 1.);
}`;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
    gl.useProgram(pr);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = {};
    ['uA', 'uB', 'uFA', 'uFB', 'uP', 'uT', 'uH', 'uAsp', 'uM'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1i(U.uA, 0);
    gl.uniform1i(U.uB, 1);

    // one texture per screenshot, loaded when first needed
    const tex = shots.map(() => null);
    const want = (i) => {
      if (tex[i]) return tex[i].ready;
      const t = { ready: false, w: 1, h: 1, fit: shots[i].classList.contains('fit'), gl: gl.createTexture() };
      tex[i] = t;
      const im = new Image();
      im.src = shots[i].currentSrc || shots[i].getAttribute('src');
      im.decode().then(() => {
        gl.bindTexture(gl.TEXTURE_2D, t.gl);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        t.w = im.naturalWidth; t.h = im.naturalHeight; t.ready = true;
        if (!screen.classList.contains('liquid-on') && tex[cur] && tex[cur].ready) screen.classList.add('liquid-on');
        kick();
      }).catch(() => {});
      return false;
    };
    // how a picture sits in the frame: the same as object-fit cover (top) or contain
    const fitOf = (t) => {
      const ca = cv.width / cv.height, ia = t.w / t.h;
      if (!t.fit) return ia > ca ? [ca / ia, 1, (1 - ca / ia) / 2, 0] : [1, ia / ca, 0, 1 - ia / ca];
      if (ia > ca) { const h = ca / ia; return [1, 1 / h, 0, -(1 - h) / 2 / h]; }
      const w = ia / ca; return [1 / w, 1, -(1 - w) / 2 / w, 0];
    };

    let cur = Math.max(0, shots.findIndex((s) => s.classList.contains('on')));
    let prev = cur, t0 = -1e9, visible = false, raf = 0;
    let mx = 0.5, my = 0.5, h = 0, ht = 0;
    const DUR = 1150;
    const start = performance.now();

    new MutationObserver(() => {
      const i = shots.findIndex((s) => s.classList.contains('on'));
      if (i < 0 || i === cur) return;
      want(i);
      prev = cur; cur = i; t0 = performance.now();
      kick();
    }).observe(stage, { subtree: true, attributes: true, attributeFilter: ['class'] });

    stage.addEventListener('pointermove', (e) => {
      const r = stage.getBoundingClientRect();
      mx = (e.clientX - r.left) / r.width; my = 1 - (e.clientY - r.top) / r.height;
      ht = 1; kick();
    }, { passive: true });
    stage.addEventListener('pointerleave', () => { ht = 0; kick(); });
    stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { ht = 1; setTimeout(() => { ht = 0; kick(); }, 900); } });

    const size = () => {
      const r = stage.getBoundingClientRect();
      const dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.max(2, Math.round(r.width * dpr)); cv.height = Math.max(2, Math.round(r.height * dpr));
      gl.viewport(0, 0, cv.width, cv.height);
      kick();
    };

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const T = tex[cur];
      if (!T || !T.ready) return;
      let p = clamp((now - t0) / DUR);
      const P = tex[prev];
      const moving = p < 1 && P && P.ready;
      if (!moving) p = 0;
      h += (ht - h) * 0.08;
      const A = moving ? P : T;
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, A.gl);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T.gl);
      gl.uniform4fv(U.uFA, fitOf(A));
      gl.uniform4fv(U.uFB, fitOf(T));
      gl.uniform1f(U.uP, moving ? ease(p) : 0);
      gl.uniform1f(U.uT, (now - start) / 1000);
      gl.uniform1f(U.uH, h);
      gl.uniform1f(U.uAsp, cv.width / cv.height);
      gl.uniform2f(U.uM, mx, my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (moving || h > 0.004 || ht > 0) raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };

    stage.appendChild(cv);
    new ResizeObserver(size).observe(stage);
    whenSeen(stage, (v) => {
      visible = v;
      if (v) { want(cur); shots.forEach((_, i) => want(i)); kick(); }
    }, '300px');
  })();

  /* =========================================================
     02  grid warp
     ========================================================= */
  (function warp() {
    const box = document.getElementById('method');
    const cv = box && box.querySelector('.warp');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const puck = document.getElementById('puck');
    let W = 0, H = 0, dpr = 1, visible = false, raf = 0;
    let line = '#ccc', blue = '#168bff';
    let mx = -1e4, my = -1e4, mt = 0, mtt = 0;
    let gx = null, gy = null;
    const colors = () => {
      const cs = getComputedStyle(box);
      line = cs.getPropertyValue('--line-2').trim() || line;
      blue = getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() || blue;
    };
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      colors();
    };
    box.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top; mtt = 1;
    }, { passive: true });
    box.addEventListener('pointerleave', () => { mtt = 0; });
    box.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      mx = e.clientX - r.left; my = e.clientY - r.top; mtt = 1;
      if (e.pointerType !== 'mouse') setTimeout(() => { mtt = 0; }, 700);
    }, { passive: true });

    function draw(cols, rows, x0, y0, sp, X, Y) {
      ctx.beginPath();
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i;
          if (i === 0) ctx.moveTo(X[k], Y[k]); else ctx.lineTo(X[k], Y[k]);
        }
      }
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const k = j * cols + i;
          if (j === 0) ctx.moveTo(X[k], Y[k]); else ctx.lineTo(X[k], Y[k]);
        }
      }
      ctx.stroke();
    }

    function frame(now) {
      raf = 0;
      if (!visible) return;
      const cr = cv.getBoundingClientRect(), br = box.getBoundingClientRect();
      const off = cr.top - br.top; // how far the canvas has slid down the box
      const sp = W < 700 ? 34 : 46;
      const t = now / 1000;
      mt += (mtt - mt) * 0.1;

      // the idea dot is a weight on the paper
      let pxx = -1e4, pyy = -1e4;
      if (puck) {
        const p = puck.getBoundingClientRect();
        if (p.width) { pxx = p.left + p.width / 2 - cr.left; pyy = p.top + p.height / 2 - cr.top; }
      }
      const cols = Math.ceil(W / sp) + 3, rows = Math.ceil(H / sp) + 3;
      const n = cols * rows;
      if (!gx || gx.length < n) { gx = new Float32Array(n); gy = new Float32Array(n); }
      const first = Math.floor(off / sp) - 1;
      const R2 = 120 * 120, C2 = 2 * 130 * 130;
      for (let j = 0; j < rows; j++) {
        const yy = (first + j) * sp - off;
        for (let i = 0; i < cols; i++) {
          let x = (i - 1) * sp, y = yy;
          // a slow swell, so the paper is never quite still
          y += Math.sin(x * 0.012 + t * 0.8) * 1.4;
          x += Math.cos(y * 0.01 + t * 0.6) * 1.1;
          // pulled toward the dot
          let dx = pxx - x, dy = pyy - y, d2 = dx * dx + dy * dy;
          const w = 0.55 * R2 / (d2 + R2);
          x += dx * w; y += dy * w;
          // pushed away from the cursor or finger
          if (mt > 0.01) {
            dx = x - mx; dy = y - my; d2 = dx * dx + dy * dy;
            const d = Math.sqrt(d2) || 1, f = mt * 30 * Math.exp(-d2 / C2);
            x += (dx / d) * f; y += (dy / d) * f;
          }
          const k = j * cols + i;
          gx[k] = x; gy[k] = y;
        }
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.lineWidth = 1;
      ctx.strokeStyle = line;
      ctx.globalAlpha = 0.75;
      draw(cols, rows, 0, 0, sp, gx, gy);
      // the lines near the dot pick up its colour
      if (pxx > -1e3) {
        ctx.save();
        ctx.beginPath(); ctx.arc(pxx, pyy, 150, 0, Math.PI * 2); ctx.clip();
        ctx.strokeStyle = blue; ctx.globalAlpha = 0.6;
        draw(cols, rows, 0, 0, sp, gx, gy);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(frame); };
    size();
    new ResizeObserver(() => { size(); kick(); }).observe(cv);
    onTheme(() => setTimeout(colors, 50));
    whenSeen(box, (v) => { visible = v; kick(); }, '0px');
  })();

  /* =========================================================
     the rifts
     split (03 Next): the sealed box tears down the middle and the halves part
     cross (02 Method): the box cracks into four along a 2×2 cross, and the quarters slide away
     ========================================================= */
  document.querySelectorAll('.rift').forEach((el) => {
    const zone = el.parentElement;
    const cross = el.dataset.rift === 'cross';
    document.documentElement.classList.add('rift-on');
    const mk = () => {
      const h = document.createElement('i');
      h.className = 'rift-h';
      h.innerHTML = '<svg aria-hidden="true"></svg>';
      el.appendChild(h);
      return { el: h, svg: h.firstChild };
    };
    const P = cross ? [mk(), mk(), mk(), mk()] : [mk(), mk()];
    let W = 0, H = 0, y0 = 0, lens = [], vh = innerHeight, forced = false, raf = 0, lastKey = '';

    // a jagged line from a to b, the same every time for the same seed
    function jag(ax, ay, bx, by, seed, amp, step) {
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      const L = Math.hypot(bx - ax, by - ay), n = Math.max(2, Math.round(L / step));
      const nx = -(by - ay) / L, ny = (bx - ax) / L;
      const pts = [];
      for (let i = 0; i <= n; i++) {
        const t = i / n, k = i === 0 || i === n ? 0 : Math.sin(i * 0.9) * amp * 0.45 + (rnd() - 0.5) * amp;
        pts.push([ax + (bx - ax) * t + nx * k, ay + (by - ay) * t + ny * k]);
      }
      return pts;
    }
    const xy = (pts) => pts.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(', ');
    const dd = (pts) => 'M' + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' L');

    function shape() {
      W = zone.offsetWidth; H = zone.offsetHeight; vh = innerHeight;
      const amp = Math.min(cross ? 46 : 70, W * 0.08), step = W < 700 ? 46 : 64;
      let lines;
      if (cross) {
        // the cross meets in the middle of the first screen of the box, where you are looking
        const cx = W / 2; y0 = Math.min(H / 2, vh * 0.55);
        const up = jag(cx, y0, cx, 0, 11, amp, step), down = jag(cx, y0, cx, H, 13, amp, step);
        const left = jag(cx, y0, 0, y0, 17, amp * 0.8, step), right = jag(cx, y0, W, y0, 19, amp * 0.8, step);
        const rv = (a) => a.slice().reverse();
        P[0].el.style.clipPath = `polygon(0 0, ${xy(rv(up))}, ${xy(left.slice(1))})`;
        P[1].el.style.clipPath = `polygon(${W}px 0, ${xy(rv(up))}, ${xy(right.slice(1))})`;
        P[2].el.style.clipPath = `polygon(0 ${H}px, ${xy(rv(down))}, ${xy(left.slice(1))})`;
        P[3].el.style.clipPath = `polygon(${W}px ${H}px, ${xy(rv(down))}, ${xy(right.slice(1))})`;
        lines = [up, down, left, right];
      } else {
        const edge = jag(W / 2, 0, W / 2, H, 7, amp, step);
        P[0].el.style.clipPath = `polygon(0 0, ${xy(edge)}, 0 ${H}px)`;
        P[1].el.style.clipPath = `polygon(${W}px 0, ${xy(edge)}, ${W}px ${H}px)`;
        lines = [edge];
      }
      // every piece draws all the cracks; its clip shows the ones on its own edges
      P.forEach((h) => {
        h.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
        h.svg.innerHTML = lines.map((l) => `<path d="${dd(l)}"/>`).join('');
      });
      lens = lines.map((l, i) => {
        const p = P[0].svg.children[i];
        return p.getTotalLength ? p.getTotalLength() : H;
      });
      P.forEach((h) => [...h.svg.children].forEach((p, i) => { p.style.strokeDasharray = `${lens[i]}`; }));
      lastKey = '';
      frame();
    }

    function frame() {
      raf = 0;
      const top = zone.getBoundingClientRect().top;
      const r = forced ? 1 : clamp(-top / (vh * 0.6));
      // first the crack runs, then the pieces pull apart
      const crack = clamp((r + 0.02) / 0.22);
      const open = ease(clamp((r - 0.14) / 0.86));
      const key = crack.toFixed(3) + open.toFixed(4);
      if (key === lastKey) return;
      lastKey = key;
      P.forEach((h) => [...h.svg.children].forEach((p, i) => { p.style.strokeDashoffset = (lens[i] * (1 - crack)).toFixed(1); }));
      const sx = open * (W / 2 + Math.min(90, W * 0.1));
      if (cross) {
        const sy = open * Math.min(y0, vh * 0.4);
        const d = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
        P.forEach((h, i) => { h.el.style.transform = `translate3d(${(d[i][0] * sx).toFixed(1)}px, ${(d[i][1] * sy).toFixed(1)}px, 0)`; });
      } else {
        P[0].el.style.transform = `translate3d(${(-sx).toFixed(1)}px, 0, 0)`;
        P[1].el.style.transform = `translate3d(${sx.toFixed(1)}px, 0, 0)`;
      }
      el.classList.toggle('whole', open <= 0); // a solid backing hides the hairline seams until the pieces move
      el.classList.toggle('gone', open >= 1);
      zone.style.setProperty('--rift', open.toFixed(3));
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    addEventListener('scroll', ask, { passive: true });
    new ResizeObserver(() => requestAnimationFrame(shape)).observe(zone);
    zone.addEventListener('focusin', () => { forced = true; ask(); });
    zone.addEventListener('focusout', (e) => { if (!zone.contains(e.relatedTarget)) { forced = false; ask(); } });
    shape();
  });
  /* =========================================================
     03  the portal: a hole opens in the sealed box where your cursor is
     ========================================================= */
  (function portal() {
    const el = document.querySelector('.portal');
    if (!el) return;
    const zone = el.parentElement, ring = zone.querySelector('.portal-ring');
    document.documentElement.classList.add('portal-on');
    let W = 0, H = 0, vh = innerHeight, px = -1, py = -1, cx = -1, cy = -1, forced = false, raf = 0, seen = false;
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY;
      if (seen) ask();
    }, { passive: true });

    function frame() {
      raf = 0;
      const b = zone.getBoundingClientRect();
      // a mouse leads the hole; without one it opens from the middle of the screen
      const tx = px < 0 ? innerWidth / 2 : px, ty = py < 0 ? vh / 2 : py;
      if (cx < 0) { cx = tx; cy = ty; }
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
      const r = forced ? 1 : clamp((-b.top + vh * 0.12) / (vh * 0.85));
      const open = ease(r);
      const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, vh - cy)) + 60;
      const peep = 22; // before it opens, a small glass peephole follows the cursor
      const R = peep + open * (far - peep);
      const x = cx - b.left, y = cy - b.top;
      const gone = open >= 1;
      el.classList.toggle('gone', gone);
      ring.classList.toggle('gone', gone);
      ring.classList.toggle('open', r > 0.02);
      if (!gone) {
        el.style.clipPath = `path(evenodd, "M0 0H${W}V${H}H0Z M${(x - R).toFixed(1)} ${y.toFixed(1)}a${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(2 * R).toFixed(1)} 0a${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(-2 * R).toFixed(1)} 0Z")`;
        ring.style.transform = `translate3d(${(x - R).toFixed(1)}px, ${(y - R).toFixed(1)}px, 0)`;
        ring.style.width = ring.style.height = (2 * R).toFixed(1) + 'px';
      }
      if (seen && Math.abs(tx - cx) + Math.abs(ty - cy) > 0.3) ask();
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const shape = () => { W = zone.offsetWidth; H = zone.offsetHeight; vh = innerHeight; ask(); };
    whenSeen(zone, (v) => { seen = v; if (v) ask(); }, '0px');
    addEventListener('scroll', () => { if (seen) ask(); }, { passive: true });
    new ResizeObserver(shape).observe(zone);
    zone.addEventListener('focusin', () => { forced = true; ask(); });
    zone.addEventListener('focusout', (e) => { if (!zone.contains(e.relatedTarget)) { forced = false; ask(); } });
    shape();
  })();

  /* =========================================================
     04  the handshake: the picture comes up to fill the screen, zooms into the
         two hands, and the page opens inside the handshake
     ========================================================= */
  (function shake() {
    const sec = document.querySelector('.shake');
    if (!sec) return;
    const frame = sec.querySelector('.shake-frame'), card = sec.querySelector('.shake-card');
    const svg = sec.querySelector('.shake-svg'), caps = [...sec.querySelectorAll('.sc')];
    document.documentElement.classList.add('shake-on');
    const VW = 800, VH = 500, HX = 400, HY = 301, ZMAX = 22;
    let raf = 0, lastI = -1, seen = false;

    function draw() {
      raf = 0;
      const b = sec.getBoundingClientRect(), vh = innerHeight;
      const W = card.offsetWidth, H = card.offsetHeight;
      const p = clamp(-b.top / Math.max(1, b.height - vh));

      // 1. the picture rises up the screen and grows until it fills it
      const a = ease(clamp((vh * 0.6 - b.top) / (vh * 0.95)));
      const k = 0.6 + 0.4 * a;
      sec.style.setProperty('--k', k.toFixed(4));
      sec.style.setProperty('--kr', ((30 * (1 - a)) / k).toFixed(2) + 'px');

      // 2. then the view zooms into the hands, at an even pace, drifting them to the middle
      const z = ease(clamp((p - 0.09) / 0.66));
      const s = Math.pow(ZMAX, z);
      const w = VW / s, h = VH / s;
      const fy = (HY / VH) * (1 - z) + 0.5 * z;
      const vx = HX - w * 0.5, vy = HY - h * fy;
      svg.setAttribute('viewBox', `${vx.toFixed(3)} ${vy.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}`);
      sec.style.setProperty('--lb', (1 - clamp(z / 0.16)).toFixed(3));
      sec.style.setProperty('--z', z.toFixed(3));

      // 3. and inside the handshake, a hole opens onto the page
      const o = ease(clamp((p - 0.4) / 0.44));
      const sc = Math.max(W / w, H / h); // the svg is drawn with "slice"
      const cx = (HX - vx) * sc + (W - w * sc) / 2, cy = (HY - vy) * sc + (H - h * sc) / 2;
      const R = o * (Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 4);
      frame.classList.toggle('gone', o >= 1);
      sec.classList.toggle('open', o > 0);
      frame.style.clipPath = o > 0 && o < 1
        ? `path(evenodd, "M0 0H${W}V${H}H0Z M${(cx - R).toFixed(1)} ${cy.toFixed(1)}a${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(2 * R).toFixed(1)} 0a${R.toFixed(1)} ${R.toFixed(1)} 0 1 0 ${(-2 * R).toFixed(1)} 0Z")`
        : '';

      sec.style.setProperty('--capo', (1 - clamp((p - 0.4) / 0.08)).toFixed(3));
      const i = p < 0.2 ? 0 : p < 0.34 ? 1 : 2;
      if (i !== lastI) { lastI = i; caps.forEach((c, n) => c.classList.toggle('on', n === i)); }
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(draw); };
    whenSeen(sec, (v) => { seen = v; if (v) ask(); });
    addEventListener('scroll', () => { if (seen) ask(); }, { passive: true });
    addEventListener('resize', ask);
    draw();
  })();
})();
