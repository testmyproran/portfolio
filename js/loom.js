(function () {
  const W = window.Weave, N = 32, KEY = 'nahin-loom';
  const draft = document.getElementById('draft'), repeat = document.getElementById('repeat');
  const undoBtn = document.getElementById('undo'), status = document.getElementById('status');
  let yarn = 2, mirror = 4, cells = load() || starter(), history = [], painting = false, last = null;
  const cursor = { x: 15, y: 15, show: false };

  function starter() {
    const g = new Uint8Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const a = Math.abs(x - 15.5) + .5, b = Math.abs(y - 15.5) + .5, d = a + b;
      let c = 0;
      if (d <= 4) c = 3; else if (d === 6 || d === 7) c = 2;
      else if (d === 11 && a !== b) c = 1;
      else if (d > 11 && d < 16 && Math.min(a, b) <= 16 - d) c = 3;
      if (17 - a + 17 - b <= 5) c = 2;
      g[y * N + x] = c;
    }
    return g;
  }
  function load() {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(a) && a.length === N * N && a.every((v) => v >= 0 && v <= 3) ? Uint8Array.from(a) : null;
    } catch { return null; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify([...cells])); } catch { /* storage may be blocked */ } }
  function remember() { history.push(cells.slice()); if (history.length > 60) history.shift(); }

  function put(x, y) {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    const spots = [[x, y]];
    if (mirror >= 2) spots.push([N - 1 - x, y]);
    if (mirror === 4) spots.push([x, N - 1 - y], [N - 1 - x, N - 1 - y]);
    spots.forEach(([a, b]) => { cells[b * N + a] = yarn; });
  }
  function line(x0, y0, x1, y1) {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) put(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n));
  }
  function tile(ctx, size, times) {
    const s = size / (N * times);
    W.ground(ctx, size, size, s);
    for (let y = 0; y < N * times; y++) for (let x = 0; x < N * times; x++) {
      const c = cells[(y % N) * N + x % N];
      if (c) W.thread(ctx, x * s, y * s, s, c, x, y);
    }
  }
  function render() {
    let v = W.fit(draft);
    const s = v.w / N;
    tile(v.ctx, v.w, 1);
    v.ctx.strokeStyle = 'rgba(160,166,235,.28)'; v.ctx.lineWidth = 1; v.ctx.beginPath();
    for (let i = 0; i <= N; i += 4) { v.ctx.moveTo(i * s, 0); v.ctx.lineTo(i * s, v.w); v.ctx.moveTo(0, i * s); v.ctx.lineTo(v.w, i * s); }
    v.ctx.stroke();
    if (cursor.show) { v.ctx.strokeStyle = '#fff'; v.ctx.lineWidth = 2; v.ctx.strokeRect(cursor.x * s, cursor.y * s, s, s); }
    v = W.fit(repeat); tile(v.ctx, v.w, 3);
    undoBtn.disabled = !history.length;
  }
  const at = (e) => {
    const b = draft.getBoundingClientRect();
    return [Math.floor((e.clientX - b.left) / b.width * N), Math.floor((e.clientY - b.top) / b.height * N)];
  };
  draft.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    draft.setPointerCapture(e.pointerId); remember(); painting = true; cursor.show = false;
    last = at(e); put(...last); render();
  });
  draft.addEventListener('pointermove', (e) => {
    if (!painting) return;
    const p = at(e); line(...last, ...p); last = p; render();
  });
  ['pointerup', 'pointercancel'].forEach((t) => draft.addEventListener(t, () => { if (painting) { painting = false; save(); } }));

  draft.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) {
      cursor.x = Math.min(N - 1, Math.max(0, cursor.x + step[0])); cursor.y = Math.min(N - 1, Math.max(0, cursor.y + step[1]));
      status.textContent = `Column ${cursor.x + 1}, row ${cursor.y + 1}`;
    } else if (e.key === ' ' || e.key === 'Enter') { remember(); put(cursor.x, cursor.y); save(); } else return;
    cursor.show = true; e.preventDefault(); render();
  });
  draft.addEventListener('blur', () => { cursor.show = false; render(); });

  function choose(attr, set) {
    const all = document.querySelectorAll(`[${attr}]`);
    all.forEach((b) => b.addEventListener('click', () => {
      set(+b.getAttribute(attr)); all.forEach((o) => o.setAttribute('aria-pressed', o === b));
    }));
  }
  choose('data-yarn', (v) => { yarn = v; });
  choose('data-mirror', (v) => { mirror = v; });

  undoBtn.addEventListener('click', () => { if (history.length) { cells = history.pop(); save(); render(); } });
  document.getElementById('clear').addEventListener('click', () => { remember(); cells = new Uint8Array(N * N); save(); render(); });
  document.getElementById('reset').addEventListener('click', () => { remember(); cells = starter(); save(); render(); });
  document.getElementById('save').addEventListener('click', () => {
    const c = document.createElement('canvas'); c.width = c.height = 1536;
    tile(c.getContext('2d'), 1536, 3);
    c.toBlob((blob) => {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'loom-pattern.png'; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
  });
  new ResizeObserver(render).observe(draft);
  render();
})();
