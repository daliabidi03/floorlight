"""Le guide de l'IA des marchés (EXT-73) : quelle IA, comment elle prévoit, ses cinq modèles, et la
méthode, les seuils et les normes du régime de marché et des séances inhabituelles.

Écrit une seule fois : chaque réglage cité est lu dans le code qui l'applique (fenêtres, seuils,
nombre d'arbres, couches du réseau). Changer un réglage change le guide ; ils ne peuvent pas se
contredire.
"""

from dataclasses import dataclass
from enum import StrEnum

from app.domain.forecast_metrics import INTERVAL_LEVEL
from app.domain.market_signals import (
    AGITATED_RATIO,
    TREND_WINDOW,
    VOLATILITY_MEMORY,
    VOLATILITY_WINDOW,
    ZSCORE_THRESHOLD,
    ZSCORE_WINDOW,
)
from app.domain.sentiment import ROLLING_DAYS
from app.domain.trading_agent import (
    LONG_AVERAGE as LONG_AVERAGE_AGENT,
)
from app.domain.trading_agent import (
    SHORT_AVERAGE as SHORT_AVERAGE_AGENT,
)
from app.domain.trend_features import (
    FEATURE_NAMES,
    HORIZON_SESSIONS,
    LONG_WINDOW,
    MIN_MARKET_ARTICLES,
    RSI_PERIOD,
    SHORT_WINDOW,
)
from app.ml.anomaly_detection import EXPECTED_SHARE, RETRAIN_STEP, TREES
from app.ml.trading_agent import (
    BATCH_SIZE as AGENT_BATCH,
)
from app.ml.trading_agent import (
    DQN_BUFFER as AGENT_BUFFER,
)
from app.ml.trading_agent import (
    DQN_WARM_UP_STEPS as AGENT_WARM_UP,
)
from app.ml.trading_agent import (
    HIDDEN_LAYERS,
)
from app.ml.trading_agent import (
    PPO_ROLLOUT_STEPS as AGENT_ROLLOUT,
)
from app.ml.trading_agent import (
    TRAINING_STEPS as AGENT_TRAINING_STEPS,
)
from app.ml.trend_evaluation import MIN_TRAIN_ROWS, REFIT_STEP
from app.ml.trend_models import (
    ARIMA_CODE,
    BATCH_SIZE,
    EPOCHS,
    HIDDEN_SIZE,
    LABELS,
    LEARNING_RATE,
    LSTM,
    NAIVE,
    SEQUENCE_LENGTH,
    XGB_DEPTH,
    XGB_LEARNING_RATE,
    XGB_SUBSAMPLE,
    XGB_TREES,
    XGBOOST,
    XGBOOST_SENTIMENT,
)
from app.services.trading_agent_service import (
    SESSIONS_READ as AGENT_SESSIONS_READ,
)
from app.services.trading_agent_service import (
    TEST_SESSIONS as AGENT_TEST_SESSIONS,
)
from app.services.trend_training_service import TRAINING_SESSIONS

NBSP = "\u00a0"
TIMES = "\u00d7"
MINUS = "\u2212"
# Sous une loi normale, |z| ≥ 3 arrive 0,27 % du temps : environ une séance sur 370
NORMAL_TAIL_SHARE = 0.0027
# L'intervalle laisse autant d'erreurs dessous que dessus : 10 % et 90 % pour un niveau de 80 %
LOWER_QUANTILE = (1 - INTERVAL_LEVEL) / 2
# « 2 couches de 32 neurones »
AGENT_LAYERS = f"{len(HIDDEN_LAYERS)} couches de {HIDDEN_LAYERS[0]} neurones"


def _decimal(value: float) -> str:
    """Un nombre écrit à la française : 0,05 et non 0.05."""
    return f"{value:g}".replace(".", ",")


def _thousands(value: int) -> str:
    """Un entier à la française : 40 000 et non 40000 (espace fine insécable)."""
    return f"{value:,}".replace(",", "\u202f")


def _percent(share: float) -> str:
    return f"{_decimal(round(share * 100, 2))}{NBSP}%"


