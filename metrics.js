/* Счётчик колеса: заходы, прокрутки, нажатия «Записаться в WhatsApp».
   События уходят в Google Таблицу через Apps Script (metrics/Code.gs).
   Отправляем только: событие, метку источника (?src=) и случайный номер устройства — без личных данных. */
(() => {
  'use strict';
  // Адрес веб-приложения Apps Script (…/exec). Пусто — счётчик выключен, страница работает как раньше.
  const ENDPOINT = 'https://script.google.com/macros/s/AKfycbywLJIhjAUjB5BqalhV6sztlMjod25EAuEpH11cUIuoAqfFGO8O42qNYIBa6S-9h-3P/exec';
  const VID_KEY = 'sn-koleso-vid';

  function deviceId() {
    try {
      let v = localStorage.getItem(VID_KEY);
      if (!/^[A-Za-z0-9]{8,32}$/.test(v || '')) {
        const b = new Uint8Array(12); crypto.getRandomValues(b);
        v = [...b].map((x) => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('');
        localStorage.setItem(VID_KEY, v);
      }
      return v;
    } catch { return ''; }
  }
  const src = ((new URLSearchParams(location.search).get('src') || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 20) || 'other').toLowerCase();

  // локальный просмотр (localhost) в статистику не пишем
  const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);

  function track(e) {
    if (!ENDPOINT || LOCAL) return;
    const body = JSON.stringify({ e, s: src, v: deviceId() });
    try {
      // text/plain — без предварительного запроса CORS; sendBeacon доходит, даже если человек уходит со страницы
      if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'text/plain;charset=utf-8' }))) return;
      fetch(ENDPOINT, { method: 'POST', mode: 'no-cors', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body });
    } catch { /* счётчик не должен мешать колесу */ }
  }

  window.snMetrics = { endpoint: ENDPOINT, track };
  if (document.documentElement.dataset.page === 'wheel') track('visit');
})();
