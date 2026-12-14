/* BTC HODL — аналитика без cookies и без трекеров.
   События: pageview, section_view, faq_open, outbound_click, search, depth.
   Куда уходит: Яндекс Метрика (если задан ymId), Cloudflare Web Analytics (cfBeacon),
   GA4 (gaId) и/или собственный endpoint /api/collect.
   Счётчик Метрики подключается отдельно в <head> каждой страницы. */

(function () {
  var CFG = window.BTCHODL_ANALYTICS || {};
  var ENDPOINT = CFG.endpoint || '/api/collect';
  var DEBUG = !!CFG.debug;
  var sessionId = null;
  var queue = [];

  function sid() {
    if (sessionId) return sessionId;
    try {
      var k = 'bth_session';
      sessionId = sessionStorage.getItem(k);
      if (!sessionId) {
        sessionId = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
        sessionStorage.setItem(k, sessionId);
      }
    } catch (e) { sessionId = 'anon'; }
    return sessionId;
  }

  function pagePath() {
    return location.pathname + location.search;
  }

  function referrer() {
    try {
      var r = document.referrer;
      if (!r) return '';
      var u = new URL(r);
      return u.hostname.replace(/^www\./, '');
    } catch (e) { return ''; }
  }

  function send(payload) {
    payload.sid = sid();
    payload.ts = Date.now();
    payload.path = pagePath();
    payload.ref = referrer();
    payload.vp = window.innerWidth + 'x' + window.innerHeight;

    if (DEBUG) { console.log('[btchodl:analytics]', payload); }

    // 0) Яндекс Метрика — свои события как цели с метками
    if (CFG.ymId && typeof window.ym === 'function') {
      try {
        if (payload.event === 'outbound_click') {
          window.ym(CFG.ymId, 'click', {
            clickType: 'external',
            ...(payload.section ? { button: payload.section } : {}),
            ...(payload.value ? { value: payload.value } : {})
          });
        } else if (payload.event === 'faq_open') {
          window.ym(CFG.ymId, 'reachGoal', payload.section || 'faq_open', {
            ...(payload.value ? { value: payload.value } : {})
          });
        } else {
          window.ym(CFG.ymId, 'reachGoal', payload.event, {
            ...(payload.section ? { goal: payload.section } : {}),
            ...(payload.value ? { value: payload.value } : {})
          });
        }
      } catch (e) {}
    }
    // 1) Cloudflare Web Analytics
    if (CFG.cfBeacon) {
      try {
        window.__cfBeacon = window.__cfBeacon || { t: payload };
        if (window.__cf_beacon && window.__cf_beacon.push) window.__cf_beacon.push(payload);
      } catch (e) {}
    }
    // 2) GA4
    if (CFG.gaId && window.gtag) {
      try {
        window.gtag('event', payload.event, {
          engagement_time_msec: payload.scroll || 0,
          page_location: location.href,
          page_referrer: referrer(),
          section: payload.section || '',
          value: payload.value || 0
        });
      } catch (e) {}
    }
    // 3) свой endpoint
    if (CFG.sendToEndpoint !== false) {
      queue.push(payload);
      flush();
    }
  }

  function flush() {
    if (!queue.length) return;
    var body = JSON.stringify({ events: queue.splice(0, queue.length) });
    try {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      } else {
        fetch(ENDPOINT, { method: 'POST', body: body, headers: { 'Content-Type': 'application/json' }, keepalive: true });
      }
    } catch (e) {
      try { localStorage.setItem('bth_queue', JSON.stringify(queue.concat(JSON.parse(body).events))); } catch (e2) {}
    }
  }

  function track(event, section, value) {
    send({ event: event, section: section || '', value: value || 0 });
  }

  // ---- pageview
  track('pageview', document.title, 0);

  // ---- глубина прокрутки
  var maxScroll = 0;
  function onScroll() {
    var h = document.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.round((window.scrollY / h) * 100) : 0;
    if (p > maxScroll) {
      maxScroll = p;
      var milestone = p >= 90 ? 90 : p >= 75 ? 75 : p >= 50 ? 50 : p >= 25 ? 25 : 0;
      if (milestone && !window.__bthSeen) { window.__bthSeen = {}; }
      if (milestone && !window.__bthSeen[milestone]) {
        window.__bthSeen[milestone] = true;
        track('scroll_depth', 'page', milestone);
      }
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // ---- видимость секций (IntersectionObserver)
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          track('section_view', e.target.id || 'unknown', 0);
          io.unobserve(e.target);
        }
      });
    }, { threshold: 0.4 });
    document.querySelectorAll('section[id], .card, table').forEach(function (el) { io.observe(el); });
  }

  // ---- раскрытие FAQ
  document.querySelectorAll('details.faq-item, details').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) {
        var q = d.querySelector('summary');
        track('faq_open', (q ? q.textContent : '').slice(0, 80), 0);
      }
    });
  });

  // ---- клики по навигации и внешние ссылки
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a');
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (href.charAt(0) === '#') {
      track('nav_click', href.slice(1), 0);
    } else if (/^https?:/i.test(href)) {
      var host = '';
      try { host = new URL(href, location.href).hostname.replace(/^www\./, ''); } catch (x) {}
      track('outbound_click', host, 0);
    }
  });

  // ---- поиск по параметру ?q=
  var q = new URLSearchParams(location.search).get('q');
  if (q) track('search', 'site', 0);

  // ---- уход со страницы
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') flush();
  });

  window.btchodlAnalytics = { track: track, flush: flush };
})();