class ThresholdUnit(StrEnum):
    SESSIONS = "SESSIONS"
    RATIO = "RATIO"
    SHARE = "SHARE"
    STANDARD_DEVIATIONS = "STANDARD_DEVIATIONS"
    TREES = "TREES"


@dataclass(frozen=True)
class GuideQuestion:
    question: str
    answer: str


@dataclass(frozen=True)
class GuideStep:
    title: str
    text: str


@dataclass(frozen=True)
class ModelGuide:
    code: str
    label: str
    family: str
    built: str
    trained: str
    used: str
    explained: str


@dataclass(frozen=True)
class Threshold:
    label: str
    value: float
    unit: ThresholdUnit


@dataclass(frozen=True)
class SignalGuide:
    code: str
    title: str
    glossary_code: str
    method: str
    meaning: str
    standard: str
    example: str
    thresholds: tuple[Threshold, ...]


QUESTIONS = (
    GuideQuestion(
        f"Quelle IA{NBSP}?",
        "Cinq modèles de prévision, appris sur l'historique de chaque instrument par ai-service, "
        "le service d'IA de Floorlight : une référence naïve, un modèle statistique (ARIMA), deux "
        "forêts d'arbres (XGBoost, sans et avec le ton des actualités) et un réseau de neurones "
        "(LSTM). Aucun service extérieur : tout est calculé ici.",
    ),
    GuideQuestion(
        f"Que prévoit-elle{NBSP}?",
        f"La variation du cours sur les {HORIZON_SESSIONS} prochaines séances, avec un intervalle "
        f"à {_percent(INTERVAL_LEVEL)} : la vraie variation devrait y tomber "
        f"{_percent(INTERVAL_LEVEL)} des fois. Une estimation, jamais un cours certain.",
    ),
    GuideQuestion(
        f"Comment choisit-elle son modèle{NBSP}?",
        "Chaque modèle prédit des séances qu'il n'a jamais vues (validation walk-forward). Celui "
        "des modèles appris qui se trompe le moins en moyenne est retenu. La référence naïve reste "
        "affichée : un modèle qui ne la bat pas est dit tel quel.",
    ),
    GuideQuestion(
        f"Comment les valeurs sont-elles calculées{NBSP}?",
        "Variation prévue : la prévision du modèle retenu. Prix attendu : la dernière clôture "
        "multipliée par e puissance cette prévision. Intervalle : les quantiles de ses erreurs "
        f"passées ({_percent(LOWER_QUANTILE)} et {_percent(1 - LOWER_QUANTILE)}). "
        "Explication : la part de chaque variable (SHAP), vérifiée par LIME.",
    ),
)

TREND_STEPS = (
    GuideStep(
        "Les cotations et les variables",
        f"{_thousands(TRAINING_SESSIONS)} séances de clôtures et de volumes (environ cinq ans). "
        "Chaque jour, "
        f"{len(FEATURE_NAMES)} variables calculées sur le seul passé : rendements sur 1, 5 et "
        f"{SHORT_WINDOW} séances, volatilité, RSI {RSI_PERIOD}, écarts aux moyennes de "
        f"{SHORT_WINDOW} et {LONG_WINDOW} séances, volume relatif.",
    ),
    GuideStep(
        "Cinq modèles",
        f"Chacun apprend à prévoir le rendement des {HORIZON_SESSIONS} séances suivantes : la "
        "référence naïve, ARIMA, XGBoost, XGBoost avec sentiment et LSTM.",
    ),
    GuideStep(
        "La validation walk-forward",
        f"{MIN_TRAIN_ROWS} séances pour apprendre, puis la prévision des {REFIT_STEP} suivantes, "
        f"puis un nouvel apprentissage, jusqu'au bout de l'historique. Une purge de "
        f"{HORIZON_SESSIONS} séances empêche de voir l'avenir.",
    ),
    GuideStep(
        "Le modèle retenu, et sa prévision",
        "La plus petite erreur moyenne des modèles appris. Il est réappris sur tout l'historique, "
        "enregistré dans MLflow avec sa version et sa graine, puis prévoit avec son intervalle et "
        "son explication.",
    ),
)

