"""`task data:etf` : relève le cours de départ des ETF du catalogue (EXT-244, ADR-113).

Usage : `python -m app.commands.build_etf --cache /data/etf-build --output alembic/data/etf.json`

Une question toutes les 2 secondes à Yahoo Finance (ADR-010 D2) ; le fichier est relu par la
migration 0056.
"""

import argparse
import json
from datetime import UTC, datetime
from pathlib import Path

from app.services.catalogue_build.funds import build_funds
from app.services.catalogue_build.sources import CatalogueSources, PoliteFetcher
from app.services.history_download import http_client


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    arguments = parser.parse_args()
    now = datetime.now(UTC)
    with http_client() as client:
        sources = CatalogueSources(PoliteFetcher(client, arguments.cache))
        funds = build_funds(sources.yahoo_chart, now.date())
    document = {
        "description": "ETF du catalogue (EXT-244). Écrit par task data:etf ; cours, volatilité et "
        "volume : Yahoo Finance.",
        "builtAt": now.isoformat(timespec="seconds"),
        "funds": funds,
    }
    arguments.output.write_text(
        json.dumps(document, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
