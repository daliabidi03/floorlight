"""`task data:import` : importe l'historique réel téléchargé (ADR-007 D9).

Usage : `python -m app.commands.import_history --input /data/market-history`
Remplace l'historique synthétique, enregistre les courbes, les corrélations estimées, les
indicateurs macroéconomiques et les comptes annuels des actions.
Le fil des prix les prend en compte à son prochain démarrage.
"""

import argparse
import logging
import logging.config
import sys
from collections import defaultdict
from datetime import date
from pathlib import Path

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.domain.history_cleaning import Correction
from app.services.fundamentals_import import FundamentalsImportReport, import_fundamentals
from app.services.history_import import ImportReport, import_history
from app.services.macro_import import MacroImportReport, import_macro
from floorlight_observability import build_logging_config

# Au-delà, le résumé donne le nombre de jours corrigés plutôt que leur liste.
MAX_LISTED_DAYS = 3


def main() -> None:
    parser = argparse.ArgumentParser(description="Importe l'historique journalier réel.")
    parser.add_argument("--input", type=Path, required=True, help="dossier des fichiers bruts")
    arguments = parser.parse_args()
    settings = get_settings()
    logging.config.dictConfig(build_logging_config("market-history", settings.log_level))
    engine = create_database_engine(settings.database_url)
    try:
        report = import_history(engine, arguments.input)
        macro_report = import_macro(engine, arguments.input, report.retrieved_at)
        fundamentals_report = import_fundamentals(engine, arguments.input, report.retrieved_at)
    finally:
        engine.dispose()
    lines = [
        summary(report),
        macro_summary(macro_report),
        fundamentals_summary(fundamentals_report),
    ]
    sys.stdout.write("\n".join(lines) + "\n")


def summary(report: ImportReport) -> str:
    """Résumé lisible : une ligne par instrument, puis courbes et corrélations."""
    lines = [f"Historique récupéré le {report.retrieved_at:%d/%m/%Y %H:%M} UTC :"]
    for symbol, series in report.series.items():
        lines.append(
            f"  {symbol:<10} {series.first_day:%d/%m/%Y} → {series.last_day:%d/%m/%Y}"
            f"  {series.days:>5} jours  ({series.source})"
        )
    for currency, curves in report.curves.items():
        lines.append(
            f"  Courbe {currency} : {curves.days} jours ajustés (Nelson-Siegel, "
            f"τ = {curves.decay_time:.2f} ans pour tout l'historique)".replace(".", ",")
        )
    for symbol, corrections in report.corrections.items():
        lines.append(f"  Corrigé, {symbol} : {_by_rule(corrections)}")
    if report.missing:
        lines.append(f"  Sans historique réel (synthétique conservé) : {', '.join(report.missing)}")
    correlation = report.correlation
    if correlation is None:
        lines.append("  Corrélations : non estimées (corrélations par défaut conservées)")
    else:
        lines.append(
            f"  Corrélations estimées sur {correlation.observations} jours communs, du "
            f"{correlation.first_day:%d/%m/%Y} au {correlation.last_day:%d/%m/%Y}, "
            f"{len(correlation.drivers)} facteurs ; historique trop court, corrélations par "
            f"défaut : {', '.join(correlation.set_aside) or 'aucun'}"
        )
    return "\n".join(lines)


def macro_summary(report: MacroImportReport) -> str:
    """« Macroéconomie : 4 812 chiffres importés (6 fichiers) »."""
    total = sum(report.observations.values())
    line = (
        f"  Macroéconomie : {total:,} chiffres importés ({len(report.observations)} fichiers)"
    ).replace(",", "\u202f")
    if report.missing:
        line += f" ; absents (chiffres déjà enregistrés conservés) : {', '.join(report.missing)}"
    return line


def fundamentals_summary(report: FundamentalsImportReport) -> str:
    """« Comptes annuels : KO (14), JPM (12)… »."""
    imported = ", ".join(f"{symbol} ({count})" for symbol, count in report.figures.items())
    line = f"  Comptes annuels : {imported or 'aucun'}"
    if report.missing:
        line += f" ; absents (chiffres déjà enregistrés conservés) : {', '.join(report.missing)}"
    return line


def _by_rule(corrections: list[Correction]) -> str:
    """« clôture reconstruite (812 jours) ; journée isolée retirée (08/12/2008) »."""
    days_by_rule: dict[str, list[date]] = defaultdict(list)
    for correction in corrections:
        days_by_rule[correction.rule].append(correction.day)
    parts = []
    for rule, days in days_by_rule.items():
        listed = (
            ", ".join(f"{day:%d/%m/%Y}" for day in days)
            if len(days) <= MAX_LISTED_DAYS
            else f"{len(days)} jours"
        )
        parts.append(f"{rule} ({listed})")
    return " ; ".join(parts)


if __name__ == "__main__":
    main()
