"""Ce que le stress testing doit dire de lui-même (EXT-69, EXT-71, ADR-057).

Le pourquoi de chaque indicateur, de chaque variable, de chaque scénario et de chaque seuil, avec
la source de chaque valeur. Écrit une seule fois ici : l'écran « Comprendre », l'écran des
scénarios et des seuils, et le rapport PDF lisent les mêmes phrases.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.bank_panel import BASE_YEAR, IndicatorCode
from app.domain.stress_scenarios import ShockVariable


@dataclass(frozen=True)
class SourceRef:
    """Une source citée : son nom, son site officiel et ce qu'elle apporte."""

    name: str
    url: str
    note: str


BCT_SITE = SourceRef(
    "Banque centrale de Tunisie",
    "https://www.bct.gov.tn",
    "Régulateur des banques tunisiennes : fixe les ratios minimums.",
)
BCT_SUPERVISION_REPORT = SourceRef(
    f"Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire {BASE_YEAR}",
    f"https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_{BASE_YEAR}.pdf",
    f"Les bilans de départ (fin {BASE_YEAR}) : secteur bancaire et banques islamiques. "
    "Usage personnel, source citée ; chiffres provisoires selon la BCT.",
)
FDIC = SourceRef(
    "Federal Deposit Insurance Corporation (FDIC), BankFind Suite",
    "https://www.fdic.gov",
    "Les comptes trimestriels des banques américaines depuis 2001 : l'historique qui sert à "
    "estimer et tester les modèles. Domaine public.",
)
WORLD_BANK = SourceRef(
    "Banque mondiale, Indicateurs du développement dans le monde",
    "https://data.worldbank.org",
    "Croissance, chômage et rendement des marchés des États-Unis, année par année. CC BY 4.0.",
)
FED_H15 = SourceRef(
    "Réserve fédérale, publication H.15",
    "https://www.federalreserve.gov/releases/h15/",
    "Les taux d'intérêt américains, pour les variations de taux de l'historique. Domaine public.",
)
IFSB = SourceRef(
    "Islamic Financial Services Board (IFSB)",
    "https://www.ifsb.org",
    "Les normes des banques islamiques : risque commercial déplacé, alpha, liquidité.",
)
DATA_SOURCES = (BCT_SUPERVISION_REPORT, BCT_SITE, FDIC, WORLD_BANK, FED_H15, IFSB)


class ThresholdBasis(StrEnum):
    """D'où vient un seuil : une règle de la BCT, ou un repère de lecture du simulateur."""

    REGULATORY = "REGULATORY"
    READING_MARK = "READING_MARK"


@dataclass(frozen=True)
class IndicatorGuide:
    code: IndicatorCode
    definition: str
    why: str
    basis: ThresholdBasis
    basis_text: str
    source: SourceRef | None


READING_MARK_TEXT = (
    "Repère de lecture du simulateur, pas une règle : la BCT ne fixe pas de seuil pour cet "
    "indicateur. L'administrateur peut le régler."
)

INDICATOR_GUIDES = {
    IndicatorCode.SOLVENCY_RATIO: IndicatorGuide(
        IndicatorCode.SOLVENCY_RATIO,
        "Fonds propres nets rapportés aux actifs pondérés par les risques.",
        "Le coussin qui absorbe les pertes. Sous le minimum, la banque doit lever du capital : "
        "c'est la question centrale d'un stress test.",
        ThresholdBasis.REGULATORY,
        "Rouge : le minimum réglementaire de 10 % (BCT, circulaire 2018-06). Orange : 2 points "
        "au-dessus, une marge de vigilance choisie pour le simulateur.",
        BCT_SUPERVISION_REPORT,
    ),
    IndicatorCode.NPL_RATIO: IndicatorGuide(
        IndicatorCode.NPL_RATIO,
        "Créances classées (impayés de plus de 90 jours et créances douteuses) rapportées à "
        "l'ensemble des engagements.",
        "Le premier effet d'une crise : les emprunteurs remboursent moins bien, et chaque point "
        "de plus coûte des provisions.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
    ),
    IndicatorCode.COST_OF_RISK: IndicatorGuide(
        IndicatorCode.COST_OF_RISK,
        "Provisions de l'année sur les créances rapportées aux engagements.",
        "Ce que les impayés coûtent chaque année au résultat.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
    ),
    IndicatorCode.ROA: IndicatorGuide(
        IndicatorCode.ROA,
        "Résultat net rapporté à l'actif.",
        "Dit si la banque gagne encore de l'argent avec ce qu'elle possède ; sous zéro, elle perd.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
    ),
    IndicatorCode.ROE: IndicatorGuide(
        IndicatorCode.ROE,
        "Résultat net rapporté aux fonds propres.",
        "La rentabilité pour les actionnaires ; négative, la banque consomme son capital.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
    ),
    IndicatorCode.NET_MARGIN: IndicatorGuide(
        IndicatorCode.NET_MARGIN,
        "Intérêts (ou profits de financement) reçus moins ceux versés, rapportés à l'actif.",
        "Le cœur du revenu bancaire. Une hausse des taux la comprime quand les dépôts se "
        "renchérissent plus vite que les crédits.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
    ),
    IndicatorCode.LIQUIDITY_RATIO: IndicatorGuide(
        IndicatorCode.LIQUIDITY_RATIO,
        "Actifs liquides rapportés aux dépôts.",
        "Dit si la banque peut rembourser des retraits sans vendre ses actifs à perte.",
        ThresholdBasis.READING_MARK,
        "Repère de lecture du simulateur. La BCT impose un ratio de liquidité à court terme "
        "(LCR) que les chiffres publiés par groupe de banques ne permettent pas de recalculer : "
        "ce ratio simple le remplace. L'administrateur peut régler le seuil.",
        None,
    ),
}