RETRAINED = (
    f"Réappris au début de chaque bloc de {REFIT_STEP} séances, sur les seules séances déjà "
    "connues, puis une dernière fois sur tout l'historique ; graine fixée."
)
USED_IF_BEST = "Retenu s'il a la plus petite erreur moyenne des modèles appris."
TREE_EXPLANATION = "SHAP exact sur les arbres (TreeExplainer), LIME en complément."

MODELS = (
    ModelGuide(
        NAIVE,
        LABELS[NAIVE],
        "Référence",
        f"La moyenne des rendements à {HORIZON_SESSIONS} séances des séances d'apprentissage, "
        "reprise comme prévision.",
        f"Recalculée au début de chaque bloc de {REFIT_STEP} séances.",
        "Jamais affichée comme prévision : c'est la mesure à battre.",
        "Sans variable, elle n'a rien à expliquer.",
    ),
    ModelGuide(
        ARIMA_CODE,
        LABELS[ARIMA_CODE],
        "Statistique",
        "statsmodels sur les rendements quotidiens : une moyenne μ et une persistance φ. "
        f"Prévision = {HORIZON_SESSIONS} {TIMES} μ + (dernier rendement {MINUS} μ) "
        f"{TIMES} (φ + φ² + … + φ^{HORIZON_SESSIONS}).",
        f"Coefficients estimés au maximum de vraisemblance, à nouveau toutes les {REFIT_STEP} "
        "séances.",
        USED_IF_BEST,
        "Forme fermée, exacte : le dernier rendement porte toute la variation ; LIME en "
        "complément.",
    ),
    ModelGuide(
        XGBOOST,
        LABELS[XGBOOST],
        "Arbres de décision",
        f"{XGB_TREES} arbres de profondeur {XGB_DEPTH}, construits l'un après l'autre (pas "
        f"d'apprentissage {_decimal(XGB_LEARNING_RATE)}), chacun sur {_percent(XGB_SUBSAMPLE)} des "
        f"séances, à partir des {len(FEATURE_NAMES)} variables du jour.",
        RETRAINED,
        USED_IF_BEST,
        TREE_EXPLANATION,
    ),
    ModelGuide(
        XGBOOST_SENTIMENT,
        LABELS[XGBOOST_SENTIMENT],
        "Arbres de décision et actualités",
        f"Le même XGBoost, avec 2 variables de plus : le ton des titres de l'actif et du marché "
        f"sur les {ROLLING_DAYS} jours d'avant (au moins {MIN_MARKET_ARTICLES} titres pour le "
        "marché ; le jour même est exclu).",
        RETRAINED,
        f"{USED_IF_BEST} Comparé au XGBoost sans sentiment sur les séances qui ont des titres.",
        TREE_EXPLANATION,
    ),
    ModelGuide(
        LSTM,
        LABELS[LSTM],
        "Réseau de neurones",
        f"PyTorch : une couche LSTM de {HIDDEN_SIZE} unités et une sortie linéaire ; il lit "
        f"{SEQUENCE_LENGTH} séances de variables, normalisées sur l'apprentissage.",
        f"{EPOCHS} passages sur les données (époques), par lots de {BATCH_SIZE}, optimiseur "
        f"Adam (pas {_decimal(LEARNING_RATE)}), erreur quadratique. {RETRAINED}",
        USED_IF_BEST,
        "SHAP générique (KernelExplainer) sur le dernier jour, LIME en complément.",
    ),
)

