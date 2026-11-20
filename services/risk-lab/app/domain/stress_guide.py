"""Ce que le stress testing doit dire de lui-même (EXT-69, EXT-71, ADR-057).

Le pourquoi de chaque indicateur, de chaque variable, de chaque scénario et de chaque seuil, avec
la source de chaque valeur. Écrit une seule fois ici : l'écran « Comprendre », l'écran des
scénarios et des seuils, et le rapport PDF lisent les mêmes phrases.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.bank_panel import BASE_YEAR, IndicatorCode
from app.domain.historical_scenarios import EPISODES
from app.domain.stress_scenarios import ShockVariable


@dataclass(frozen=True)
class SourceRef:
    """Une source citée : son nom, son site officiel et ce qu'elle apporte.

    Pour « D'où viennent les données » (EXT-137) : la date de récupération, la licence, ce qu'on
    en prend tel quel, et ce qu'on en calcule.
    """

    name: str
    url: str
    note: str
    retrieved_on: str = ""
    licence: str = ""
    taken: str = ""
    computed: str = ""


BCT_SITE = SourceRef(
    "Banque centrale de Tunisie",
    "https://www.bct.gov.tn",
    "Régulateur des banques tunisiennes : fixe les ratios minimums.",
    licence="Usage personnel ; donnée citée exactement, avec sa source",
    taken="Le minimum de solvabilité de 10 % (circulaire n° 2018-06), la cible de 120 % du "
    "ratio crédits / dépôts (circulaire n° 2018-10).",
)
BCT_SUPERVISION_REPORT = SourceRef(
    f"Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire {BASE_YEAR}",
    f"https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_{BASE_YEAR}.pdf",
    f"Les bilans de départ (fin {BASE_YEAR}) : secteur bancaire et banques islamiques. "
    "Usage personnel, source citée ; chiffres provisoires selon la BCT.",
    retrieved_on="2026-10-31",
    licence="Usage personnel ; donnée citée exactement, avec sa source",
    taken="Bilan et ratios du secteur et des 3 banques islamiques, tableau par tableau.",
    computed="Le groupe conventionnel (secteur moins islamiques), les fonds propres et les actifs "
    "pondérés non publiés, les banques fictives des anciens tests.",
)
BCT_SUPERVISION_REPORT_2025 = SourceRef(
    "Banque centrale de Tunisie, Rapport annuel sur la supervision bancaire 2025",
    "https://www.bct.gov.tn/bct/siteprod/documents/sup_bc_fr_2025.pdf",
    "Le LCR du secteur et le ratio crédits / dépôts, cités à la page 57.",
    retrieved_on="2026-11-17",
    licence="Usage personnel ; donnée citée exactement, avec sa source",
    taken="LCR du secteur de 252,8 % (décembre 2025) ; ratio crédits / dépôts de 94,7 %.",
    computed="Le LCR sous stress du groupe conventionnel, à partir de ce départ (F-ST-24).",
)
FDIC = SourceRef(
    "Federal Deposit Insurance Corporation (FDIC), BankFind Suite",
    "https://www.fdic.gov",
    "Les comptes trimestriels des banques américaines depuis 2001 : l'historique qui sert à "
    "estimer et tester les modèles. Domaine public.",
    retrieved_on="2026-10-31",
    licence="Domaine public",
    taken="Créances non performantes, ROA, fonds propres de 400 banques, 2001 à 2025.",
    computed="Les sensibilités des créances classées à la croissance et au chômage (F-ST-03).",
)
WORLD_BANK = SourceRef(
    "Banque mondiale, Indicateurs du développement dans le monde",
    "https://data.worldbank.org",
    "Croissance, chômage et rendement des marchés des États-Unis, année par année. CC BY 4.0.",
    retrieved_on="2026-11-06",
    licence="CC BY 4.0",
    taken="Croissance du PIB, chômage, variation des marchés d'actions des États-Unis.",
    computed="Les variations annuelles qui servent aux sensibilités et aux crises rejouées.",
)
FED_H15 = SourceRef(
    "Réserve fédérale, publication H.15",
    "https://www.federalreserve.gov/releases/h15/",
    "Les taux d'intérêt américains, pour les variations de taux de l'historique. Domaine public.",
    retrieved_on="2026-10-31",
    licence="Domaine public",
    taken="Le taux à 3 mois, en moyenne annuelle.",
    computed="Les variations de taux des crises rejouées.",
)
IFSB = SourceRef(
    "Islamic Financial Services Board (IFSB)",
    "https://www.ifsb.org",
    "Les normes des banques islamiques : risque commercial déplacé, alpha, liquidité.",
    licence="Normes citées, rien n'est repris",
    taken="Les mécanismes propres aux banques islamiques (alpha, risque commercial déplacé).",
)
EBA_2025 = SourceRef(
    "Autorité bancaire européenne (EBA), stress test européen 2025",
    "https://eba.europa.eu/eu-wide-stress-test-2025",
    "Les résultats publiés, banque par banque, de 64 banques européennes.",
    retrieved_on="2026-10-31",
    licence="Reproduction autorisée avec mention de la source",
    taken="Ratio CET1 fully loaded au départ (fin 2024, retraité) et en scénario adverse "
    "2025-2027, pour chaque banque.",
    computed="Le minimum (le plus bas des trois années), la baisse en points et sa position "
    "parmi les pairs (F-ST-23).",
)
FED_2026 = SourceRef(
    "Réserve fédérale, stress test 2026",
    "https://www.federalreserve.gov/publications/files/2026-dfast-results-20260624.pdf",
    "Les résultats publiés, banque par banque, de 32 banques américaines.",
    retrieved_on="2026-11-17",
    licence="Domaine public, la Réserve fédérale citée",
    taken="Ratio CET1 réel, de fin et minimum, scénario sévèrement adverse.",
    computed="La baisse en points et sa position parmi les pairs (F-ST-23).",
)
DATA_SOURCES = (
    BCT_SUPERVISION_REPORT,
    BCT_SUPERVISION_REPORT_2025,
    BCT_SITE,
    FDIC,
    WORLD_BANK,
    FED_H15,
    EBA_2025,
    FED_2026,
    IFSB,
)


class ThresholdBasis(StrEnum):
    """D'où vient un seuil : une règle de la BCT, ou un repère de lecture du simulateur."""

    REGULATORY = "REGULATORY"
    READING_MARK = "READING_MARK"


