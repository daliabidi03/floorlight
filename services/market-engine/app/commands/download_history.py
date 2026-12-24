"""`task data:download` : télécharge l'historique réel dans data/raw/market-history (ADR-007 D9).

Usage : `python -m app.commands.download_history --output /data/market-history`
Le catalogue (base) donne la liste des instruments et leur symbole chez Yahoo Finance.
"""

import argparse
import logging
import logging.config
import os
import sys
from datetime import UTC, date, datetime
from pathlib import Path

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.services.catalogue_repository import CatalogueRepository
from app.services.history_download import HISTORY_START, HistoryDownloader, http_client
from floorlight_observability import build_logging_config


def main() -> None:
    arguments = _arguments()
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("market-history", settings.log_level))
    engine = create_database_engine(settings.database_url)
    try:
        history_symbols = CatalogueRepository(engine).history_symbols()
    finally:
        engine.dispose()
    folder: Path = arguments.output
    folder.mkdir(parents=True, exist_ok=True)
    now = datetime.now(UTC)
    with http_client() as client:
        downloader = HistoryDownloader(client, folder, sec_contact=settings.sec_contact_email)
        only = arguments.only
        if only:
            history_symbols = {symbol: history_symbols[symbol] for symbol in only}
        files = downloader.download_all(
            history_symbols, arguments.since, now.date(), prices_only=bool(only)
        )
        downloader.write_manifest(now)
    _give_to_folder_owner(folder)
    sys.stdout.write(f"{len(files)} fichiers téléchargés dans {folder} (voir manifest.json).\n")
    if downloader.skipped_sec:
        sys.stdout.write(
            f"Comptes SEC non téléchargés ({', '.join(downloader.skipped_sec)}) : la SEC exige "
            "une adresse de contact dans chaque requête. Renseignez SEC_CONTACT_EMAIL dans .env ; "
            "en attendant, l'instantané de la base reste affiché.\n"
        )


def _arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Télécharge l'historique journalier réel.")
    parser.add_argument("--output", type=Path, required=True, help="dossier des fichiers bruts")
    parser.add_argument(
        "--since", type=date.fromisoformat, default=HISTORY_START, help="première date (ISO)"
    )
    parser.add_argument(
        "--only",
        nargs="+",
        metavar="SYMBOLE",
        help="ces instruments et les courbes des taux seulement, sans données macroéconomiques",
    )
    return parser.parse_args()


def _give_to_folder_owner(folder: Path) -> None:
    """Lancé en root dans le conteneur : les fichiers reviennent au propriétaire du dossier monté.

    Sous Linux, l'utilisateur de la machine peut ainsi les relire et les supprimer.
    """
    if os.geteuid() != 0:
        return
    owner = folder.stat()
    for path in folder.rglob("*"):
        os.chown(path, owner.st_uid, owner.st_gid)


if __name__ == "__main__":
    main()
