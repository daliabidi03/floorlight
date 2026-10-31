"""Les jeux de données retenus (ADR-020), dans l'ordre du téléchargement."""

from floorlight_datasets.dataset import Dataset
from floorlight_datasets.sources import (
    bct_supervision,
    cas_schedule_p,
    eba,
    ecb_exr,
    fdic,
    fed_h15,
    financial_phrasebank,
    fremtpl2,
)

DATASETS: tuple[Dataset, ...] = (
    fed_h15.DATASET,
    ecb_exr.DATASET,
    financial_phrasebank.DATASET,
    fdic.DATASET,
    eba.DATASET,
    bct_supervision.DATASET,
    fremtpl2.DATASET,
    cas_schedule_p.DATASET,
)


def select(names: list[str] | None) -> list[Dataset]:
    """Tous les jeux, ou seulement ceux nommés ; un nom inconnu est une erreur."""
    if not names:
        return list(DATASETS)
    known = {dataset.name: dataset for dataset in DATASETS}
    unknown = sorted(set(names) - set(known))
    if unknown:
        raise ValueError(f"jeu(x) inconnu(s) : {', '.join(unknown)} ; connus : {', '.join(known)}")
    return [known[name] for name in names]
