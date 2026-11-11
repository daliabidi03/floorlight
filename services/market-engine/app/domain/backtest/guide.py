"""« Comment ce résultat est obtenu » (EXT-77) : l'outil de chaque étape d'un backtest, et le
calcul et le sens de chaque mesure, en peu de mots. Les nombres cités sont lus dans le code.
"""

from dataclasses import dataclass

from app.domain.backtest.metrics import RISK_FREE_RATE
from app.domain.risk_metrics import TRADING_DAYS_PER_YEAR

TIMES = "\u00d7"
MINUS = "\u2212"


@dataclass(frozen=True, slots=True)
class GuideStep:
    title: str
    tool: str
    text: str


@dataclass(frozen=True, slots=True)
class MetricGuide:
    """`code` : le nom de la mesure dans la réponse d'un backtest (`totalReturn`…)."""

    code: str
    label: str
    glossary_code: str
    how: str
    meaning: str
    formula: str


STEPS = (
    GuideStep(
        "L'historique",
        "market-engine : bougies d'un jour",
        "Les clôtures réelles importées (ou synthétiques, signalées) de l'instrument.",
    ),
    GuideStep(
        "Les signaux",
        "Les règles de la stratégie",
        "À chaque clôture, la stratégie décide avec les seuls cours déjà connus : entrer, "
        "sortir ou rien.",
    ),
    GuideStep(
        "Les ordres",
        "Le modèle d'exécution (libs/execution-model)",
        "La décision s'exécute à l'ouverture suivante, avec la fourchette, le glissement et les "
        "frais d'un vrai ordre.",
    ),
    GuideStep(
        "La courbe",
        "Le moteur de backtest",
        f"Chaque clôture, liquidités + quantité {TIMES} cours : la valeur du portefeuille au jour "
        "le jour.",
    ),
    GuideStep(
        "Les mesures",
        "Formules de docs/formules.md",
        "Rendement, volatilité, Sharpe, baisse maximale, coûts : calculés sur la courbe, comparés "
        "à l'achat-conservation.",
    ),
)

METRICS = (
    MetricGuide(
        "totalReturn",
        "Rendement total",
        "period-return",
        f"Valeur finale ÷ capital de départ {MINUS} 1.",
        "Ce que la stratégie a rapporté sur toute la période, coûts compris.",
        "F-STR-03",
    ),
    MetricGuide(
        "annualizedReturn",
        "Rendement annualisé",
        "annualized-return",
        f"(1 + rendement total)^({TRADING_DAYS_PER_YEAR} ÷ nombre de séances) {MINUS} 1.",
        "Le même rendement ramené à une année, pour comparer des périodes de longueurs "
        "différentes.",
        "F-STR-02",
    ),
    MetricGuide(
        "annualizedVolatility",
        "Volatilité annualisée",
        "volatility",
        f"Écart type des rendements quotidiens de la courbe {TIMES} √{TRADING_DAYS_PER_YEAR}.",
        "Combien la valeur a bougé : plus elle est haute, plus le chemin a été chahuté.",
        "F-RSK-01",
    ),
    MetricGuide(
        "sharpeRatio",
        "Ratio de Sharpe",
        "sharpe-ratio",
        f"(Rendement moyen annualisé {MINUS} taux sans risque de {RISK_FREE_RATE:g}) ÷ volatilité "
        "annualisée.",
        "Le rendement obtenu par unité de risque : au-dessus de 1, il a payé le risque pris.",
        "F-RSK-05",
    ),
    MetricGuide(
        "maxDrawdown",
        "Baisse maximale",
        "max-drawdown",
        "La plus forte chute de la courbe depuis un sommet, en pourcentage.",
        "La pire perte qu'un investisseur aurait vécue en route.",
        "F-RSK-06",
    ),
    MetricGuide(
        "tradeCount",
        "Transactions",
        "overtrading",
        "Le nombre d'exécutions (entrées et sorties).",
        "Chaque transaction coûte : beaucoup de transactions peuvent manger le rendement.",
        "F-STR-03",
    ),
    MetricGuide(
        "feesPaid",
        "Frais",
        "brokerage-fee",
        "Somme des frais de courtage de chaque exécution.",
        "Ce que les ordres ont payé au courtier.",
        "F-TRD-06",
    ),
    MetricGuide(
        "executionCosts",
        "Coûts d'exécution",
        "slippage",
        "Somme des coûts de fourchette et de glissement de chaque exécution.",
        "Ce qu'il a coûté d'acheter plus cher et de vendre moins cher que le dernier cours.",
        "F-TRD-04, F-TRD-05",
    ),
)
