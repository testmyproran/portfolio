(function () {
  const $ = (id) => document.getElementById(id), KEY = 'nahin-khata';
  const CATS = { out: ['Food', 'Transport', 'Rent', 'Bills', 'Shopping', 'Health', 'Other'], in: ['Salary', 'Freelance', 'Gift', 'Other'] };
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'); };
  // Money is kept as whole paisa, so totals never pick up decimal errors.
  const fmt = (p) => (p / 100).toLocaleString('en-IN', { minimumFractionDigits: p % 100 ? 2 : 0, maximumFractionDigits: 2 });
  const money = (p) => (p < 0 ? '−' : '') + '৳' + fmt(Math.abs(p));
  let entries = load(), month = today().slice(0, 7), undo = null, timer;

  function load() {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(a) ? a.filter((e) => e && Number.isSafeInteger(e.paisa) && CATS[e.type] && /^\d{4}-\d\d-\d\d$/.test(e.date)) : [];
    } catch { return []; }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(entries)); } catch { toast('This browser is blocking storage, so entries will be lost on reload.'); } }
  function el(tag, props, ...kids) { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; }
  const label = (m) => new Date(m + '-01T00:00').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });

  function render() {
    const months = [...new Set([month, today().slice(0, 7), ...entries.map((e) => e.date.slice(0, 7))])].sort().reverse();
    $('month').replaceChildren(...months.map((m) => el('option', { value: m, textContent: label(m), selected: m === month })));
    const list = entries.filter((e) => e.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
    const sum = (type) => list.reduce((t, e) => t + (e.type === type ? e.paisa : 0), 0);
    const inn = sum('in'), out = sum('out');
    $('t-in').textContent = money(inn); $('t-out').textContent = money(out); $('t-left').textContent = money(inn - out);

    const by = {};
    list.forEach((e) => { if (e.type === 'out') by[e.cat] = (by[e.cat] || 0) + e.paisa; });
    const cats = Object.entries(by).sort((a, b) => b[1] - a[1]);
    $('bars').hidden = !cats.length;
    $('bars').replaceChildren(...cats.map(([c, p]) => {
      const bar = el('i'); bar.style.width = p / cats[0][1] * 100 + '%';
      return el('li', {}, el('span', { textContent: c }), el('span', {}, bar), el('span', { textContent: money(p) }));
    }));

    $('list').replaceChildren(...list.map((e) => {
      const del = el('button', { className: 'icon-btn', type: 'button' }, el('span', { className: 'icon', textContent: 'delete', ariaHidden: 'true' }));
      del.setAttribute('aria-label', `Delete ${e.note || e.cat}, ${money(e.paisa)}`);
      del.addEventListener('click', () => { undo = e; entries = entries.filter((x) => x !== e); save(); render(); toast('Entry deleted', true); });
      const day = new Date(e.date + 'T00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
      return el('li', { className: 'entry' },
        el('div', {}, el('strong', { textContent: e.note || e.cat }), el('span', { className: 'note', textContent: `${day}, ${e.cat}` })),
        el('span', { className: 'amt ' + e.type, textContent: (e.type === 'in' ? '+' : '−') + money(e.paisa) }), del);
    }));
    $('empty').hidden = !!list.length; $('sample').hidden = !!entries.length; $('csv').disabled = !list.length;
  }

  function toast(text, canUndo) {
    $('toast-text').textContent = text; $('undo').hidden = !canUndo; $('toast').hidden = false;
    clearTimeout(timer); timer = setTimeout(() => { $('toast').hidden = true; }, 6000);
  }
  $('undo').addEventListener('click', () => { if (undo) { entries.push(undo); undo = null; save(); render(); } $('toast').hidden = true; });

  function cats() { $('cat').replaceChildren(...CATS[$('type').value].map((c) => el('option', { textContent: c }))); }
  $('type').addEventListener('change', cats);
  $('month').addEventListener('change', () => { month = $('month').value; render(); });
  $('form').addEventListener('submit', (ev) => {
    ev.preventDefault();
    const paisa = Math.round(parseFloat($('amount').value) * 100);
    if (!(paisa > 0)) return;
    entries.push({ id: Date.now(), type: $('type').value, paisa, cat: $('cat').value, date: $('date').value, note: $('note').value.trim() });
    month = $('date').value.slice(0, 7); save(); render();
    $('amount').value = $('note').value = ''; $('amount').focus();
  });
  $('sample').addEventListener('click', () => {
    const m = today().slice(0, 7);
    [['in', 45000, 'Salary', '01', 'Monthly salary'], ['out', 14000, 'Rent', '01', 'House rent'], ['out', 3250.5, 'Food', '01', 'Kacha bazar'], ['out', 1180, 'Bills', '01', 'Internet'], ['out', 640, 'Transport', '01', 'Rickshaw and bus'], ['in', 8000, 'Freelance', '01', 'Landing page']]
      .forEach(([type, tk, cat, d, note], i) => entries.push({ id: Date.now() + i, type, paisa: Math.round(tk * 100), cat, date: `${m}-${d}`, note }));
    month = m; save(); render();
  });
  $('csv').addEventListener('click', () => {
    // A leading = + - @ would run as a formula in a spreadsheet, so it is escaped.
    const cell = (v) => '"' + String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
    const rows = entries.filter((e) => e.date.startsWith(month)).sort((a, b) => a.date.localeCompare(b.date))
      .map((e) => [e.date, e.type === 'in' ? 'Income' : 'Expense', e.cat, e.note].map(cell).join(',') + ',' + (e.paisa / 100).toFixed(2));
    const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeffDate,Type,Category,Note,Amount\r\n' + rows.join('\r\n')], { type: 'text/csv' })), download: `khata-${month}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $('date').value = today(); cats(); render();
})();
