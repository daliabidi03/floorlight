"""Le guide de la page « Modèles d'IA » (EXT-80) : pourquoi elle existe, quand s'en servir, à quoi
elle sert, et sur quels critères chaque famille de modèles est choisie.

Écrit une fois, ici ; les réglages cités sont lus dans le code qui les applique.
"""

from dataclasses import dataclass

from app.domain.asset_scores import HORIZON_SESSIONS as SCORE_HORIZON
from app.domain.trading_agent import LONG_AVERAGE, SHORT_AVERAGE
from app.ml.asset_score_models import MIN_TRAIN_DAYS, PURGE_DAYS, REFIT_DAYS
from app.ml.sentiment_models import ENGLISH_SAMPLE, FINBERT_MODEL, FOLDS
from app.ml.trend_evaluation import MIN_TRAIN_ROWS, REFIT_STEP
from app.ml.trend_models import LABELS, NAIVE
from app.services.ai_guide import NBSP, GuideQuestion, thousands
from app.services.trading_agent_service import TEST_SESSIONS as AGENT_TEST_SESSIONS
from app.services.trend_training_service import TRAINING_SESSIONS

LEARNED_TREND_MODELS = ", ".join(label for code, label in LABELS.items() if code != NAIVE)

FIRST_VERSION_RULE = (
    "La première version d'un instrument devient active ; les suivantes attendent l'administrateur."
)


@dataclass(frozen=True)
class ModelFamilyGuide:
    code: str
    title: str
    candidates: str
    validation: str
    criterion: str
    reference: str
    activation: str


QUESTIONS = (
    GuideQuestion(
        f"Pourquoi cette page existe-t-elle{NBSP}?",
        "Une IA qui prédit doit être entraînée, mesurée et choisie par une personne qui en "
        "répond. C'est ici que l'administrateur le fait ; chaque entraînement et chaque "
        "activation sont écrits au journal d'audit.",
    ),
    GuideQuestion(
        f"Quand s'en sert-on{NBSP}?",
        "Pour un nouvel instrument : sans version entraînée, il n'a pas de prédiction de "
        "tendance. Après de nouvelles séances, pour entraîner une version plus récente. Et pour "
        "vérifier qu'un modèle bat encore sa référence.",
    ),
    GuideQuestion(
        f"À quoi sert-elle{NBSP}?",
        "Lancer un entraînement (un calcul long, pris par le processus ai-jobs), lire les "
        "mesures de chaque modèle face à sa référence, activer la version qui prédit, et suivre "
        "les autres IA : note des actifs, sentiment, agent, modèles du stress test.",
    ),
    GuideQuestion(
        f"Comment les modèles sont-ils choisis{NBSP}?",
        "Sur des séances qu'ils n'ont jamais vues, jamais sur celles qui les ont appris. Chacun "
        "doit battre une référence simple ; le retenu est celui à la plus petite erreur. La "
        "graine, les réglages et les mesures de chaque entraînement vont dans MLflow.",
    ),
)

FAMILIES = (
    ModelFamilyGuide(
        "TREND",
        "Prédiction de tendance",
        f"{LEARNED_TREND_MODELS}.",
        f"Walk-forward sur {thousands(TRAINING_SESSIONS)} séances : {MIN_TRAIN_ROWS} pour "
        f"apprendre, puis un réentraînement toutes les {REFIT_STEP}.",
        "La plus petite erreur absolue moyenne hors échantillon ; la justesse du sens et la "
        "couverture de l'intervalle sont montrées à côté.",
        f"{LABELS[NAIVE]}.",
        FIRST_VERSION_RULE,
    ),
    ModelFamilyGuide(
        "ASSET_SCORE",
        "Note des actifs",
        f"Deux XGBoost communs au panier : la volatilité et le rendement des {SCORE_HORIZON} "
        "séances suivantes.",
        f"Walk-forward sur tout le panier : {MIN_TRAIN_DAYS} séances pour apprendre, un "
        f"réentraînement toutes les {REFIT_DAYS}, {PURGE_DAYS} séances écartées entre "
        "apprentissage et test.",
        "L'erreur absolue moyenne hors échantillon de chaque cible, plus petite que celle de "
        "sa référence.",
        "Volatilité : celle d'aujourd'hui dure. Rendement : zéro.",
        FIRST_VERSION_RULE,
    ),
    ModelFamilyGuide(
        "SENTIMENT",
        "Sentiment des actualités",
        f"FinBERT ({FINBERT_MODEL}, révision figée) pour l'anglais ; TF-IDF et régression "
        "logistique pour le français.",
        f"Français : {FOLDS} plis stratifiés sur Financial PhraseBank traduit. Anglais : "
        f"{ENGLISH_SAMPLE} phrases tirées du jeu.",
        "L'exactitude et le F1 macro de chaque langue, notés dans MLflow.",
        "La classe majoritaire : répondre toujours la même humeur.",
        "Rien à activer : les modèles sont fixés ; l'analyse des titres se relance ici.",
    ),
    ModelFamilyGuide(
        "AGENT",
        "Agent de trading",
        "PPO et DQN (Stable-Baselines3).",
        f"Les {AGENT_TEST_SESSIONS} dernières séances, jamais vues pendant l'apprentissage.",
        "Le rendement, le Sharpe et la plus forte baisse sur l'année de test.",
        f"L'achat-conservation et le croisement des moyennes {SHORT_AVERAGE} et "
        f"{LONG_AVERAGE} séances.",
        "Rien à activer : chaque entraînement est une expérience, gardée dans Mes analyses.",
    ),
)
