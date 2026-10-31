"""Taux de change de référence de la BCE, quotidiens, depuis 1999 (série EXR)."""

from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.dataset import Dataset, Table
from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import (
    QualityReport,
    Severity,
    dates,
    duplicates,
    missing_values,
    units,
    value_range,
)

SOURCE = "Source: ECB statistics (European Central Bank, Data Portal, série EXR)"
LICENCE = "réutilisation libre avec mention de la source (politique de la BCE)"
# Toutes les devises, cours de référence au comptant (SP00), contre l'euro
URL = "https://data-api.ecb.europa.eu/service/data/EXR/D..EUR.SP00.A"
PARAMETERS = {"format": "csvdata", "detail": "dataonly", "startPeriod": "1999-01-01"}
RAW_FILE = "ecb-reference-rates.csv"
FIRST_DATE = "1999-01-04"
DENOMINATOR = "EUR"
REFERENCE_RATE = "SP00"
# Unités de devise pour un euro : de 0,3 (dinar koweïtien) à plus de 40 000 (roupie indonésienne)
SMALLEST_RATE = 1e-3
LARGEST_RATE = 1e6
# Part des lignes sans cours (jours fériés) admise
HOLIDAY_SHARE = 0.02


def download(downloader: Downloader) -> None:
    downloader.fetch(RAW_FILE, URL, source=SOURCE, licence=LICENCE, parameters=PARAMETERS)


def prepare(raw: Path, today: date) -> list[Table]:
    source = pd.read_csv(raw / RAW_FILE, dtype={"OBS_VALUE": "float64"})
    report = QualityReport(dataset="ecb-exr", rows=len(source))
    report.add(
        units(source["CURRENCY_DENOM"].unique().tolist(), DENOMINATOR, name="unité : pour un euro")
    )
    report.add(
        units(
            source["EXR_TYPE"].unique().tolist(), REFERENCE_RATE, name="cours de référence (SP00)"
        )
    )
    rates = source.rename(
        columns={"CURRENCY": "currency", "TIME_PERIOD": "date", "OBS_VALUE": "units_per_euro"}
    )[["currency", "date", "units_per_euro"]]
    report.add(missing_values(rates, ["currency", "date"]))
    # Jours fériés TARGET (31 décembre, Vendredi saint, 1er mai…) : ligne publiée sans cours
    # jusqu'en 2012 ; comptée, puis retirée
    report.add(
        missing_values(
            rates,
            ["units_per_euro"],
            allowed_share=HOLIDAY_SHARE,
            severity=Severity.WARNING,
            name="jours sans cours (fériés)",
        )
    )
    rates = rates.dropna(subset=["units_per_euro"]).reset_index(drop=True)
    rates["date"] = pd.to_datetime(rates["date"])
    report.add(duplicates(rates, ["currency", "date"]))
    report.add(dates(rates, "date", first=FIRST_DATE, last=today.isoformat(), group=["currency"]))
    report.add(value_range(rates, "units_per_euro", minimum=SMALLEST_RATE, maximum=LARGEST_RATE))
    report.rows = len(rates)
    return [Table("reference_rates", rates, report)]


DATASET = Dataset("ecb-exr", "ai/markets/ecb-exr", download, prepare)
