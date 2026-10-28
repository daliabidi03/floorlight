"""Import des comptes annuels téléchargés (ANA-02, ADR-007 D15).

Chaque rapport présent remplace les chiffres de sa société ; un rapport absent laisse ceux déjà
enregistrés (l'instantané de la migration 0007, par exemple). La date de récupération est celle
du téléchargement (`manifest.json`).
"""

import json
import logging
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from sqlalchemy import Engine

from app.domain.fundamentals import CompanyFigure
from app.services.data_source_repository import DataSourceRepository
from app.services.fundamentals_repository import FundamentalsRepository
from app.services.fundamentals_sources import (
    COMPANY_FILINGS,
    SEC_SOURCE,
    CompanyFiling,
    esef_report_location,
    parse_esef_report,
    parse_sec_company_facts,
)

_logger = logging.getLogger(__name__)


@dataclass(slots=True)
class FundamentalsImportReport:
    figures: dict[str, int] = field(default_factory=dict)
    missing: list[str] = field(default_factory=list)


def import_fundamentals(
    engine: Engine, folder: Path, retrieved_at: datetime
) -> FundamentalsImportReport:
    report = FundamentalsImportReport()
    repository = FundamentalsRepository(engine)
    imported_sources = set()
    for company in COMPANY_FILINGS:
        figures = _read_company(folder, company)
        if figures is None:
            report.missing.append(company.symbol)
            continue
        repository.replace(company.symbol, figures)
        report.figures[company.symbol] = len(figures)
        imported_sources.add(company.source)
    sources = DataSourceRepository(engine)
    for code in sorted(imported_sources):
        sources.mark_retrieved(code, retrieved_at)
    _logger.info(
        "comptes annuels importés",
        extra={"figures": report.figures, "missing": report.missing},
    )
    return report


def _read_company(folder: Path, company: CompanyFiling) -> list[CompanyFigure] | None:
    report_path = folder / company.download_file
    if not report_path.exists():
        return None
    document = json.loads(report_path.read_text())
    if company.source == SEC_SOURCE:
        return parse_sec_company_facts(document, company)
    listing = json.loads((folder / company.listing_file).read_text())
    _, report_url = esef_report_location(listing)
    return parse_esef_report(document, company, report_url)
