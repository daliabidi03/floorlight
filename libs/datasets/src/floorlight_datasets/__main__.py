"""`task data:ml` : télécharge puis prépare les jeux de données de l'IA et du Risk Lab (ADR-020).

Usage :
  python -m floorlight_datasets download --raw ../../data/raw [--only fed-h15 ...]
  python -m floorlight_datasets prepare --raw ../../data/raw --processed ../../data/processed

`prepare` lit les fichiers bruts, écrit chaque table en Parquet et le rapport de qualité
(`quality-report.json`) dans data/processed, puis rend le code 1 si un contrôle bloquant échoue.
"""

import argparse
import logging
import sys
from datetime import UTC, datetime
from pathlib import Path

from floorlight_datasets.catalog import select
from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import MANIFEST, Downloader, http_client
from floorlight_datasets.quality import Severity, write_reports

QUALITY_REPORT = "quality-report.json"


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    # Une ligne par requête : trop pour plus de 200 requêtes
    logging.getLogger("httpx2").setLevel(logging.WARNING)
    arguments = _arguments()
    datasets = select(arguments.only)
    if arguments.command == "download":
        return _download(datasets, arguments.raw)
    return _prepare(datasets, arguments.raw, arguments.processed)


def _download(datasets: list[Dataset], raw: Path) -> int:
    with http_client() as client:
        for dataset in datasets:
            downloader = Downloader(client, raw / dataset.folder)
            dataset.download(downloader)
            downloader.write_manifest()
            sys.stdout.write(f"{dataset.name} : {len(downloader.files)} fichier(s)\n")
    return 0


def _prepare(datasets: list[Dataset], raw: Path, processed: Path) -> int:
    today = datetime.now(UTC).date()
    has_failure = False
    for dataset in datasets:
        source = raw / dataset.folder
        if not (source / MANIFEST).exists():
            sys.stdout.write(f"{dataset.name} : pas téléchargé (task data:ml)\n")
            has_failure = True
            continue
        tables = dataset.prepare(source, today)
        _write(tables, processed / dataset.folder)
        has_failure = _summarize(dataset, tables) or has_failure
    return 1 if has_failure else 0


def _write(tables: list[Table], folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    for table in tables:
        table.frame.to_parquet(folder / f"{table.name}.parquet", index=False)
    write_reports([table.report for table in tables], folder / QUALITY_REPORT)


def _summarize(dataset: Dataset, tables: list[Table]) -> bool:
    """Une ligne par table, puis chaque contrôle qui échoue ; vrai si l'un d'eux bloque."""
    for table in tables:
        sys.stdout.write(f"{dataset.name}/{table.name} : {table.report.rows} lignes\n")
        for check in table.report.checks:
            if not check.is_passed:
                level = "BLOQUANT" if check.severity is Severity.BLOCKING else "signalé"
                sys.stdout.write(f"  [{level}] {check.name} : {check.detail}\n")
    return any(table.report.has_blocking_failure for table in tables)


def _arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Jeux de données de l'IA et du Risk Lab.")
    parser.add_argument("command", choices=["download", "prepare"])
    parser.add_argument("--raw", type=Path, required=True, help="dossier des fichiers bruts")
    parser.add_argument("--processed", type=Path, help="dossier des tables préparées")
    parser.add_argument("--only", nargs="*", help="noms des jeux (tous par défaut)")
    arguments = parser.parse_args()
    if arguments.command == "prepare" and arguments.processed is None:
        parser.error("prepare demande --processed")
    return arguments


if __name__ == "__main__":
    sys.exit(main())
