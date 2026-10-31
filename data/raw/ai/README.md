# Jeux de données de l'IA des marchés (Phase 7)

Téléchargés par `task data:ml` (paquet [`libs/datasets`](../../../libs/datasets/README.md)), préparés en tables Parquet dans `data/processed/ai/`. **Jamais versionnés** : chaque poste les télécharge lui-même. Décisions, jeux écartés et raisons : [ADR-020](../../../docs/decisions/ADR-020-jeux-de-donnees-de-l-ia.md).

| Jeu | Dossier | Licence | Lignes préparées (31/10/2026) |
|---|---|---|---|
| Taux du Trésor américain à maturité constante (Réserve fédérale, H.15), 1962 → 2026 | [`markets/fed-h15`](markets/fed-h15/README.md) | domaine public | 147 509 |
| Taux de change de référence de la BCE, 1999 → 2026 | [`markets/ecb-exr`](markets/ecb-exr/README.md) | réutilisation libre, source citée | 263 570 |
| Financial PhraseBank v1.0 | [`sentiment/financial-phrasebank`](sentiment/financial-phrasebank/README.md) | CC BY-NC-SA 3.0 | 4 836 |

## Écartés ou non disponibles

| Demandé | Raison |
|---|---|
| FRED | Conditions d'utilisation : ni entraînement de modèles, ni stockage. Remplacé par les publications d'origine (H.15, BCE). |
| Historique long des actions et matières premières du catalogue | Aucune source gratuite sous licence ouverte. Yahoo Finance interdit la collecte automatisée sans accord ; le CME interdit l'usage de ses données de contrats à terme pour l'apprentissage automatique. L'historique local de la plateforme (depuis 2007, [`market-history`](../market-history/README.md)) n'est pas étendu ; son usage pour entraîner des modèles est à décider avant la Phase 7. |
| Prix au comptant de l'EIA, Pink Sheet de la Banque mondiale | Licence floue (données de tiers, licence non confirmée à la source). |
| FiQA | Liens d'origine morts, aucune licence publiée. |
| Twitter Financial News Sentiment | Texte des tweets soumis aux conditions de X. |
| Sentiment en français | Aucun jeu sous licence ouverte. Proposition pour la Phase 7 : traduire Financial PhraseBank (adaptation permise, même licence). |

## Méthode (CLAUDE.md §10)

- Référence simple d'abord (naïf, buy & hold, régression linéaire), comparée dans MLflow.
- Validation walk-forward, jamais de mélange aléatoire ; tests contre la fuite d'information.
- Les contrôles de qualité refusent toute date postérieure au jour de la préparation.
