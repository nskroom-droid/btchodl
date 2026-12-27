#!/usr/bin/env python3
"""Обновляет lastmod в sitemap.xml у страниц с живыми данными."""
import datetime, re

TODAY = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%d')
LIVE = {
    'https://btchodl.ru/',
    'https://btchodl.ru/set/',
    'https://btchodl.ru/metriki/',
    'https://btchodl.ru/derivativy/',
    'https://btchodl.ru/sezon-altkoinov/',
    'https://btchodl.ru/halving/',
    'https://btchodl.ru/bitkoin-282-fz/',
}

xml = open('sitemap.xml', encoding='utf-8').read()

def fix(m):
    block = m.group(0)
    loc = re.search(r'<loc>([^<]+)</loc>', block)
    if loc and loc.group(1) in LIVE:
        block = re.sub(r'<lastmod>[^<]*</lastmod>', f'<lastmod>{TODAY}</lastmod>', block)
    return block

new = re.sub(r'<url>.*?</url>', fix, xml, flags=re.S)
open('sitemap.xml', 'w', encoding='utf-8').write(new)
print('sitemap lastmod ->', TODAY)
