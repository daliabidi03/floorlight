# Demande du 21/11/2026 — Refonte des pages Marchés, Trader, Portefeuilles et Historique

Identifiants : EXT-226 (Marchés), EXT-227 (Trader), EXT-228 (Portefeuilles), EXT-229 (Historique). Décisions : ADR-101. Référence visuelle : la maquette institutionnelle de la demande EXT-212 (non versionnée : autre nom de marque, chiffres d'exemple) et la page `/stress-testing` en ligne.

Résumé fidèle de la demande (le texte complet a été reçu dans la conversation ; les règles sont reprises mot pour mot quand elles contraignent le travail) :

## 0. Règles absolues

1. Les listes décrivent un souhait. Une colonne, un filtre, un KPI ou un bloc n'est affiché que si la donnée existe déjà dans l'API ou le moteur ; sinon, pas de bloc, pas de valeur inventée, pas de changement d'API, et une ligne dans la section « Demandé mais sans donnée » du rapport. Types d'ordres, validités et classes d'actifs : ceux du moteur.
2. Libellés en français, cohérents avec `navigation.ts` (« Terminal de trading », jamais « Trading Terminal ») ; les noms anglais du prompt sont des noms de zones.
3. Tokens réels du design system (ADR-096), aucun changé.
4. Logos : seulement ceux qui existent (`SymbolLogo`), chargés paresseusement et mis en cache, sans dépasser le budget de requêtes ni provoquer de 429 (quota par IP de `/market/public/logos`, problème connu sur `/markets`).
5. Images d'archive (vignettes, bandeau, EXT-64, EXT-108) retirées de ces quatre pages : exception à EXT-108 notée dans l'ADR-101.
6. Bandeau réglementaire et mention « Exécution simulée » toujours visibles ; opérations virtuelles.
7. Liste de suivi vide : état vide honnête avec « Suivre un instrument », jamais d'instruments choisis arbitrairement.
8. Invariants : RBAC ni plus ni moins ; ≤ 15 requêtes au premier affichage, 0 réponse 429 ; Lighthouse mobile ≥ 90, accessibilité 100 ; accueil et pages publiques identiques au pixel près ; aucun débordement à 390 px ; 3 sous-agents au plus ; disque mesuré (`df -k /` et disque de Docker) avant chaque build, `docker builder prune -f` entre familles ; jamais de prune des volumes ni `docker system prune` ; mise en ligne conteneur par conteneur avec `retour-ext22x` et `en-ligne-ext22x` ; une seule série lourde à la fois ; clés jamais affichées ; vérification locale (ADR-032).
9. Tests : un test existant ne change que si un libellé visible a changé ou si un contenu a changé de place ; aucun test supprimé, affaibli ou sauté ; recherche dans `apps/web/e2e` (aides comprises) de chaque libellé, région ou tableau renommé ou déplacé avant chaque série ; typecheck par `npm run typecheck` ; chaque test modifié listé dans le rapport.
10. Mots visibles mesurés avant/après sur chaque page : moins de prose, autant de données.

## 1. Règles globales

Rigueur de composition de la maquette et de `/stress-testing` (pastilles d'icône, hauteurs égales, titres de 4 mots, chiffres en JetBrains Mono), adaptée à chaque fonction. Sidebar, en-tête global, recherche, indicateurs, notifications et bandeau réglementaire conservés. Grille de 12 colonnes ; 1 024–1 439 px adaptée ; 768–1 023 px deux colonnes ; ≤ 767 px une colonne par priorité métier.

## Pages

- **Marchés `/markets`** : en-tête (fil d'Ariane, icône, « Les marchés », dernière mise à jour, statut des sources, « Voir les instruments simulés ») ; 4 KPI (instruments, actions, places ouvertes, sources réelles et simulées) ; exploration 8/12 (onglets Instruments / Actualités / Économie, recherche, catégories, filtres avancés en panneau, tableau : instrument et ticker, dernier cours, variation, place, secteur, devise, statut de cotation, origine et délai) et « Market Intelligence » 4/12 (plus actifs, hausses, baisses, liste de suivi, mini-graphiques si disponibles) ; analyse 7/12 (graphique d'un indice ou instrument, périodes, légende, infobulles) et 5/12 (actualités et événements). Aucune photographie décorative.
- **Trader `/trade`** : en-tête (fil d'Ariane, titre, « Exécution simulée », portefeuille actif, état du marché, aide) ; bande de 4 à 6 instruments suivis ; terminal 5/12 « Votre ordre » (portefeuille, instrument, achat/vente, type, validité, quantité, protection, raison, coût, frais, total, bouton, feu de risque) et 7/12 « Analyse du marché » (nom, ticker, cours, variation, graphique, périodes, volume si disponible) ; ordres du portefeuille pleine largeur ; informations complémentaires en onglets ou replis.
- **Portefeuilles `/portfolios`** : en-tête (fil d'Ariane, « Mes portefeuilles », « Simulé », « Ouvrir un portefeuille », sélecteur) ; 4 KPI (valeur totale, performance, capital investi, liquidités) ; performance 8/12 et allocation 4/12 (donut, total au centre, montant et part) ; positions pleine largeur ; transactions récentes 7/12 et exposition 5/12 ; plusieurs portefeuilles : vue de synthèse, une carte par portefeuille, jamais de mélange non dit.
- **Historique `/transactions`** : en-tête (fil d'Ariane, « Historique des transactions », « Simulé », « Exporter en CSV », « Dictionnaire des colonnes ») ; 4 KPI (nombre, volume exécuté, achats, ventes) qui suivent les filtres ou le disent ; barre de filtres sur une ligne (tiroir sur mobile) ; registre pleine largeur (tri, pagination, en-tête collant, devise, achat/vente distingués, export cohérent avec les filtres, dictionnaire en panneau latéral) ; synthèse repliable sans graphique redondant.

## Validation et livraison

Après chaque page : lint, typecheck réel, tests unitaires et d'intégration concernés, e2e, interactions, données, responsive, accessibilité, Lighthouse mobile (≥ 90, accessibilité 100), aucun débordement à 390 px, aucun appel inutile, console propre, rôles. Captures avant/après à 1 440, 1 024, 768 et 390 px, critique de design, corrections. Quatre missions distinctes (`feat/ext226-marches`, `feat/ext227-trader`, `feat/ext228-portefeuilles`, `feat/ext229-historique`), chacune avec sa PR, sa mise en ligne et sa série réelle complète, mergées une par une ; une page qui ne peut pas être verte n'est pas mergée (rollback, explication, page suivante). Livrables : `docs/rapport/rapport-ext226-229.md` (changements, correspondance sections → composants, captures, tests, Lighthouse, tests modifiés, limites, « Demandé mais sans donnée », « Questions probables du jury »), ADR-101, journal, matrice, captures dans `docs/rapport/captures/pages-trading/`. Ne pas s'arrêter avant d'avoir livré le rapport.
