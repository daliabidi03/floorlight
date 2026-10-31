"""Ce qu'est un jeu de données pour la commande : où il vit, comment le télécharger, le préparer."""

from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from pathlib import Path

import pandas as pd

from floorlight_datasets.download import Downloader
from floorlight_datasets.quality import QualityReport


@dataclass(frozen=True, slots=True)
class Table:
    """Une table préparée (écrite en Parquet) et ses contrôles de qualité."""

    name: str
    frame: pd.DataFrame
    report: QualityReport


@dataclass(frozen=True, slots=True)
class Dataset:
    """`folder` est relatif à data/raw (fichiers bruts) et à data/processed (tables préparées)."""

    name: str
    folder: str
    download: Callable[[Downloader], None]
    # Dossier brut et date du jour (borne des dates : aucune date future)
    prepare: Callable[[Path, date], list[Table]]
