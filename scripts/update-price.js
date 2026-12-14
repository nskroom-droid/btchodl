#!/usr/bin/env node
/* Обновляет data/price.json: цена BTC (USD/RUB) и текущая высота блока.
   Запускается ежедневно через GitHub Actions. Без внешних зависимостей (только fetch). */
const fs = require('fs');
const path = require('path');

async function getJson(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'btchodl-actions' } });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.json();
}
async function getText(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'btchodl-actions' } });
  if (!r.ok) throw new Error(url + ' -> ' + r.status);
  return r.text();
}

(async () => {
  try {
    const [prices, heightTxt, cbr] = await Promise.all([
      getJson('https://mempool.space/api/v1/prices'),
      getText('https://mempool.space/api/blocks/tip/height'),
      getJson('https://www.cbr-xml-daily.ru/daily_json.js'),
    ]);
    const btcUsd = prices.USD;
    const usdRub = cbr.Valute.USD.Value;
    const btcRub = btcUsd * usdRub;
    const height = parseInt(heightTxt, 10);
    const out = {
      btcUsd: Math.round(btcUsd * 100) / 100,
      btcRub: Math.round(btcRub),
      height,
      updatedAt: new Date().toISOString(),
    };
    const file = path.join(__dirname, '..', 'data', 'price.json');
    fs.writeFileSync(file, JSON.stringify(out));
    console.log('price.json updated:', out);
  } catch (e) {
    console.error('Update failed, keeping previous data/price.json:', e.message);
    process.exit(1);
  }
})();