SIGNALS = (
    SignalGuide(
        code="REGIME",
        title="Régime de marché",
        glossary_code="market-regime",
        method=(
            f"Deux questions chaque jour. Tendance : la clôture est-elle au-dessus de sa moyenne "
            f"des {TREND_WINDOW} séances{NBSP}? Agitation : la volatilité des {VOLATILITY_WINDOW} "
            f"dernières séances dépasse-t-elle {_decimal(AGITATED_RATIO)} fois sa médiane des "
            f"{VOLATILITY_MEMORY} dernières{NBSP}? Quatre réponses : hausse calme, hausse agitée, "
            "baisse calme, baisse agitée."
        ),
        meaning=(
            "Où en est l'actif, en deux mots : le sens de sa tendance, et s'il bouge plus que "
            "d'habitude. Le régime ne prévoit rien : il décrit les séances passées."
        ),
        standard=(
            "Moyenne mobile et volatilité réalisée, deux mesures classiques (Hull, Options, "
            "Futures and Other Derivatives). Aucun texte ne fixe ces seuils : ce sont des repères "
            "de lecture de Floorlight (F-AI-06), écrits pour être refaits à la main."
        ),
        example=(
            "Clôture 105, moyenne des 50 séances 100 : tendance en hausse. Volatilité 1,5 % pour "
            "une médiane de 1 % : 1,5 fois, au-delà de 1,25 : hausse agitée."
        ),
        thresholds=(
            Threshold("Moyenne de la tendance", TREND_WINDOW, ThresholdUnit.SESSIONS),
            Threshold("Volatilité mesurée sur", VOLATILITY_WINDOW, ThresholdUnit.SESSIONS),
            Threshold("Normale de la volatilité", VOLATILITY_MEMORY, ThresholdUnit.SESSIONS),
            Threshold("Agitée au-delà de", AGITATED_RATIO, ThresholdUnit.RATIO),
        ),
    ),
    SignalGuide(
        code="Z_SCORE",
        title="Z-score",
        glossary_code="z-score",
        method=(
            f"z = (rendement du jour {MINUS} moyenne des {ZSCORE_WINDOW} rendements précédents) "
            "÷ leur "
            f"écart type. Le jour testé n'entre pas dans sa fenêtre. Séance signalée quand z "
            f"dépasse {_decimal(ZSCORE_THRESHOLD)} ou descend sous "
            f"{MINUS}{_decimal(ZSCORE_THRESHOLD)}."
        ),
        meaning=(
            "Le score centré réduit de la statistique : la distance d'une valeur à sa moyenne, "
            "comptée en écarts types. Si les rendements suivaient une loi normale, un écart de "
            f"{_decimal(ZSCORE_THRESHOLD)} écarts types n'arriverait que "
            f"{_percent(NORMAL_TAIL_SHARE)} du temps, environ une séance sur 370. Les marchés ont "
            "des queues épaisses : il signale plus souvent, et c'est voulu."
        ),
        standard=(
            "Règle des trois sigmas, référence simple de la détection des valeurs extrêmes "
            "(F-AI-07) ; comparée à l'Isolation Forest sur les mêmes séances."
        ),
        example=(
            "Rendement du jour +5 %, moyenne des 60 précédents 0 %, écart type 1 % : z = 5, la "
            "séance est signalée."
        ),
        thresholds=(
            Threshold("Rendements de référence", ZSCORE_WINDOW, ThresholdUnit.SESSIONS),
            Threshold("Signalée au-delà de", ZSCORE_THRESHOLD, ThresholdUnit.STANDARD_DEVIATIONS),
        ),
    ),
    SignalGuide(
        code="ISOLATION_FOREST",
        title="Isolation Forest",
        glossary_code="isolation-forest",
        method=(
            f"{TREES} arbres coupent les séances au hasard selon leurs {len(FEATURE_NAMES)} "
            "variables. Une séance isolée en peu de coupes est anormale. La forêt apprend sur les "
            f"séances passées ({MIN_TRAIN_ROWS} au moins) et réapprend toutes les {RETRAIN_STEP} "
            "séances."
        ),
        meaning=(
            "Elle voit ce que le z-score ne voit pas : une séance banale par son rendement mais "
            "inhabituelle par son volume, sa volatilité ou son RSI. SHAP dit quelle variable l'a "
            "isolée."
        ),
        standard=(
            "Liu, Ting et Zhou, Isolation Forest, ICDM 2008 (F-AI-08), avec scikit-learn ; part "
            f"des séances jugées anormales fixée à {_percent(EXPECTED_SHARE)}."
        ),
        example=(
            "Sur 400 séances, la forêt en isole environ 4. Une séance au volume triple de "
            "l'habitude, même sans grand mouvement, peut en faire partie."
        ),
        thresholds=(
            Threshold("Arbres", TREES, ThresholdUnit.TREES),
            Threshold("Séances jugées anormales", EXPECTED_SHARE, ThresholdUnit.SHARE),
            Threshold("Nouvel apprentissage toutes les", RETRAIN_STEP, ThresholdUnit.SESSIONS),
        ),
    ),
)


