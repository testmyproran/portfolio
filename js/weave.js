/* Draws cloth on a canvas. Shared by the home page and the Loom project.
   A pattern is a grid of cells: 0 is bare ground, 1 to 3 are yarn colours. */
(function () {
  const YARN = [null, '#f1f3f8', '#ffb81c', '#ec2553'];
  const GROUND = '#16184a';

  function ground(ctx, w, h, s) {
    ctx.fillStyle = GROUND;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(140,146,225,.13)';
    for (let x = 0; x < w; x += s) ctx.fillRect(x + s * .3, 0, s * .4, h);
    ctx.fillStyle = 'rgba(8,9,40,.35)';
    for (let y = 0; y < h; y += s) ctx.fillRect(0, y, w, s * .16);
  }

  // One weft thread crossing one cell. Some cells are tied down, as in real cloth.
  function thread(ctx, x, y, s, yarn, col, row) {
    const tied = (col + row * 2) % 5 === 0;
    const w = tied ? s * .8 : s * 1.04;
    ctx.fillStyle = YARN[yarn];
    ctx.fillRect(x + (s - w) / 2, y + s * .14, w, s * .72);
    ctx.fillStyle = 'rgba(10,10,50,.2)';
    ctx.fillRect(x + (s - w) / 2, y + s * .66, w, s * .2);
  }

  // Turns text into cells by drawing it tiny and reading the pixels back.
  function textCells(text, cols, rows, boxW, boxH, midY) {
    const c = document.createElement('canvas');
    c.width = cols; c.height = rows;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    const font = (px) => `800 ${px}px "Anek Bangla", sans-serif`;
    ctx.font = font(100);
    let m = ctx.measureText(text);
    const inkW = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    const inkH = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    ctx.font = font(100 * Math.min(boxW / inkW, boxH / inkH));
    m = ctx.measureText(text);
    ctx.fillText(text,
      (cols - m.actualBoundingBoxRight + m.actualBoundingBoxLeft) / 2,
      midY + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    const px = ctx.getImageData(0, 0, cols, rows).data;
    const out = new Uint8Array(cols * rows);
    for (let i = 0; i < out.length; i++) out[i] = px[i * 4 + 3] > 120 ? 1 : 0;
    return out;
  }

  // The sari border: temple points, then a chain of diamonds between two lines.
  const BORDER = 17;
  function border(col, row) {
    const mid = Math.abs((col % 12) - 6);
    if (row < 7) return mid <= row - 1 ? 3 : 0;
    if (row === 8 || row === 16) return 2;
    if (row > 8 && row < 16) {
      const d = mid + Math.abs(row - 12);
      return d <= 1 ? 3 : d === 3 ? 1 : 0;
    }
    return 0;
  }

  const FLOWER = ['...2...', '..2.2..', '.2.3.2.', '2.333.2', '.2.3.2.', '..2.2..', '...2...'];

  function fit(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h, dpr };
  }

  window.Weave = { YARN, GROUND, BORDER, FLOWER, ground, thread, textCells, border, fit };
})();
