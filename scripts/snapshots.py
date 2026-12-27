#!/usr/bin/env python3
"""BTC HODL: подставляет живые значения, счётчик халвинга и индикаторы цикла в статический HTML."""
import datetime
import json
import math
import os
import re
import sys
import time
import urllib.request

UA = {'User-Agent': 'btchodl-snapshot/2.0 (+https://btchodl.ru)'}
GENESIS_DATE = datetime.datetime(2009, 1, 3, tzinfo=datetime.timezone.utc)
HALVING_BLOCK = 1050000
HALVING_EPOCH = 210000
PREV_HALVING = 840000


def get(url, timeout=15, retries=2, as_text=False):
    last_err = None
    for i in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                raw = r.read().decode('utf-8')
                return raw.strip() if as_text else json.loads(raw)
        except Exception as e:
            last_err = e
            if i < retries:
                time.sleep(1.5 * (i + 1))
    raise last_err


def first_ok(label, fns, errors):
    for fn in fns:
        try:
            val = fn()
            if val is not None:
                return val
        except Exception as e:
            errors.append(f'{label}: {e}')
    return None


def fmt(n, dig=0):
    return f"{n:,.{dig}f}".replace(',', ' ')


def money(n):
    if n >= 1e12:
        return '$' + f"{n/1e12:.2f}".replace('.', ',') + ' трлн'
    if n >= 1e9:
        return '$' + f"{n/1e9:.1f}".replace('.', ',') + ' млрд'
    if n >= 1e6:
        return '$' + f"{n/1e6:.1f}".replace('.', ',') + ' млн'
    if n >= 1e3:
        return '$' + f"{n/1e3:.1f}".replace('.', ',') + ' тыс'
    return '$' + f"{n:.2f}".replace('.', ',')


def pct(n):
    return ('+' if n > 0 else '') + f"{n:.2f}".replace('.', ',') + '%'


def setid(html, el_id, value, drop_sk=True):
    pat = re.compile(r'(<[^>]*\bid="' + re.escape(el_id) + r'"[^>]*>)([^<]*)(<)')
    def rep(m):
        tag = m.group(1)
        if drop_sk:
            tag = re.sub(r'\s*\bsk\b', '', tag)
        return tag + value + m.group(3)
    return pat.subn(rep, html, count=1)


def set_bar_width(html, el_id, width_pct):
    pat = re.compile(r'(<[^>]*\bid="' + re.escape(el_id) + r'"[^>]*)(>)')
    def rep(m):
        tag = m.group(1)
        style_val = f"width:{width_pct:.1f}%"
        if 'style="' in tag:
            tag = re.sub(r'style="[^"]*"', f'style="{style_val}"', tag)
        else:
            tag += f' style="{style_val}"'
        return tag + m.group(2)
    return pat.subn(rep, html, count=1)


def read_json(path):
    try:
        with open(path, encoding='utf-8') as f:
            return json.load(f)
    except Exception:
        return None


def compute_indicators(daily_prices, current_price):
    """Вычисляет 200W MA, Mayer Multiple, Pi Cycle Top и AHR999 по дневным ценам BTC."""
    vals = [float(p) for p in daily_prices if p and float(p) > 0]
    if current_price and current_price > 0:
        vals.append(float(current_price))
    if len(vals) < 350:
        return None
    price = vals[-1]
    sma111 = sum(vals[-111:]) / 111
    sma200 = sum(vals[-200:]) / 200
    sma350x2 = (sum(vals[-350:]) / 350) * 2
    ma200w = sum(vals[-1400:]) / min(1400, len(vals)) if len(vals) >= 700 else None
    gmean200 = math.exp(sum(math.log(x) for x in vals[-200:]) / 200)
    age_days = max(1, (datetime.datetime.now(datetime.timezone.utc) - GENESIS_DATE).days)
    fair_value = 10 ** (5.84 * math.log10(age_days) - 17.01)
    ahr999 = (price / gmean200) * (price / fair_value)
    mayer = price / sma200
    pi_gap_pct = (sma111 / sma350x2 - 1) * 100
    return {
        "priceUsd": round(price, 2),
        "ahr999": round(ahr999, 3),
        "ahr999Zone": "Зона дна" if ahr999 < 0.45 else ("Зона DCA" if ahr999 <= 1.2 else "Ожидание"),
        "ma200d": round(sma200),
        "ma200w": round(ma200w) if ma200w else None,
        "ma200wDevPct": round((price / ma200w - 1) * 100, 1) if ma200w else None,
        "mayerMultiple": round(mayer, 2),
        "mayerZone": "Недооценка" if mayer < 0.8 else ("Перегрев" if mayer > 2.4 else "Норма"),
        "pi111d": round(sma111),
        "pi350dX2": round(sma350x2),
        "piGapPct": round(pi_gap_pct, 1),
        "piSignal": "Сигнал пика" if sma111 >= sma350x2 else "Без сигнала пика",
        "fairValueModel": round(fair_value),
        "updatedAt": datetime.datetime.now(datetime.timezone.utc).isoformat().replace('+00:00', 'Z'),
        "source": "blockchain.info / mempool.space",
    }


