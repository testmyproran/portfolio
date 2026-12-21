(function () {
  const W = window.Weave;
  const canvas = document.getElementById('cloth');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const NAMES = ['NAHIN', 'নাহিন'];
  let name = 0, cloth = null, frame = 0;
  const pointer = { x: 0, y: 0, pull: 0, target: 0 };

  function layer(w, h, dpr) {
    const c = document.createElement('canvas');
    c.width = canvas.width; c.height = canvas.height;
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { c, ctx };
  }

  function design(cols, rows) {
    const body = rows - W.BORDER;
    const cells = W.textCells(NAMES[name], cols, rows, cols * .84, body * .66, body / 2);
    const letters = cells.slice();
    const busy = (x0, y0) => {
      for (let y = y0 - 2; y < y0 + 9; y++) for (let x = x0 - 2; x < x0 + 9; x++) {
        if (y >= 0 && y < rows && x >= 0 && x < cols && letters[y * cols + x]) return true;
      }
      return false;
    };
    for (let j = 0, y0 = 2; y0 + 7 < body; y0 += 10, j++) {
      for (let x0 = j % 2 ? -7 : 2; x0 < cols; x0 += 18) {
        if (busy(x0, y0)) continue;
        W.FLOWER.forEach((line, y) => [...line].forEach((ch, x) => {
          if (ch !== '.' && x0 + x >= 0 && x0 + x < cols) cells[(y0 + y) * cols + x0 + x] = +ch;
        }));
      }
    }
    for (let r = 0; r < W.BORDER; r++) for (let x = 0; x < cols; x++) cells[(body + r) * cols + x] = W.border(x, r);
    return cells;
  }

  function weave(animate) {
    const { ctx, w, h, dpr } = W.fit(canvas);
    if (!w || !h) return;
    const s = Math.max(4.5, Math.min(10, w / 140));
    const rows = Math.max(W.BORDER + 12, Math.floor(h / s)), cols = Math.ceil(w / s);
    const bare = layer(w, h, dpr), done = layer(w, h, dpr);
    W.ground(bare.ctx, w, h, s);
    done.ctx.save(); done.ctx.setTransform(1, 0, 0, 1, 0, 0); done.ctx.drawImage(bare.c, 0, 0); done.ctx.restore();
    // Sit the hem exactly on the bottom edge.
    cloth = { ctx, w, h, s, rows, cols, top: h - rows * s, bare, done, cells: design(cols, rows), row: 0, start: performance.now(), time: 1900 };
    if (!animate || calm.matches) { while (cloth.row < rows) addRow(cloth.row++); }
    run();
  }

  function addRow(r, from = 0, to = cloth.cols, ctx = cloth.done.ctx) {
    const { cells, cols, s, top } = cloth;
    for (let x = from; x < to; x++) {
      const yarn = cells[r * cols + x];
      if (yarn) W.thread(ctx, x * s, top + r * s, s, yarn, x, r);
    }
  }

  const stamp = (l) => cloth.ctx.drawImage(l.c, 0, 0, cloth.w, cloth.h);

  function run() { if (!frame) frame = requestAnimationFrame(draw); }

  function draw(now) {
    frame = 0;
    const c = cloth;
    let more = false;
    if (c.row < c.rows) {
      const at = Math.min(c.rows, Math.max(0, now - c.start) / c.time * c.rows);
      while (c.row < Math.floor(at)) addRow(c.row++);
      stamp(c.done);
      if (c.row < c.rows) {
        // The shuttle runs left on one row and right on the next.
        const n = Math.floor((at % 1) * c.cols), left = c.row % 2;
        addRow(c.row, left ? c.cols - n : 0, left ? c.cols : n, c.ctx);
        c.ctx.fillStyle = 'rgba(255,184,28,.7)';
        c.ctx.fillRect(0, c.top + (c.row + 1) * c.s, c.w, 1.5);
        more = true;
      }
    } else stamp(c.done);

    pointer.pull += (pointer.target - pointer.pull) * .14;
    if (pointer.pull > .01) { tug(c); more = more || pointer.target === 0 || pointer.pull < .99; }
    if (more) run();
  }

  // Threads near the pointer are pushed aside.
  function tug(c) {
    const R = Math.max(70, c.s * 13), { x: px, y: py, pull } = pointer;
    c.ctx.save();
    c.ctx.beginPath(); c.ctx.arc(px, py, R, 0, Math.PI * 2); c.ctx.clip();
    stamp(c.bare);
    const r0 = Math.max(0, Math.floor((py - R - c.top) / c.s)), r1 = Math.min(c.row, Math.ceil((py + R - c.top) / c.s));
    const x0 = Math.max(0, Math.floor((px - R) / c.s)), x1 = Math.min(c.cols, Math.ceil((px + R) / c.s));
    for (let r = r0; r < r1; r++) for (let x = x0; x < x1; x++) {
      const yarn = c.cells[r * c.cols + x];
      if (!yarn) continue;
      const X = x * c.s, Y = c.top + r * c.s;
      const dx = X + c.s / 2 - px, dy = Y + c.s / 2 - py, d = Math.hypot(dx, dy) || 1;
      const k = Math.max(0, 1 - d / R), push = k * k * c.s * 3.2 * pull;
      W.thread(c.ctx, X + dx / d * push, Y + dy / d * push, c.s, yarn, x, r);
    }
    c.ctx.restore();
  }

  canvas.addEventListener('pointermove', (e) => {
    if (calm.matches || !cloth) return;
    const b = canvas.getBoundingClientRect();
    pointer.x = e.clientX - b.left; pointer.y = e.clientY - b.top; pointer.target = 1;
    run();
  });
  ['pointerleave', 'pointercancel'].forEach((t) => canvas.addEventListener(t, () => { pointer.target = 0; if (cloth) run(); }));

  const script = document.getElementById('script');
  script.addEventListener('click', () => {
    name = 1 - name;
    script.querySelector('[data-label]').textContent = name ? 'Weave in English' : 'Weave in Bangla';
    weave(true);
  });

  function hem() {
    const { ctx, w, h } = W.fit(document.getElementById('hem'));
    const s = h / W.BORDER;
    W.ground(ctx, w, h, s);
    for (let r = 0; r < W.BORDER; r++) for (let x = 0; x * s < w; x++) {
      const yarn = W.border(x, r);
      if (yarn) W.thread(ctx, x * s, r * s, s, yarn, x, r);
    }
  }

  // Load the font before reading its shapes, but never wait more than 2.5s for it.
  const font = document.fonts.load('800 100px "Anek Bangla"', 'NAHIN নাহিন').catch(() => {});
  Promise.race([font, new Promise((r) => setTimeout(r, 2500))]).then(() => {
    weave(true); hem();
    let size = canvas.clientWidth + 'x' + canvas.clientHeight, timer;
    new ResizeObserver(() => {
      const next = canvas.clientWidth + 'x' + canvas.clientHeight;
      if (next === size) return;
      size = next; clearTimeout(timer);
      timer = setTimeout(() => { weave(false); hem(); }, 120);
    }).observe(canvas);
  });

  // Real numbers for this visit, from the browser's own timing API.
  addEventListener('load', () => setTimeout(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const files = performance.getEntriesByType('resource').concat(nav || []);
    const set = (id, text) => { document.getElementById(id).textContent = text; };
    const bytes = files.reduce((sum, f) => sum + (f.encodedBodySize || 0), 0);
    if (nav) set('m-ready', Math.round(nav.domContentLoadedEventEnd) + ' ms');
    if (bytes) set('m-size', Math.round(bytes / 1024) + ' KB');
    set('m-files', String(files.length));
  }, 300));
})();
