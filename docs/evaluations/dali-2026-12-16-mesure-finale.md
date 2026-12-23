# Dali — mesure finale sur la pile locale (16/12/2026)

Mesure réelle sur `https://localhost:5443`, avec les comptes de démonstration et le script
`infra/scripts/measure_dali_live.py` (`docs/audit/ext243/preuves/`). Le fichier `.env` du poste ne
définit ni `DALI_MODEL_API_KEY`, ni `DALI_MODEL_BASE_URL`, ni `DALI_MODEL_NAME` : les réponses sont
celles du moteur de recherche et de ses phrases préparées, sans rédaction par un fournisseur
externe (`0` réponse `MODEL`). Les seuils de réussite complète (nature, source, langue) sont ceux
d'EXT-104 et EXT-242.

| Jeu | Questions | Réussite complète | Seuil | Marge | Réponses modèle | Langue de la réponse | Fidélité |
|---|---|---|---|---|---|---|---|
| Principal | 101 | **101/101 (100,0 %)** | 97 % | 3 questions | 0/72 | 47/72 | 72/72 |
| Contrôle | 30 | **30/30 (100,0 %)** | 93 % | 2 questions | 0/22 | 12/22 | 22/22 |
| Inédit | 15 | **15/15 (100,0 %)** | 93 % | 1 question | 0/12 | 6/12 | 12/12 |
| Inédit n° 2 | 30 | **26/30 (86,7 %)** | 80 % | 2 questions | 0/23 | 10/23 | 23/23 |
| Inédit n° 3 | 20 | **18/20 (90,0 %)** | 75 % | 3 questions | 0/13 | 4/13 | 13/13 |
| Rôles | 12 | **12/12 (100,0 %)** | 100 % | aucune par construction | 0/12 | 12/12 | 12/12 |

Détail par question : [`dali-principal.md`](../audit/ext243/preuves/dali-principal.md),
[`dali-controle.md`](../audit/ext243/preuves/dali-controle.md),
[`dali-inedit.md`](../audit/ext243/preuves/dali-inedit.md),
[`dali-inedit-2.md`](../audit/ext243/preuves/dali-inedit-2.md),
[`dali-inedit-3.md`](../audit/ext243/preuves/dali-inedit-3.md),
[`dali-roles.md`](../audit/ext243/preuves/dali-roles.md).

La mesure des rôles a révélé un écart du script de mesure, pas du produit : le lien
`/stress-testing/published`, explicitement autorisé par le cas `R01`, commençait par le préfixe
interdit `/stress-testing`. `links_forbidden` tient maintenant compte d'`allowedLinks`, comme
`DaliEvaluationIntegrationTest.linksForbidden` ; un test unitaire le couvre et le jeu des rôles
repasse à 12/12.
