#!/usr/bin/env python3
"""Re-download the public source files listed in the raw manifests.

This script writes only under data/raw. The web app itself reads the committed
JSON snapshot and does not download anything at runtime.
"""

from __future__ import annotations

import hashlib
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW_PBS = ROOT / "data" / "raw" / "pbs-spi"
RAW_WFP = ROOT / "data" / "raw" / "wfp"

WFP_PRICES = (
    "https://data.humdata.org/dataset/125455ff-c8a8-4f4b-9190-bf0e84559dc7/"
    "resource/8cf7a8a2-58a1-4c3f-bafe-f38af68d971b/download/wfp_food_prices_pak.csv"
)
WFP_MARKETS = (
    "https://data.humdata.org/dataset/125455ff-c8a8-4f4b-9190-bf0e84559dc7/"
    "resource/dfe6237b-7534-4610-af7d-0b7165726193/download/wfp_markets_pak.csv"
)


def fetch(url: str) -> bytes:
    request = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(request, timeout=90) as response:
        return response.read()


def main() -> None:
    manifest = json.loads((RAW_PBS / "MANIFEST.json").read_text())
    RAW_PBS.mkdir(parents=True, exist_ok=True)
    RAW_WFP.mkdir(parents=True, exist_ok=True)

    for entry in manifest["files"]:
        data = fetch(entry["url"])
        digest = hashlib.sha256(data).hexdigest()
        path = RAW_PBS / entry["file"]
        path.write_bytes(data)
        status = "match" if digest == entry["sha256"] else "CHANGED"
        print(f"{entry['file']}: {len(data)} bytes {status}")

    for url, name in (
        (WFP_PRICES, "wfp_food_prices_pak.csv"),
        (WFP_MARKETS, "wfp_markets_pak.csv"),
    ):
        data = fetch(url)
        (RAW_WFP / name).write_bytes(data)
        print(f"{name}: {len(data)} bytes")


if __name__ == "__main__":
    main()
