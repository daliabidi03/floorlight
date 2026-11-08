# ADR-041 — Série de travaux du 07/11/2026 : décisions de tête

- **Statut :** accepté le 07/11/2026 (réponses de l'utilisateur aux questions ouvertes de la Phase 12).
- **Exigences :** EXT-05, EXT-17, EXT-18, IA-SNT-01, NFR-07.
- **Documents liés :** [ADR-017](ADR-017-clients-de-demonstration.md) D6, [ADR-037](ADR-037-stress-testing-bancaire.md) D4, [ADR-040](ADR-040-fonctionnalites-originales.md) D9.

## D1 — Les données de test : retirer ce qui peut l'être, désactiver le reste

> **Complété le 08/11/2026 (ADR-044 D6) :** les comptes gardés pour leurs lignes en ajout seul sont désormais anonymisés comme une suppression, et sortent des listes.

**Contexte.** L'utilisateur demande de supprimer les données de test de la base locale et de garder tout ce que crée `task seed`. Les parcours réels ont laissé 1 215 comptes « Parcours … », dont 828 possèdent des exécutions, des mouvements de liquidités ou des mesures de risque. Ces trois tables sont en ajout seul, et des déclencheurs refusent toute suppression.

**Option écartée :** désactiver les déclencheurs le temps du nettoyage. L'utilisateur a écarté cette porte le 31/10/2026 (ADR-017 D6), et sa nouvelle demande ne la rouvre pas.

**Choix.** `infra/scripts/clean_test_data.sql`, lancé par `task db:clean-test` après une sauvegarde :

| Élément | Traitement |
|---|---|
| Compte de parcours sans ligne en ajout seul (387) | supprimé |
| Compte de parcours avec une ligne en ajout seul (828) | désactivé, sessions fermées, ordres en attente et protections annulés, stratégies arrêtées ; ses lignes restent |
| Analyses, tarifs, produits, études, concours, leçons et scénarios de test | supprimés |
| Comptes de `task seed` | ne gardent que ce que `seed_story.py` crée |
| Clients de démonstration (ADR-017), journal d'audit | jamais touchés |

**Limite.** Ce script écrit en SQL, hors de l'application : il ne s'inscrit pas au journal d'audit, dont la chaîne exige la clé de `core-api`. Il est réservé au développement (`APP_ENV=development`).

**Preuve du 07/11/2026 :** journal d'audit, exécutions, mouvements et mesures inchangés au nombre près (23 764, 5 619, 11 984, 1 263) ; 208 comptes actifs ; deuxième passage sans effet ; `task seed` retrouve toute son histoire.

## D2 — Filtre islamique : les seuils de la norme 21, stricts

Dette portant intérêt / capitalisation < 30 %, liquidités et placements à intérêt / capitalisation < 30 %, revenus non conformes < 5 %. Paramétrables, audités, affichés « hypothèse à valider par l'encadrant ».

- **Strict :** l'ancien filtre acceptait un chiffre égal au seuil. La consigne dit « moins de » : atteindre un seuil, c'est le dépasser.
- **Revenus non conformes :** la donnée n'est pas dans les rapports importés. La règle est écrite et testée, le seuil se règle, et le verdict dit « revenus non conformes non mesurés ». Aucune valeur n'est estimée (règle d'or 19).
- **Placements à intérêt :** les rapports importés donnent la trésorerie et ses équivalents, sans isoler les placements. L'écran le dit.

## D3 — Hypothèses du stress testing : gardées, sourcées, affichées

Les huit valeurs de `StressParameters` restent. `GET /api/v1/risk-lab/stress-assumptions` les lit dans le code : la liste affichée ne peut pas s'écarter du calcul. Chaque source dit d'où vient le mécanisme (IFSB-23, IFSB GN-4, IFSB-12) et que la valeur est un choix de l'équipe, non publié par la BCT. L'ADR-037 disait ces hypothèses « citées à l'écran » : elles ne l'étaient pas, c'est corrigé.

## D4 — Un article, une page

Un index unique sur le lien sans son schéma interdit le doublon HTTP / HTTPS dans `market.news_articles`, et un index unique sur `link` interdit deux analyses d'une même page dans `ai.article_sentiments`.

**Écart à la question posée :** le journal annonçait 50 titres de la Banque du Japon en double côté IA. Il y en avait 121 en trop sur 88 pages, dont 71 hors Banque du Japon (Banque d'Angleterre, Yahoo, BBC, Banque du Canada, FT), par la même cause : un article repris sous un nouvel identifiant. L'index exige de tous les retirer. Le plus récent reste, et son jumeau lui lègue son explication.
