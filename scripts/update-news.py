#!/usr/bin/env python3
"""Fetch fresh Bitcoin/crypto news headlines from public RSS feeds into data/news-feed.json.
Pure Python stdlib — zero external dependencies. Never copies full article text.
"""
import datetime as dt
import email.utils
import html
import json
import pathlib
import re
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "news-feed.json"

FEEDS = [
    ("ForkLog", "https://forklog.com/feed/", "ru"),
    ("Bits.media", "https://bits.media/rss2/", "ru"),
    ("CoinDesk", "https://www.coindesk.com/arc/outboundfeeds/rss/", "en"),
    ("Cointelegraph", "https://cointelegraph.com/rss", "en"),
]

TAG_RE = re.compile(r"<[^>]+>")
WS_RE = re.compile(r"\s+")
BTC_KEYWORDS = (
    "биткоин", "bitcoin", "btc", "etf", "фрс", "fed", "sec",
    "халвинг", "halving", "майнинг", "mining", "крипт", "crypto",
    "цб", "282-фз", "стейблкоин", "usdt", "eth", "рынок", "market",
)


def clean_text(s: str, limit: int = 160) -> str:
    if not s:
        return ""
    s = html.unescape(TAG_RE.sub(" ", s))
    s = WS_RE.sub(" ", s).strip()
    if len(s) > limit:
        s = s[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:-") + "…"
    return s


def parse_date(raw: str) -> dt.datetime:
    if not raw:
        return dt.datetime.now(dt.timezone.utc)
    try:
        d = email.utils.parsedate_to_datetime(raw.strip())
        if d.tzinfo is None:
            d = d.replace(tzinfo=dt.timezone.utc)
        return d.astimezone(dt.timezone.utc)
    except Exception:
        pass
    try:
        s = raw.strip().replace("Z", "+00:00")
        d = dt.datetime.fromisoformat(s)
        if d.tzinfo is None:
            d = d.replace(tzinfo=dt.timezone.utc)
        return d.astimezone(dt.timezone.utc)
    except Exception:
        return dt.datetime.now(dt.timezone.utc)


def fetch_feed(source: str, url: str, lang: str) -> list[dict]:
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "BTC-HODL-NewsWire/1.0 (+https://btchodl.ru/)",
            "Accept": "application/rss+xml, application/xml, text/xml;q=0.9",
        },
    )
    with urllib.request.urlopen(req, timeout=12) as resp:
        data = resp.read()
    root = ET.fromstring(data)
    items = []
    # RSS 2.0
    for node in root.findall(".//item")[:20]:
        title = clean_text(node.findtext("title") or "", 130)
        link = (node.findtext("link") or "").strip()
        desc = clean_text(node.findtext("description") or "", 170)
        pub = parse_date(node.findtext("pubDate") or "")
        if not title or not link.startswith("http"):
            continue
        blob = (title + " " + desc).lower()
        if lang == "en" and not any(k in blob for k in BTC_KEYWORDS):
            continue
        items.append(
            {
                "title": title,
                "url": link,
                "source": source,
                "lang": lang,
                "date": pub.strftime("%Y-%m-%dT%H:%M:%SZ"),
                "dateLabel": pub.strftime("%d.%m %H:%M UTC"),
                "summary": desc,
            }
        )
    # Atom fallback
    if not items:
        ns = {"a": "http://www.w3.org/2005/Atom"}
        for node in root.findall(".//a:entry", ns)[:20]:
            title = clean_text(node.findtext("a:title", "", ns), 130)
            link_el = node.find("a:link", ns)
            link = (link_el.attrib.get("href", "") if link_el is not None else "").strip()
            pub = parse_date(
                node.findtext("a:updated", "", ns) or node.findtext("a:published", "", ns)
            )
            if not title or not link.startswith("http"):
                continue
            items.append(
                {
                    "title": title,
                    "url": link,
                    "source": source,
                    "lang": lang,
                    "date": pub.strftime("%Y-%m-%dT%H:%M:%SZ"),
                    "dateLabel": pub.strftime("%d.%m %H:%M UTC"),
                    "summary": "",
                }
            )
    return items



def write_rss(items: list[dict]) -> None:
    import xml.sax.saxutils as sax
    rss_out = ROOT / "feed.xml"
    rows = []
    for it in items:
        link = it["url"] if it["url"].startswith("http") else ("https://btchodl.ru" + it["url"])
        rows.append(
            f"<item><title>{sax.escape(it['title'])}</title>"
            f"<link>{sax.escape(link)}</link>"
            f"<guid isPermaLink='false'>{sax.escape(link)}</guid>"
            f"<description>{sax.escape(it.get('summary') or it['source'])}</description>"
            f"<source url='https://btchodl.ru/'>{sax.escape(it['source'])}</source></item>"
        )
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>'
        '<rss version="2.0"><channel>'
        '<title>BTC HODL — Live Wire</title>'
        '<link>https://btchodl.ru/novosti/</link>'
        '<description>Автообновляемая лента новостей биткоина и рынка.</description>'
        '<language>ru</language>'
        + "".join(rows)
        + '</channel></rss>\n'
    )
    rss_out.write_text(xml, encoding="utf-8")


def main() -> int:
    collected: list[dict] = []
    for source, url, lang in FEEDS:
        try:
            got = fetch_feed(source, url, lang)
            print(f"[ok] {source}: {len(got)} items")
            collected.extend(got)
        except Exception as exc:
            print(f"[warn] {source}: {exc}")

    if not collected:
        print("[warn] No fresh items fetched; keeping existing news-feed.json")
        return 0

    # Deduplicate by normalized title
    seen = set()
    uniq = []
    for it in sorted(collected, key=lambda x: x["date"], reverse=True):
        key = re.sub(r"\W+", "", it["title"].lower())[:48]
        if key in seen:
            continue
        seen.add(key)
        uniq.append(it)

    # Prefer Russian items near top if fresh, keep balanced max 16
    ru_items = [x for x in uniq if x["lang"] == "ru"][:10]
    en_items = [x for x in uniq if x["lang"] == "en"][:6]
    merged = sorted(ru_items + en_items, key=lambda x: x["date"], reverse=True)[:16]

    payload = {
        "updatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "count": len(merged),
        "items": merged,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    write_rss(merged)
    print(f"[done] Wrote {len(merged)} items to {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
