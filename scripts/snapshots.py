#!/usr/bin/env python3
"""BTC HODL: подставляет живые значения в статический HTML перед деплоем."""
import json, re, sys, urllib.request, datetime

UA = {'User-Agent': 'btchodl-snapshot/1.0 (+https://btchodl.ru)'}

def get(url, timeout=20):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))

def fmt(n, dig=0):
    s = f"{n:,.{dig}f}".replace(',', ' ')
    return s

def money(n):
    if n >= 1e12: return '$' + f"{n/1e12:.2f}".replace('.', ',') + ' трлн'
    if n >= 1e9:  return '$' + f"{n/1e9:.1f}".replace('.', ',') + ' млрд'
    if n >= 1e6:  return '$' + f"{n/1e6:.1f}".replace('.', ',') + ' млн'
    if n >= 1e3:  return '$' + f"{n/1e3:.1f}".replace('.', ',') + ' тыс'
    return '$' + f"{n:.2f}".replace('.', ',')

def pct(n):
    return ('+' if n > 0 else '') + f"{n:.2f}".replace('.', ',') + '%'

def setid(html, el_id, value, drop_sk=True):
    """Заменяет текст внутри элемента с данным id."""
    pat = re.compile(r'(<[^>]*\bid="' + re.escape(el_id) + r'"[^>]*>)([^<]*)(<)')
    def rep(m):
        tag = m.group(1)
        if drop_sk:
            tag = re.sub(r'\s*\bsk\b', '', tag)
        return tag + value + m.group(3)
    new, n = pat.subn(rep, html, count=1)
    return new, n

FNG_RU = {'Extreme Fear': 'Экстремальный страх', 'Fear': 'Страх', 'Neutral': 'Нейтрально',
          'Greed': 'Жадность', 'Extreme Greed': 'Экстремальная жадность'}

