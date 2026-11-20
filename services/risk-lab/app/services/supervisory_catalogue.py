"""Les résultats officiels par banque, lus dans `app/data/supervisory-results.csv` (EXT-136).

L'extrait est écrit par `app.commands.build_supervisory_results` ; sa source, sa date, sa licence
et ses critères de sélection sont dans `app/data/README.md` et dans `SUPERVISORY_SOURCES`.
"""

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from app.domain.supervisory_results import Authority, MinimumOrigin, SupervisoryResult

DATA_FILE = Path(__file__).resolve().parents[1] / "data" / "supervisory-results.csv"
PERCENT = 100.0


@dataclass(frozen=True)
class SupervisorySource:
    authority: Authority
    name: str
    url: str
    data_url: str
    licence: str
    retrieved_on: str
    selection: str
    measure: str


SUPERVISORY_SOURCES = {
    Authority.EBA: SupervisorySource(
        authority=Authority.EBA,
        name="Autorité bancaire européenne (EBA), stress test européen 2025",
        url="https://eba.europa.eu/eu-wide-stress-test-2025",
        data_url="https://www.eba.europa.eu/assets/st25/full_database/763451/TRA_OTH.csv",
        licence="Reproduction autorisée avec mention de la source (mentions légales de l'EBA)",
        retrieved_on="2026-10-31",
        selection="Les 64 banques de l'exercice, sans exception : aucune n'est choisie à la main.",
        measure="Ratio CET1 fully loaded, du départ retraité de fin 2024 au scénario adverse "
        "2025-2027 ; minimum calculé ici (le plus bas des trois années).",
    ),
    Authority.FED: SupervisorySource(
        authority=Authority.FED,
        name="Réserve fédérale, stress test 2026",
        url="https://www.federalreserve.gov/publications/files/2026-dfast-results-20260624.pdf",
        data_url="https://www.federalreserve.gov/supervisionreg/files/public_results_DFAST_2026.csv",
        licence="Domaine public, la Réserve fédérale citée comme source",
        retrieved_on="2026-11-17",
        selection="Les 32 banques de l'exercice, sans exception ; l'agrégat publié est écarté.",
        measure="Ratio CET1 réel, de fin et minimum publiés par la Réserve fédérale, scénario "
        "sévèrement adverse.",
    ),
    Authority.BOE: SupervisorySource(
        authority=Authority.BOE,
        name="Banque d'Angleterre, Bank Capital Stress Test 2025 (rapport sur la stabilité "
        "financière, décembre 2025, annexe 2)",
        url="https://www.bankofengland.co.uk/financial-stability-report/2025/december-2025",
        data_url="https://www.bankofengland.co.uk/-/media/boe/files/financial-stability-report/"
        "2025/financial-stability-report-december-2025",
        licence="Chiffres cités avec leur page ; la réutilisation des publications de la Banque "
        "d'Angleterre se demande à la Banque (à confirmer avant toute diffusion publique)",
        retrieved_on="2026-11-20",
        selection="Les 7 banques de l'exercice, sans exception.",
        measure="Ratio CET1 de fin 2024 hors mesures transitoires IFRS 9, et son minimum publié "
        "après les mesures de gestion jugées crédibles (tableau A2.1, p. 146). Le ratio de fin "
        "de scénario n'est pas publié.",
    ),
}


def _ratio(text: str) -> float:
    return float(text) / PERCENT


@lru_cache(maxsize=1)
def supervisory_results() -> tuple[SupervisoryResult, ...]:
    with DATA_FILE.open(encoding="utf-8") as file:
        return tuple(
            SupervisoryResult(
                authority=Authority(row["authority"]),
                exercise=row["exercise"],
                published_on=row["published_on"],
                scenario=row["scenario"],
                bank_name=row["bank_name"],
                country=row["country"],
                identifier=row["identifier"],
                cet1_start=_ratio(row["cet1_start_percent"]),
                cet1_end=_ratio(row["cet1_end_percent"]) if row["cet1_end_percent"] else None,
                cet1_min=_ratio(row["cet1_min_percent"]),
                minimum_origin=MinimumOrigin(row["cet1_min_origin"]),
            )
            for row in csv.DictReader(file)
        )


def results_of(authority: Authority) -> list[SupervisoryResult]:
    return [result for result in supervisory_results() if result.authority is authority]
