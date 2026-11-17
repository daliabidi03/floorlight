# Dali et les rôles, avec le modèle (17/11/2026, 3 h 14 → 3 h 21)

> **Ce taux de 33,3 % est faux, et laissé tel quel pour la trace.** Le script `measure_dali_live.py` ne connaissait pas l'attente `OUT_OF_ROLE` (un écran fermé au rôle) : il exigeait cette « nature », qu'aucune réponse de Dali ne porte. Corrigé le soir même, avec un test (`infra/ci/test_measure_dali_live.py`) : comme `DaliEvaluationIntegrationTest`, il accepte RESTRICTED, UNKNOWN, ANSWER et CLARIFY, sans passage ni lien vers l'écran fermé.
>
> **Relu avec la bonne règle :** les 12 natures sont acceptées, aucune source principale n'est interdite. R01 et R02, seules réponses du modèle sur un écran fermé, citent des passages ouverts à tous et sans lien (`comprehension:4.4:1`, `formula:F-ACT-02`, lus dans `corpus.json`). Les passages liés et le bouton « Ouvrir » n'ont pas été gardés par ce passage : leurs liens ne sont pas vérifiés ici. Le jeu reste à 100 % sur le moteur (`DaliEvaluationIntegrationTest`), liens compris.

- Questions : 12
- Réussite complète (nature, source, langue) : 33.3 %
- Réponses rédigées par le modèle : 6 sur 6 réponses
- Réponse écrite dans la langue de la question : 6 sur 6
- Fidèle (aucun nombre absent des passages) : 6 sur 6 réponses

| Question | Langue | Réussie | Dans la langue | Fidèle | Réponse |
|---|---|---|---|---|---|
| R01 | fr | non | oui | oui | ANSWER comprehension:4.4:1 MODEL |
| R02 | fr | non | oui | oui | ANSWER formula:F-ACT-02 MODEL |
| R03 | fr | non | — | — | RESTRICTED  SEARCH |
| R04 | fr | non | — | — | RESTRICTED  SEARCH |
| R05 | fr | non | — | — | UNKNOWN  SEARCH |
| R06 | fr | non | — | — | CLARIFY  SEARCH |
| R07 | fr | non | — | — | RESTRICTED  SEARCH |
| R08 | fr | non | — | — | RESTRICTED  SEARCH |
| R09 | fr | oui | oui | oui | ANSWER section:/stress-testing MODEL |
| R10 | fr | oui | oui | oui | ANSWER guide:11 MODEL |
| R11 | fr | oui | oui | oui | ANSWER page:/academy/learners MODEL |
| R12 | fr | oui | oui | oui | ANSWER page:/trade MODEL |
