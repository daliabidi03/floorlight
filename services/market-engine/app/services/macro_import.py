"""Import des séries macroéconomiques téléchargées (UI-06, ADR-007 D14).

Chaque fichier présent remplace les séries qu'il contient ; un fichier absent laisse les chiffres
déjà enregistrés (l'instantané de la migration 0006, par exemple). La date de récupération est
celle du téléchargement (`manifest.json`).
"""

import logging
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from sqlalchemy import Engine

from app.services.data_source_repository import DataSourceRepository
from app.services.macro_repository import MacroRepository
from app.services.macro_sources import MACRO_DATASETS, parse_dataset

_logger = logging.getLogger(__name__)


@dataclass(slots=True)
class MacroImportReport:
    observations: dict[str, int] = field(default_factory=dict)
    missing: list[str] = field(default_factory=list)


def import_macro(engine: Engine, folder: Path, retrieved_at: datetime) -> MacroImportReport:
    report = MacroImportReport()
    macro = MacroRepository(engine)
    imported_sources = set()
    for dataset in MACRO_DATASETS:
        path = folder / dataset.file
        if not path.exists():
            report.missing.append(dataset.file)
            continue
        observations = parse_dataset(dataset, path.read_text())
        macro.replace(observations)
        report.observations[dataset.file] = len(observations)
        imported_sources.add(dataset.source)
    sources = DataSourceRepository(engine)
    for code in sorted(imported_sources):
        sources.mark_retrieved(code, retrieved_at)
    _logger.info(
        "indicateurs macroéconomiques importés",
        extra={"files": report.observations, "missing": report.missing},
    )
    return report
