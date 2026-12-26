#!/usr/bin/env node
/* Обновляет data/price.json с ретраями, таймаутами и резервными API */
const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '..', 'data', 'price.json');
const HEADERS = { 'User-Agent': 'btchodl-updater/1.0 (+https://btchodl.ru)' };
const TIMEOUT_MS = 10000;
const RETRIES = 2;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithRetry(url, asText = false) {
  let lastErr;
  for (let i = 0; i <= RETRIES; i++) {
    try {
      const r = await fetch(url, {
        headers: HEADERS,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return asText ? await r.text() : await r.json();
    } catch (e) {
      lastErr = e;
      if (i < RETRIES) await sleep(1500 * (i + 1));
    }
  }
  throw new Error(`${url}: ${lastErr.message}`);
}

async function firstOk(label, tasks) {
  const errors = [];
  for (const fn of tasks) {
    try {
      const val = await fn();
      if (Number.isFinite(val) && val > 0) return val;
      throw new Error('invalid number');
    } catch (e) {
      errors.push(e.message);
    }
  }
  console.warn(`[warn] ${label} failed:`, errors.join(' | '));
  return null;
}

function readPrev() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf8'));
  } catch {
    return null;
  }
}

(async () => {
  const prev = readPrev();

  const [newBtcUsd, newHeight, newUsdRub] = await Promise.all([
    firstOk('btcUsd', [
      async () => Number((await fetchWithRetry('https://mempool.space/api/v1/prices')).USD),
      async () => Number((await fetchWithRetry('https://api.coinbase.com/v2/prices/BTC-USD/spot')).data.amount),
      async () => Number((await fetchWithRetry('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd')).bitcoin.usd),
    ]),
    firstOk('height', [
      async () => parseInt(await fetchWithRetry('https://mempool.space/api/blocks/tip/height', true), 10),
      async () => parseInt(await fetchWithRetry('https://blockstream.info/api/blocks/tip/height', true), 10),
    ]),
    firstOk('usdRub', [
      async () => Number((await fetchWithRetry('https://www.cbr-xml-daily.ru/daily_json.js')).Valute.USD.Value),
      async () => Number((await fetchWithRetry('https://open.er-api.com/v6/latest/USD')).rates.RUB),
    ]),
  ]);

  const btcUsd = newBtcUsd ?? prev?.btcUsd;
  const height = newHeight ?? prev?.height;
  const prevUsdRub = prev?.btcUsd && prev?.btcRub ? prev.btcRub / prev.btcUsd : null;
  const usdRub = newUsdRub ?? prevUsdRub;

  if (!Number.isFinite(btcUsd) || !Number.isFinite(usdRub) || !Number.isFinite(height)) {
    console.error('Update failed, keeping previous data/price.json');
    process.exit(1);
  }

  const out = {
    btcUsd: Math.round(btcUsd * 100) / 100,
    btcRub: Math.round(btcUsd * usdRub),
    height,
    updatedAt: new Date().toISOString(),
  };

  fs.writeFileSync(FILE, JSON.stringify(out));
  console.log('price.json updated:', out, {
    fresh: { btcUsd: !!newBtcUsd, height: !!newHeight, usdRub: !!newUsdRub },
  });
})();