class Importance(StrEnum):
    """Le repère d'importance d'un indicateur ou d'un terme (EXT-177)."""

    # Sous son seuil, la banque enfreint une règle ou ne peut plus payer : à lire d'abord
    CRITICAL = "CRITICAL"
    # Annonce la dégradation et l'explique
    IMPORTANT = "IMPORTANT"
    # Aide à comprendre, sans décider seul du verdict
    INFORMATIVE = "INFORMATIVE"


IMPORTANCE_REASONS = {
    Importance.CRITICAL: "À lire d'abord : sous son seuil, la banque enfreint une règle ou ne "
    "peut plus faire face.",
    Importance.IMPORTANT: "Annonce la dégradation et en dit la cause.",
    Importance.INFORMATIVE: "Aide à comprendre ; ne décide pas seul du verdict.",
}


@dataclass(frozen=True)
class IndicatorGuide:
    code: IndicatorCode
    definition: str
    why: str
    basis: ThresholdBasis
    basis_text: str
    source: SourceRef | None
    importance: Importance = Importance.INFORMATIVE


@dataclass(frozen=True)
class TermGuide:
    """Un terme technique du stress test, expliqué en une bulle (EXT-177)."""

    code: str
    term: str
    definition: str
    why: str
    importance: Importance


TERM_GUIDES = (
    TermGuide(
        "CET1",
        "Ratio CET1",
        "Les fonds propres de meilleure qualité (capital et réserves, moins les déductions), "
        "rapportés aux actifs pondérés par les risques.",
        "Le ratio que publient l'EBA et la Réserve fédérale : la mesure de référence pour "
        "comparer la solidité des banques.",
        Importance.CRITICAL,
    ),
    TermGuide(
        "RWA",
        "Actifs pondérés par les risques",
        "Chaque actif compté selon son risque : un prêt risqué pèse plus qu'un bon du Trésor.",
        "C'est le dénominateur des ratios de solvabilité : s'il grossit, le ratio baisse.",
        Importance.IMPORTANT,
    ),
    TermGuide(
        "LCR",
        "LCR, ratio de liquidité à court terme",
        "Les actifs liquides de haute qualité rapportés aux sorties de trésorerie d'un mois de "
        "tensions ; au moins 100 % (BCT, circulaire 2014-14).",
        "Dit si la banque tient trente jours de retraits sans aide.",
        Importance.CRITICAL,
    ),
    TermGuide(
        "NSFR",
        "NSFR, ratio de financement stable",
        "Le financement stable dont la banque dispose rapporté à celui que ses actifs exigent, "
        "à un an ; au moins 100 % selon Bâle III.",
        "Dit si la banque finance des crédits longs avec des ressources assez stables. Les "
        "chiffres publiés ne permettent pas de le calculer ici.",
        Importance.INFORMATIVE,
    ),
    TermGuide(
        "PD",
        "PD, probabilité de défaut",
        "La probabilité qu'un emprunteur ne rembourse pas dans l'année.",
        "Elle monte dans une crise et fait monter les pertes de crédit.",
        Importance.IMPORTANT,
    ),
    TermGuide(
        "LGD",
        "LGD, perte en cas de défaut",
        "La part de la créance perdue quand l'emprunteur fait défaut, après les garanties.",
        "Avec la PD, elle donne la perte attendue : une baisse de la valeur des garanties la "
        "fait monter.",
        Importance.IMPORTANT,
    ),
    TermGuide(
        "VASICEK",
        "Modèle de Vasicek",
        "Le modèle de Bâle qui relie le risque de chaque emprunteur à l'état de l'économie : "
        "quand elle va mal, toutes les PD montent ensemble.",
        "Il donne la perte d'une mauvaise année, pas seulement celle d'une année moyenne.",
        Importance.INFORMATIVE,
    ),
    TermGuide(
        "SHAPLEY",
        "Valeur de Shapley",
        "La part de chaque choc dans le résultat, calculée en essayant toutes les combinaisons "
        "de chocs : les parts s'additionnent au résultat total.",
        "Dit quel choc explique la baisse, et de combien.",
        Importance.IMPORTANT,
    ),
    TermGuide(
        "TORNADO",
        "Graphique en tornade",
        "Les chocs classés du plus influent au moins influent : chaque barre montre l'effet "
        "d'un choc type, joué seul.",
        "Montre d'un coup d'œil ce à quoi la banque est la plus sensible.",
        Importance.INFORMATIVE,
    ),
)


