"""Apprentissage automatique d'ai-service : modèles, évaluation, explications (ADR-028).

Un seul fil OpenMP, et XGBoost chargé avant torch. Sous macOS, les deux se lient à une
bibliothèque OpenMP du même nom : chargée la première, celle de torch fait planter XGBoost (erreur
de segmentation), et à plusieurs fils, torch s'y bloque après un entraînement XGBoost (constaté le
03/11/2026). Sous Linux (images Docker, CI), les deux utilisent la même bibliothèque. Un seul fil
suffit à ces petits modèles et garde les calculs reproductibles (ADR-028 D7).
"""

import os

os.environ.setdefault("OMP_NUM_THREADS", "1")
# MLflow lit ces réglages à son import : le journal du service n'a que faire d'une barre de
# progression ni d'un conseil d'outil
os.environ.setdefault("MLFLOW_ENABLE_ARTIFACTS_PROGRESS_BAR", "false")
os.environ.setdefault("MLFLOW_DISABLE_AGENT_HINT", "1")

# isort: off
# Ordre voulu, pas alphabétique : XGBoost d'abord, voir ci-dessus
import xgboost  # noqa: F401
import torch

# isort: on

torch.set_num_threads(1)