class LossChannel(StrEnum):
    """Les canaux par lesquels un choc atteint les fonds propres (ST-MDL-03)."""

    CREDIT = "CREDIT"
    MARKET = "MARKET"
    MARGIN = "MARGIN"
    REVENUE = "REVENUE"
    LIQUIDITY = "LIQUIDITY"


CHANNEL_LABELS = {
    LossChannel.CREDIT: "Pertes de crédit",
    LossChannel.MARKET: "Pertes de marché",
    LossChannel.MARGIN: "Marge d'intérêt ou de financement",
    LossChannel.REVENUE: "Commissions et autres revenus",
    LossChannel.LIQUIDITY: "Retraits de dépôts",
}


@dataclass(frozen=True)
class VariableGuide:
    variable: ShockVariable
    meaning: str
    why: str
    channels: tuple[LossChannel, ...]


VARIABLE_GUIDES = {
    ShockVariable.GDP_GROWTH: VariableGuide(
        ShockVariable.GDP_GROWTH,
        "Écart de croissance du PIB à la trajectoire de base, en points.",
        "Une économie qui ralentit : les entreprises vendent moins et remboursent moins bien.",
        (LossChannel.CREDIT, LossChannel.LIQUIDITY),
    ),
    ShockVariable.UNEMPLOYMENT: VariableGuide(
        ShockVariable.UNEMPLOYMENT,
        "Écart du taux de chômage, en points.",
        "Des ménages sans revenu : les crédits aux particuliers se dégradent.",
        (LossChannel.CREDIT,),
    ),
    ShockVariable.POLICY_RATE: VariableGuide(
        ShockVariable.POLICY_RATE,
        "Écart du taux d'intérêt directeur, en points.",
        "Le coût de l'argent : il comprime la marge, fait baisser les titres à taux fixe et "
        "alourdit les échéances des emprunteurs.",
        (LossChannel.MARGIN, LossChannel.MARKET, LossChannel.CREDIT, LossChannel.LIQUIDITY),
    ),
    ShockVariable.EQUITY_MARKET: VariableGuide(
        ShockVariable.EQUITY_MARKET,
        "Baisse des marchés d'actions, en %.",
        "Les actions détenues par la banque perdent de la valeur.",
        (LossChannel.MARKET,),
    ),
    ShockVariable.DEFAULT_RATE: VariableGuide(
        ShockVariable.DEFAULT_RATE,
        "Points de créances classées ajoutés directement.",
        "Un choc de crédit pur, pour tester la qualité des actifs sans passer par l'économie.",
        (LossChannel.CREDIT,),
    ),
    ShockVariable.COLLATERAL_VALUE: VariableGuide(
        ShockVariable.COLLATERAL_VALUE,
        "Baisse de la valeur des garanties, en %.",
        "Une garantie qui vaut moins couvre moins chaque impayé : la perte par défaut grandit.",
        (LossChannel.CREDIT,),
    ),
    ShockVariable.REVENUE: VariableGuide(
        ShockVariable.REVENUE,
        "Baisse des commissions et autres revenus, en %.",
        "Moins d'activité, moins de commissions : le résultat baisse avant toute perte.",
        (LossChannel.REVENUE,),
    ),
}

