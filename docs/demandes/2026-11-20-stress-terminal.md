# Demande du 20/11/2026 (nuit) — Page Stress testing : « Terminal de risque bancaire »

Identifiants : EXT-212 à EXT-225. Décisions : ADR-100. Référence visuelle : maquette jointe au message (non versionnée : elle porte un autre nom de marque et des chiffres d'exemple).

> # MISSION EXT-212 → EXT-225 — Page Stress testing : « Terminal de risque bancaire »
>
> Tu es **Senior Institutional FinTech UI/UX Designer et Senior Frontend Engineer**. Tu travailles **sans t'arrêter** et tu ne me poses aucune question. Si un choix est ambigu, prends la décision la plus prudente, note-la dans l'ADR-100 et continue.
>
> **Référence visuelle : l'image jointe à ce message.** Reproduis **exactement** son découpage, ses composants et sa hiérarchie, mais **dans Floorlight**. Cela veut dire : le logo Floorlight, jamais « MARKET FLOOR » ; le vrai utilisateur connecté, jamais « JD » ; les tokens du design system « Terminal institutionnel » (ADR-096) déjà en place.
>
> **Référence fonctionnelle : le code existant.** La logique métier, les calculs, les API, les scénarios, les banques, le XAI (Shapley exact), le rapport PDF, la publication et la redirection vers `/stress-testing/results/:runId` restent la source de vérité. Tu **ne supprimes aucune fonctionnalité**.
>
> Utilise les skills disponibles (frontend-design, dataviz) avant de dessiner un écran ou un graphique.
>
> ## 1. Règles absolues
>
> 1. **Les chiffres de l'image sont des exemples, jamais des données.** Chaque valeur vient de l'API ou du moteur.
> 2. **L'image contient deux incohérences : ne les reproduis pas.** « Résiste » à côté de « Résilience 15/100 » ; canaux de pertes « Marché 100 % + Marge 21 % » : les parts doivent faire 100 %, et les montants doivent s'additionner.
> 3. **Score de résilience.** Affiche-le seulement s'il existe déjà une règle définie dans le projet. Sinon, un indicateur réel déjà calculé, par exemple « Marge au seuil : +x,x pt ». Aucun score inventé. Note le choix dans l'ADR-100.
> 4. **Verdict.** Garde la logique actuelle (« Résiste » / « Fragile », règle de la BCT, « À surveiller »). Pas de troisième état sans règle existante. Distingue la conformité réglementaire de la résilience globale.
> 5. **Données.** Banques réelles avec « Publié », « Calculé » ou « Estimé » et la source cliquable ; la BTE reste « montrée, non stressée » ; la banque fictive C reste réservée à la démonstration, avec son étiquette ; un agrégat est toujours marqué comme groupe.
> 6. **Invariants** : RBAC « ni plus ni moins » ; ≤ 15 requêtes par page, 0 réponse 429 ; Lighthouse ≥ 90 et accessibilité 100 ; landing et pages publiques identiques au pixel près ; aucun débordement horizontal à 390 px ; 3 sous-agents maximum ; disque mesuré avant chaque build ; mise en ligne conteneur par conteneur, avec des tags de rollback ; jamais de prune des volumes ; clés jamais affichées ; vérification locale (ADR-032).
> 7. **Tests.** Un test existant ne change que si un libellé visible a changé ; aucun test supprimé, affaibli ou sauté ; chaque test modifié listé avec sa raison dans le rapport.
>
> ## 2. Découpage exact (bureau, 1 440 px et plus, grille de 12 colonnes)
>
> - **En-tête** : fil d'Ariane (Accueil › Risk & Quant Lab › Stress testing) ; icône bouclier, titre, sous-titre ; « Guide & Documentation » (guide existant et démonstration guidée dans un panneau latéral) ; « Exporter le rapport » (PDF existant, désactivé sans test) ; heure du dernier calcul.
> - **Barre d'étapes** : 1 Configuration, 2 Scénario, 3 Simulation, 4 Résultats, 5 Analyse IA ; active, terminée, à venir ; elle suit l'état réel.
> - **Rangée 1** : Banque sélectionnée (« Changer » ouvre la recherche existante dans un tiroir ; « +n ») ; Scénario choisi (« Paramètres » : tiroir à trois onglets, Crises rejouées, Scénarios publiés, Personnalisé, éditeur gardé) ; Sévérité (Faible ×0,5 / Modéré ×1 / Sévère ×2, jauge segmentée, chocs année par année) ; Lancer le test (vrai flux, désactivée avec la raison sans `stress_test:run`).
> - **Rangée 2** : Verdict (mot en très grand, phrase, indicateur réel du point 1.3, trois sous-cases, bande « À surveiller » si une règle la déclenche, sélecteur de banque) ; Évolution des indicateurs (solvabilité bleue, liquidité verte, seuil en tirets, années réelles, étiquettes de fin, légende cliquable, infobulles).
> - **Rangée 3** : Analyse par canal de pertes (donut, total au centre, somme vérifiée par un test) ; Comparaison des banques (barres groupées initiale / stressée, onglets Conventionnelles / Islamiques / Toutes, groupe et estimé marqués) ; Questions clés XAI (trois plus fortes contributions de Shapley exactes, « Voir plus », avertissement).
> - **Sous la ligne de flottaison** (ADR-094) : espace « Explainable AI & Vulnérabilité » (les cinq questions) ; données détaillées en onglets ou sections repliables, rien n'est retiré ; publication, historique et fiches des crises accessibles.
> - **Tablette** : deux colonnes ; **téléphone** : une colonne, « Lancer » juste après la banque ; tableaux défilant dans leur zone.
> - **Page `/stress-testing/results/:runId`** : rangées 2 et 3 puis l'espace XAI, et « Relancer avec ces paramètres ».
>
> ## 3. Grammaire des composants
>
> Case : icône Lucide dans une pastille teintée, titre de 4 mots au plus, valeur en JetBrains Mono, une ligne de contexte au plus, toute explication derrière ⓘ. Composants existants d'abord. Vert positif, rouge négatif, orange alerte, bleu information, violet IA ; jamais la couleur seule. Sidebar et en-tête de la plateforme gardés ; une petite carte vers Dali en bas de la sidebar est permise, sans promesse marketing.
>
> ## 4. Vérification (avant le merge)
>
> Lint, typecheck, Vitest, tests risk-lab et core-api, suite d'interface (comparaison au pixel près), série réelle complète ; tests de cohérence financière (verdict, canaux à 100 %, somme de Shapley, groupe jamais présenté comme une banque) ; ≤ 15 requêtes ; Lighthouse téléphone ≥ 90 et accessibilité 100 ; captures avant/après à 1 440, 1 024, 768 et 390 px pour l'analyste, l'admin et le trader (lecture seule), critique de design comparée à l'image, corrections ; mots visibles avant/après sur `/stress-testing` (1 789 mots, 1 241 de prose) : objectif −50 % de prose sans retirer de donnée ; matrice route × rôle, IDOR et sabotage inchangés.
>
> ## 5. Livraison
>
> PR `feat/ext212-stress-terminal`, merge seulement si tout est vert, sinon rollback et explication ; rapport `docs/rapport/rapport-ext212-225.md` (changements et correspondance image → composants, incohérences, tableaux avant/après, captures, tests modifiés, « Questions probables du jury ») ; ADR-100, journal et matrice à jour. Ne t'arrête pas avant d'avoir livré le rapport.