def main():
    data = {}
    errors = []

    def safe(name, fn):
        try:
            data[name] = fn()
        except Exception as e:
            errors.append(f'{name}: {e}')

    safe('prices', lambda: get('https://mempool.space/api/v1/prices'))
    safe('cbr', lambda: get('https://www.cbr-xml-daily.ru/daily_json.js'))
    safe('height', lambda: int(get('https://mempool.space/api/blocks/tip/height')))
    safe('diff', lambda: get('https://mempool.space/api/v1/difficulty-adjustment'))
    safe('fees', lambda: get('https://mempool.space/api/v1/fees/recommended'))
    safe('mempool', lambda: get('https://mempool.space/api/mempool'))
    safe('hashrate', lambda: get('https://mempool.space/api/v1/mining/hashrate/3d'))
    safe('fng', lambda: get('https://api.alternative.me/fng/?limit=1'))
    safe('global', lambda: get('https://api.coingecko.com/api/v3/global'))
    safe('markets', lambda: get('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1&price_change_percentage=7d,30d'))
    safe('okx_tickers', lambda: get('https://www.okx.com/api/v5/market/tickers?instType=SWAP'))
    safe('okx_fund', lambda: get('https://www.okx.com/api/v5/public/funding-rate?instId=BTC-USDT-SWAP'))
    safe('okx_oi', lambda: get('https://www.okx.com/api/v5/public/open-interest?instType=SWAP&instId=BTC-USDT-SWAP'))

    now = datetime.datetime.now(datetime.timezone.utc)
    stamp = now.strftime('%d.%m.%Y %H:%M UTC')

    # --- главная ---
    idx = open('index.html', encoding='utf-8').read()
    p = data.get('prices') or {}
    cbr = data.get('cbr') or {}
    usd = p.get('USD')
    usdrub = (cbr.get('Valute') or {}).get('USD', {}).get('Value')
    if usd:
        idx, _ = setid(idx, 'price', '$' + fmt(usd))
        if usdrub:
            idx, _ = setid(idx, 'pricerub', fmt(usd * usdrub) + ' ₽')
    if data.get('height'):
        idx, _ = setid(idx, 'height', fmt(data['height']))
    open('index.html', 'w', encoding='utf-8').write(idx)

    # --- /set/ ---
    st = open('set/index.html', encoding='utf-8').read()
    f = data.get('fees') or {}
    if f:
        st, _ = setid(st, 'feeFast', str(f.get('fastestFee', '—')) + ' сат/вБ')
        st, _ = setid(st, 'feeMed', str(f.get('hourFee', '—')) + ' сат/вБ')
        st, _ = setid(st, 'feeLow', str(f.get('economyFee', '—')) + ' сат/вБ')
    mp = data.get('mempool') or {}
    if mp:
        st, _ = setid(st, 'mempoolCount', fmt(mp.get('count', 0)))
        st, _ = setid(st, 'mempoolSize', f"{mp.get('vsize',0)/1e6:.1f}".replace('.', ',') + ' МБ в мемпуле')
    hr = data.get('hashrate') or {}
    cur = hr.get('currentHashrate') or (hr.get('hashrates') or [{}])[-1].get('avgHashrate')
    if cur:
        st, _ = setid(st, 'hashrate', f"{cur/1e18:.1f}".replace('.', ',') + ' EH/s')
    df = data.get('diff') or {}
    if df.get('progressPercent') is not None:
        st, _ = setid(st, 'difficulty', f"{df['progressPercent']:.1f}".replace('.', ',') + '% эпохи')
        sign = '+' if df.get('difficultyChange', 0) > 0 else ''
        st, _ = setid(st, 'diffChange', 'след. корректировка: ' + sign + f"{df.get('difficultyChange',0):.1f}".replace('.', ',') + '%, через ' + fmt(df.get('remainingBlocks', 0)) + ' блоков')
    if data.get('height'):
        st, _ = setid(st, 'height', fmt(data['height']))
    fg = (data.get('fng') or {}).get('data', [{}])[0]
    if fg:
        st, _ = setid(st, 'fng', str(fg.get('value', '—')))
        st, _ = setid(st, 'fngLabel', FNG_RU.get(fg.get('value_classification'), fg.get('value_classification', '')))
    open('set/index.html', 'w', encoding='utf-8').write(st)

    # --- /metriki/ ---
    mt = open('metriki/index.html', encoding='utf-8').read()
    if fg:
        mt, _ = setid(mt, 'fng', str(fg.get('value', '—')))
        mt, _ = setid(mt, 'fngLabel', FNG_RU.get(fg.get('value_classification'), '') + ' · alternative.me')
    gd = (data.get('global') or {}).get('data') or {}
    if gd:
        mt, _ = setid(mt, 'mcap', money(gd['total_market_cap']['usd']))
        mt, _ = setid(mt, 'mcapChg', pct(gd.get('market_cap_change_percentage_24h_usd', 0)) + ' за сутки')
        mt, _ = setid(mt, 'btcdom', f"{gd['market_cap_percentage']['btc']:.1f}".replace('.', ',') + '%')
        mt, _ = setid(mt, 'ethdom', 'ETH ' + f"{gd['market_cap_percentage']['eth']:.1f}".replace('.', ',') + '%')
        mt, _ = setid(mt, 'vol24', money(gd['total_volume']['usd']))
    open('metriki/index.html', 'w', encoding='utf-8').write(mt)

    # --- /derivativy/ ---
    dv = open('derivativy/index.html', encoding='utf-8').read()
    tk = (data.get('okx_tickers') or {}).get('data') or []
    if tk:
        vol = sum(float(x.get('volCcy24h') or 0) * float(x.get('last') or 0)
                  for x in tk if x.get('instId', '').endswith('-USDT-SWAP'))
        dv, _ = setid(dv, 'dVol24', money(vol))
    of = (data.get('okx_fund') or {}).get('data') or []
    if of:
        fr = float(of[0]['fundingRate']) * 100
        dv, _ = setid(dv, 'dFundBtc', ('+' if fr >= 0 else '') + f"{fr:.4f}".replace('.', ',') + '%')
        dv, _ = setid(dv, 'dWhoPays', 'Лонги платят шортам' if fr >= 0 else 'Шорты платят лонгам')
    oi = (data.get('okx_oi') or {}).get('data') or []
    if oi:
        dv, _ = setid(dv, 'dOiBtc', money(float(oi[0]['oiUsd'])))
    open('derivativy/index.html', 'w', encoding='utf-8').write(dv)

    # --- /sezon-altkoinov/ ---
    sz = open('sezon-altkoinov/index.html', encoding='utf-8').read()
    mk = data.get('markets') or []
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

    print('snapshot', stamp, '| errors:', len(errors))
    for e in errors:
        print('  !', e)
    return 0

if __name__ == '__main__':
    sys.exit(main())
