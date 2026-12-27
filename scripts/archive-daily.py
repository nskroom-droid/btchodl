#!/usr/bin/env python3
"""Append one daily historical row (idempotent by UTC date) to data/history/btc-daily.{csv,json}.
Pure Python stdlib — zero external dependencies.
"""
import csv
import datetime as dt
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
HIST = DATA / "history"
CSV_PATH = HIST / "btc-daily.csv"
JSON_PATH = HIST / "btc-daily.json"
FIELDS = ["date", "btc_usd", "btc_rub", "block_height", "ahr999", "ma200w", "mayer", "fng"]


def load_json(path: pathlib.Path) -> dict:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return {}


def fetch_fng() -> str:
    try:
        req = urllib.request.Request(
            "https://api.alternative.me/fng/?limit=1",
            headers={"User-Agent": "BTC-HODL-Archive/1.0"},
        )
        with urllib.request.urlopen(req, timeout=10) as r:
            j = json.loads(r.read().decode("utf-8"))
        return str(j["data"][0]["value"])
    except Exception:
        return ""


def main() -> int:
    HIST.mkdir(parents=True, exist_ok=True)
    today = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    price = load_json(DATA / "price.json")
    ind = load_json(DATA / "indicators.json")
    fng = fetch_fng()

    row = {
        "date": today,
        "btc_usd": str(price.get("btcUsd", "")),
        "btc_rub": str(price.get("btcRub", "")),
        "block_height": str(price.get("height", "")),
        "ahr999": str(ind.get("ahr999", "")),
        "ma200w": str(ind.get("ma200w", "")),
        "mayer": str(ind.get("mayer", "")),
        "fng": fng,
    }

    existing: list[dict] = []
    if CSV_PATH.exists():
        with CSV_PATH.open("r", encoding="utf-8", newline="") as f:
            existing = list(csv.DictReader(f))

    by_date = {r["date"]: r for r in existing if r.get("date")}
    by_date[today] = row
    ordered = [by_date[k] for k in sorted(by_date.keys())]

    with CSV_PATH.open("w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(ordered)

    JSON_PATH.write_text(
        json.dumps(
            {
                "updatedAt": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                "count": len(ordered),
                "fields": FIELDS,
                "rows": ordered,
            },
            ensure_ascii=False,
            indent=2,
        )
        + "\n",
        encoding="utf-8",
    )
    print(f"[done] Archived {today} ({len(ordered)} total rows)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
