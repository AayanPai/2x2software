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
  vec2 d = uv - uM; d.x *= uAsp; float r = length(d);
  float ring = uH * exp(-r*r*16.) * sin(r*48. - uT*5.) * .011;
  vec2 hv = (d / max(r, 1e-4)) * ring; hv.x /= uAsp;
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
      const off = cr.top - br.top;
      const sp = W < 700 ? 34 : 46;
      const t = now / 1000;
      mt += (mtt - mt) * 0.1;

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

          y += Math.sin(x * 0.012 + t * 0.8) * 1.4;
          x += Math.cos(y * 0.01 + t * 0.6) * 1.1;

          let dx = pxx - x, dy = pyy - y, d2 = dx * dx + dy * dy;
          const w = 0.55 * R2 / (d2 + R2);
          x += dx * w; y += dy * w;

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

  (function cells() {
    const box = document.getElementById('method');
    const cv = box && box.querySelector('.cells');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    document.documentElement.classList.add('cells-on');
    let W = 0, H = 0, dpr = 1, raf = 0, seen = false, forced = false;
    let bg = '#e9e9e4', blue = '#168bff', cur = 0, px = -1, py = -1, ox = 0, oy = 0;
    const colors = () => {
      bg = getComputedStyle(box).backgroundColor || bg;
      blue = getComputedStyle(document.documentElement).getPropertyValue('--blue').trim() || blue;
    };
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      colors(); ask();
    };
    addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { px = e.clientX; py = e.clientY; } }, { passive: true });
    const jit = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

    function frame() {
      raf = 0;
      const br = box.getBoundingClientRect(), cr = cv.getBoundingClientRect(), vh = innerHeight;
      const goal = forced ? 1 : clamp((-br.top + vh * 0.05) / (vh * 0.8));
      cur += (goal - cur) * 0.16;
      if (Math.abs(goal - cur) < 0.001) cur = goal;
      const done = cur >= 0.999;
      cv.classList.toggle('gone', done);
      if (!done) {
        if (cur < 0.02) { ox = px < 0 ? W / 2 : px - cr.left; oy = py < 0 ? H * 0.4 : py - cr.top; }
        const sp = W < 700 ? 34 : 46, off = cr.top - br.top;
        const far = Math.hypot(Math.max(ox, W - ox), Math.max(oy, H - oy)) || 1;
        const P = cur * 1.5;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
        const first = Math.floor(off / sp);
        const cols = Math.ceil(W / sp) + 1, rows = Math.ceil(H / sp) + 2;
        const open = [], dots = [];
        for (let j = 0; j < rows; j++) {
          const y = (first + j) * sp - off;
          for (let i = 0; i < cols; i++) {
            const x = i * sp, cx = x + sp / 2, cy = y + sp / 2;
            const d = Math.hypot(cx - ox, cy - oy) / far;
            const t = clamp((P - d * 0.9 - jit(i, first + j) * 0.12) / 0.38);
            if (t <= 0) dots.push(cx, cy);
            else open.push(cx, cy, t);
          }
        }
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000';
        for (let k = 0; k < open.length; k += 3) {
          const e = ease(open[k + 2]), s = e * (sp + 1.5), r = (sp / 2) * Math.pow(1 - e, 1.4);
          ctx.beginPath(); ctx.roundRect(open[k] - s / 2, open[k + 1] - s / 2, s, s, r); ctx.fill();
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = blue; ctx.lineWidth = 1.5;
        for (let k = 0; k < open.length; k += 3) {
          const e = ease(open[k + 2]);
          if (e >= 1) continue;
          const s = e * (sp + 1.5), r = (sp / 2) * Math.pow(1 - e, 1.4);
          ctx.globalAlpha = 1 - e;
          ctx.beginPath(); ctx.roundRect(open[k] - s / 2, open[k + 1] - s / 2, s, s, r); ctx.stroke();
        }
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = blue;
        for (let k = 0; k < dots.length; k += 2) {
          ctx.beginPath(); ctx.arc(dots[k], dots[k + 1], 1.6, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      if (seen && cur !== goal) ask();
    }
    function ask() { if (!raf) raf = requestAnimationFrame(frame); }
    whenSeen(box, (v) => { seen = v; if (v) ask(); }, '0px');
    addEventListener('scroll', () => { if (seen) ask(); }, { passive: true });
    new ResizeObserver(size).observe(cv);
    onTheme(() => setTimeout(() => { colors(); ask(); }, 50));
    box.addEventListener('focusin', () => { forced = true; ask(); });
    box.addEventListener('focusout', (e) => { if (!box.contains(e.relatedTarget)) { forced = false; ask(); } });
    size();
  })();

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

      const tx = px < 0 ? innerWidth / 2 : px, ty = py < 0 ? vh / 2 : py;
      if (cx < 0) { cx = tx; cy = ty; }
      cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
      const r = forced ? 1 : clamp((-b.top + vh * 0.12) / (vh * 0.85));
      const open = ease(r);
      const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, vh - cy)) + 60;
      const peep = 22;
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

  (function shake() {
    const sec = document.querySelector('.shake');
    if (!sec) return;
    const frame = sec.querySelector('.shake-frame'), card = sec.querySelector('.shake-card');
    const svg = sec.querySelector('.shake-svg'), caps = [...sec.querySelectorAll('.sc')];
    document.documentElement.classList.add('shake-on');
    const VW = 800, VH = 500, HX = 400, HY = 301, ZMAX = 22;
    let raf = 0, lastI = -1, seen = false, zNow = 0;

    function draw() {
      raf = 0;
      const b = sec.getBoundingClientRect(), vh = innerHeight;
      const W = card.offsetWidth, H = card.offsetHeight;
      const p = clamp(-b.top / Math.max(1, b.height - vh));

      const a = ease(clamp((vh * 0.6 - b.top) / (vh * 0.95)));
      const k = 0.6 + 0.4 * a;
      sec.style.setProperty('--k', k.toFixed(4));
      sec.style.setProperty('--kr', ((30 * (1 - a)) / k).toFixed(2) + 'px');

      const z = ease(clamp((p - 0.09) / 0.66));
      zNow = z;
      startPump();
      const s = Math.pow(ZMAX, z);
      const w = VW / s, h = VH / s;
      const fy = (HY / VH) * (1 - z) + 0.5 * z;
      const vx = HX - w * 0.5, vy = HY - h * fy;
      svg.setAttribute('viewBox', `${vx.toFixed(3)} ${vy.toFixed(3)} ${w.toFixed(3)} ${h.toFixed(3)}`);
      sec.style.setProperty('--lb', (1 - clamp(z / 0.16)).toFixed(3));
      sec.style.setProperty('--z', z.toFixed(3));

      const o = ease(clamp((p - 0.4) / 0.44));
      const sc = Math.max(W / w, H / h);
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

    const arms = [...sec.querySelectorAll('.fa')], cuffs = [...sec.querySelectorAll('.cu')];
    const clasp = sec.querySelector('.clasp');
    let pumping = 0, t0 = performance.now();
    function pump(now) {
      pumping = 0;
      const t = ((now - t0) / 1000) % 2.4;
      const amp = 4.5 * clamp(1 - zNow / 0.5);
      const dy = t < 1.35 ? amp * Math.sin((t / 0.45) * Math.PI * 2) : 0;
      const ey = 278 + dy * 0.35, hx = 394, hy = 298 + dy;
      const at = (k) => [376 + (hx - 376) * k, ey + (hy - ey) * k];
      const c0 = at(0.53), c1 = at(0.76);
      arms.forEach((el) => el.setAttribute('d', `M356 238 376 ${ey.toFixed(2)}L${hx} ${hy.toFixed(2)}`));
      cuffs.forEach((el) => el.setAttribute('d', `M${c0[0].toFixed(2)} ${c0[1].toFixed(2)}L${c1[0].toFixed(2)} ${c1[1].toFixed(2)}`));
      clasp.setAttribute('transform', `translate(0 ${dy.toFixed(2)})`);
      if (seen && amp > 0) pumping = requestAnimationFrame(pump);
    }
    const startPump = () => { if (!pumping && seen && zNow < 0.5) pumping = requestAnimationFrame(pump); };
    whenSeen(sec, (v) => { seen = v; if (v) { ask(); startPump(); } });
    addEventListener('scroll', () => { if (seen) ask(); }, { passive: true });
    addEventListener('resize', ask);
    draw();
  })();
})();
