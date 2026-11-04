"""Textes des sources en français simple, sans identifiant interne au projet.

Révision : 0036
Précédente : 0035
Créée le : 2026-11-04

Ces textes s'affichent sous les graphiques et sur la page « Sources et méthodologie » : un lecteur
n'a pas à y croiser « ADR-010 », « F-MKT-04 » ou « task data:download » (critique de design du
tableau de bord, décision de l'utilisateur du 04/11/2026). Le fond ne change pas : les mêmes
conditions, les mêmes dates. La notice de la Fed de New York reste en anglais, mot pour mot :
ses conditions d'utilisation l'exigent ainsi.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0036"
down_revision: str | None = "0035"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

ON_DEMAND_SERIES = (
    "Séries publiées par la source avec son propre retard ; importées à la demande, pas en continu."
)

# (code, colonne, ancien texte, nouveau texte)
TEXTS: list[tuple[str, str, str, str]] = [
    (
        "SEC_EDGAR",
        "cadence",
        "Un rapport par exercice, déposé 60 à 90 jours après sa clôture (10-K) ; téléchargé sur "
        "le poste à la demande (task data:download).",
        "Un rapport par exercice, déposé 60 à 90 jours après sa clôture ; importé à la demande, "
        "pas en continu.",
    ),
    (
        "ESEF_FILINGS",
        "cadence",
        "Un rapport par exercice, déposé au plus 4 mois après sa clôture ; téléchargé sur le "
        "poste à la demande (task data:download).",
        "Un rapport par exercice, déposé au plus 4 mois après sa clôture ; importé à la demande, "
        "pas en continu.",
    ),
    (
        "ECB_DATA",
        "cadence",
        "Séries publiées par la source avec son propre retard ; téléchargées sur le poste à la "
        "demande (task data:download).",
        ON_DEMAND_SERIES,
    ),
    (
        "BIS_STATISTICS",
        "cadence",
        "Séries publiées par la source avec son propre retard ; téléchargées sur le poste à la "
        "demande (task data:download).",
        ON_DEMAND_SERIES,
    ),
    (
        "OECD_DATA",
        "cadence",
        "Séries publiées par la source avec son propre retard ; téléchargées sur le poste à la "
        "demande (task data:download).",
        ON_DEMAND_SERIES,
    ),
    (
        "YAHOO_FINANCE",
        "licence",
        "Conditions d'utilisation de Yahoo : usage personnel ; données téléchargées sur le poste "
        "par task data:download, jamais versionnées ni redistribuées",
        "Conditions d'utilisation de Yahoo : usage personnel ; données importées localement, "
        "jamais publiées ni redistribuées",
    ),
    (
        "YAHOO_FINANCE",
        "cadence",
        "Téléchargé sur le poste à la demande (task data:download), jamais mis en ligne ; ses "
        "conditions interdisent de l'afficher à un visiteur.",
        "Importé à la demande, jamais mis en ligne ; ses conditions interdisent de l'afficher à "
        "un visiteur.",
    ),
    (
        "BCT_INDICATORS",
        "licence",
        "Conditions d'utilisation de la BCT (termes.pdf, lues le 29/10/2026) : usage "
        "exclusivement personnel ; donnée citée exactement, avec sa source ; usage pédagogique "
        "local, à revoir avant toute mise en ligne (ADR-010 D2)",
        "Conditions d'utilisation de la BCT (lues le 29/10/2026) : usage exclusivement "
        "personnel ; donnée citée exactement, avec sa source ; usage pédagogique local, à revoir "
        "avant toute mise en ligne",
    ),
    (
        "BCT_RATES",
        "licence",
        "Conditions d'utilisation de la BCT (termes.pdf, lues le 29/10/2026) : téléchargement à "
        "des fins exclusivement personnelles, ni recopie sur un autre site ni distribution ; "
        "usage pédagogique local, source citée, cours jamais redistribués hors de Floorlight",
        "Conditions d'utilisation de la BCT (lues le 29/10/2026) : téléchargement à des fins "
        "exclusivement personnelles, ni recopie sur un autre site ni distribution ; usage "
        "pédagogique local, source citée, cours jamais redistribués hors de Floorlight",
    ),
    (
        "SIMULATED",
        "licence",
        "Données produites par un modèle mathématique (ADR-007 D5)",
        "Données produites par un modèle mathématique, sans source extérieure",
    ),
    (
        "COMPUTED_FROM_CURVE",
        "licence",
        "Prix d'une émission type calculé à partir des taux réels du jour (F-MKT-04, F-MKT-06)",
        "Prix d'une émission type, calculé par Floorlight à partir des taux réels du jour",
    ),
    (
        "REAL_DELAYED",
        "licence",
        "Yahoo : conditions d'utilisation restrictives (collecte automatisée et rediffusion "
        "interdites sans accord, ADR-010) ; usage pédagogique, cotations différées selon la "
        "place, jamais redistribuées. BCT : donnée publique officielle, source citée",
        "Yahoo : conditions d'utilisation restrictives (collecte automatisée et rediffusion "
        "interdites sans accord) ; usage pédagogique, cotations différées selon la place, jamais "
        "redistribuées. BCT : donnée publique officielle, source citée",
    ),
]


def _replace(column: str, code: str, current: str, wanted: str) -> None:
    # Une licence corrigée par l'administrateur n'est pas écrasée : seul l'ancien texte est remplacé
    op.get_bind().exec_driver_sql(
        f"UPDATE data_sources SET {column} = %s WHERE code = %s AND {column} = %s",  # noqa: S608
        (wanted, code, current),
    )


def upgrade() -> None:
    for code, column, old, new in TEXTS:
        _replace(column, code, old, new)


def downgrade() -> None:
    for code, column, old, new in TEXTS:
        _replace(column, code, new, old)