FNG_RU = {
    'Extreme Fear': 'Экстремальный страх',
    'Fear': 'Страх',
    'Neutral': 'Нейтрально',
    'Greed': 'Жадность',
    'Extreme Greed': 'Экстремальная жадность',
}


def main():
    errors = []
    prev_price = read_json('data/price.json') or {}

    btc_usd = first_ok('btcUsd', [
        lambda: float(get('https://mempool.space/api/v1/prices')['USD']),
        lambda: float(get('https://api.coinbase.com/v2/prices/BTC-USD/spot')['data']['amount']),
        lambda: float(get('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd')['bitcoin']['usd']),
    ], errors) or prev_price.get('btcUsd')

    usd_rub = first_ok('usdRub', [
        lambda: float(get('https://www.cbr-xml-daily.ru/daily_json.js')['Valute']['USD']['Value']),
        lambda: float(get('https://open.er-api.com/v6/latest/USD')['rates']['RUB']),
    ], errors) or (
        prev_price.get('btcRub') / prev_price.get('btcUsd')
        if prev_price.get('btcUsd') and prev_price.get('btcRub') else None
    )

    height = first_ok('height', [
        lambda: int(get('https://mempool.space/api/blocks/tip/height', as_text=True)),
        lambda: int(get('https://blockstream.info/api/blocks/tip/height', as_text=True)),
    ], errors) or prev_price.get('height')

    diff = first_ok('diff', [lambda: get('https://mempool.space/api/v1/difficulty-adjustment')], errors) or {}
    fees = first_ok('fees', [lambda: get('https://mempool.space/api/v1/fees/recommended')], errors) or {}
    mp = first_ok('mempool', [lambda: get('https://mempool.space/api/mempool')], errors) or {}
    hr = first_ok('hashrate', [lambda: get('https://mempool.space/api/v1/mining/hashrate/3d')], errors) or {}
    fng = first_ok('fng', [lambda: get('https://api.alternative.me/fng/?limit=1')], errors) or {}
    gd = (first_ok('global', [lambda: get('https://api.coingecko.com/api/v3/global')], errors) or {}).get('data') or {}
    mk = first_ok('markets', [lambda: get('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&price_change_percentage=7d,30d')], errors) or []
    tk = (first_ok('okx_tickers', [lambda: get('https://www.okx.com/api/v5/market/tickers?instType=SWAP')], errors) or {}).get('data') or []
    of = (first_ok('okx_fund', [lambda: get('https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP')], errors) or {}).get('data') or []
    oi = (first_ok('okx_oi', [lambda: get('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP')], errors) or {}).get('data') or []

    now = datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime('%d.%m.%Y %H:%M UTC')

    # Save data/price.json
    if btc_usd and usd_rub and height:
        out_price = {
            'btcUsd': round(btc_usd, 2),
            'btcRub': round(btc_usd * usd_rub),
            'height': int(height),
            'updatedAt': now.isoformat().replace('+00:00', 'Z'),
        }
        os.makedirs('data', exist_ok=True)
        with open('data/price.json', 'w', encoding='utf-8') as f:
            json.dump(out_price, f)

    # Halving math for static HTML (no '—' placeholders for search bots!)
    halv_vals = None
    if height:
        height = int(height)
        blocks_left = max(0, HALVING_BLOCK - height)
        epoch_done = max(0, min(100.0, (height - PREV_HALVING) / HALVING_EPOCH * 100))
        block_time = (diff.get('timeAvg') or 600000) / 1000.0
        secs_left = int(blocks_left * block_time)
        days = secs_left // 86400
        hours = (secs_left % 86400) // 3600
        mins = (secs_left % 3600) // 60
        secs = secs_left % 60
        est_dt = now + datetime.timedelta(seconds=secs_left)
        months_ru = ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря']
        est_str = f"{est_dt.day} {months_ru[est_dt.month - 1]} {est_dt.year}"
        halv_vals = {
            'd': fmt(days), 'h': f'{hours:02d}', 'm': f'{mins:02d}', 's': f'{secs:02d}',
            'progtxt': f'{epoch_done:.1f}%'.replace('.', ','),
            'prog': epoch_done,
            'blocksleft': fmt(blocks_left),
            'halvinfo': f'Снимок сети: {stamp} · ориентировочно {est_str}',
        }

    # Cycle indicators (AHR999, 200W MA, Mayer Multiple, Pi Cycle)
    ind = None
    hist = first_ok('btc_history', [
        lambda: [p['y'] for p in get('https://api.blockchain.info/charts/market-price?timespan=5years&format=json&sampled=true')['values']],
    ], errors)
    if hist and len(hist) >= 350:
        ind = compute_indicators(hist, btc_usd)
        if ind:
            with open('data/indicators.json', 'w', encoding='utf-8') as f:
                json.dump(ind, f, ensure_ascii=False, indent=2)
    else:
        ind = read_json('data/indicators.json')

    # --- главная ---
    if os.path.exists('index.html'):
        idx = open('index.html', encoding='utf-8').read()
        if btc_usd:
            idx, _ = setid(idx, 'price', '$' + fmt(btc_usd))
            if usd_rub:
                idx, _ = setid(idx, 'pricerub', fmt(btc_usd * usd_rub) + ' ₽')
        if height:
            idx, _ = setid(idx, 'height', fmt(height))
        if halv_vals:
            for k in ('d', 'h', 'm', 's', 'progtxt', 'blocksleft', 'halvinfo'):
                idx, _ = setid(idx, k, halv_vals[k])
            idx, _ = set_bar_width(idx, 'prog', halv_vals['prog'])
        open('index.html', 'w', encoding='utf-8').write(idx)

    # --- /halving/ ---
    if os.path.exists('halving/index.html') and halv_vals:
        hv = open('halving/index.html', encoding='utf-8').read()
        for k in ('d', 'h', 'm', 's', 'progtxt', 'blocksleft', 'halvinfo'):
            hv, _ = setid(hv, k, halv_vals[k])
        hv, _ = set_bar_width(hv, 'prog', halv_vals['prog'])
        if height:
            hv, _ = setid(hv, 'height', fmt(height))
        open('halving/index.html', 'w', encoding='utf-8').write(hv)

    # --- /set/ ---
    if os.path.exists('set/index.html'):
        st = open('set/index.html', encoding='utf-8').read()
        if fees:
            st, _ = setid(st, 'feeFast', str(fees.get('fastestFee', '—')) + ' сат/вБ')
            st, _ = setid(st, 'feeMed', str(fees.get('hourFee', '—')) + ' сат/вБ')
            st, _ = setid(st, 'feeLow', str(fees.get('economyFee', '—')) + ' сат/вБ')
        if mp:
            st, _ = setid(st, 'mempoolCount', fmt(mp.get('count', 0)))
            st, _ = setid(st, 'mempoolSize', f"{mp.get('vsize',0)/1e6:.1f}".replace('.', ',') + ' МБ в мемпуле')
        cur = hr.get('currentHashrate') or ((hr.get('hashrates') or [{}])[-1].get('avgHashrate') if hr else None)
        if cur:
            st, _ = setid(st, 'hashrate', f"{cur/1e18:.1f}".replace('.', ',') + ' EH/s')
        if diff.get('progressPercent') is not None:
            st, _ = setid(st, 'difficulty', f"{diff['progressPercent']:.1f}".replace('.', ',') + '% эпохи')
            sign = '+' if diff.get('difficultyChange', 0) > 0 else ''
            st, _ = setid(st, 'diffChange', 'след. корректировка: ' + sign + f"{diff.get('difficultyChange',0):.1f}".replace('.', ',') + '%, через ' + fmt(diff.get('remainingBlocks', 0)) + ' блоков')
        if height:
            st, _ = setid(st, 'height', fmt(height))
        fg = (fng.get('data') or [{}])[0] if fng else {}
        if fg:
            st, _ = setid(st, 'fng', str(fg.get('value', '—')))
            st, _ = setid(st, 'fngLabel', FNG_RU.get(fg.get('value_classification'), fg.get('value_classification', '')))
        open('set/index.html', 'w', encoding='utf-8').write(st)

    # --- /metriki/ ---
    if os.path.exists('metriki/index.html'):
        mt = open('metriki/index.html', encoding='utf-8').read()
        fg = (fng.get('data') or [{}])[0] if fng else {}
        if fg:
            mt, _ = setid(mt, 'fng', str(fg.get('value', '—')))
            mt, _ = setid(mt, 'fngLabel', FNG_RU.get(fg.get('value_classification'), '') + ' · alternative.me')
        if gd:
            mt, _ = setid(mt, 'mcap', money(gd['total_market_cap']['usd']))
            mt, _ = setid(mt, 'mcapChg', pct(gd.get('market_cap_change_percentage_24h_usd', 0)) + ' за сутки')
            mt, _ = setid(mt, 'btcdom', f"{gd['market_cap_percentage']['btc']:.1f}".replace('.', ',') + '%')
            mt, _ = setid(mt, 'ethdom', 'ETH ' + f"{gd['market_cap_percentage']['eth']:.1f}".replace('.', ',') + '%')
            mt, _ = setid(mt, 'vol24', money(gd['total_volume']['usd']))
        if ind:
            mt, _ = setid(mt, 'ahr999', str(ind.get('ahr999', '—')).replace('.', ','))
            mt, _ = setid(mt, 'ahr999Zone', ind.get('ahr999Zone', ''))
            if ind.get('ma200w'):
                mt, _ = setid(mt, 'ma200w', '$' + fmt(ind['ma200w']))
                dev = ind.get('ma200wDevPct')
                mt, _ = setid(mt, 'ma200wDev', (('+' if dev > 0 else '') + f"{dev:.1f}% к цене").replace('.', ',') if dev is not None else '')
            mt, _ = setid(mt, 'mayer', str(ind.get('mayerMultiple', '—')).replace('.', ','))
            mt, _ = setid(mt, 'mayerZone', ind.get('mayerZone', ''))
            mt, _ = setid(mt, 'piSignal', f"{ind.get('piGapPct', 0):+.1f}%".replace('.', ','))
            mt, _ = setid(mt, 'piSub', ind.get('piSignal', ''))
        open('metriki/index.html', 'w', encoding='utf-8').write(mt)

    # --- /derivativy/ ---
    if os.path.exists('derivativy/index.html'):
        dv = open('derivativy/index.html', encoding='utf-8').read()
        if tk:
            vol = sum(float(x.get('volCcy24h') or 0) * float(x.get('last') or 0)
                      for x in tk if x.get('instId', '').endswith('-USDT-SWAP'))
            dv, _ = setid(dv, 'dVol24', money(vol))
        if of:
            fr = float(of[0]['fundingRate']) * 100
            dv, _ = setid(dv, 'dFundBtc', ('+' if fr >= 0 else '') + f"{fr:.4f}".replace('.', ',') + '%')
            dv, _ = setid(dv, 'dWhoPays', 'Лонги платят шортам' if fr >= 0 else 'Шорты платят лонгам')
        if oi:
            dv, _ = setid(dv, 'dOiBtc', money(float(oi[0]['oiUsd'])))
        open('derivativy/index.html', 'w', encoding='utf-8').write(dv)

    # --- /sezon-altkoinov/ ---
    if os.path.exists('sezon-altkoinov/index.html'):
        sz = open('sezon-altkoinov/index.html', encoding='utf-8').read()
        if mk:
            btc = next((x for x in mk if x.get('id') == 'bitcoin'), None)
            btc30 = (btc or {}).get('price_change_percentage_30d_in_currency') or 0
            alts = [x for x in mk if x.get('id') != 'bitcoin']
            beat = sum(1 for x in alts if (x.get('price_change_percentage_30d_in_currency') or 0) > btc30)
            idxv = round(beat / len(alts) * 100) if alts else 0
            sz, _ = setid(sz, 'asBtc', pct(btc30))
            sz, _ = setid(sz, 'asIndex', str(idxv))
            sz, _ = setid(sz, 'asBeat', f'{beat} из {len(alts)}')
            sz, _ = setid(sz, 'asVerdict', 'Сезон альткоинов' if idxv >= 75 else ('Сезон биткоина' if idxv < 25 else 'Смешанный рынок'))
        open('sezon-altkoinov/index.html', 'w', encoding='utf-8').write(sz)

    # --- pulsebar snapshot on index.html & metriki/index.html ---
    for pfile in ('index.html', 'metriki/index.html'):
        if os.path.exists(pfile):
            ph = open(pfile, encoding='utf-8').read()
            if btc_usd:
                ph, _ = setid(ph, 'pUsd', '$' + fmt(btc_usd))
                if usd_rub:
                    ph, _ = setid(ph, 'pRub', fmt(btc_usd * usd_rub) + ' ₽')
            fg_p = (fng.get('data') or [{}])[0] if fng else {}
            if fg_p.get('value'):
                ph, _ = setid(ph, 'pFng', str(fg_p['value']) + '/100')
            if gd.get('market_cap_percentage', {}).get('btc') is not None:
                ph, _ = setid(ph, 'pDom', f"{gd['market_cap_percentage']['btc']:.1f}".replace('.', ',') + '%')
            if of:
                fr_p = float(of[0]['fundingRate']) * 100
                ph, _ = setid(ph, 'pFund', ('+' if fr_p >= 0 else '') + f"{fr_p:.4f}".replace('.', ',') + '%')
            if ind and ind.get('ahr999') is not None:
                ph, _ = setid(ph, 'pAhr', str(ind['ahr999']).replace('.', ',') + ' · ' + ind.get('ahr999Zone', ''))
            open(pfile, 'w', encoding='utf-8').write(ph)
    # --- topBody static snapshot on metriki/index.html ---
    if mk and os.path.exists('metriki/index.html'):
        rows_html = []
        for c in mk[:10]:
            cp = c.get('current_price') or 0
            ps = f"{cp:,.0f}".replace(',', ' ') if cp >= 100 else (f"{cp:.2f}" if cp >= 1 else f"{cp:.4f}")
            c24 = c.get('price_change_percentage_24h') or 0
            c7 = c.get('price_change_percentage_7d_in_currency') or 0
            mc = money(c.get('market_cap') or 0)
            col24 = '#3fb950' if c24 >= 0 else '#e5484d'
            col7 = '#3fb950' if c7 >= 0 else '#e5484d'
            rows_html.append(f'<tr><td><b>{str(c.get("symbol","")).upper()}</b> <span class="mut">{c.get("name","")}</span></td><td>${ps}</td><td style="color:{col24}">{pct(c24)}</td><td style="color:{col7}">{pct(c7)}</td><td>{mc}</td></tr>')
        if rows_html:
            mt2 = open('metriki/index.html', encoding='utf-8').read()
            mt2 = re.sub(r'(<tbody id="topBody">).*?(</tbody>)', r'\1' + ''.join(rows_html) + r'\2', mt2, count=1, flags=re.S)
            open('metriki/index.html', 'w', encoding='utf-8').write(mt2)

    print('snapshot', stamp, '| errors:', len(errors))
    for e in errors:
        print('  !', e)
    return 0


if __name__ == '__main__':
    sys.exit(main())
