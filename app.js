/* Новогоднее колесо Salestina Nails.
   Честный случайный выбор: crypto.getRandomValues, у каждого из 6 секторов шанс ровно 1/6.
   Одна попытка на устройство: результат и код хранятся в localStorage. */
(() => {
  'use strict';

  const WA_PHONE = '77086087344';
  const STORE_KEY = 'sn-koleso-ny-2026';
  // по часовой стрелке, начиная с сектора под стрелкой; одинаковые подарки не стоят рядом
  const SECTORS = [
    { label: '1 000₸', money: true, prize: 'скидка 1 000 ₸', title: '−1 000 ₸', sub: 'скидка на одну процедуру' },
    { label: 'Дизайн|в подарок', prize: 'дизайн в подарок', title: 'Дизайн в подарок', sub: 'к одной процедуре', words: true },
    { label: '2 000₸', money: true, prize: 'скидка 2 000 ₸', title: '−2 000 ₸', sub: 'скидка на одну процедуру' },
    { label: '1 000₸', money: true, prize: 'скидка 1 000 ₸', title: '−1 000 ₸', sub: 'скидка на одну процедуру' },
    { label: 'Дизайн|в подарок', prize: 'дизайн в подарок', title: 'Дизайн в подарок', sub: 'к одной процедуре', words: true },
    { label: '3 000₸', money: true, prize: 'скидка 3 000 ₸', title: '−3 000 ₸', sub: 'скидка на одну процедуру' },
  ];
  const N = SECTORS.length;
  const GOLD_SECTORS = [2, 5]; // цвета арта по часовой: красный, зелёный, золото, красный, зелёный, золото
  const STEP = 360 / N;
  const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 знака: без 0, O, 1, I

  const $ = (s) => document.querySelector(s);
  const wheel = $('#wheel');
  const svg = $('#wheel-svg');
  const spinBtn = $('#spin');
  const track = (e) => { try { window.snMetrics && window.snMetrics.track(e); } catch { /* без счётчика */ } };
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // метка источника (?src=flyer / ?src=ig) — сохраняется с результатом; в счётчик её отправляет metrics.js
  const src = (new URLSearchParams(location.search).get('src') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || null;

  // ---------- честный случай ----------
  function randomUint32() { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0]; }
  function randomInt(n) { // равномерно 0…n-1, без перекоса (отбрасываем «хвост»)
    const limit = Math.floor(0x100000000 / n) * n;
    let x;
    do { x = randomUint32(); } while (x >= limit);
    return x % n;
  }
  function makeCode() {
    const b = new Uint8Array(4); crypto.getRandomValues(b);
    return 'SN-' + [...b].map((v) => ALPHABET[v & 31]).join(''); // 256 делится на 32 — без перекоса
  }

  // ---------- хранение ----------
  function load() { try { const r = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); return r && SECTORS[r.sector] ? r : null; } catch { return null; } }
  function save(r) { try { localStorage.setItem(STORE_KEY, JSON.stringify(r)); } catch { /* приватный режим */ } }

  // ---------- рисунок колеса (заглушка до готового арта) и подписи ----------
  const pt = (r, deg) => { const a = (deg * Math.PI) / 180; return [+(r * Math.sin(a)).toFixed(2), +(-r * Math.cos(a)).toFixed(2)]; };
  function drawWheel() {
    const NS = 'http://www.w3.org/2000/svg';
    let art = `<defs>
      <radialGradient id="gRed" cx="0" cy="0" r="180" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff5a68"/><stop offset=".6" stop-color="#d0122f"/><stop offset="1" stop-color="#7a0718"/></radialGradient>
      <radialGradient id="gGreen" cx="0" cy="0" r="180" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3fe08c"/><stop offset=".6" stop-color="#148c4c"/><stop offset="1" stop-color="#0a4d29"/></radialGradient>
      <linearGradient id="gGold" x1="0" y1="-1" x2="0" y2="1" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#f5c451"/><stop offset="1" stop-color="#8a5a12"/></linearGradient>
    </defs><g id="disc-art">
      <circle r="199" fill="url(#gGold)"/><circle r="186" fill="#3a1206"/>`;
    for (let i = 0; i < N; i += 1) {
      const a0 = i * STEP - STEP / 2; const a1 = a0 + STEP;
      const [x0, y0] = pt(178, a0); const [x1, y1] = pt(178, a1);
      art += `<path d="M0 0 L${x0} ${y0} A178 178 0 0 1 ${x1} ${y1} Z" fill="url(#${i % 2 ? 'gGreen' : 'gRed'})"/>`;
    }
    for (let i = 0; i < N; i += 1) { const [x, y] = pt(178, i * STEP - STEP / 2); art += `<line x1="0" y1="0" x2="${x}" y2="${y}" stroke="#f5c451" stroke-width="4"/>`; }
    art += '<circle r="178" fill="none" stroke="#f5c451" stroke-width="3"/>';
    for (let i = 0; i < 24; i += 1) {
      const [x, y] = pt(192.5, i * 15);
      art += `<circle class="bulb${i % 2 ? ' alt' : ''}" cx="${x}" cy="${y}" r="4.6" fill="#fff6d6" stroke="#ffcf6e" stroke-width="1.5"/>`;
    }
    art += '</g><g id="labels">';
    SECTORS.forEach((s, i) => {
      const lines = s.label.split('|');
      // на арте сектора 2 и 5 золотые — там надпись тёмно-красная, на красных и зелёных — белая с тенью
      art += `<g transform="rotate(${i * STEP})" class="${GOLD_SECTORS.includes(i) ? 'on-gold' : 'on-dark'}">`;
      if (s.money) art += `<text class="label money" x="0" y="-104">${lines[0].replace('₸', '<tspan class="cur-svg">₸</tspan>')}</text>`;
      else if (lines.length === 1) art += `<text class="label big" x="0" y="-98">${lines[0]}</text>`;
      else art += `<text class="label small" x="0" y="-128">${lines[0]}</text><text class="label small" x="0" y="-105">${lines[1]}</text>`;
      art += '</g>';
    });
    art += '</g>';
    svg.setAttribute('xmlns', NS);
    svg.innerHTML = art;
  }

  // готовый арт колеса (диск без текста): art/wheel.webp — обрезан по кругу, центр — рубин.
  // Если файла нет, остаётся нарисованная заглушка.
  function tryArt() {
    const img = $('#wheel-art');
    img.onload = () => { img.hidden = false; const d = $('#disc-art'); if (d) d.style.display = 'none'; $('.wheel-wrap').classList.add('has-art'); };
    img.onerror = () => { img.remove(); };
    img.src = 'art/wheel.webp';
  }

  // ---------- вращение ----------
  let rotation = 0;
  const setRot = (deg) => { rotation = deg; wheel.style.transform = `rotate(${deg}deg)`; };
  const animate = (from, to, ms, easing) => new Promise((res) => {
    if (!wheel.animate) { setRot(to); res(); return; }
    const a = wheel.animate([{ transform: `rotate(${from}deg)` }, { transform: `rotate(${to}deg)` }], { duration: ms, easing, fill: 'forwards' });
    a.onfinish = () => { setRot(to); a.cancel(); res(); };
  });

  // «щелчок» стрелки на каждой границе сектора
  let tickRaf = 0;
  function watchTicks() {
    const pointer = $('.pointer');
    let last = null;
    const loop = () => {
      const m = getComputedStyle(wheel).transform;
      if (m && m !== 'none') {
        const [a, b] = m.slice(7, -1).split(',').map(Number);
        const deg = ((Math.atan2(b, a) * 180) / Math.PI + 360 + STEP / 2) % 360;
        const idx = Math.floor(deg / STEP);
        if (last !== null && idx !== last) { pointer.classList.remove('tick'); void pointer.offsetWidth; pointer.classList.add('tick'); }
        last = idx;
      }
      tickRaf = requestAnimationFrame(loop);
    };
    tickRaf = requestAnimationFrame(loop);
  }

  async function spin() {
    if (load()) return; // уже крутили на этом устройстве
    spinBtn.disabled = true;
    const sector = randomInt(N);
    const offset = (randomUint32() / 0x100000000) * 44 - 22; // место внутри сектора, ±22° (сектор ±30°)
    const code = makeCode();
    const turns = 5 + randomInt(2); // 5–6 полных оборотов
    const base = rotation - (((rotation % 360) + 360) % 360);
    const final = base + 360 * (turns + 1) + ((((-sector * STEP - offset) % 360) + 360) % 360);
    const record = { v: 1, sector, code, rot: final, at: new Date().toISOString(), src };
    save(record); // сохраняем до анимации: перезагрузка во время вращения не даёт второй попытки
    track('spin');

    if (reduce) {
      setRot(final);
      reveal(record, false); // без вращения и конфетти (конфетти отключены в reveal)
      return;
    }
    watchTicks();
    await animate(rotation, rotation - 14, 420, 'cubic-bezier(.4,0,.6,1)');          // замах назад
    const ms = 4800 + randomInt(1200);                                                // 4,8–6 с (вместе с замахом и отскоком ≈ 6–7 с)
    await animate(rotation, final + 5, ms, 'cubic-bezier(.12,.62,.08,1)');            // разгон и плавное торможение
    await animate(rotation, final, 650, 'cubic-bezier(.3,0,.3,1.4)');                 // лёгкий отскок назад
    cancelAnimationFrame(tickRaf);
    reveal(record, false);
  }

  // ---------- результат ----------
  function waLink(r) {
    const s = SECTORS[r.sector];
    const text = `Здравствуйте, Кристина! Я покрутила колесо фортуны и выиграла: ${s.prize}. Мой код: ${r.code}. Хочу записаться на маникюр.`;
    return `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(text)}`;
  }

  // знак тенге в наших шрифтах отсутствует — рисуем его тоньше и мельче, чтобы не спорил с цифрами (title — только из SECTORS)
  function prizeHtml(t) { return t.replace('₸', '<span class="cur">₸</span>'); }

  function reveal(r, quiet) {
    const s = SECTORS[r.sector];
    const hub = $('#hub'); const hp = $('#hub-prize');
    hp.innerHTML = prizeHtml(s.title); hp.classList.toggle('words', !!s.words); hp.classList.toggle('money', !!s.money);
    hub.classList.add('is-won');
    // контур выигравшего сектора: там, где сектор реально остановился (место внутри сектора случайное)
    const glow = $('#win-glow');
    glow.style.transform = `rotate(${(((r.sector * STEP + rotation) % 360) + 360) % 360}deg)`;
    glow.classList.add('on');
    $('#cta').hidden = true;
    $('#lead').textContent = quiet ? 'Колесо уже покручено на этом телефоне — ваш подарок ждёт вас.' : 'Поздравляем! Подарок ваш.';
    const rp = $('#result-prize'); rp.innerHTML = prizeHtml(s.title); rp.classList.toggle('words', !!s.words);
    $('#result-sub').textContent = s.sub;
    $('#result-code').textContent = r.code;
    $('#wa').href = waLink(r);
    $('#result').hidden = false;
    if (!quiet && !reduce) confetti();
    if (!quiet) setTimeout(() => $('#result').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' }), 900);
  }

  // ---------- конфетти из-за колеса ----------
  function confetti() {
    const cv = $('#confetti'); const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth; const H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    const colors = ['#f5c451', '#fff3c4', '#c8102e', '#ff4b5c', '#2bd47a', '#ffffff'];
    const wr = $('.wheel').getBoundingClientRect(); const cx = wr.left + wr.width / 2; const cy = wr.top + wr.height / 2; // из центра колеса
    const rnd = (a, b) => a + Math.random() * (b - a); // для полёта конфетти криптослучай не нужен
    const parts = Array.from({ length: 260 }, () => {
      const ang = rnd(0, Math.PI * 2); const sp = rnd(4, 13);
      return { x: cx, y: cy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rnd(3, 8), w: rnd(6, 11), h: rnd(3, 6),
        r: rnd(0, 6.28), vr: rnd(-.3, .3), c: colors[Math.floor(rnd(0, colors.length))], round: Math.random() < .3 };
    });
    const t0 = performance.now();
    const frame = (t) => {
      const el = t - t0;
      ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = Math.max(0, 1 - Math.max(0, el - 3200) / 1000);
      for (const p of parts) {
        p.vx *= .98; p.vy = p.vy * .98 + .22; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.h / 1.4, 0, 6.28); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r)) + 1);
        ctx.restore();
      }
      if (el < 4300) requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    };
    requestAnimationFrame(frame);
  }

  // ---------- старт ----------
  drawWheel();
  tryArt();
  const saved = load();
  if (saved) { setRot(((saved.rot % 360) + 360) % 360); reveal(saved, true); }
  spinBtn.addEventListener('click', spin);
  $('#wa').addEventListener('click', () => track('wa'));
})();