# D'où viennent les valeurs de chaque scénario (EXT-71) : ordre de grandeur et raison
SCENARIO_RATIONALES = {
    "RATE_SHOCK": "Trois points de taux : l'ordre de grandeur des hausses de 2022 et 2023 "
    "(Réserve fédérale : plus de 5 points ; BCE : 4,5 points).",
    "MARKET_CRASH": "Moins 30 % : l'ordre de grandeur des grandes baisses boursières (S&P 500 : "
    "moins 38 % sur l'année 2008).",
    "UNEMPLOYMENT_RISE": "Quatre points de chômage en deux ans : à comparer à la crise de 2008 "
    "rejouée, sur les vrais chiffres des États-Unis.",
    "RECESSION": "Une récession sévère mais plausible : la croissance perd 4 points puis 2, le "
    "chômage et les revenus suivent. Les crises rejouées donnent les vrais ordres de grandeur.",
    "DEFAULT_WAVE": "Un choc de crédit pur : 3, puis 2, puis 1 point de créances classées, sans "
    "passer par l'économie.",
    "ASSET_QUALITY": "Les garanties perdent 10 % puis 20 % : chaque impayé coûte plus cher, comme "
    "après une baisse de l'immobilier.",
    "REVENUE_DROP": "Moins 20 % de commissions : une activité qui ralentit fortement.",
    "SIMULTANEOUS": "Récession, hausse des taux et chute des marchés à la fois : les écarts "
    "s'additionnent année par année.",
}
HISTORICAL_RATIONALE = (
    "Les vrais chiffres des États-Unis (Banque mondiale, Réserve fédérale), mesurés par rapport "
    "à l'avant-crise : aucune série tunisienne n'est assez longue."
)
SHARED_RATIONALE = "Publié par un administrateur : ses valeurs sont les siennes."
GENERATED_RATIONALES = {
    "MONTE_CARLO": "Tiré au hasard parmi les années réelles de l'historique américain, puis "
    "classé par sévérité pour la banque choisie.",
    "REVERSE": "Cherché à rebours : le plus petit choc qui fait passer la banque sous le seuil "
    "choisi.",
}


def scenario_rationale(kind: str, code: str) -> str:
    """Pourquoi ces valeurs, pour un scénario de ce type."""
    if kind == "HISTORICAL":
        return HISTORICAL_RATIONALE
    if kind in GENERATED_RATIONALES:
        return GENERATED_RATIONALES[kind]
    return SCENARIO_RATIONALES.get(code, SHARED_RATIONALE)


@dataclass(frozen=True)
class BankChoice:
    """Pourquoi une banque est dans le panel, et les sites officiels qui la composent."""

    code: str
    why: str
    members: tuple[SourceRef, ...]


ISLAMIC_MEMBERS = (
    SourceRef("Banque Zitouna", "https://www.banquezitouna.com", "Banque islamique tunisienne."),
    SourceRef(
        "Al Baraka Bank Tunisia", "https://www.albarakabank.com.tn", "Banque islamique tunisienne."
    ),
    SourceRef(
        "Wifak International Bank", "https://www.wifakbank.com", "Banque islamique tunisienne."
    ),
)
BANK_CHOICES = {
    "CONVENTIONAL-SECTOR": BankChoice(
        "CONVENTIONAL-SECTOR",
        "Le secteur tel que la BCT le publie : les 22 banques résidentes moins les 3 islamiques. "
        "Un agrégat plutôt qu'une banque nommée : le simulateur ne juge pas une banque réelle, et "
        "les rapports des banques n'ont pas de licence explicite.",
        (BCT_SITE,),
    ),
    "ISLAMIC-SECTOR": BankChoice(
        "ISLAMIC-SECTOR",
        "Les trois banques islamiques que la BCT réunit dans son rapport : leurs chiffres sont "
        "publiés ensemble, pas un par un.",
        ISLAMIC_MEMBERS,
    ),
}
SYNTHETIC_CHOICE = (
    "Banque fictive, calibrée sur le profil moyen de son type, avec plus ou moins de fonds "
    "propres et d'impayés : elle montre ce qui change quand le profil change, sans juger "
    "aucune banque réelle (ADR-003)."
)


def bank_choice(code: str) -> BankChoice:
    return BANK_CHOICES.get(code, BankChoice(code, SYNTHETIC_CHOICE, ()))
