"""`task data:logos` : télécharge le logo de chaque instrument actif (EXT-65, ADR-055).

Usage : `python -m app.commands.download_logos [--refresh]`, dans le conteneur market-engine (il
lui faut la base et le réseau). Sans `--refresh`, seuls les instruments qui n'ont pas encore
d'image sont demandés à Wikidata et à Wikimedia Commons. Imprime le bilan par nature d'image et
la liste des instruments sans image (monogramme à l'écran).
"""

import sys
from collections import Counter
from datetime import UTC, datetime

from sqlalchemy import text

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.domain.instrument_logo import logo_target
from app.services.catalogue_repository import CatalogueRepository
from app.services.instrument_logo_repository import InstrumentLogoRepository
from app.services.logo_download import WikimediaLogoSource, collect_logos, wikimedia_client

REFRESH_FLAG = "--refresh"


def main() -> None:
    engine = create_database_engine(get_settings().database_url)
    with engine.connect() as connection:
        countries: dict[str, str] = dict(
            connection.execute(
                text(
                    "SELECT market_code, country_code FROM place_registry "
                    "WHERE market_code IS NOT NULL AND country_code IS NOT NULL"
                )
            ).all()
        )
    logos = InstrumentLogoRepository(engine)
    known = set() if REFRESH_FLAG in sys.argv else logos.known_symbols()
    instruments = [
        instrument
        for instrument in CatalogueRepository(engine).list_instruments()
        if instrument.symbol not in known
    ]
    targets = [
        target
        for instrument in instruments
        if (target := logo_target(instrument, countries.get(instrument.market_code))) is not None
    ]
    with wikimedia_client() as client:
        found, missing = collect_logos(targets, WikimediaLogoSource(client), datetime.now(UTC))
    logos.save_all(found)
    without_target = sorted(
        {instrument.symbol for instrument in instruments} - {target.symbol for target in targets}
    )
    by_kind = Counter(logo.kind.value for logo in found)
    sys.stdout.write(f"{len(found)} images enregistrées : {dict(by_kind)}\n")
    sys.stdout.write(f"{len(missing)} sans fichier trouvé : {' '.join(missing)}\n")
    sys.stdout.write(f"{len(without_target)} sans source d'image : {' '.join(without_target)}\n")


if __name__ == "__main__":
    main()
