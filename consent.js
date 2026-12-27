/* BTC HODL — согласие на cookie и отложенная загрузка аналитики (152-ФЗ). */
(function () {
  var KEY = 'bth_consent';
  var YM_ID = '115083733';
  var GA_ID = (window.BTCHODL_ANALYTICS && window.BTCHODL_ANALYTICS.gaId) || '';

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function loadMetrika() {
    if (window.__bthYmLoaded) return;
    window.__bthYmLoaded = true;
    (function (m, e, t, r, i, k, a) {
      m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); };
      m[i].l = 1 * new Date();
      for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) { return; } }
      k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
    })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js?id=' + YM_ID, 'ym');
    ym(YM_ID, 'init', { ssr: true, webvisor: true, clickmap: true, ecommerce: "dataLayer", referrer: document.referrer, url: location.href, accurateTrackBounce: true, trackLinks: true });
  }

  function loadGA4() {
    if (!GA_ID || window.__bthGaLoaded) return;
    window.__bthGaLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(GA_ID);
    document.head.appendChild(s);
  }

  function loadAll() { loadMetrika(); loadGA4(); }
  function showBanner() { var el = document.getElementById('cc'); if (el) el.classList.add('on'); }
  function hideBanner() { var el = document.getElementById('cc'); if (el) el.classList.remove('on'); }

  function accept() { set('granted'); hideBanner(); loadAll(); }
  function decline() { set('denied'); hideBanner(); }

  window.bthCookieSettings = function () {
    try { localStorage.removeItem(KEY); } catch (e) {}
    showBanner();
  };

  document.addEventListener('DOMContentLoaded', function () {
    var a = document.getElementById('ccAccept'), d = document.getElementById('ccDecline');
    if (a) a.addEventListener('click', accept);
    if (d) d.addEventListener('click', decline);
    var s = get();
    if (s === 'granted') { loadAll(); }
    else if (s !== 'denied') { showBanner(); }
  });
})();
