# Demande de l'utilisateur du 18/11/2026 au soir : stress testing de niveau professionnel (EXT-161 à EXT-180)

> Enregistrée mot pour mot. Découpage, branches et suivi : section « Découpage » à la fin, et [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) (EXT-161 à EXT-180).

```text
MISSION EXT-161 → EXT-180 — Stress testing de niveau professionnel : réel, expliqué, approfondi

Tu travailles en senior engineer, en senior designer ET en analyste de risque bancaire, en autonomie complète, SANS T'ARRÊTER. Ne me pose aucune question : décide, écris ta décision dans un ADR, continue. Si une étape bloque, passe à la suivante et reviens-y toutes les 10 minutes.

ORDRE AVEC CE QUI EST DÉJÀ PRÉVU : le plan de la nuit pour la PR #68 (requêtes par page, à 1 h) passe EN PREMIER et sans changement. Travaille cette mission sur une nouvelle branche partie de main. Avant 1 h, commite tout et laisse le dépôt propre pour que le plan de la PR #68 tourne sur sa branche. Cette mission est vérifiée, fusionnée et mise en ligne la nuit suivante, avec les mêmes règles.

Enregistre cette demande mot pour mot dans docs/demandes/2026-11-18-stress-testing-pro.md. Lis d'abord les skills de design installés (frontend-design, dataviz et les autres), ADR-037, ADR-089 et le code actuel du stress testing.

══ 1. FAIRE COMPRENDRE LE PRINCIPE ══
- En haut de la page, un schéma simple : Banque + Scénario → Moteur → Résultat.
- Les trois sources d'un scénario, clairement séparées et expliquées en une phrase chacune : crise rejouée (chocs réels observés), scénario publié (hypothèse d'un superviseur ou de l'administration), scénario personnalisé (curseurs). Le moteur est le même ; seule l'origine des chocs change.

══ 2. CRISES : PLUS NOMBREUSES, RÉELLES ET RACONTÉES ══
- Ajoute des crises réelles, dont celles qui comptent pour la Tunisie et le monde, par exemple : 1987, crise asiatique 1997, bulle internet 2001, 2008, dettes souveraines européennes 2010-2012, révolution tunisienne 2011, choc du tourisme 2015, chute du pétrole 2014-2016, Covid 2020, inflation et hausse des taux 2022, faillites bancaires de 2023 (SVB, Credit Suisse). Garde seulement celles dont les chocs viennent de données publiques réelles (Banque mondiale, FMI, INS, BCT, FRED…).
- Un clic sur une crise ouvre sa fiche : dates de début et de fin, ce qui s'est passé, les causes, l'effet sur les banques, les chiffres clés (avec leur source), une frise chronologique, et 3 à 5 articles ou rapports de référence avec leurs liens officiels (banques centrales, FMI, BRI, presse de référence). Rien d'inventé.

══ 3. SCÉNARIOS : PLUS NOMBREUX, COHÉRENTS ET LIÉS ══
- Plusieurs scénarios hypothétiques (hausse des taux, récession, choc de change du dinar, choc pétrolier, crise de liquidité, choc de crédit sectoriel tourisme/immobilier, climat si la licence le permet), chacun en Faible, Modéré et Sévère.
- Les variables ne sont plus indépendantes : quand on bouge l'une, les autres suivent selon des relations estimées sur des données réelles (par exemple loi d'Okun entre PIB et chômage, taux et inflation, change et inflation), avec la source et la qualité de chaque relation. L'utilisateur peut verrouiller une variable ou laisser le modèle la déduire.
- Mise en valeur : un graphe des liens entre les variables, des trajectoires sur 3 ans pour chacune, et pour chaque variable son poids dans le résultat (Shapley, tornade), en clair : « cette variable explique 42 % de la baisse de solvabilité ».

══ 4. BANQUES : DE VRAIS NOMS, DES DONNÉES RÉELLES ══
- Remplace les banques A, B, C par de vraies banques chaque fois que leurs états financiers publiés le permettent : banques tunisiennes cotées (états financiers annuels publiés par le CMF, la BVMT ou la banque elle-même) et banques internationales (EBA, Fed, rapports annuels). Pour chaque chiffre : source, lien exact, page, date. Un chiffre non publié reste « non publié » ou porte un badge « Estimé » avec sa méthode ; jamais présenté comme réel. Une banque synthétique qui reste porte toujours le badge « Synthétique ».
- Les banques internationales deviennent de vraies participantes du simulateur (on peut les stresser), pas seulement une liste. Et pour celles stressées par l'EBA ou la Fed, compare notre résultat à celui du superviseur : c'est la validation de notre modèle, à montrer fièrement et honnêtement (écart et explication).
- Un clic sur une banque ouvre sa fiche : qui elle est (pays, type conventionnelle/islamique, cotée ou non, taille, principaux ratios), ses données avec leurs sources, et ses résultats passés.

══ 5. LANCER UN TEST, COMME UN VRAI OUTIL ══
- Après « Lancer », on voit la préparation étape par étape (données, scénario, projection, analyses), puis, quand c'est prêt, l'utilisateur est emmené automatiquement dans l'espace de résultats de ce test, avec une notification. Il peut aussi quitter la page et revenir.
- L'espace de résultats est un vrai tableau de bord : verdict, indicateurs clés, trajectoires, banques, sensibilités, comparaison des sévérités, sources.

══ 6. CHAQUE CHIFFRE EXPLIQUÉ ══
- Chaque terme technique (CET1, ratio de solvabilité, LCR, NSFR, créances classées, PD, LGD, Vasicek, Shapley…) a une bulle : définition simple, sa valeur ici, le seuil, et pourquoi il compte. Un repère d'importance (critique, important, informatif) pour chaque indicateur.
- Moins de texte visible, plus de « Comprendre » et de bulles. Chaque bloc a une raison d'être.

══ 7. RAPPORT PDF COMPLET ══
Plus détaillé que l'écran, propre et structuré : résumé exécutif d'une page ; banques et leurs sources ; scénario et sa justification ; méthode et formules ; résultats par banque avec graphiques ; sensibilités ; comparaison au superviseur ; limites ; annexes (données, glossaire, liens). Numérotation, sommaire, en-têtes, graphiques nets.

══ 8. VÉRIFIER ══
- Tests unitaires avec exemples calculés à la main pour chaque nouvelle formule et relation ; tests d'intégration ; tests de rôles (analyste, admin, lecture seule des publiés) ; Vitest ; parcours réels ; Lighthouse ≥ 90 et accessibilité 100 sur les écrans du stress testing.
- Un document docs/evaluations/stress-testing-donnees.md liste chaque source (lien, date, licence, ce qui est pris, ce qui est calculé).
- Captures avant/après, rapport final docs/rapport/rapport-ext161-180.md, journal, matrice, guides et corpus de Dali à jour.

══ RÈGLES QUE TU NE CASSES JAMAIS ══
- Aucune donnée présentée comme réelle si elle ne l'est pas ; chaque source avec lien officiel, date et licence ; si la licence l'interdit, on n'utilise pas et on dit pourquoi.
- 0 €, dépôt privé, 3 sous-agents au maximum, clés seulement dans .env et jamais affichées.
- Disque et charge : règles habituelles (15 Go par famille, 10 pour le web, ai-service et ai-jobs séparés, arrêt sous 6 Go, charge < 10). Interdits : prune de volumes, system prune, image prune -a, reset de Docker. Pas de MyTrainia.
- Mise en ligne la nuit, conteneur par conteneur, avec étiquette de retour ; fusion seulement si tout est vert.
```
