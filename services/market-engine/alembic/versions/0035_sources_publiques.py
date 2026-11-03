"""Page « Sources et méthodologie » : ce que chaque source fournit, sa fréquence et son retard.

Révision : 0035
Précédente : 0034
Créée le : 2026-11-03

Deux colonnes de `data_sources`, lues par la page publique « Sources » (ADR-029 D4) :
- `provides` : ce que la source donne à Floorlight, en une phrase ;
- `cadence` : quand la source publie, avec quel retard, et quand Floorlight la relit. Seuls des
  faits établis : la cadence des processus de Floorlight (fil des prix, `official-data` toutes les
  heures et chaque jour pour les calendriers, `news-feed` toutes les 15 minutes, téléchargements à
  la demande) et les retards relevés dans les ADR-010 et ADR-014. Une source qui ne publie pas son
  heure n'en reçoit aucune.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0035"
down_revision: str | None = "0034"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

NEWS_CADENCE = "Titres publiés au fil de l'eau par l'éditeur ; flux relu toutes les 15 minutes."
CALENDAR_CADENCE = "Dates publiées à l'avance par la source ; calendrier relu une fois par jour."
DOWNLOADED_MACRO = (
    "Séries publiées par la source avec son propre retard ; téléchargées sur le poste à la "
    "demande (task data:download)."
)

SOURCES: dict[str, tuple[str, str]] = {
    "BEA_CALENDAR": (
        "Les dates de publication du PIB et des revenus et dépenses des ménages américains.",
        CALENDAR_CADENCE,
    ),
    "BUNDESBANK_YIELD_CURVE": (
        "La courbe des taux zéro des emprunts d'État allemands, de 1 à 30 ans.",
        "Chaque jour ouvré, publiée le jour même ou le lendemain matin ; relevée toutes les "
        "heures.",
    ),
    "CREDIT_RATINGS": (
        "Les notes de crédit des États émetteurs des obligations du catalogue.",
        "Notes publiques relevées à la main dans le catalogue, avec leur agence et leur date.",
    ),
    "ECB_CALENDAR": (
        "Les dates des réunions de politique monétaire de la Banque centrale européenne.",
        CALENDAR_CADENCE,
    ),
    "ECB_YIELD_CURVE": (
        "La courbe des taux zéro AAA de la zone euro, de 3 mois à 30 ans.",
        "Chaque jour ouvré à 12:00 (heure d'Europe centrale), pour la veille ; relevée toutes les "
        "heures.",
    ),
    "EIA_WPSR": (
        "Les stocks hebdomadaires de pétrole brut des États-Unis, sur les fiches du WTI et du "
        "Brent.",
        "Chaque mercredi à 10:30 (heure de New York) ; relevé toutes les heures.",
    ),
    "ESEF_FILINGS": (
        "Les comptes annuels des sociétés européennes du catalogue (format ESEF).",
        "Un rapport par exercice, déposé au plus 4 mois après sa clôture ; téléchargé sur le poste "
        "à la demande (task data:download).",
    ),
    "EUROSTAT_CALENDAR": (
        "Les dates de publication de l'inflation et du PIB de la zone euro.",
        CALENDAR_CADENCE,
    ),
    "FOMC_CALENDAR": (
        "Les dates des réunions de politique monétaire de la Réserve fédérale américaine.",
        CALENDAR_CADENCE,
    ),
    "INS_CALENDAR": (
        "Les dates de publication de l'inflation et du PIB de la Tunisie.",
        CALENDAR_CADENCE,
    ),
    "NATURAL_EARTH": (
        "Les contours des pays et la position des villes des places de cotation, sur la carte.",
        "Jeu fixe (version 5.1.2), livré avec Floorlight.",
    ),
    "SEC_EDGAR": (
        "Les comptes annuels des sociétés cotées aux États-Unis (rapports 10-K et 20-F).",
        "Un rapport par exercice, déposé 60 à 90 jours après sa clôture (10-K) ; téléchargé sur le "
        "poste à la demande (task data:download).",
    ),
    "SNB_CALENDAR": (
        "Les dates des évaluations de politique monétaire de la Banque nationale suisse.",
        CALENDAR_CADENCE,
    ),
    "US_TREASURY": (
        "La courbe des taux des emprunts d'État américains, de 1 mois à 30 ans.",
        "Chaque jour ouvré, vers 18:00 (heure de New York) ; relevée toutes les heures.",
    ),
    "YAHOO_FINANCE": (
        "L'historique des clôtures quotidiennes des actions, indices, devises et matières "
        "premières.",
        "Téléchargé sur le poste à la demande (task data:download), jamais mis en ligne ; ses "
        "conditions interdisent de l'afficher à un visiteur.",
    ),
    "FLOORLIGHT_EDITORIAL": (
        "Les textes pédagogiques : leçons, glossaire, descriptions des instruments.",
        "Rédigés pour Floorlight et revus à chaque phase du projet.",
    ),
    "BCT_INDICATORS": (
        "Le taux d'intérêt directeur de la Banque centrale de Tunisie.",
        "Publié par la banque centrale à chaque décision ; relevé toutes les heures.",
    ),
    "BIS_STATISTICS": (
        "Les taux directeurs et l'inflation des grandes économies.",
        DOWNLOADED_MACRO,
    ),
    "ECB_DATA": ("Le chômage et la croissance du PIB de la zone euro.", DOWNLOADED_MACRO),
    "INS_TUNISIA": (
        "L'inflation sur un an de la Tunisie (indice des prix à la consommation).",
        "Chaque mois, aux dates du calendrier de l'INS ; relevée toutes les heures.",
    ),
    "NY_FED_RATES": (
        "Le taux effectif des fonds fédéraux américains et la fourchette cible de la Fed.",
        "Chaque jour ouvré ; relevé toutes les heures.",
    ),
    "OECD_DATA": (
        "Le chômage et la croissance du PIB des États-Unis, du Royaume-Uni, du Japon et de la "
        "Suisse.",
        DOWNLOADED_MACRO,
    ),
    "WORLD_BANK_WDI": (
        "L'inflation de chaque pays (carte du monde), la croissance et le chômage de la Tunisie.",
        "Chiffres annuels ; relevés toutes les heures.",
    ),
    "COMPUTED_FROM_CURVE": (
        "Le prix des obligations, calculé par Floorlight sur la courbe officielle de leur État.",
        "Recalculé à chaque nouvelle courbe ; le prix porte la date de sa courbe.",
    ),
    "HISTORICAL_REPLAY": (
        "Des séances passées rejouées, à la vitesse choisie par l'administrateur.",
        "Aucun retard : des clôtures réelles passées, rejouées en accéléré.",
    ),
    "SIMULATED": (
        "Les prix produits par le moteur de marché (mouvement brownien géométrique, sauts, "
        "retour à la moyenne).",
        "Un nouveau prix à chaque battement du moteur, en séance.",
    ),
    "SYNTHETIC": (
        "L'historique de départ des instruments sans historique réel importé.",
        "Généré une fois, avec une graine fixe ; étiqueté « Synthétique ».",
    ),
    "BCT_RATES": (
        "Les cours moyens du dinar contre les grandes devises (marché interbancaire).",
        "Un cours par jour ouvré, publié avec environ un jour ouvré de retard ; relu toutes les 5 "
        "minutes.",
    ),
    "REAL_DELAYED": (
        "Les cours en séance des actions, indices, devises et matières premières (mode Réel "
        "différé).",
        "Interrogé par paliers pendant la séance, 2 secondes au moins entre deux questions ; "
        "retard publié par chaque place, du temps réel à 30 minutes (Yahoo), un jour ouvré (BCT).",
    ),
    "AFRICAN_MANAGER_RSS": ("Les titres de l'actualité économique tunisienne.", NEWS_CADENCE),
    "ALLAFRICA_RSS": ("Les titres de l'actualité africaine.", NEWS_CADENCE),
    "BBC_RSS": ("Les titres de l'actualité économique internationale.", NEWS_CADENCE),
    "BIS_RSS": (
        "Les communiqués et discours de la Banque des règlements internationaux.",
        NEWS_CADENCE,
    ),
    "BOC_RSS": ("Les communiqués de la Banque du Canada.", NEWS_CADENCE),
    "BOE_RSS": ("Les actualités de la Banque d'Angleterre.", NEWS_CADENCE),
    "BOJ_RSS": ("Les nouveautés de la Banque du Japon.", NEWS_CADENCE),
    "ECB_RSS": ("Les communiqués de presse de la Banque centrale européenne.", NEWS_CADENCE),
    "FED_RSS": ("Les communiqués de presse de la Réserve fédérale américaine.", NEWS_CADENCE),
    "FT_RSS": ("Les titres de la presse financière internationale.", NEWS_CADENCE),
    "SNB_RSS": ("Les actualités de la Banque nationale suisse.", NEWS_CADENCE),
    "YAHOO_FINANCE_RSS": ("Les titres d'actualité de chaque instrument.", NEWS_CADENCE),
}


def upgrade() -> None:
    op.execute("ALTER TABLE data_sources ADD COLUMN provides text NOT NULL DEFAULT ''")
    op.execute("ALTER TABLE data_sources ADD COLUMN cadence text NOT NULL DEFAULT ''")
    for code, (provides, cadence) in SOURCES.items():
        op.get_bind().exec_driver_sql(
            "UPDATE data_sources SET provides = %s, cadence = %s WHERE code = %s",
            (provides, cadence, code),
        )


def downgrade() -> None:
    op.execute("ALTER TABLE data_sources DROP COLUMN cadence")
    op.execute("ALTER TABLE data_sources DROP COLUMN provides")
