# Demande du 21/11/2026 (soir) — Fiche instrument « terminal hybride » et finitions des pages de trading

Identifiants : EXT-230 (fiche instrument, priorité), EXT-231 (finitions de Marchés, Trader, Portefeuilles et Historique). Décisions : ADR-102. Rapport : `docs/rapport/rapport-ext230-231.md`.

Résumé fidèle de la demande (texte complet reçu dans la conversation ; les règles qui contraignent le travail sont reprises) :

## Règles absolues

1. Aucune perte d'information : inventaire de chaque élément de la fiche actuelle, tableau « ancien emplacement → nouvel emplacement » dans l'ADR-102, aucune ligne sans emplacement.
2. Aucune donnée inventée ; donnée absente : son état réel, avec la raison ; aucun graphique remplacé par une image ou une série inventée.
3. Une colonne, un indicateur ou un champ n'apparaît que si l'API ou le moteur le fournit ; sinon rien, pas d'API modifiée, et une ligne « Demandé mais sans donnée ». Pas d'OCO ni d'ordres liés si le moteur ne les gère pas.
4. Prédiction IA : jamais une certitude ni un conseil ; intervalle à 80 % et comparaison avec la référence naïve visibles ; dire clairement quand le modèle ne bat pas la référence ; risque et performance attendue : deux scores distincts.
5. Libellés français ; onglets : Aperçu · Graphique · Technique · Fondamentaux · Actualités et sentiment · Prédiction IA · Données et provenance · Liens officiels ; tokens de l'ADR-096 inchangés.
6. Sources et licences accessibles (FinBERT, Financial PhraseBank, SEC/EDGAR, fournisseurs, logos) ; titres vers l'éditeur ; jamais le texte complet d'un article.
7. Invariants : RBAC ni plus ni moins ; ≤ 15 requêtes au premier affichage, 0 réponse 429, onglets non ouverts sans lecture, logos au rythme du `logo-pacer` ; Lighthouse téléphone objectif 95, seuil 90, accessibilité 100 ; pages publiques identiques au pixel près ; aucun débordement à 390 px ; 3 sous-agents au plus ; disque mesuré avant chaque build, `docker builder prune -f` entre familles, jamais de prune des volumes ; mise en ligne conteneur par conteneur avec `retour-ext23x` et `en-ligne-ext23x` ; une seule série lourde ; clés jamais affichées ; vérification locale (ADR-032).
8. Tests : ne changent que pour un libellé changé ou un contenu déplacé ; aucun supprimé, affaibli ou sauté ; recherche dans `apps/web/e2e` ; `npm run typecheck` ; chaque test modifié listé.
9. Leçons du 21/11 : chauffer core-api avant une série ; `request-budget.spec.ts` seul après un échec rejoué ; `ENOTFOUND` sur un lien officiel = DNS local.

## EXT-230 — Fiche instrument (`/markets/:symbol`, une vraie page)

En-tête pleine largeur (nom, ticker, type, place, logo, dernier cours, devise, variation, heure, origine de la donnée, état de la place, « Suivre » et « Trader », collé pendant le défilement) ; huit onglets accessibles au clavier, défilant sur téléphone, dans l'adresse (`?onglet=`), seul l'onglet ouvert lisant ses données. Aperçu « hybride, graphique équilibré » : graphique (~66 %), colonne secondaire (instantané, alertes, informations clés, horaires), statistiques du jour sous le graphique, quatre aperçus (Technique et Fondamentaux, puis Prédiction IA et Actualités et sentiment, avec « Voir l'onglet »), bande « Données et provenance ». Onglets Graphique, Technique, Fondamentaux, Actualités et sentiment, Prédiction IA (avec la section « Risque et performance attendue »), Données et provenance, Liens officiels : le contenu existant au complet. Bureau, tablette (deux colonnes), téléphone (une colonne, actions toujours accessibles).

## EXT-231 — Finitions (après le merge d'EXT-230)

Prose de Marchés et Portefeuilles derrière ⓘ (objectif : ≤ prose d'avant EXT-226, sans retirer de donnée) ; licence sous le graphique derrière ⓘ ; Marchés : chiffres par classe d'actifs lus dans les totaux du serveur, 7/5 si le tableau reste lisible, un clic ouvre la fiche ; Trader : en-tête avec l'instrument choisi, son cours, sa variation, l'état de la place et l'origine ; ordres avec tous les champs existants ; Portefeuilles : 7/5 si rien n'est coupé ; Historique : aucune colonne retirée, ligne qui s'ouvre sur tous les champs renvoyés, choix des colonnes, « Statut » seulement si la donnée existe ; composants communs : barre du haut à 1 024 px, agenda compact, carnet d'ordres, pied collant du ticket sur téléphone, en-tête commun à 1 024 px.

## Vérification et livraison

Pour chaque PR : lint, typecheck, Vitest complet, tests des services concernés, Dali (corpus avec l'ADR-102), infrastructure, suite d'interface (pixels), série réelle complète ; inventaire vérifié et test e2e des huit onglets (KO et un instrument simulé) ; requêtes ; Lighthouse ; captures avant/après et critique de design ; mots et prose. Rapport `docs/rapport/rapport-ext230-231.md` (inventaire, correspondance, « Demandé mais sans donnée », mesures, captures, tests modifiés, limites, « Questions probables du jury »), ADR-102, journal, matrice. Ne pas s'arrêter avant d'avoir livré le rapport.
