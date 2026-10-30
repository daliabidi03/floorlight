"""`task data:catalogue` : construit les données de départ du catalogue élargi (ADR-016).

Usage : `python -m app.commands.build_catalogue --cache /data/catalogue-build --output fichier.json`

Lit les listes de constituants (Wikipédia), les identifiants (Wikidata), un an de cours (Yahoo
Finance), les courbes officielles et les cours de la BCT ; écrit un fichier JSON relu par la
migration du catalogue. Les réponses sont gardées dans `--cache` : une construction interrompue
reprend sans redemander. Compter une demi-heure la première fois (une question toutes les
2 secondes à Yahoo, ADR-010 D2).
"""

import argparse
import json
import logging
import logging.config
import sys
from datetime import UTC, datetime
from pathlib import Path

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.services.bct_rates_provider import BctRatesProvider
from app.services.catalogue_build.builder import (
    CONSTITUENT_LISTS,
    CatalogueBuilder,
    ExistingInstrument,
)
from app.services.catalogue_build.sources import CatalogueSources, PoliteFetcher
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_download import http_client
from app.services.official_curve_repository import OfficialCurveRepository
from floorlight_observability import build_logging_config

CURVES = ("US_TREASURY", "BUNDESBANK_YIELD_CURVE", "ECB_YIELD_CURVE")


def main() -> None:
    arguments = _arguments()
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("catalogue-build", settings.log_level))
    engine = create_database_engine(settings.database_url)
    try:
        existing = [
            ExistingInstrument(symbol, history, asset_class)
            for symbol, history, asset_class in CatalogueRepository(engine).original_symbols()
        ]
        curve_repository = OfficialCurveRepository(engine)
        curves = {
            code: latest[0] for code in CURVES if (latest := curve_repository.latest(code, 1))
        }
    finally:
        engine.dispose()
    now = datetime.now(UTC)
    with http_client() as client:
        dinar = BctRatesProvider(client, lambda: now).rates_on_or_before(now.date())
        sources = CatalogueSources(PoliteFetcher(client, arguments.cache))
        builder = CatalogueBuilder(sources, existing, curves, dinar.rates, dinar.day, now.date())
        lists = builder.read_lists()
        builder.build_equities(lists)
        builder.build_curated()
        spreads = builder.build_bonds()
    report = builder.report
    document = {
        "description": (
            "Catalogue élargi (ADR-016) : constituants des indices, devises, matières premières, "
            "indices suivis et obligations types, avec leurs données de départ."
        ),
        "builtAt": now.isoformat().replace("+00:00", "Z"),
        "lists": [
            {"code": item.code, "name": item.name, "url": item.url, "count": len(lists[item.code])}
            for item in CONSTITUENT_LISTS
        ],
        "creditSpreads": spreads,
        "instruments": report.instruments,
        "updates": report.updates,
        "dropped": report.dropped,
    }
    arguments.output.write_text(json.dumps(document, ensure_ascii=False, indent=1) + "\n")
    sys.stdout.write(
        f"{len(report.instruments)} instruments nouveaux, {len(report.updates)} complétés, "
        f"{len(report.dropped)} retirés (voir « dropped ») : {arguments.output}\n"
    )


def _arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Construit les données du catalogue élargi.")
    parser.add_argument("--cache", type=Path, required=True, help="réponses gardées")
    parser.add_argument("--output", type=Path, required=True, help="fichier JSON écrit")
    return parser.parse_args()


if __name__ == "__main__":
    main()
