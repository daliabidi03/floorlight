"""Séries macroéconomiques téléchargées (ADR-007 D14) : adresses et lecture des fichiers CSV.

Trois fournisseurs gratuits, sans clé, cités à l'écran :
- Banque des règlements internationaux (BRI) : taux directeurs, inflation ;
- OCDE : chômage et croissance du PIB (États-Unis, Royaume-Uni, Japon, Suisse) ;
- Banque centrale européenne : chômage et croissance du PIB de la zone euro.

Fonctions de lecture pures : un texte CSV en entrée, des observations en sortie. Les fichiers
donnent des pourcentages (3.875) ; les observations, des taux décimaux (0.03875).
"""

import csv
import io
import math
from collections.abc import Mapping
from dataclasses import dataclass

from app.domain.macro import (
    Frequency,
    MacroIndicatorKind,
    MacroObservation,
    Zone,
    preferred_frequency,
    rate_from_percent,
)

BIS_SOURCE = "BIS_STATISTICS"
OECD_SOURCE = "OECD_DATA"
ECB_SOURCE = "ECB_DATA"

BIS_ZONES = {
    "US": Zone.US,
    "XM": Zone.EUROZONE,
    "GB": Zone.UNITED_KINGDOM,
    "JP": Zone.JAPAN,
    "CH": Zone.SWITZERLAND,
}
OECD_ZONES = {
    "USA": Zone.US,
    "GBR": Zone.UNITED_KINGDOM,
    "JPN": Zone.JAPAN,
    "CHE": Zone.SWITZERLAND,
}
ALL_BIS_ZONES = "+".join(BIS_ZONES)
OECD_COUNTRIES = "+".join(OECD_ZONES)
BIS_FORMAT = {"format": "csv"}
OECD_FORMAT = {"dimensionAtObservation": "AllDimensions", "format": "csvfilewithlabels"}
ECB_FORMAT = {"format": "csvdata", "detail": "dataonly"}


@dataclass(frozen=True, slots=True)
class MacroDataset:
    """Un fichier à télécharger : son nom local, son adresse, sa source et ce qu'il contient.

    Le début de l'historique (`startPeriod`) est ajouté au téléchargement : une année (« 2007 »)
    convient aux séries mensuelles comme trimestrielles des trois fournisseurs.
    """

    file: str
    url: str
    parameters: Mapping[str, str]
    source: str
    kind: MacroIndicatorKind


MACRO_DATASETS = [
    MacroDataset(
        "macro/bis-policy-rates.csv",
        f"https://stats.bis.org/api/v1/data/WS_CBPOL/M.{ALL_BIS_ZONES}/all",
        BIS_FORMAT,
        BIS_SOURCE,
        MacroIndicatorKind.POLICY_RATE,
    ),
    MacroDataset(
        "macro/bis-inflation.csv",
        # Unité 771 : variation sur un an, en pourcentage
        f"https://stats.bis.org/api/v1/data/WS_LONG_CPI/M.{ALL_BIS_ZONES}.771/all",
        BIS_FORMAT,
        BIS_SOURCE,
        MacroIndicatorKind.INFLATION,
    ),
    MacroDataset(
        "macro/oecd-unemployment.csv",
        "https://sdmx.oecd.org/public/rest/data/OECD.SDD.TPS,DSD_LFS@DF_IALFS_UNE_M,1.0/"
        f"{OECD_COUNTRIES}.UNE_LF_M...Y._T.Y_GE15..",
        OECD_FORMAT,
        OECD_SOURCE,
        MacroIndicatorKind.UNEMPLOYMENT,
    ),
    MacroDataset(
        "macro/oecd-gdp-growth.csv",
        # GY : croissance du PIB en volume sur un an
        "https://sdmx.oecd.org/public/rest/data/"
        "OECD.SDD.NAD,DSD_NAMAIN1@DF_QNA_EXPENDITURE_GROWTH_OECD,/"
        f"Q..{OECD_COUNTRIES}.S1..B1GQ......GY.",
        OECD_FORMAT,
        OECD_SOURCE,
        MacroIndicatorKind.GDP_GROWTH,
    ),
    MacroDataset(
        "macro/ecb-unemployment.csv",
        "https://data-api.ecb.europa.eu/service/data/LFSI/M.I9.S.UNEHRT.TOTAL0.15_74.T",
        ECB_FORMAT,
        ECB_SOURCE,
        MacroIndicatorKind.UNEMPLOYMENT,
    ),
    MacroDataset(
        "macro/ecb-gdp-growth.csv",
        "https://data-api.ecb.europa.eu/service/data/MNA/Q.Y.I9.W2.S1.S1.B.B1GQ._Z._Z._Z.EUR.LR.GY",
        ECB_FORMAT,
        ECB_SOURCE,
        MacroIndicatorKind.GDP_GROWTH,
    ),
]


def _rows(csv_text: str) -> list[dict[str, str]]:
    """Lignes avec un chiffre : une observation manquante est vide ou écrite « NaN » (ex. :
    inflation américaine d'octobre 2025, non publiée)."""
    return [row for row in csv.DictReader(io.StringIO(csv_text)) if _has_value(row)]


def _has_value(row: dict[str, str]) -> bool:
    text = row.get("OBS_VALUE") or ""
    try:
        return math.isfinite(float(text))
    except ValueError:
        return False


def parse_bis(csv_text: str, kind: MacroIndicatorKind) -> list[MacroObservation]:
    """Séries mensuelles de la BRI (la zone euro y est notée « XM »)."""
    return [
        MacroObservation(
            BIS_ZONES[row["REF_AREA"]],
            kind,
            Frequency.MONTHLY,
            row["TIME_PERIOD"],
            rate_from_percent(row["OBS_VALUE"]),
            BIS_SOURCE,
        )
        for row in _rows(csv_text)
        if row["REF_AREA"] in BIS_ZONES
    ]


def parse_oecd(csv_text: str, kind: MacroIndicatorKind) -> list[MacroObservation]:
    """Séries de l'OCDE : la fréquence la plus fine disponible pour chaque pays."""
    observations = [
        MacroObservation(
            OECD_ZONES[row["REF_AREA"]],
            kind,
            Frequency(row["FREQ"]),
            row["TIME_PERIOD"],
            rate_from_percent(row["OBS_VALUE"]),
            OECD_SOURCE,
        )
        for row in _rows(csv_text)
        if row["REF_AREA"] in OECD_ZONES
    ]
    return preferred_frequency(observations)


def parse_ecb(csv_text: str, kind: MacroIndicatorKind) -> list[MacroObservation]:
    """Séries de la BCE pour la zone euro (une série par fichier)."""
    return [
        MacroObservation(
            Zone.EUROZONE,
            kind,
            Frequency(row["FREQ"]),
            row["TIME_PERIOD"],
            rate_from_percent(row["OBS_VALUE"]),
            ECB_SOURCE,
        )
        for row in _rows(csv_text)
    ]


PARSERS = {BIS_SOURCE: parse_bis, OECD_SOURCE: parse_oecd, ECB_SOURCE: parse_ecb}


def parse_dataset(dataset: MacroDataset, csv_text: str) -> list[MacroObservation]:
    return PARSERS[dataset.source](csv_text, dataset.kind)