READING_MARK_TEXT = (
    "La BCT ne fixe pas de seuil pour cet indicateur : celui-ci aide à lire le résultat, et "
    "l'administrateur peut le régler."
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
        Importance.CRITICAL,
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
        Importance.IMPORTANT,
    ),
    IndicatorCode.COST_OF_RISK: IndicatorGuide(
        IndicatorCode.COST_OF_RISK,
        "Provisions de l'année sur les créances rapportées aux engagements.",
        "Ce que les impayés coûtent chaque année au résultat.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
        Importance.IMPORTANT,
    ),
    IndicatorCode.ROA: IndicatorGuide(
        IndicatorCode.ROA,
        "Résultat net rapporté à l'actif.",
        "Dit si la banque gagne encore de l'argent avec ce qu'elle possède ; sous zéro, elle perd.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
        Importance.INFORMATIVE,
    ),
    IndicatorCode.ROE: IndicatorGuide(
        IndicatorCode.ROE,
        "Résultat net rapporté aux fonds propres.",
        "La rentabilité pour les actionnaires ; négative, la banque consomme son capital.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
        Importance.INFORMATIVE,
    ),
    IndicatorCode.NET_MARGIN: IndicatorGuide(
        IndicatorCode.NET_MARGIN,
        "Intérêts (ou profits de financement) reçus moins ceux versés, rapportés à l'actif.",
        "Le cœur du revenu bancaire. Une hausse des taux la comprime quand les dépôts se "
        "renchérissent plus vite que les crédits.",
        ThresholdBasis.READING_MARK,
        READING_MARK_TEXT,
        None,
        Importance.IMPORTANT,
    ),
    IndicatorCode.LIQUIDITY_RATIO: IndicatorGuide(
        IndicatorCode.LIQUIDITY_RATIO,
        "Actifs liquides rapportés aux dépôts.",
        "Dit si la banque peut rembourser des retraits sans vendre ses actifs à perte.",
        ThresholdBasis.READING_MARK,
        "La BCT impose un ratio de liquidité à court terme (LCR) que les chiffres publiés par "
        "groupe de banques ne permettent pas de recalculer : ce ratio simple le remplace, avec "
        "un seuil de lecture que l'administrateur peut régler.",
        None,
        Importance.CRITICAL,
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
        "Le coût de l'argent : il comprime la marge et fait baisser les titres à taux fixe ; "
        "chez une banque islamique, il pousse aux retraits de dépôts participatifs. Son effet sur "
        "les impayés est fixé à zéro : dans l'historique, il sort avec le mauvais signe, les taux "
        "baissant pendant les crises (ADR-037).",
        (LossChannel.MARGIN, LossChannel.MARKET, LossChannel.LIQUIDITY),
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
    ShockVariable.INFLATION: VariableGuide(
        ShockVariable.INFLATION,
        "Écart du taux d'inflation, en points.",
        "Les salaires et les achats de la banque suivent les prix : ses charges montent (F-ST-26). "
        "Elle pousse aussi la banque centrale à monter son taux (lien estimé, ADR-095).",
        (LossChannel.REVENUE,),
    ),
    ShockVariable.EXCHANGE_RATE: VariableGuide(
        ShockVariable.EXCHANGE_RATE,
        "Dépréciation de la monnaie face au dollar, en %.",
        "Les importations coûtent plus cher : l'inflation monte (lien estimé). La position de "
        "change d'une banque est plafonnée par la réglementation : pas de perte directe comptée.",
        (LossChannel.REVENUE,),
    ),
    ShockVariable.OIL_PRICE: VariableGuide(
        ShockVariable.OIL_PRICE,
        "Variation du prix du Brent, en %.",
        "Pour un pays importateur, un baril plus cher pèse sur les prix et sur la croissance "
        "(liens estimés) : il agit par ces deux variables.",
        (LossChannel.REVENUE, LossChannel.CREDIT),
    ),
    ShockVariable.TOURISM: VariableGuide(
        ShockVariable.TOURISM,
        "Variation des recettes du tourisme, en %.",
        "Moins de touristes, moins de croissance (lien estimé) : les hôtels et leurs fournisseurs "
        "remboursent moins bien.",
        (LossChannel.CREDIT,),
    ),
    ShockVariable.DEPOSIT_RUN: VariableGuide(
        ShockVariable.DEPOSIT_RUN,
        "Part des dépôts retirée dans l'année, en %.",
        "Une ruée : les actifs liquides paient d'abord, puis la banque vend des titres en urgence, "
        "avec une décote qui devient une perte (F-ST-25).",
        (LossChannel.LIQUIDITY, LossChannel.MARKET),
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
    "DINAR_SHOCK": "Calibré sur 2016 à 2018 : le dinar perd 23 % face au dollar et l'inflation "
    "tunisienne monte de 3,7 points (Banque mondiale). Le taux se déduit de l'inflation (lien "
    "estimé) : le change seul n'a pas de lien significatif avec l'inflation dans les chiffres "
    "annuels.",
    "OIL_SHOCK": "Calibré sur 2021 à 2022 : le Brent monte de 42 % (EIA) et l'inflation "
    "tunisienne de 2,6 points (Banque mondiale). Le taux se déduit de l'inflation (lien estimé).",
    "LIQUIDITY_CRISIS": "À comparer à la ruée sur Silicon Valley Bank : 22,8 % des dépôts en un "
    "jour, le 9 mars 2023 (Réserve fédérale, FDIC). « Sévère » double ce scénario.",
    "TOURISM_CREDIT": "Recettes du tourisme : -38,6 %, -43,9 % et -41,4 % en 2015, 2016 et 2017 "
    "par rapport à 2014 (Banque mondiale). Défauts : les hôtels et restaurants font 6,7 % des "
    "crédits professionnels (BCT, rapport 2020, graphique 4, p. 50), dont 5 points de plus par "
    "an passent en créances classées ; la part des créances classées du tourisme atteignait "
    "47,3 % en 2019 (même rapport, p. 70). Croissance et chômage se déduisent (liens estimés).",
    "REAL_ESTATE_CREDIT": "La promotion immobilière fait 8,0 % des crédits professionnels "
    "(BCT, rapport 2020, graphique 4, p. 50), dont 5 points de plus par an passent en créances "
    "classées ; la part des créances classées du secteur était de 18,9 % en 2020 (même rapport, "
    "p. 70). La baisse des garanties reprend l'ordre de grandeur de « Dégradation des actifs ».",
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


OWN_SCENARIO_RATIONALE = (
    "Composé à l'éditeur, tiré au hasard ou cherché à rebours : ses valeurs sont celles du "
    "tableau ci-dessous."
)
HISTORICAL_CODES = frozenset(episode.code for episode in EPISODES)


def rationale_of_run(scenario_code: str) -> str:
    """Pourquoi ces valeurs, pour un résultat enregistré : plusieurs scénarios s'écrivent
    « A+B », un scénario personnel a pour code un identifiant."""
    rationales: list[str] = []
    for code in scenario_code.split("+"):
        if code in SCENARIO_RATIONALES:
            rationale = SCENARIO_RATIONALES[code]
        elif code in HISTORICAL_CODES:
            rationale = HISTORICAL_RATIONALE
        else:
            rationale = OWN_SCENARIO_RATIONALE
        if rationale not in rationales:
            rationales.append(rationale)
    return " ".join(rationales)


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


@dataclass(frozen=True)
class GuideAnswer:
    """Une question qu'on se pose, et sa réponse en une ou deux phrases."""

    question: str
    answer: str


PURPOSE_ANSWERS = (
    GuideAnswer(
        "Pourquoi un stress test\u00a0?",
        "Pour savoir, avant qu'une crise n'arrive, si une banque garde assez de fonds propres "
        "pour continuer à prêter et à rembourser ses déposants.",
    ),
    GuideAnswer(
        "Quel besoin\u00a0?",
        "Le régulateur fixe des minimums ; le stress test dit s'ils tiendraient sous un choc, et "
        "combien de capital il faudrait lever sinon.",
    ),
    GuideAnswer(
        "Qu'est-ce qu'un scénario de stress\u00a0?",
        "Une crise écrite à l'avance : année par année, de combien la croissance, le chômage, "
        "les taux, les marchés ou les impayés s'écartent de leur trajectoire normale.",
    ),
    GuideAnswer(
        "Pourquoi des résultats sur les indicateurs\u00a0?",
        "Un montant de pertes ne dit pas si la banque tient. Les indicateurs (solvabilité, "
        "impayés, rentabilité, liquidité) se comparent aux seuils et d'une banque à l'autre.",
    ),
)


@dataclass(frozen=True)
class ChainStep:
    """Une étape du calcul, pour le schéma : du scénario aux zones."""

    title: str
    text: str


CHAIN_STEPS = (
    ChainStep("Scénario", "Les écarts de chaque variable, année par année."),
    ChainStep(
        "Canaux de perte",
        "Impayés et provisions, baisse des titres, marge comprimée, commissions en moins, "
        "retraits de dépôts.",
    ),
    ChainStep(
        "Fonds propres",
        "Seul l'écart au résultat normal touche le capital : sans choc, rien ne bouge.",
    ),
    ChainStep(
        "Indicateurs et zones",
        "Chaque indicateur, année par année, comparé à ses seuils : vert, orange, rouge.",
    ),
)

DATA_ANSWERS = (
    GuideAnswer(
        "Stabilité",
        "Ce qu'une banque garde de fonds propres, de rentabilité et de liquidité quand tout va "
        f"mal, en partant de ses bilans de fin {BASE_YEAR}.",
    ),
    GuideAnswer(
        "Probabilité de défaut",
        "Elle n'est pas publiée par groupe de banques en Tunisie. Le simulateur suit les "
        "créances classées, qui montent avec les défauts ; leur sensibilité à l'économie est "
        "estimée sur l'historique américain.",
    ),
    GuideAnswer(
        "Créances douteuses",
        "Les impayés de plus de 90 jours et les créances incertaines : la part non couverte par "
        "les provisions et les garanties devient une perte.",
    ),
    GuideAnswer(
        "Indices",
        "La baisse des marchés d'actions pèse sur les titres détenus ; l'historique utilise le "
        "rendement du marché américain publié par la Banque mondiale.",
    ),
    GuideAnswer(
        "Références",
        "Le minimum de solvabilité de la BCT, la méthode à bilan statique du test européen de "
        "l'EBA, et les normes de l'IFSB pour les banques islamiques.",
    ),
)

MODEL_ANSWERS = (
    GuideAnswer(
        "Pourquoi un modèle\u00a0?",
        "Pour traduire un scénario en impayés : de combien les créances classées montent par "
        "point de chômage ou de croissance perdue.",
    ),
    GuideAnswer(
        "Pourquoi une régression\u00a0?",
        "Ses signes sont contraints : un choc plus fort ne peut jamais améliorer la banque. Elle "
        "travaille en variation relative, transposable à des ratios tunisiens, et se vérifie "
        "à la main.",
    ),
    GuideAnswer(
        "Sur quelle base de données\u00a0?",
        "400 banques américaines tirées par taille (FDIC), de 2001 à 2025, banques disparues "
        "pendant la crise comprises ; croissance, chômage et marchés de la Banque mondiale ; "
        "taux de la Réserve fédérale. Aucune série tunisienne n'est assez longue.",
    ),
    GuideAnswer(
        "Comment a-t-il été testé\u00a0?",
        "Régression, forêt aléatoire et réseau de neurones, face à la référence « rien ne "
        "change » : appris jusqu'en 2006, testés sur la crise de 2007 à 2010, jamais vue.",
    ),
)

LIMITS = (
    "Une projection à bilan statique, pas une prévision : la banque ne réagit pas au choc.",
    "Les sensibilités viennent de banques américaines : un ordre de grandeur, pas une mesure "
    "tunisienne.",
    "Une partie des chiffres des banques cotées est estimée (badge « Estimé ») : leurs "
    "états financiers ne publient pas tout ce que la chaîne demande.",
)
