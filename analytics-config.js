/* Настройки аналитики BTC HODL.
   Заполни нужное поле — остальное подхватится автоматически.

   cfBeacon  — токен Cloudflare Web Analytics (Cloudflare → Web Analytics → Add a site).
   gaId      — Google Analytics 4 ID вида G-XXXXXXXXXX.
   endpoint  — свой сервер сбора (если есть).
   debug     — true, чтобы видеть события в консоли браузера. */

window.BTCHODL_ANALYTICS = {
  cfBeacon: '',
  gaId: '',
  ymId: '115083733',
  endpoint: '/api/collect',
  sendToEndpoint: false,
  debug: false
};
