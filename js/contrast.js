(function () {
  const $ = (id) => document.getElementById(id), MAX = 6, HEX = /^#[0-9a-f]{6}$/;
  const START = ['#16184a', '#f1f3f8', '#ffb81c', '#d3123f', '#4d5080'];
  let colours = fromHash() || START.slice(), pick = [0, 1];

  function clean(v) {
    let h = v.trim().toLowerCase().replace(/^#?/, '#');
    if (/^#[0-9a-f]{3}$/.test(h)) h = '#' + [...h.slice(1)].map((c) => c + c).join('');
    return HEX.test(h) ? h : null;
  }
  function fromHash() {
    const list = location.hash.slice(1).split('-').map(clean).filter(Boolean).slice(0, MAX);
    return list.length >= 2 ? list : null;
  }
  // WCAG 2 relative luminance and contrast ratio.
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  function lum(h) {
    const [r, g, b] = rgb(h).map((v) => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
    return .2126 * r + .7152 * g + .0722 * b;
  }
  function ratio(a, b) { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + .05) / (lo + .05); }
  const show = (r) => (Math.floor(r * 100) / 100).toFixed(2);
  const grade = (r) => r >= 7 ? 'AAA' : r >= 4.5 ? 'AA' : r >= 3 ? 'Large only' : 'Fail';

  // Smallest mix towards black or white that reaches 4.5:1.
  function repair(text, back) {
    let best = null;
    for (const end of [0, 255]) for (let t = 1; t <= 100; t++) {
      const h = '#' + rgb(text).map((v) => Math.round(v + (end - v) * t / 100).toString(16).padStart(2, '0')).join('');
      if (ratio(h, back) >= 4.5) { if (!best || t < best.t) best = { h, t }; break; }
    }
    return best && best.h;
  }

  function swatches() {
    $('swatches').replaceChildren(...colours.map((c, i) => {
      const li = document.createElement('li'); li.className = 'swatch';
      li.innerHTML = `<input type="color" value="${c}" aria-label="Pick colour ${i + 1}"><input type="text" value="${c}" maxlength="7" spellcheck="false" aria-label="Hex for colour ${i + 1}"><button class="icon-btn" aria-label="Remove colour ${i + 1}"><span class="icon" aria-hidden="true">delete</span></button>`;
      const [picker, hex, del] = li.children;
      picker.addEventListener('input', () => { colours[i] = hex.value = picker.value; hex.removeAttribute('aria-invalid'); results(); });
      hex.addEventListener('input', () => {
        const v = clean(hex.value); hex.setAttribute('aria-invalid', !v);
        if (v) { colours[i] = picker.value = v; results(); }
      });
      hex.addEventListener('blur', () => { hex.value = colours[i]; hex.removeAttribute('aria-invalid'); });
      del.disabled = colours.length <= 2; del.style.visibility = del.disabled ? 'hidden' : '';
      del.addEventListener('click', () => { colours.splice(i, 1); pick = [0, 1]; swatches(); results(); $('add').focus(); });
      return li;
    }));
    $('add').disabled = colours.length >= MAX;
  }

  function results() {
    history.replaceState(null, '', '#' + colours.map((c) => c.slice(1)).join('-'));
    const head = '<tr><th scope="col">Text on</th>' + colours.map((c) => `<th scope="col">${c}</th>`).join('') + '</tr>';
    $('matrix').innerHTML = '<caption class="sr-only">Contrast ratio of every text and background pair</caption>' + head + colours.map((t, i) => `<tr><th scope="row">${t}</th>` + colours.map((b, j) => {
      if (i === j) return '<td></td>';
      const r = ratio(t, b);
      return `<td><button class="pair" data-i="${i}" data-j="${j}" aria-pressed="${pick[0] === i && pick[1] === j}" style="background:${b};color:${r >= 3 ? t : lum(b) > .18 ? '#000' : '#fff'}"><b>${show(r)}</b>${grade(r)}</button></td>`;
    }).join('') + '</tr>').join('');
    detail();
  }

  function detail() {
    const [i, j] = pick, t = colours[i], b = colours[j], r = ratio(t, b), fix = r < 4.5 ? repair(t, b) : null;
    $('detail').innerHTML = `<h2>${t} on ${b}</h2>
      <div class="sample" style="color:${t};background:${b}"><strong>Can you read this?</strong>This is body text at its normal size, set in the pair you picked.</div>
      <p><b>${show(r)}:1.</b> ${r >= 7 ? 'Passes AAA. Use it for any text.' : r >= 4.5 ? 'Passes AA for body text.' : r >= 3 ? 'Only passes for large text and icons.' : 'Too weak for any text.'}</p>
      ${fix ? `<p style="margin-top:1rem">Closest match that passes: <b>${fix}</b> (${show(ratio(fix, b))}:1)</p><button class="btn" id="use" style="margin-top:.75rem">Use ${fix}</button>` : ''}`;
    if (fix) $('use').addEventListener('click', () => { colours[i] = fix; swatches(); results(); });
  }

  $('matrix').addEventListener('click', (e) => {
    const b = e.target.closest('.pair'); if (!b) return;
    pick = [+b.dataset.i, +b.dataset.j];
    $('matrix').querySelectorAll('.pair').forEach((p) => p.setAttribute('aria-pressed', p === b)); detail();
  });
  $('add').addEventListener('click', () => { colours.push('#1f7a5c'); swatches(); results(); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(location.href); $('copied').textContent = 'Link copied'; }
    catch { $('copied').textContent = 'Copy the link from the address bar'; }
    setTimeout(() => { $('copied').textContent = ''; }, 2500);
  });
  addEventListener('hashchange', () => { const c = fromHash(); if (c) { colours = c; pick = [0, 1]; swatches(); results(); } });
  swatches(); results();
})();