# --- L'agent de trading (EXT-78) : quelle IA, ce qu'on en fait, où elle tourne, comment elle
# apprend et sur quelles données ; chaque réglage est lu dans le code de l'agent.


@dataclass(frozen=True)
class AgentAlgorithmGuide:
    code: str
    family: str
    learns: str
    settings: str


AGENT_QUESTIONS = (
    GuideQuestion(
        f"Quelle IA{NBSP}?",
        "Un agent d'apprentissage par renforcement : il apprend seul, par essais et erreurs, "
        "quand acheter, vendre ou conserver un instrument, en cherchant la meilleure "
        "récompense. Deux méthodes au choix : PPO et DQN (Stable-Baselines3).",
    ),
    GuideQuestion(
        f"Qu'en fait-on, et pourquoi{NBSP}?",
        "On le compare à deux références simples sur une année qu'il n'a jamais vue : "
        "l'achat-conservation et le croisement de moyennes "
        f"{SHORT_AVERAGE_AGENT} et {LONG_AVERAGE_AGENT} séances. Il montre ce qu'une IA "
        "apprend vraiment, et quand elle ne bat pas une règle simple.",
    ),
    GuideQuestion(
        f"Où tourne-t-elle{NBSP}?",
        "Dans ai-service, le service d'IA de Floorlight : l'entraînement est un calcul long, "
        "pris par son processus de calcul (ai-jobs) ; chaque version est enregistrée dans "
        "MLflow avec sa graine. Aucun service extérieur.",
    ),
    GuideQuestion(
        f"Comment fonctionne-t-elle{NBSP}?",
        "Chaque soir, elle observe les variables du jour et sa position, choisit une action, "
        "puis touche une récompense : le rendement du lendemain, moins toute baisse record "
        "nouvellement atteinte. Ses ordres passent par le même modèle d'exécution que les vôtres.",
    ),
    GuideQuestion(
        f"Sur quelles données apprend-elle{NBSP}?",
        f"{_thousands(AGENT_SESSIONS_READ)} séances de l'instrument : les plus anciennes pour "
        f"apprendre, les {AGENT_TEST_SESSIONS} dernières jamais vues, pour la tester. Variables : "
        f"rendements, volatilité, RSI, écarts aux moyennes, volume relatif et sentiment des "
        "actualités, centrés sur les seules séances d'apprentissage.",
    ),
)

AGENT_STEPS = (
    GuideStep("Observer", "Les variables du jour et la position : investi ou non."),
    GuideStep("Décider", "Conserver, acheter ou vendre, tout le capital ou rien."),
    GuideStep(
        "Exécuter", "À la clôture, par le modèle d'exécution : fourchette, glissement, frais."
    ),
    GuideStep(
        "Être récompensé",
        "ln(valeur du lendemain ÷ valeur du jour), moins la baisse record nouvellement atteinte.",
    ),
    GuideStep(
        "Apprendre",
        f"{_thousands(AGENT_TRAINING_STEPS)} pas sur les séances d'apprentissage, puis un test "
        "sur une année jamais vue.",
    ),
)

AGENT_ALGORITHMS = (
    AgentAlgorithmGuide(
        "PPO",
        "Optimisation de politique (Proximal Policy Optimization)",
        "Une politique : la probabilité de chaque action selon ce qu'il observe, améliorée par "
        "petits pas prudents.",
        f"Réseau de {AGENT_LAYERS}, {_thousands(AGENT_TRAINING_STEPS)} pas, mises à jour toutes "
        f"les {AGENT_ROLLOUT} décisions, lots de {AGENT_BATCH}.",
    ),
    AgentAlgorithmGuide(
        "DQN",
        "Valeur d'action (Deep Q-Network)",
        "La valeur attendue de chaque action : il choisit celle qui vaut le plus, en "
        "explorant au début.",
        f"Réseau de {AGENT_LAYERS}, {_thousands(AGENT_TRAINING_STEPS)} pas, mémoire de "
        f"{_thousands(AGENT_BUFFER)} décisions, {AGENT_WARM_UP} pas d'exploration avant "
        f"d'apprendre, lots de {AGENT_BATCH}.",
    ),
)
