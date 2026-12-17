/* Статистика колеса: читает сводку из Apps Script (metrics/Code.gs) по секретному ключу из ссылки (#k=…). */
(() => {
  'use strict';
  const $ = (s) => document.querySelector(s);
  const ENDPOINT = (window.snMetrics && window.snMetrics.endpoint) || '';
  const START = '2026-12-03'; // колесо выложено 03.12.2026
  const COLS = ['flyer', 'ig', 'other', 'all'];
  const ROWS = [['visit', 'Заходы'], ['spin', 'Прокрутки'], ['wa', 'WhatsApp']];
  const key = new URLSearchParams(location.hash.slice(1)).get('k') || '';

  const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Almaty', year: 'numeric', month: '2-digit', day: '2-digit' });
  const today = () => dayFmt.format(new Date());
  const shift = (d, n) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
  const nice = (d) => { const [y, m, dd] = d.split('-'); return `${dd}.${m}.${y}`; };
  const num = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—');

  const from = $('#from'); const to = $('#to');
  const status = (t, err) => { const s = $('#status'); s.textContent = t; s.classList.toggle('err', !!err); };

  function range(p) {
    const t = today();
    if (p === 'today') return [t, t];
    if (p === 'yesterday') return [shift(t, -1), shift(t, -1)];
    if (p === '7') return [shift(t, -6), t];
    if (p === '30') return [shift(t, -29), t];
    return [START, t];
  }
  function pick(p) {
    const [a, b] = range(p); from.value = a; to.value = b;
    document.querySelectorAll('#chips button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.p === p)));
    load();
  }

  let seq = 0;
  async function load() {
    if (!ENDPOINT) { status('Счётчик ещё не подключён: в metrics.js не указан адрес таблицы.', true); return; }
    if (!key) { status('Откройте страницу по секретной ссылке со статистикой.', true); return; }
    let a = from.value; let b = to.value;
    if (!a || !b) return;
    if (a > b) [a, b] = [b, a];
    const my = ++seq;
    status('Загружаю…');
    try {
      const url = `${ENDPOINT}?action=stats&key=${encodeURIComponent(key)}&from=${a}&to=${b}`;
      const r = await fetch(url, { cache: 'no-store', referrerPolicy: 'no-referrer' });
      const d = await r.json();
      if (my !== seq) return;
      if (!d.ok) { status(d.error === 'key' ? 'Ключ в ссылке не подходит.' : 'Не удалось получить цифры.', true); return; }
      render(d, a, b);
    } catch {
      if (my === seq) status('Не удалось связаться с таблицей. Проверьте интернет и попробуйте ещё раз.', true);
    }
  }

  function render(d, a, b) {
    status(a === b ? `За ${nice(a)}` : `С ${nice(a)} по ${nice(b)}`);
    $('#rows').innerHTML = ROWS.map(([ev, name]) => {
      const c = d.counts[ev]; const p = d.people[ev];
      const cells = COLS.map((col) => `<td class="${col === 'all' ? 'tot' : ''}${c[col] ? '' : ' zero'}">${num(c[col])}<small>${num(p[col])} чел.</small></td>`).join('');
      return `<tr><th scope="row">${name}</th>${cells}</tr>`;
    }).join('');
    const v = d.people.visit.all; const s = d.people.spin.all; const w = d.people.wa.all;
    $('#funnel').innerHTML = `Покрутили <b>${pct(s, v)}</b> из зашедших · написали <b>${pct(w, s)}</b> из покрутивших`;
    $('#summary').hidden = false;
    const days = d.byDay || [];
    $('#day-rows').innerHTML = days.map((x) => `<tr><th scope="row">${nice(x.date)}</th><td class="${x.visit ? '' : 'zero'}">${num(x.visit)}</td><td class="${x.spin ? '' : 'zero'}">${num(x.spin)}</td><td class="${x.wa ? '' : 'zero'}">${num(x.wa)}</td></tr>`).join('');
    $('#days').hidden = days.length < 2;
    $('#updated').textContent = d.updated ? `Обновлено ${nice(d.updated.slice(0, 10))} в ${d.updated.slice(11)}` : '';
  }

  document.querySelectorAll('#chips button').forEach((x) => x.addEventListener('click', () => pick(x.dataset.p)));
  [from, to].forEach((el) => el.addEventListener('change', () => {
    document.querySelectorAll('#chips button').forEach((x) => x.setAttribute('aria-pressed', 'false'));
    load();
  }));
  pick('all');
})();
