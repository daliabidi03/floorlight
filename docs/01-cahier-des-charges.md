# Cahier des charges structuré — Floorlight

> Floorlight est un simulateur de salle de marché pédagogique (projet intégré ESPRIT, option Fintech, 2026-2027).
>
> Transcription exhaustive du sujet officiel (`docs/00-cahier-des-charges-original.pdf`), découpée en exigences identifiées. **Rien n'a été retiré.**
> La section du PDF est indiquée entre crochets. Les **critères d'acceptation**, les **précisions techniques**, les fonctionnalités originales `EXT-*` et les exigences non fonctionnelles `NFR-*` sont des ajouts de l'équipe, signalés comme tels.
>
> **Toutes les exigences sont obligatoires**, y compris celles que le sujet formule au conditionnel (« pourra », « pourront ») : l'objectif est un projet complet (décision du 26/10/2026).
>
> Statuts dans la matrice : ⬜ à faire · 🟨 en cours · ✅ fait et testé.

---

## 0. Contexte [§1 Introduction + N.B.]

- **CTX-01** — Le client est un expert financier. La plateforme s'adresse à **ses collaborateurs et à ses clients**.
  *Acceptation :* les rôles et les parcours couvrent ces deux publics (comptes internes et comptes clients, gérés par l'administrateur).
- **CTX-02** — Les utilisateurs sont **de nouveaux traders ou des traders professionnels**.
  *Acceptation :* une seule interface, guidée pour tous (décision du 28/10/2026, voir EXT-08) : vocabulaire simple, bulle « C'est quoi ? » sur chaque indicateur et chaque terme financier, ligne « À retenir » sous chaque graphique, états vides qui disent quoi faire, messages d'erreur qui disent ce qui s'est passé et comment le corriger ; n'importe qui comprend chaque écran sans aide, sans surcharge. Les utilisateurs avancés gagnent du temps grâce aux raccourcis clavier (`Ctrl+K`…).
- **CTX-03** — Le simulateur permet de **comprendre ET de pratiquer** les opérations et les mécanismes de trading et d'investissement.
  *Acceptation :* chaque mécanisme pratiqué dans le simulateur est relié à une explication dans l'Académie, et inversement.
- **CTX-04** — Environnement interactif permettant de **simuler des opérations financières, d'analyser les marchés, de gérer des portefeuilles virtuels et d'évaluer les risques** des décisions d'investissement.
  *Acceptation :* couvert par TRD, ANA, RSK, UI.
- **CTX-05** — Une composante d'**intelligence artificielle** améliore les capacités d'**analyse, de prédiction et d'aide à la décision**.
  *Acceptation :* couvert par IA, ST, XAI, ACT.
- **CTX-06** — **N.B.** : le document peut être ajusté et accueillir de nouvelles idées et fonctionnalités proposées par l'équipe.
  *Acceptation :* fonctionnalités originales listées en section 12 (`EXT-*`), présentées comme valeur ajoutée lors de la soutenance.

---

## 1. Objectifs du projet [§2]

| ID | Objectif (sujet) | Réalisé par |
|---|---|---|
| **OBJ-01** | Créer une expérience interactive et pédagogique pour que les nouveaux utilisateurs apprennent le trading et l'investissement | FOR-*, UI-01, CTX-02, EXT-08 |
| **OBJ-02** | S'exercer à la négociation d'actifs financiers : **actions, obligations, matières premières et devises** | TRD-01 à TRD-05 |
| **OBJ-03** | Informations en temps réel : **cotations, graphiques et actualités** | UI-06, UI-07 |
| **OBJ-04** | Construire et gérer un **portefeuille virtuel** | TRD-04, UI-03 |
| **OBJ-05** | Outils d'**analyse technique et fondamentale** | ANA-01, ANA-02 |
| **OBJ-06** | Évaluation et gestion des risques **avant et après** les transactions | RSK-01 à RSK-04 |
| **OBJ-07** | IA pour **analyses, prédictions et recommandations** | IA-* |
| **OBJ-08** | Module d'**AI Stress Testing** : résilience des établissements bancaires face à des scénarios économiques et financiers défavorables | ST-* |
| **OBJ-09** | Stress Testing appliqué aux **banques conventionnelles et non conventionnelles** | ST-BNK-* |
| **OBJ-10** | Techniques d'**Explainable AI (XAI)** pour rendre les résultats des modèles interprétables et compréhensibles | XAI-* |

---

## 2. Interface utilisateur [§3.1]

- **UI-01** — Interface **conviviale et intuitive**.
  *Acceptation :* respect de `docs/02-design-et-ux.md` ; les 5 tâches clés (passer un ordre, voir son portefeuille, lancer un backtest, suivre une leçon, lancer un stress test) se font en 3 clics maximum depuis le tableau de bord ; un utilisateur novice réussit chacune sans aide (test avec 3 personnes hors équipe, résultats notés).
- **UI-02** — **Tableau de bord personnalisé** pour chaque utilisateur.
  *Acceptation :* widgets ajoutables, retirables et réorganisables (glisser-déposer) ; disposition sauvegardée par utilisateur ; disposition par défaut différente selon le rôle.
- **UI-03** — **Suivi du portefeuille virtuel** de chaque utilisateur.
  *Acceptation :* valeur totale, liquidités, valeur investie, répartition par classe d'actif et par devise, mise à jour en temps réel.
- **UI-04** — Affichage des **positions ouvertes et fermées**.
  *Acceptation :* deux onglets ; ouvertes : quantité, prix moyen, prix actuel, P&L latent (montant et %), stop-loss / take-profit ; fermées : dates, prix d'entrée et de sortie, P&L réalisé, durée de détention.
- **UI-05** — Affichage des **performances du portefeuille**.
  *Acceptation :* courbe de valeur, rendement sur période (1J, 1S, 1M, 3M, 1A, depuis le début), P&L réalisé et latent, comparaison à un indice de référence.
- **UI-06** — Accès à des **informations économiques et financières en temps réel**.
  *Acceptation :* cotations en direct (WebSocket), fil d'actualités financières, indicateurs macroéconomiques (taux directeurs, inflation, chômage, PIB) avec date de mise à jour et source. Actualités d'au moins **12 sources RSS publiques** en français et en anglais (dont tunisiennes ou africaines), retenues seulement si leurs conditions le permettent, chacune citée avec sa licence ; titre, source, date, lien et thème, jamais le texte ; filtres par source, langue, classe d'actifs et instrument ; chaque titre relié aux instruments qu'il cite ; heure de la dernière mise à jour affichée. Par défaut, mode **Réel différé** pour les instruments qui ont une source gratuite, avec repli automatique sur le Simulé ; chaque cotation affiche honnêtement son heure, son fournisseur et son délai (« temps réel », « différé de 15 min », cours officiel du jour, « Simulé ») : jamais un prix simulé présenté comme réel.
- **UI-07** — **Visualisation graphique** des données financières.
  *Acceptation :* graphiques en chandeliers et en ligne, plusieurs unités de temps (1 min à 1 mois), zoom, superposition d'indicateurs, volumes.
- **UI-08** — Affichage des **indicateurs de performance et de risque**.
  *Acceptation :* au minimum rendement, volatilité, Sharpe, max drawdown, VaR, exposition, avec bulle d'explication sur chacun.
- **UI-09** — Espace pour consulter les **résultats des simulations et des analyses des modèles d'IA**.
  *Acceptation :* écran « Mes analyses » listant backtests, prédictions, décisions de l'agent, stress tests, études actuarielles ; chaque résultat est rouvrable, comparable et exportable (CSV ou PDF).

---

## 3. Trading et investissement [§3.2]

Le simulateur permet de réaliser des **opérations virtuelles sur différents marchés financiers**.

### 3.1 Opérations

- **TRD-01** — Passer des **ordres d'achat et de vente** sur une **variété d'actifs financiers**.
  *Acceptation :* les 4 classes (actions, obligations, matières premières, devises) sont disponibles, avec plusieurs instruments par classe, cotés sur **plusieurs places de cotation** (au moins 3, chacune avec son fuseau horaire et ses horaires de séance, ex. une place européenne, une place américaine, le marché des devises) ; catalogue d'au moins **25 actions** (États-Unis, Europe, Asie, quelques marchés émergents, réparties par secteur), **12 paires de devises** dont USD/TND et EUR/TND, **10 matières premières** (or, argent, cuivre, Brent, WTI, gaz naturel, blé, maïs, café, sucre) et **8 obligations** (États-Unis à 2, 5, 10 et 30 ans, Allemagne, France, Italie, obligation d'État tunisienne simulée et étiquetée), plus les **indices non négociables** S&P 500, Euro Stoxx 50 et TUNINDEX (références de la Phase 4) ; chaque instrument a sa fiche, ses horaires de séance (pause de midi comprise), sa devise et la source de son prix ; chaque place affiche ses jours fériés et séances écourtées quand une source les publie, avec cette source ; types d'ordres : au marché, à cours limité, stop, stop-limite ; durée de validité (jour, jusqu'à annulation) ; modification et annulation des ordres en attente.
- **TRD-02** — **Simulation de l'exécution** des ordres.
  *Acceptation :* modèle d'exécution réaliste et paramétrable : spread acheteur/vendeur, frais de courtage, slippage selon la taille de l'ordre et la liquidité, horaires de séance par marché, exécution partielle possible ; chaque exécution est enregistrée avec prix, quantité, frais et horodatage.
- **TRD-03** — **Suivi des positions et des transactions**.
  *Acceptation :* positions et transactions mises à jour en temps réel après chaque exécution, y compris celles déclenchées automatiquement (stop-loss, take-profit, ordres limites).
- **TRD-04** — **Gestion d'un portefeuille virtuel**.
  *Acceptation :* capital initial configurable, liquidités, devise de référence, conversions de devises tracées, plusieurs portefeuilles par utilisateur (ex. un par stratégie ou par concours), réinitialisation.
- **TRD-05** — Consultation de l'**historique des transactions**.
  *Acceptation :* liste filtrable (dates, actif, sens, type), triable, paginée, exportable en CSV.

### 3.2 Gestion du risque

- **RSK-01** — Logique d'**évaluation du risque avant chaque transaction**.
  *Acceptation :* avant confirmation de tout ordre, une carte « feu de risque » affiche un score 0–100, l'impact sur la VaR et sur l'exposition (avant → après) et 3 raisons en langage simple ; ordre **bloqué** si une limite est violée (liquidités, exposition maximale, concentration), avec explication.
- **RSK-02** — **Indicateurs de risque** d'une position ou d'un portefeuille.
  *Acceptation :* volatilité, VaR (historique, paramétrique, Monte Carlo), CVaR / Expected Shortfall, bêta, ratio de Sharpe, ratio de Sortino, max drawdown, exposition, concentration (indice HHI), matrice de corrélation ; pour les obligations : duration et sensibilité aux taux.
- **RSK-03** — **Mécanismes de gestion de portefeuille** : stop-loss, take-profit, gestion de l'exposition, diversification, etc.
  *Acceptation :* stop-loss et take-profit attachés à une position ou à un ordre, déclenchés automatiquement ; stop suiveur ; limites d'exposition configurables (par actif, par classe, par devise) ; score de diversification avec alertes et suggestions.
- **RSK-04** — Évaluation du risque **après** la transaction (issu de OBJ-06).
  *Acceptation :* après exécution, vue « avant / après » des indicateurs du portefeuille ; alertes si un seuil est dépassé par l'évolution du marché.

### 3.3 Analyse financière

- **ANA-01** — Outils d'**analyse technique**.
  *Acceptation :* moyennes mobiles (SMA, EMA), RSI, MACD, bandes de Bollinger, ATR, volumes, superposables au graphique, chacun avec une bulle d'explication.
- **ANA-02** — Outils d'**analyse fondamentale**.
  *Acceptation :* fiche par instrument : actions (chiffre d'affaires, bénéfice, BPA, PER, dividende, endettement) ; obligations (coupon, maturité, rendement actuariel, notation) ; devises (taux directeurs, inflation des deux pays) ; matières premières (facteurs d'offre et de demande) ; source et date affichées.
- **ANA-03** — Accès à des **données historiques** pour des analyses rétrospectives, notamment le **backtesting**.
  *Acceptation :* au moins 5 ans d'historique journalier pour les instruments principaux (réel si disponible, sinon simulé et étiqueté) ; moteur de backtesting sans biais d'anticipation, avec le même modèle de frais que TRD-02.
- **ANA-04** — **Tester différentes stratégies** d'investissement.
  *Acceptation :* bibliothèque de stratégies (buy & hold, croisement de moyennes mobiles, RSI, momentum, retour à la moyenne) + constructeur de stratégie sans code (conditions d'entrée et de sortie à partir d'indicateurs) ; paramètres modifiables.
- **ANA-05** — **Comparer les performances** de plusieurs stratégies.
  *Acceptation :* au moins 4 stratégies comparées côte à côte : courbes superposées, tableau de métriques (rendement, volatilité, Sharpe, max drawdown, nombre de transactions, frais payés).

---

## 4. Formation et apprentissage [§3.3]

- **FOR-00** — Le simulateur constitue un **outil pédagogique** pour se familiariser avec les marchés financiers.
- **FOR-01** — **Modules de formation interactifs** sur les concepts de trading et d'investissement.
  *Acceptation :* parcours Débutant, Intermédiaire, Avancé ; leçons courtes avec schémas interactifs et lien direct « essayer dans le simulateur ».
- **FOR-02** — **Explications sur les différents types d'actifs** financiers.
  *Acceptation :* une fiche complète par classe (actions, obligations, matières premières, devises) : définition, fonctionnement, risques, exemple chiffré.
- **FOR-03** — **Exercices pratiques**.
  *Acceptation :* exercices réalisés dans le simulateur (ex. « place un stop-loss à −5 % ») et corrigés automatiquement avec explication.
- **FOR-04** — **Simulateurs de stratégies de trading avancées**.
  *Acceptation :* stratégies sur options (call couvert, straddle, spreads) avec diagramme de gain/perte et prix Black-Scholes, couverture (hedging), trading de paires.
- **FOR-05** — **Scénarios de marché** plaçant l'utilisateur dans différentes situations.
  *Acceptation :* au moins 5 scénarios jouables (krach, hausse brutale des taux, bulle, flash crash, crise de liquidité) avec objectif, durée et débriefing.
- **FOR-06** — **Concours et défis** pour encourager l'engagement.
  *Acceptation :* concours avec portefeuille dédié, dates, règles et classement ajusté au risque (pas seulement le rendement brut) ; défis individuels ; badges.
- **FOR-07** — **Indicateurs de suivi de la progression**.
  *Acceptation :* progression par parcours, scores aux quiz, compétences acquises, historique d'activité.
- **FOR-08** — **Évaluations et quiz** pour vérifier les connaissances.
  *Acceptation :* quiz par leçon (au moins 5 questions avec explication de la bonne réponse) et évaluation de fin de parcours.

---

## 5. Intelligence artificielle [§3.4]

- **IA-00** — Fonctionnalités IA offrant **analyse avancée, automatisation et prédiction**.

### 5.1 Prédiction et analyse des marchés [§3.4.1]

- **IA-PRD-01** — **Prédictions des tendances** du marché à partir de données en temps réel et historiques.
  *Acceptation :* au moins 3 modèles comparés (référence naïve ou ARIMA, XGBoost, LSTM) en validation walk-forward ; prédiction affichée avec intervalle d'incertitude et explication XAI.
- **IA-PRD-02** — **Recommandations automatiques** pour optimiser les portefeuilles virtuels, basées sur l'apprentissage automatique.
  *Acceptation :* propositions de rééquilibrage (Markowitz, parité de risque, rendements attendus estimés par ML) avec gain attendu en rendement et en risque, explication, et application en un clic après confirmation.
- **IA-PRD-03** — **Identifier des tendances et des anomalies** dans les données financières.
  *Acceptation :* détection de régimes de marché et d'anomalies (Isolation Forest, z-score) ; alertes visibles sur le graphique.
- **IA-PRD-04** — Modèles de ML pour **analyser les performances et les risques des différents actifs**.
  *Acceptation :* score de risque et de performance attendue par actif, avec explication.

### 5.2 Agent intelligent de trading [§3.4.2]

- **IA-AGT-01** — Agent utilisant des **algorithmes avancés d'IA** pour prendre des **décisions d'achat ou de vente** afin d'optimiser les rendements.
  *Acceptation :* apprentissage par renforcement (au moins PPO et DQN) dans un environnement utilisant le même modèle d'exécution que TRD-02 ; récompense ajustée au risque.
- **IA-AGT-02** — L'agent **analyse les données historiques et les informations disponibles** sur le marché.
  *Acceptation :* état = prix, indicateurs techniques, sentiment, position courante.
- **IA-AGT-03** — L'agent **propose des stratégies adaptées aux conditions** du marché.
  *Acceptation :* détection du régime (tendance haussière, baissière, volatile) et stratégie recommandée par régime.
- **IA-AGT-04** — Les décisions de l'agent peuvent être **analysées et évaluées par l'utilisateur**.
  *Acceptation :* journal de chaque décision (date, état, action, confiance, explication XAI) ; comparaison aux références (buy & hold, croisement de moyennes) ; métriques de performance.

### 5.3 Analyse des sentiments [§3.4.3]

- **IA-SNT-01** — Analyse automatique des **sentiments du marché à partir des actualités financières**.
  *Acceptation :* score positif / négatif / neutre par article et agrégé par actif et par jour (modèle FinBERT ou équivalent) ; traitement des actualités en français précisé dans un ADR.
- **IA-SNT-02** — **Identifier les tendances émergentes**.
  *Acceptation :* thèmes en hausse (regroupement de mots-clés ou de sujets) et évolution du sentiment dans le temps.
- **IA-SNT-03** — **Intégrer** le sentiment aux modèles de prédiction et d'aide à la décision.
  *Acceptation :* sentiment utilisé comme variable par IA-PRD-01 et IA-AGT ; comparaison « avec / sans sentiment » affichée.

---

## 6. AI Stress Testing des établissements bancaires [§3.5]

- **ST-00** — Utiliser l'IA pour réaliser des stress tests sur des banques, afin d'**évaluer leur capacité de résistance** face à des situations économiques et financières défavorables.

### 6.1 Génération de scénarios de stress [§3.5.1]

- **ST-SCN-01** — **Définir** des scénarios défavorables.
  *Acceptation :* éditeur de scénario (curseurs par variable macroéconomique et financière, horizon 1 à 3 ans, trajectoire année par année) ; scénarios enregistrables.
- **ST-SCN-02** — **Générer** des scénarios défavorables.
  *Acceptation :* génération automatique (Monte Carlo avec corrélations historiques ou copules, scénarios historiques comme 2008, COVID-19, hausse des taux de 2022, et stress test inversé : trouver le scénario plausible qui fait passer la banque sous un seuil).
- **ST-SCN-03** — Scénario : **augmentation importante des taux d'intérêt**.
- **ST-SCN-04** — Scénario : **baisse importante des marchés financiers**.
- **ST-SCN-05** — Scénario : **augmentation du chômage**.
- **ST-SCN-06** — Scénario : **récession économique**.
- **ST-SCN-07** — Scénario : **augmentation du taux de défaut des emprunteurs**.
- **ST-SCN-08** — Scénario : **dégradation de la qualité des actifs**.
- **ST-SCN-09** — Scénario : **baisse importante des revenus**.
- **ST-SCN-10** — Scénario : **chocs simultanés sur plusieurs facteurs** économiques.
  *Acceptation (ST-SCN-03 à 10) :* chacun existe en modèle prédéfini, modifiable, et peut être combiné aux autres.
- **ST-SCN-11** — L'IA **identifie les scénarios pertinents** et **analyse leurs conséquences** potentielles.
  *Acceptation :* classement des scénarios par sévérité et plausibilité pour une banque donnée, avec résumé des conséquences.

### 6.2 Banques conventionnelles et non conventionnelles [§3.5.2]

- **ST-BNK-01** — Deux catégories d'établissements : **banques conventionnelles** et **banques non conventionnelles**.
  *Acceptation :* le type est un attribut de chaque banque ; « non conventionnelle » désigne une « banque islamique » (décision de l'équipe du 26/10/2026, l'encadrant laissant le choix libre ; consignée dans l'ADR-003).
- **ST-BNK-02** — **Analyse comparative** de leur comportement face aux différents scénarios.
  *Acceptation :* même scénario appliqué aux deux catégories, résultats côte à côte.
- **ST-BNK-03** — Prendre en compte les **spécificités des modèles bancaires** pour évaluer l'impact des chocs sur leurs **indicateurs financiers et de risque**.
  *Précision technique :* conventionnelle → revenus d'intérêts, sensibilité directe aux taux, portefeuille obligataire ; islamique → financements Murabaha, Ijara, Musharaka, Moudaraba, comptes d'investissement participatifs (partage des pertes), sukuk, absence d'intérêt, risque commercial déplacé, concentration sectorielle. Référence méthodologique : principes de stress testing de l'IFSB pour les institutions financières islamiques.
  *Acceptation :* ces mécanismes sont modélisés et documentés dans `docs/formules.md`.

### 6.3 Modèles d'IA pour le stress testing [§3.5.3]

Modèles de Machine Learning et/ou de Deep Learning pour :

- **ST-MDL-01** — **Prédire l'évolution** de certains indicateurs financiers.
  *Acceptation :* au minimum ratio de solvabilité, ratio de créances douteuses (NPL), coût du risque, ROA, ROE, marge nette d'intérêt ou de profit, ratio de liquidité, année par année sur l'horizon du scénario.
- **ST-MDL-02** — **Identifier les facteurs** ayant le plus d'impact sur la situation financière de la banque.
- **ST-MDL-03** — **Estimer les pertes potentielles**.
  *Acceptation :* pertes de crédit, pertes de marché, baisse de revenus, et impact sur les fonds propres.
- **ST-MDL-04** — **Détecter les situations de vulnérabilité**.
  *Acceptation :* zones verte / orange / rouge selon des seuils réglementaires paramétrables par l'administrateur, avec alertes.
- **ST-MDL-05** — **Évaluer la résilience** des établissements bancaires.
  *Acceptation :* score de résilience, besoin en capital, nombre de périodes avant franchissement d'un seuil.
- **ST-MDL-06** — **Comparer différents scénarios** de stress.
- **ST-MDL-07** — **Comparer plusieurs modèles** pour identifier les approches les plus performantes.
  *Acceptation :* au moins 3 familles (régression linéaire ou de panel en référence, Random Forest ou XGBoost, réseau de neurones ou LSTM), métriques (RMSE, MAE, R²) et validation sur une crise historique ; tableau comparatif dans l'interface et dans MLflow.

### 6.4 Analyse des résultats [§3.5.4]

Présentation des résultats sous forme de :

- **ST-RES-01** — **Tableaux de bord**.
- **ST-RES-02** — **Graphiques**.
- **ST-RES-03** — **Indicateurs de risque**.
- **ST-RES-04** — **Évolution des performances avant et après** le scénario de stress.
- **ST-RES-05** — **Comparaison entre différents scénarios**.
- **ST-RES-06** — **Comparaison entre banques conventionnelles et non conventionnelles**.
- **ST-RES-07** — L'utilisateur **visualise clairement l'impact de chaque scénario sur les indicateurs étudiés**.
  *Acceptation (ST-RES-01 à 07) :* écran de résultats avec vue « avant / après », trajectoires par indicateur, carte de chaleur scénarios × indicateurs, comparaison par type de banque, ligne « À retenir » sous chaque graphique, export PDF.

---

## 7. Explainable AI (XAI) [§3.6]

- **XAI-00** — Permettre de comprendre **pourquoi un modèle d'IA produit une prédiction ou une évaluation de risque donnée**.
  *Acceptation :* s'applique à **tous** les modèles de la plateforme : prédiction, recommandations, agent, anomalies, stress testing, actuariat.

### 7.1 Interprétation des prédictions [§3.6.1]

- **XAI-INT-01** — Les **variables ayant le plus contribué** à une prédiction.
- **XAI-INT-02** — Le **sens de leur contribution** (augmente ou diminue le résultat).
- **XAI-INT-03** — Les **facteurs expliquant une augmentation ou une diminution du risque**.
- **XAI-INT-04** — Les **principales caractéristiques ayant influencé la décision** du modèle.
  *Acceptation (XAI-INT) :* SHAP (et LIME en complément) calculés pour chaque prédiction affichée, avec une phrase d'explication en français simple.

### 7.2 Explication des stress tests [§3.6.2]

- **XAI-ST-01** — Les techniques XAI expliquent **les résultats du stress testing**.
- **XAI-ST-02** — Quels facteurs ont le plus contribué à **l'augmentation du risque** ?
- **XAI-ST-03** — Pourquoi **une banque est-elle plus vulnérable** à un scénario donné ?
- **XAI-ST-04** — Quels **indicateurs ont le plus influencé la prédiction des pertes** ?
- **XAI-ST-05** — Pourquoi **deux banques réagissent-elles différemment** au même scénario ?
- **XAI-ST-06** — Quels facteurs expliquent la **différence entre une banque conventionnelle et une banque non conventionnelle** ?
  *Acceptation (XAI-ST-02 à 06) :* panneau « Questions » dans les résultats : chaque question est une carte avec une réponse en une phrase et le graphique qui la justifie.

### 7.3 Visualisation des explications [§3.6.3]

- **XAI-VIS-01** — **Graphiques d'importance des variables**.
- **XAI-VIS-02** — **Visualisations des contributions** des variables (ex. waterfall SHAP).
- **XAI-VIS-03** — **Tableaux explicatifs**.
- **XAI-VIS-04** — **Comparaisons entre scénarios**.
- **XAI-VIS-05** — **Explications locales et/ou globales** des modèles.
  *Acceptation (XAI-VIS) :* composant réutilisable `ExplainCard` avec bascule « cette prédiction » (local) / « le modèle en général » (global).

---

## 8. Module d'actuariat [§3.7]

- **ACT-00** — Module permettant de **modéliser des produits d'assurance** et de **simuler les différents aspects de la gestion des risques**.
  *Acceptation :* l'utilisateur **crée et modifie un produit d'assurance** (branche, garanties, franchise, plafond, chargements de frais et de bénéfice, devise), réutilisé par ACT-01 à ACT-03 ; simulation Monte Carlo de la charge totale de sinistres (fréquence × sévérité) et probabilité de ruine pour ce produit.
- **ACT-01** — Les utilisateurs **créent des modèles prédictifs** pour **estimer les primes d'assurance** selon les caractéristiques des assurés et des risques sous-jacents.
  *Acceptation :* l'utilisateur choisit les variables et l'algorithme (GLM Poisson pour la fréquence, Gamma pour le coût moyen, Tweedie, gradient boosting), entraîne, voit les métriques (déviance, courbe de Lorenz / Gini), compare et enregistre ; calcul prime pure = fréquence × coût moyen, puis prime commerciale avec chargements ; calculateur de prime pour un profil d'assuré, expliqué par XAI. Jeu de données : freMTPL2 (OpenML) ou équivalent documenté.
- **ACT-02** — **Prédire les marges de prime** : différence entre primes collectées et sinistres attendus, pour évaluer la **rentabilité** des produits.
  *Acceptation :* marge et ratio sinistres/primes par produit et par segment ; simulation « et si » (changement de tarif, de franchise).
- **ACT-03** — Modéliser les **conditions de survenance de sinistres** : **probabilité** qu'un sinistre survienne selon les paramètres du contrat.
  *Acceptation :* modèle de classification (régression logistique, gradient boosting) avec courbe de calibration ; probabilité affichée pour un contrat donné, expliquée par XAI.
- **ACT-04** — Estimer le **montant des indemnisations (provisionnement des sinistres)** : l'argent à rembourser aux assurés.
  *Acceptation :* triangles de développement, Chain-Ladder, Mack (incertitude), Bornhuetter-Ferguson, montant IBNR et provision totale ; approche ML optionnelle comparée.

---

## 9. Sécurité et confidentialité [§4]

- **SEC-00** — La sécurité des données des utilisateurs est **une priorité**.
- **SEC-01** — **Authentification sécurisée** des comptes.
  *Acceptation :* inscription, vérification d'e-mail, connexion, mot de passe oublié, JWT + refresh rotatif, verrouillage après échecs, politique de mot de passe, 2FA TOTP optionnelle.
- **SEC-02** — **Gestion des rôles et des autorisations**.
  *Acceptation :* rôles `ADMIN`, `INSTRUCTOR`, `ANALYST`, `TRADER` et permissions fines, vérifiés côté serveur ; tests prouvant chaque refus d'accès.
- **SEC-03** — **Chiffrement des données sensibles**.
  *Acceptation :* HTTPS, mots de passe hachés (Argon2id ou BCrypt), champs sensibles chiffrés en AES-GCM, clés hors du code.
- **SEC-04** — **Gestion sécurisée des données financières**.
  *Acceptation :* transactions atomiques, verrouillage contre les doubles exécutions, clé d'idempotence sur les ordres, montants en décimal exact, aucune modification d'une transaction passée.
- **SEC-05** — **Protection des données utilisateurs**.
  *Acceptation :* minimisation des données collectées, export et suppression de son compte par l'utilisateur, aucune donnée personnelle dans les logs.
- **SEC-06** — **Sécurisation des accès** aux différentes fonctionnalités.
  *Acceptation :* chaque route, endpoint et événement WebSocket protégé par rôle et permission ; rate limiting ; validation de toutes les entrées.
- **SEC-07** — **Traçabilité des opérations importantes**.
  *Acceptation :* journal d'audit en ajout seul, chaîné par hash, consultable et filtrable par l'administrateur, avec vérification d'intégrité (voir EXT-07).

---

## 10. Administration et gestion [§5]

L'administrateur gère efficacement :

- **ADM-01** — Les **comptes utilisateurs et leurs autorisations**.
- **ADM-02** — Les **données du marché et les actualités**. Décision de l'utilisateur du 05/11/2026 (ADR-035) : l'administrateur **gère** ces données, il ne les invente pas. Il active ou masque un instrument du catalogue, corrige ses textes descriptifs, gère les flux d'actualités et les sources, relance une mise à jour, voit l'état de chaque source. Il ne crée pas d'instrument : un nouvel instrument n'entre que par l'import du catalogue à partir des listes officielles (`task data:catalogue`), avec ses sources. Chaque instrument, dans l'administration comme dans les fiches, montre ses liens officiels (au moins un ; s'il n'a pas de site d'émetteur, la page officielle de sa place ou de l'institution, avec la raison) et son historique : source nommée, période, dernière mise à jour, nombre de séances, page officielle quand elle existe.
- **ADM-03** — Les **modules de formation et les contenus pédagogiques**.
- **ADM-04** — Les **données utilisées par les modèles d'IA**.
- **ADM-05** — Les **scénarios de stress testing**.
- **ADM-06** — Les **paramètres des simulations**.
- **ADM-07** — Les **modèles d'IA** utilisés par la plateforme.
- **ADM-08** — Les **résultats des simulations**.
- **ADM-09** — Les **utilisateurs et leurs performances**.
- **ADM-10** — Les différents **scénarios de marché**.
- **ADM-11** — Consulter les **statistiques globales** de la plateforme.
- **ADM-12** — **Superviser le fonctionnement** de la plateforme.
  *Acceptation (ADM) :* console d'administration avec un écran par élément (liste, recherche, création, modification, archivage ; pour ADM-02, ni création ni caractéristiques financières) ; modèles IA : versions, métriques, activation, ré-entraînement ; statistiques : utilisateurs actifs, ordres, concours, usage des modules ; supervision : état des services, erreurs, latence (Grafana) ; chaque action d'administration est auditée.

---

## 11. Benchmark des simulateurs existants [fin du sujet]

- **REF-01** — Se familiariser avec les salles de marché et les simulateurs en s'inscrivant à l'un des simulateurs recommandés.
  - En français : goldenboys.fr · boursematch.com · fun-trades.com · traderon-line.com · nettrader.fr · jeudebourse.com · bourse-academie.com
  - En anglais : stocktrak.com · virtualtrader.co.uk · vivatrader.com · marketwatch.com/game · howthemarketworks.com · optionshouse.com/virtual · weseed.com · nobletrading.com
  *Acceptation :* `docs/benchmark.md` : pour chaque site, accessible ou non à ce jour, fonctionnalités, points forts, points faibles, ce que notre plateforme fait mieux ; si un site est fermé, le noter et ajouter une alternative actuelle. **Inscription effective sur au moins un simulateur actif**, avec date, captures d'écran (`docs/captures/ref-01/`) et observations consignées dans `docs/benchmark.md`.

---

## 12. Fonctionnalités originales (ajouts de l'équipe — N.B. du sujet)

À construire **après** la couverture complète des sections 0 à 11, en Phase 11, sauf EXT-07 et EXT-08 intégrées dès le début, et EXT-11 construite à l'étape 2 de la feuille de route vers la Phase 5. EXT-14 à EXT-16 ont été validées par l'utilisateur le 31/10/2026.

- **EXT-01 — Machine à remonter le temps** : rejouer une crise réelle (2008, mars 2020, hausse des taux de 2022) en accéléré et y trader. Renforce FOR-05, ANA-03.
- **EXT-02 — Duel contre l'IA** : l'utilisateur et l'agent jouent le même scénario avec le même capital ; classement et débriefing. Renforce FOR-06, IA-AGT-04.
- **EXT-03 — Coach de débriefing** : après chaque position fermée, explication simple de ce qui s'est passé et détection des biais (sur-trading, effet de disposition, absence de stop-loss). Renforce FOR-07, XAI.
- **EXT-04 — Marché tunisien** : TUNINDEX, quelques valeurs de la BVMT et paires en dinar (TND), données historiques importées ou simulation calibrée étiquetée. Originalité locale.
- **EXT-05 — Filtre de conformité islamique** des portefeuilles : filtrage inspiré des normes AAOIFI, seuils paramétrables, à valider avec l'encadrant. Relie le trading à ST-BNK.
- **EXT-06 — Laboratoire de courbe des taux** : Nelson-Siegel et Vasicek pour pricer les obligations du simulateur. Renforce ANA-02, RSK-02.
- **EXT-07 — Audit chaîné et vérifiable** : écran de vérification d'intégrité du journal d'audit. Renforce SEC-07.
- **EXT-08 — Interface guidée et glossaire central** (remplace le « Mode Découverte / Mode Pro », décision du 28/10/2026). Renforce CTX-02, UI-01.
  *Acceptation :* un seul mode, guidé ; un glossaire central (un seul endroit, en français simple, un exemple chiffré par terme) alimente toutes les bulles « C'est quoi ? » et sera réutilisé par l'Académie ; aucun réglage de mode ni de palette dans l'interface.
- **EXT-09 — Assistant pédagogique conversationnel** (optionnel, désactivable) : répond aux questions de vocabulaire en s'appuyant sur les leçons de l'Académie ; branché via un adaptateur, aucune dépendance obligatoire à un service payant.
- **EXT-10 — « Pourquoi ce prix bouge ? »** (ajoutée le 31/10/2026, Phase 11) : un mouvement de prix inhabituel est relié automatiquement aux actualités, au calendrier économique et, à partir de la Phase 7, à une explication XAI. Renforce IA-PRD-03, IA-SNT-01, UI-06, XAI-INT-01.
  *Acceptation :* un mouvement est « inhabituel » selon une règle écrite et testée (par exemple un rendement hors de l'intervalle habituel de l'instrument), jamais à la main ; sur la fiche actif, il est marqué sur le graphique et expliqué par les actualités et les événements du calendrier économique de la même fenêtre de temps, chacun avec sa source, son heure et sa distance au mouvement ; à partir de la Phase 7, l'explication XAI du modèle s'y ajoute ; s'il n'y a aucun élément, l'écran le dit (« aucune explication trouvée »), sans inventer de cause ; un lien n'est jamais présenté comme une causalité prouvée ; utilisable au clavier.
- **EXT-11 — « La planète des marchés »** (ajoutée le 29/10/2026, construite à l'étape 2 de la feuille de route vers la Phase 5, avant la Phase 11) : carte du monde animée, en temps réel, en version interactive complète sur la page « Découvrir », sur la page « Marchés » et en version compacte en tête du tableau de bord. **Modifiée le 12/11/2026 (décision de l'utilisateur, ADR-063 D1) :** la planète n'est plus exigée sur la page d'accueil, refaite en page scroll-chorégraphiée (EXT-86) ; elle remplaçait le 05/11/2026 (ADR-033) le fond vivant décidé le 31/10/2026. Renforce UI-06, TRD-01, OBJ-03.
  *Acceptation :* chaque place de cotation du catalogue s'allume à son ouverture et s'éteint à sa clôture, à l'heure réelle (état calculé par le serveur, relu à chaque changement) ; la nuit avance avec le soleil ; flux lumineux discrets entre les places ouvertes ; au survol ou au clavier : nom de la place, heure locale, état (ouverte, fermée, pré-ouverture), variation du jour de son instrument repère (utilisateurs connectés), lien vers ses instruments ; données cartographiques du domaine public (Natural Earth), sources citées ; entièrement utilisable au clavier, avec une alternative textuelle (tableau des places) ; aucun prix pour les visiteurs non connectés ; mouvement réduit respecté ; ni décalage de mise en page ni tâche longue pendant ses animations.
- **EXT-12 — Rapport hebdomadaire du portefeuille** (ajoutée le 31/10/2026, Phase 11) : PDF généré automatiquement, expliqué en langage simple, exportable. Renforce UI-03, UI-05, TRD-04, RSK-02, UI-09.
  *Acceptation :* chaque semaine, un rapport par portefeuille est produit sans action de l'utilisateur (job asynchrone) et rangé dans « Mes analyses » ; il reprend la valeur, la performance, les positions, les ordres, le risque et les alertes de la semaine, chaque chiffre venant de l'API, au format fr-FR, devise explicite ; chaque section a une phrase d'explication en français simple ; données simulées ou de démonstration étiquetées ; téléchargeable en PDF accessible (titres, texte réel, ordre de lecture) ; l'avertissement « argent virtuel · aucun conseil en investissement » y figure.
- **EXT-13 — Visite guidée interactive de la plateforme** (ajoutée le 31/10/2026, Phase 11 et Phase 12) : utilisable aussi comme démonstration pendant la soutenance. Renforce CTX-02, OBJ-01, NFR-08.
  *Acceptation :* une visite pas à pas des écrans principaux, sur les vraies données de l'API, qui met en avant l'élément expliqué ; lancée à la demande et proposée à la première connexion ; quittable et reprenable à tout moment ; entièrement utilisable au clavier et lisible par les lecteurs d'écran ; mouvement réduit respecté ; un mode démonstration enchaîne les étapes de la soutenance sur un compte de démonstration, sans rien modifier des données réelles.
- **EXT-14 — Détecteur de surapprentissage** (ajoutée le 31/10/2026, Phase 11) : avertit quand une stratégie a été trop réglée sur le passé. Renforce ANA-04, ANA-05, FOR-04.
  *Acceptation :* chaque essai de réglage d'une stratégie sur un même instrument et une même période est compté ; les derniers 20 % de la période sont gardés comme test hors échantillon, jamais vus pendant le réglage ; l'écran montre côte à côte les résultats dans et hors échantillon, et le ratio de Sharpe dégonflé (Bailey et López de Prado, 2014, fiche dans `docs/formules.md` avec un exemple calculé à la main) ; un avertissement en français simple s'affiche quand l'écart dépasse une règle écrite et testée ; utilisable au clavier.
- **EXT-15 — Éventail des chemins possibles** (ajoutée le 31/10/2026, Phase 11) : montre qu'un backtest n'est qu'un chemin parmi d'autres. Renforce ANA-05, RSK-02, NFR-01.
  *Acceptation :* une stratégie est rejouée sur 200 historiques rééchantillonnés par blocs (bootstrap par blocs, graine fixe, fiche dans `docs/formules.md`) dans un job asynchrone avec progression ; l'écran montre l'éventail des courbes de valeur (5e, 50e et 95e centiles) et la distribution des rendements et des drawdowns (histogramme), avec la ligne « À retenir » et le badge « Synthétique » sur les chemins rééchantillonnés ; même modèle d'exécution que le backtest ; résultat rangé dans « Mes analyses ».
- **EXT-16 — Stratégie en marche réelle** (ajoutée le 31/10/2026, Phase 11) : une stratégie construite tourne sur les cotations en direct, dans un portefeuille virtuel. Renforce ANA-04, TRD-01, IA-AGT-04.
  *Acceptation :* l'utilisateur branche une stratégie de la bibliothèque ou du constructeur sur un portefeuille virtuel et un instrument, l'arrête à tout moment ; chaque ordre automatique passe par le même chemin qu'un ordre manuel (feu de risque, limites, modèle d'exécution unique, audit) et est expliqué en français (« acheté parce que… ») ; l'écart entre le backtest de la même période et la marche réelle est mesuré et affiché ; mêmes règles de décision que le backtest, sans biais d'anticipation ; jamais d'ordre hors des horaires de séance.


### Série du 07/11/2026 (EXT-17 à EXT-44, ajoutées avec l'autorisation explicite de l'utilisateur)

- **EXT-17 — Hypothèses à valider, affichées** : le filtre islamique et le stress testing montrent leurs hypothèses, chacune avec sa source. Renforce EXT-05, ST-MDL-01 à 05.
  *Acceptation :* seuils par défaut de la norme 21 de l'AAOIFI, stricts : dette portant intérêt / capitalisation < 30 %, liquidités et placements à intérêt / capitalisation < 30 %, revenus non conformes < 5 % ; trois seuils paramétrables, réglés sous permission et audités ; un critère sans donnée est dit « non mesuré », jamais réputé rempli en silence ; chaque hypothèse du stress testing est listée à l'écran avec sa valeur réelle et sa source ; partout la mention « hypothèse à valider par l'encadrant ».
- **EXT-18 — Base sans doublon ni donnée de test** : ce que voient les utilisateurs vient de `task seed`, pas des parcours automatiques. Renforce NFR-07, IA-SNT-01.
  *Acceptation :* un article n'existe qu'une fois par page, en HTTP comme en HTTPS, et un titre n'est analysé qu'une fois (contraintes d'unicité en base, testées) ; `task db:clean-test` retire, après sauvegarde, les comptes, scénarios, tarifs et produits créés par les parcours, sans toucher au journal d'audit ni à ce que crée `task seed` ; il se rejoue sans erreur et les parcours réels le lancent à la fin.
- **EXT-19 — Page d'accueil continuée** : la vidéo reste, son crédit part dans la page des sources. Renforce UI-01, EXT-11.
  *Acceptation :* la ligne de crédit de la vidéo n'est plus sur l'accueil ; elle figure dans une rubrique « Crédits » de la page des sources, avec auteur, plateforme et licence ; la page passe la boucle de design (trois largeurs, deux thèmes) ; aucune donnée codée en dur ; la vidéo n'est pas modifiée.
- **EXT-20 — Chiffres expliqués au clic** : dans « Quatre marchés, une seule salle », plus de fenêtre au survol. Renforce CTX-02, NFR-02.
  *Acceptation :* à côté de chaque chiffre, un bouton « ? » de taille tactile ouvre la fenêtre au clic ; rien ne s'ouvre au survol ; utilisable au clavier (Entrée, Espace), fermeture avec Échap ou un clic à l'extérieur, focus rendu au bouton ; nom accessible explicite ; utilisable au toucher à 390 px.
- **EXT-21 — Découvrir, pour tout le monde** : la page dit ce qu'est Floorlight à quelqu'un qui n'en a jamais entendu parler. Renforce OBJ-01, CTX-02.
  *Acceptation :* la page présente ce qu'est Floorlight, pour qui (débutant, étudiant, analyste, enseignant), ce qu'on y fait, le fonctionnement en 3 étapes, l'origine des données, la sécurité, une FAQ et un appel à l'action ; aucun partenaire, témoignage ou chiffre inventé, chaque nombre vient de l'API ; FAQ utilisable au clavier.
- **EXT-22 — Marchés : classes dans les filtres et colonnes triables** : Renforce UI-06, TRD-01.
  *Acceptation :* les boutons de classe et leurs nombres sont dans la barre des filtres, au même niveau que les autres ; « Dernier cours », « Variation » et les autres colonnes numériques se trient en ordre croissant et décroissant, par le serveur, sur tout le catalogue ; le tri et les filtres restent dans l'URL ; `aria-sort` exact ; temps de réponse conforme à NFR-01.
- **EXT-23 — Fiche instrument à onglets** : Renforce UI-06, ADM-02.
  *Acceptation :* barre d'onglets collante (Aperçu, Graphique, Technique, Fondamentaux, Actualités et sentiment, Prédiction IA, Données et provenance, Liens officiels) ; chaque onglet charge son contenu au clic, l'onglet est dans l'URL et survit au rechargement ; navigation au clavier selon le modèle des onglets ; un inventaire écrit avant la refonte est vérifié après : rien de ce qui existait n'a disparu, sur la fiche connectée comme sur la fiche publique.
- **EXT-24 — Registre des places boursières du monde** : Renforce TRD-01, TRD-02, EXT-11.
  *Acceptation :* la liste vient de sources officielles gratuites (ISO 10383 pour les codes MIC, membres de la World Federation of Exchanges, sites des places), citées avec date ; pour chaque place : nom, pays, code MIC, fuseau, horaires et jours fériés (ou la mention qu'ils ne sont pas connus), état ouvert ou fermé en direct calculé par le serveur, indice principal, site officiel avec lien ; ADR-016 et page des sources à jour.
- **EXT-25 — Indices et composants par import** : Renforce ADM-02.
  *Acceptation :* l'indice principal de chaque place et ses composants entrent par l'import, jamais à la main, quand une liste officielle gratuite existe ; sinon la fiche de la place le dit ; chaque instrument suit ADR-010 : sans source gratuite, il est simulé et étiqueté.
- **EXT-26 — Places intégrées partout** : Renforce UI-06.
  *Acceptation :* les places sont présentes dans les filtres de Marchés, la carte et l'horloge du monde, le tableau de bord, la recherche Ctrl+K, Stratégies, l'Agent IA et la Salle des jeux ; un parcours réel le vérifie.
- **EXT-27 — Gestion complète des utilisateurs** : Renforce ADM-01, ADM-09, SEC-06, SEC-07.
  *Acceptation :* l'administrateur recherche, filtre, crée, modifie, attribue les rôles, suspend et réactive, déverrouille, réinitialise le mot de passe (lien par e-mail, Mailpit en local) et la 2FA, déconnecte toutes les sessions, supprime avec confirmation, exporte en CSV, agit par lots et consulte l'historique d'audit de chaque utilisateur ; on ne peut ni retirer le dernier administrateur ni s'enlever son propre rôle ; chaque action est vérifiée côté serveur et auditée.
- **EXT-28 — Portefeuille d'exemple vivant** : Renforce UI-03, TRD-04, TRD-05.
  *Acceptation :* Trader, Portefeuilles et Historique sont remplis dès l'ouverture pour chaque compte de `task seed`, administrateur compris : positions ouvertes et fermées, ordres en attente et historique, valorisés en direct par le fil des prix ; créé par `task seed`, étiqueté « Exemple » ; argent virtuel ; rejouable sans doublon.
- **EXT-29 — Aucune page vide** : Renforce CTX-02, NFR-07.
  *Acceptation :* un inventaire liste chaque page encore vide pour chaque rôle ; chacune reçoit des exemples réalistes créés par `task seed` et étiquetés « Exemple » ; les états vides restent gérés pour un compte neuf.
- **EXT-30 — Mes analyses, claire** : Renforce UI-05.
  *Acceptation :* filtres (type, statut, date, instrument), statut lisible, comparaison de plusieurs analyses, réouverture du résultat, export ; tout vient de l'API ; états vide, chargement et erreur.
- **EXT-31 — Académie présentée pour les clients** : Renforce FOR-01 à FOR-03, UI-08.
  *Acceptation :* chaque parcours montre sa progression, son niveau, sa durée et la prochaine leçon conseillée, à partir de la progression réelle ; un débutant sait quoi faire en arrivant.
- **EXT-32 — Stratégies sans doublon, expliquées** : Renforce ANA-04, FOR-04.
  *Acceptation :* les doublons sont retirés et une garde testée empêche leur retour ; chaque stratégie dit en langage simple l'idée, quand elle marche, quand elle échoue.
- **EXT-33 — Choix de l'instrument sur tout le catalogue** : Renforce ANA-04, IA-AGT-01.
  *Acceptation :* backtesting et agent IA proposent tout le catalogue (1 082 instruments et plus), avec recherche et filtres par classe, place et devise ; un instrument sans historique suffisant est signalé avant le lancement ; utilisable au clavier.
- **EXT-34 — Rapport de fin de backtest expliqué** : Renforce ANA-05, XAI.
  *Acceptation :* le rapport explique le résultat avec ses chiffres : comparaison au buy and hold, meilleures et pires opérations, périodes décisives, effet des frais, origine du drawdown, et conclut en langage simple ; chaque phrase est calculée à partir des résultats, testée, jamais inventée ; export PDF accessible.
- **EXT-35 — Test de robustesse face à l'incertitude** : Renforce ANA-05, EXT-14, EXT-15.
  *Acceptation :* un job lance bootstrap par blocs des rendements historiques, chemins GBM et Merton calibrés, walk-forward, sensibilité aux paramètres et aux frais ; l'écran montre l'éventail des résultats, la probabilité de perte, les 5 % les pires et un verdict « robuste » ou « fragile » expliqué selon une règle écrite ; graine fixe, même modèle d'exécution ; formules dans `docs/formules.md` avec exemples à la main ; chemins étiquetés « Synthétique ».
- **EXT-36 — Agent IA expliqué, « Simulé » expliqué** : Renforce IA-AGT-01, CTX-02.
  *Acceptation :* chaque méthode d'apprentissage dit ce qu'elle apprend, ses forces, ses limites, quand la choisir ; partout où « Simulé » apparaît, une bulle ⓘ l'explique en une phrase simple, utilisable au clavier.
- **EXT-37 — Salle des jeux : situations réelles rejouées** : Renforce EXT-01, FOR-05.
  *Acceptation :* Jeudi noir 1929, Lundi noir 1987, bulle Internet 2000, crise de 2008, krach éclair 2010, dette de la zone euro 2011, Covid 2020, hausse des taux 2022 et d'autres crises documentées ; données réelles quand une source gratuite et autorisée existe ; sinon scénario simulé calibré sur des ordres de grandeur documentés, avec ses sources et l'étiquette « Simulé ».
- **EXT-38 — Salle des jeux : mondes fictifs** : Renforce FOR-05, FOR-06.
  *Acceptation :* marchés, entreprises et événements inventés pour comprendre un phénomène (bulle, panique, contagion, choc de taux, étude de marché) ; étiquette « Fictif » partout ; aucun nom réel.
- **EXT-39 — Salle des jeux : outils du joueur** : Renforce ANA-04, IA-AGT-04.
  *Acceptation :* ordres manuels, stratégies du module Stratégies, modèles mathématiques (GBM, Merton, retour à la moyenne…) et agent IA ; le même modèle d'exécution que le trading (spread, frais, glissement), portefeuille virtuel.
- **EXT-40 — Salle des jeux : niveaux, score et classement** : Renforce FOR-06, UI-08.
  *Acceptation :* un niveau est réussi si le joueur finit en gain en respectant la contrainte de risque annoncée au départ ; il ouvre alors le suivant ; niveaux regroupés en chapitres de difficulté croissante ; score cumulé (rendement, rendement ajusté du risque, drawdown), formule dans `docs/formules.md` avec un exemple à la main ; classement relié à l'Arène, sans doublon.
- **EXT-41 — Salle des jeux : rapport de fin de niveau** : Renforce FOR-07, EXT-03.
  *Acceptation :* à la fin de chaque niveau, un rapport « Ce qui s'est passé et pourquoi », avec ce que le joueur aurait pu mieux faire, calculé à partir de sa partie ; avertissement de simulation éducative.
- **EXT-42 — Harmonisation au niveau de référence** : Renforce UI-01, UI-03.
  *Acceptation :* tableau de bord et pages harmonisés : densité lisible, listes de suivi, carte de chaleur, plus fortes variations, horloge des places, calendrier macro ; principes des grandes plateformes, aucune copie ; chaque chiffre vient de l'API.
- **EXT-43 — Relecture à 768 px et critique indépendante** : Renforce NFR-03.
  *Acceptation :* chaque écran est relu à 768 px dans les deux thèmes ; une critique indépendante ne voit que les captures et la grille de `docs/02` §11 ; ses remarques justifiées sont corrigées.
- **EXT-44 — Documentation finale à jour** : Renforce NFR-08.
  *Acceptation :* `docs/rapport` (rapport technique, présentation, démo) et `docs/soutenance.md` décrivent l'état réel final ; rien n'est inventé.

### Série du 09/11/2026 (EXT-45 à EXT-55, ajoutées avec l'autorisation explicite de l'utilisateur)

Demande enregistrée mot pour mot dans `docs/demandes/2026-11-09-guide-et-corrections.md`.

- **EXT-45 — Guide de compréhension pour la soutenance** : Renforce NFR-08.
  *Acceptation :* `docs/rapport/guide-comprehension.md`, exporté en PDF, 20 pages au plus, en français facile, en tableaux ; il couvre le projet en une page, l'architecture et la raison de chaque technologie, la source et la nature de chaque donnée, chaque écran rôle par rôle (10 captures au plus), chaque modèle d'IA (données, préparation, méthode, protection contre la fuite d'information, référence, résultat, XAI, où le voir), les formules clés avec un exemple chiffré, la sécurité, les tests, la chronologie, les limites, 25 questions probables du jury avec leur réponse et un glossaire ; chaque fait vient du dépôt, une colonne « D'où ça vient » cite le fichier, l'ADR ou le lien officiel.
- **EXT-46 — Thème mémorisé sur toutes les routes** : Renforce NFR-04. *(Sans objet depuis le 12/11/2026 : EXT-88 fixe un thème par espace et retire le choix du thème.)*
  *Acceptation :* le thème choisi reste le même d'une page à l'autre et après rechargement, pour un visiteur comme pour un compte connecté ; il est appliqué avant le premier affichage (aucun flash du mauvais thème) ; un test le reproduit et le vérifie sur les routes publiques, client et administration.
- **EXT-47 — Salle des jeux : accès complet de l'administrateur** : Renforce EXT-40, ADM-08.
  *Acceptation :* pour un administrateur, tous les chapitres et tous les niveaux sont ouverts ; il peut jouer pour tester ; ses parties n'entrent jamais au classement ; vérifié côté serveur.
- **EXT-48 — Suivi des joueurs** : Renforce ADM-09, FOR-07.
  *Acceptation :* écran d'administration « Suivi des joueurs » : pour chaque utilisateur, leçons de l'Académie lues, niveaux joués, tentatives, score, niveau atteint, temps passé et dernière activité ; recherche, filtres et export CSV ; chaque chiffre vient de l'API.
- **EXT-49 — Contrôle de la Salle des jeux par l'administrateur** : Renforce ADM-06, ADM-10, SEC-07.
  *Acceptation :* l'administrateur ouvre ou ferme un niveau pour un utilisateur, remet sa progression à zéro, active ou désactive un niveau, et modifie le capital, la durée et la perte autorisée d'un niveau ; chaque action est vérifiée côté serveur (rôle, bornes) et écrite au journal d'audit.
- **EXT-50 — Connexion avec Google et Microsoft** : Renforce SEC-01.
  *Acceptation :* connexion OpenID Connect avec le flux code + PKCE (état et nonce vérifiés) ; un nouveau compte est créé au rôle TRADER ; un compte existant se relie depuis le profil ; aucune liaison automatique sur une adresse non vérifiée par le fournisseur (confirmation par un lien envoyé par e-mail) ; clés uniquement dans `.env` ; tests avec un faux fournisseur OIDC dans Docker ; guide `docs/guides/connexion-sociale.md` pour créer les clés gratuites.
- **EXT-51 — Sign in with Apple préparé** : Renforce SEC-01.
  *Acceptation :* le code existe derrière une configuration ; le bouton n'apparaît que si les clés sont présentes ; un ADR explique pourquoi il reste éteint à 0 € (programme développeur payant, domaine réel).
- **EXT-52 — E-mails de vérification et de sécurité** : Renforce SEC-01, SEC-05.
  *Acceptation :* confirmation de l'adresse à l'inscription, confirmation d'un changement d'adresse, confirmation de la liaison d'un compte, alerte de nouvelle connexion, alerte de changement de 2FA ; reçus dans Mailpit en local ; envoi réel optionnel par SMTP (Gmail, mot de passe d'application lu dans `.env`), documenté.
- **EXT-53 — Notifications en temps réel** : Renforce UI-08.
  *Acceptation :* une cloche dans la barre du haut avec le nombre de non lues ; notifications enregistrées en base et poussées par WebSocket : ordre exécuté ou rejeté, stop déclenché, alerte de prix, job terminé (backtest, stress test, entraînement), niveau réussi ou débloqué, résultat de concours, sécurité (nouvelle connexion, 2FA), annonce ; panneau avec « marquer comme lu », « tout marquer comme lu », filtre par type et lien vers l'écran concerné ; page « Toutes les notifications ».
- **EXT-54 — Préférences de notification** : Renforce EXT-53.
  *Acceptation :* pour chaque type, l'utilisateur choisit : dans l'application, par e-mail, ou désactivé ; le choix est respecté côté serveur.
- **EXT-55 — Annonces de l'administration** : Renforce ADM-01, SEC-07.
  *Acceptation :* l'administrateur envoie une annonce à tous ou à un rôle et voit ce qui a été envoyé ; chaque envoi est audité.

### Programme de la semaine du 10/11/2026 (EXT-56 à EXT-85, ajoutées avec l'autorisation explicite de l'utilisateur)

Demande enregistrée mot pour mot dans `docs/demandes/2026-11-09-semaine.md`. Le lot A termine la série du 09/11 (EXT-53 à EXT-55 et la partie 5) et n'ajoute pas d'exigence.

**Lot B — Les prix réels**

- **EXT-56 — Cause du « Simulé » sur les valeurs cotées** : Renforce UI-06, règle d'or 19.
  *Acceptation :* la cause pour laquelle KO et d'autres valeurs connues affichent « Simulé » est trouvée sur la plateforme réelle, reproduite par un test et corrigée ; si le fil différé tombe, l'écran garde le dernier vrai cours avec son heure et la mention « fil interrompu », jamais un prix simulé à la place ; KO, AAPL, MSFT et un indice montrés en « Différé » avec leur heure, en capture.
- **EXT-57 — Santé des sources dans Supervision** : Renforce ADM-12, ADM-02.
  *Acceptation :* pour chaque source de données : dernière réception, nombre d'instruments couverts, état ; chaque chiffre vient de l'API.
- **EXT-58 — Audit de provenance des prix** : Renforce ADM-02, règle d'or 19.
  *Acceptation :* `docs/audit-provenance-prix.md` donne, par classe d'actif et par place, le nombre d'instruments par nature (officielle, différée, calculée, simulée) et, pour chaque instrument simulé, la raison exacte.
- **EXT-59 — Le maximum de valeurs réelles** : Renforce UI-06, ADM-02 (ADR-010).
  *Acceptation :* sources gratuites et autorisées seulement (BCE et BCT pour les devises, EIA et FRED pour les matières premières, US Treasury, BCE et Bundesbank pour les taux, obligations calculées à partir des taux officiels, cotation différée pour tout instrument qui a un symbole chez le fournisseur, par requêtes groupées, avec cache et rotation, symboles manquants corrigés) ; une valeur quotidienne affiche sa date, une valeur différée son heure ; aucun mouvement simulé ajouté à un vrai prix ; « Simulé » seulement sans source gratuite et autorisée, avec la raison dans la bulle ⓘ.
- **EXT-60 — Nature de la valeur sur Marchés** : Renforce EXT-59.
  *Acceptation :* sur Marchés, un filtre « Nature de la valeur » et, en haut, le pourcentage d'instruments réels ; avant et après chiffrés ; ADR-010, la page des sources et le guide de compréhension à jour.

**Lot C — Fondations : clarté et beauté**

- **EXT-61 — Texte minimaliste sur tout le site** : Renforce UI-01, NFR-08.
  *Acceptation :* une idée par phrase, des phrases courtes, de l'air ; le détail dans des explications à la demande (bulle ⓘ, panneau « Comment c'est calculé »), jamais en pavés.
- **EXT-62 — Objectif de chaque page** : Renforce UI-01, NFR-08.
  *Acceptation :* en haut de chaque page, une ligne visible « À quoi sert cette page » et ce qu'on peut y faire ; vérifié sur toutes les routes.
- **EXT-63 — Nouvelle typographie** : Renforce UI-01 (`docs/02`).
  *Acceptation :* une police d'affichage, une police de texte et une police mono à chiffres tabulaires, gratuites, lisibles avec les accents français ; échelle, interlignes et espacements revus ; ADR.
- **EXT-64 — Images réelles sous licence libre** : Renforce UI-01.
  *Acceptation :* les icônes décoratives sont remplacées par de petites images réelles (sections, cartes, états vides, Académie, Salle des jeux, stress testing) sur toutes les pages ; icônes gardées pour les commandes ; sources libres seulement (Pexels, Unsplash, Pixabay, Wikimedia Commons), crédits dans la page des sources, WebP ou AVIF, chargement différé, style cohérent.
- **EXT-65 — Logo de chaque instrument** : Renforce UI-01, UI-06.
  *Acceptation :* un petit logo à côté de chaque instrument partout où il apparaît : logos de Wikidata et de Wikimedia Commons avec leur licence et un cache local, drapeaux libres pour les devises, une image par matière première, drapeau de la place pour les indices, monogramme propre sinon.
- **EXT-66 — Seulement des places qui ont des données** : Renforce EXT-24.
  *Acceptation :* les places sans instrument ni information disparaissent de l'affichage ; le registre complet reste dans l'administration ; aucune page vide dans le site.
- **EXT-67 — Connexion et inscription en écran partagé** : Renforce SEC-01, EXT-50.
  *Acceptation :* page fixe, sans footer ni défilement ; formulaire d'un côté, petite vidéo libre de l'autre (en pause si `prefers-reduced-motion`) ; connexion Google et Microsoft vérifiée de bout en bout avec le faux fournisseur, puis avec les vraies clés dès qu'elles sont dans `.env` ; ce qui attend les clés est dit clairement.
- **EXT-68 — Références de design appliquées en principes** : Renforce UI-01, UI-02 (`docs/02`).
  *Acceptation :* barre du haut, cartes défilantes, grilles de quatre cartes, footer à colonnes, tableau de suivi, tableau de bord d'investissement et version sombre inspirés des références en principes seulement : aucune copie de nom, de slogan, d'image ou de mise en page exacte, jamais de faux badge, réseau social, auteur ou chiffre ; identité Floorlight gardée dans les deux thèmes.

**Lot D — Stress testing**

- **EXT-69 — Stress testing qui répond à toutes les questions** : Renforce ST-SCN-01, ST-BNK-01 à ST-BNK-03, ST-MDL-01 à ST-MDL-07, ST-RES-07.
  *Acceptation :* le site répond lui-même, avec des schémas et peu de texte : pourquoi un stress test, ce qu'est un scénario, quels indicateurs et pourquoi, chaque variable, ce qui fait une « hausse des taux », les données (stabilité, défaut, créances douteuses, indices, références), le choix des banques avec leur site officiel et celui de chaque source, les modèles, leur test et leur base de données.
- **EXT-70 — Les vraies années** : Renforce ST-RES-04, ST-RES-07.
  *Acceptation :* « année 1 », « année 2 »… remplacées par les vraies années à l'écran, dans les exports et dans le rapport.
- **EXT-71 — Scénarios de stress et seuils dans la section Stress testing** : Renforce ST-SCN-01, ADM-05.
  *Acceptation :* l'écran est déplacé dans la section Stress testing et explique pourquoi, comment, ce qu'il fait et d'où vient chaque valeur.
- **EXT-72 — Rapport de stress test détaillé** : Renforce ST-RES-01 à ST-RES-07.
  *Acceptation :* le PDF exporté est très détaillé, soigné, et répond à toutes les questions d'EXT-69 ; toute la section est relue et chaque erreur corrigée.

**Lot E — Marchés**

- **EXT-73 — Chaque valeur de Marchés expliquée en un clic** : Renforce ANA-01, IA-PRD-01, IA-PRD-03, IA-PRD-04, UI-07.
  *Acceptation :* chaque indicateur, tableau et valeur calculée s'explique en un clic (méthode, données, source, norme, petit exemple) ; en particulier le régime de marché et les séances inhabituelles (méthode, seuils), le Z-score, la « Tendance prévue par l'IA » et les cinq modèles (construction, entraînement, usage) ; minimaliste à l'écran.

**Lot F — Trader**

- **EXT-74 — « Votre ordre » expliqué** : Renforce TRD-01, TRD-02, FOR-01.
  *Acceptation :* chaque champ du ticket expliqué (ce que c'est, d'où vient chaque valeur : prix, spread, frais) et un guide simple « comment trader ici ».
- **EXT-75 — Carnet d'ordres simulé** : Renforce TRD-02, UI-07.
  *Acceptation :* carnet en tableau (achat, prix, vente) avec la profondeur, un graphique de profondeur, les dernières transactions, le spread en direct et les statistiques de la séance ; simulé autour du dernier prix, cohérent avec le modèle d'exécution, étiqueté « Simulé ».
- **EXT-76 — Analyse d'un ordre du portefeuille d'exemple** : Renforce TRD-03, EXT-28.
  *Acceptation :* les ordres sont compréhensibles et expliqués ; un clic ouvre une fenêtre d'analyse complète : raison, moment, prix, frais, résultat, graphique avec l'entrée et la sortie, risque au moment de l'ordre.

**Lot G — Stratégies, Agent IA, Mes analyses, Modèles d'IA**

- **EXT-77 — Stratégies et backtesting expliqués** : Renforce ANA-03 à ANA-05.
  *Acceptation :* quel outil, comment et pourquoi chaque résultat est obtenu, avec le moins de texte possible.
- **EXT-78 — Agent de trading IA expliqué** : Renforce IA-AGT-01 à IA-AGT-04.
  *Acceptation :* ce qu'est cette IA, ce qu'on en fait et pourquoi, le service où elle tourne, son fonctionnement et ses données d'apprentissage.
- **EXT-79 — Export CSV détaillé de « Mes analyses »** : Renforce UI-09, EXT-21.
  *Acceptation :* tous les paramètres, la provenance, les versions, les résultats étape par étape et l'horodatage, avec un dictionnaire des colonnes.
- **EXT-80 — Modèles d'IA (administration) expliqués** : Renforce ADM-07, ADM-04.
  *Acceptation :* pourquoi la page existe, quand on en a besoin, à quoi elle sert, comment et sur quels critères les modèles ont été choisis.

**Lot H — Académie, Salle des jeux, Arène**

- **EXT-81 — Académie guidée pour un débutant** : Renforce FOR-01 à FOR-03.
  *Acceptation :* beaucoup moins de texte, des images et des graphiques partout, guidée pas à pas, compréhensible par un jeune débutant.
- **EXT-82 — Salle des jeux guidée, en temps compressé** : Renforce FOR-05, EXT-37 à EXT-41.
  *Acceptation :* chaque scénario guidé, avec chandeliers japonais, images et « ce qui s'est passé et pourquoi » ; temps compressé (vitesses au choix, pause) ; à la fin, le niveau suivant s'ouvre.
- **EXT-83 — Arène expliquée** : Renforce FOR-06.
  *Acceptation :* ce que c'est, comment ça marche, ce qu'on y trouve et pourquoi chaque choix ; l'utilisateur sait toujours où il est et ce qu'il va faire.

**Lot I — Dali**

- **EXT-84 — Dali, l'assistant du site** : Renforce EXT-09.
  *Acceptation :* icône dans la barre du haut ; répond sur les écrans, les chiffres, les méthodes, les sources et la façon de faire, à partir de nos contenus (guide, glossaire, formules, ADR, objectifs des pages, sources) ; cite toujours la page ou le document ; dit quand il ne sait pas ; aucun conseil en investissement ; respecte les rôles ; moteur à 0 € justifié par un ADR, avec un repli qui marche toujours ; reprend l'assistant actuel s'il le remplace.

**Lot J — Finitions**

- **EXT-85 — Finitions de tout le site** : Renforce NFR-08, EXT-43, EXT-44.
  *Acceptation :* toutes les pages repassées par la boucle de design avec les références d'EXT-68 ; chaque page a son objectif, ses explications, ses images et ses logos, et tout fonctionne ; guide de compréhension, rapport, présentation et `docs/soutenance.md` à jour ; tableau final de toute la demande, point par point.

**Accueil scroll-chorégraphié (demande du 12/11/2026, ajoutée avec l'autorisation explicite de l'utilisateur)**

- **EXT-86 — Accueil scroll-chorégraphié, registre Didone** : la page d'accueil refaite d'après la spécification de design du 12/11/2026 (technique et registre repris, contenu propre à Floorlight). Renforce UI-01, EXT-19, EXT-20, EXT-62, NFR-02, NFR-10 ; modifie EXT-11.
  *Acceptation :*
  - **registre** : une seule famille serif (Bodoni Moda) et une police script trois fois au plus ; filets, aucun arrondi, aucune ombre, aucun dégradé ; ni rose ni violet ; l'accent du logo, rationné (moments script, numéros, chiffres du tableau, barre de progression, un seul bouton) ; le reste du site ne change pas ;
  - **structure** : trois étages épinglés (ouverture avec photo en `multiply` et mot-logo jamais coupé, vidéo révélée du bas vers le haut sous un titre en `difference`, quatre marchés au vrai nombre d'instruments à côté d'une capture du tableau de bord) entre trois bandes (phrase sur trois colonnes, tableau « Ce que vous trouvez ici » à vrais chiffres lus dans l'API, Salle des jeux comprise, questions en `details` natifs) ;
  - **mouvement** : un seul gestionnaire de défilement limité par `requestAnimationFrame` ; un seul IntersectionObserver ; titres découpés en mots ;
  - **données** : rien d'inventé, chaque nombre lu dans l'API, avec son « ? » (EXT-20) ;
  - **mouvement réduit** : ni épinglage ni mots découpés, révélation sans masque et titre en mélange normal ;
  - **mise en page** : aucun débordement à 320, 390, 768, 1 280 et 1 440 px ;
  - **contraste** : AA partout, titre en `difference` compris, mesuré ;
  - **Lighthouse de l'accueil sur téléphone** : performance ≥ 90, accessibilité 100, CLS 0 ;
  - **images** : AVIF ou WebP sous licence libre, différées hors du premier écran, créditées sur la page des sources ;
  - **tests** : composant, mouvement réduit, débordement à toutes les largeurs, parcours e2e ; boucle de design ; ADR.

**Identité unique, tableau de bord professionnel, clarté maximale (demande du 12/11/2026, ajoutée avec l'autorisation explicite de l'utilisateur)**

- **EXT-87 — Peu de texte, jamais serré** : Renforce UI-01, NFR-02, NFR-03.
  *Acceptation :*
  - **en-tête identique sur chaque page** : un titre de 2 à 4 mots, une seule ligne « à quoi sert cette page » de 12 mots au plus, 3 actions principales au plus ;
  - **dans l'application** : aucun paragraphe visible ; libellés de 3 mots au plus, phrases de 15 mots au plus ; 120 mots visibles au plus au premier écran, hors données des tableaux ; le reste derrière ⓘ, « Comment c'est calculé » ou un volet repliable ;
  - le chiffre ou le graphique qui répond à la question de la page vient en premier ;
  - **de l'air** : 16 px au moins entre deux blocs de texte, interligne de 1,4 au moins, aucune donnée sous 12 px ;
  - **tests automatiques sur toutes les routes**, à 1 440, 768 et 390 px, dans `task check` et bloquants : aucun chevauchement entre deux textes visibles (boîtes englobantes), aucun texte coupé (débordement caché, points de suspension sur un libellé clé), budget de mots du premier écran respecté, en-tête complet.
- **EXT-88 — Une seule identité, un thème fixe par espace** : Renforce UI-01, EXT-86 ; modifie NFR-04 et EXT-46.
  *Acceptation :*
  - la partie publique suit le registre de l'accueil (Didone, fond plâtre, encre presque noire, accent doré, filets fins, aucun arrondi) : Découvrir, Marchés publics, Places, Académie publique, Sources, À propos, connexion et inscription (page fixe, sans pied de page, formulaire et petite vidéo) ;
  - l'application (après connexion) suit le registre du tableau de bord d'EXT-89 et partage avec la partie publique le logo, l'accent doré et la police des titres ;
  - aucun bouton de thème : clair pour la partie publique, sombre pour l'application ; la synchronisation du thème et ses tests sont retirés ; `docs/02` et `CLAUDE.md` §12 sont à jour (le sujet officiel n'exige pas le choix du thème, vérifié le 12/11/2026) ;
  - Dali et la cloche des notifications n'apparaissent que dans l'application.
- **EXT-89 — Tableau de bord de niveau professionnel, cadre de toute l'application** : Renforce UI-02 à UI-05, EXT-68 ; d'après les principes d'une capture de référence, sans son nom, ses textes, ses données, son avatar ni ses éléments crypto.
  *Acceptation :*
  - fond presque noir, cartes à peine plus claires, bordures de 1 px, rayons de 16 à 20 px, aucune ombre lourde ; un seul accent doré ; vert et rouge pour les seuls gains et pertes ; grands chiffres aux décimales atténuées ;
  - barre latérale repliable : logo et devise courte, recherche en pilule, entrées en petites majuscules, entrée active en pilule claire, groupes titrés, liste de suivi compacte en bas (logo, symbole, prix, variation) aux vraies données ; icônes en petites images en couleur d'un seul jeu sous licence libre, de 20 à 24 px, chacune avec son nom accessible et son crédit dans les sources ;
  - barre du haut : puces en pilules (état du marché, mode des données, alertes), un seul bouton principal blanc en pilule, puis Dali, la cloche et le compte ;
  - ligne de contexte : le portefeuille choisi et ses badges, puis des onglets soulignés ;
  - rangée héros : carte « Gain / perte » en fines barres verticales (or pour les gains, gris pour les pertes), feu de risque en pilule et 4 valeurs clés ; à côté, la valeur du portefeuille en très grand, sa variation, une courbe fine sur grille pointillée avec réticule, et les périodes 1J, 1S, 1M, 3M, YTD, 1A, 5A, Tout ;
  - bande de 6 à 8 indicateurs séparés par des filets : libellé court avec ⓘ, grand chiffre, petite variation, mini-graphique en barres ;
  - tableau d'historique : recherche, chiffres alignés à droite en police mono, Achat et Vente en petites pilules, résultat coloré ;
  - sur téléphone, un dock flottant en bas (5 icônes et la recherche) ;
  - le même cadre sur le tableau de bord d'administration puis sur chaque page de l'application, inventaire des routes fait avant et coché après ; rien ne disparaît : ce qui sort du premier écran va dans un onglet ou un volet.
- **EXT-90 — Accueil : résumé des marchés, économie, nouvelle image** : Renforce UI-01, OBJ-03, EXT-86 ; respecte ADR-010 et ADR-034.
  *Acceptation :*
  - section « Résumé des marchés » dans le registre de l'accueil : grands indices en cartes (nom, valeur, variation, mini-courbe), plus fortes hausses et baisses, matières premières, devises, taux à 10 ans ; chaque valeur porte sa nature et son heure ou sa date ; ce qu'un visiteur n'a pas le droit de voir affiche « visible après connexion », jamais un prix inventé ;
  - section « Économie » : inflation, taux directeur, chômage et croissance des grandes économies (dont États-Unis, zone euro, Tunisie) et le calendrier macroéconomique ; sources officielles seulement, avec la date et le lien de chaque valeur ;
  - l'image de « Quatre marchés, une seule salle » remplacée : trois candidates (dont une capture du nouveau tableau de bord et des photos sous licence libre), la meilleure choisie avec la critique indépendante, captures avant et après.
- **EXT-91 — Stress testing compris en 5 secondes** : Renforce ST-RES-01 à ST-RES-07, EXT-69.
  *Acceptation :*
  - en entrant : une phrase « On simule une crise sur une banque pour voir si elle reste solide » ; un schéma en 4 étapes (Banque → Crise (choc) → Effets sur ses indicateurs → Verdict) ;
  - le verdict d'abord : « Résiste » ou « Fragile » en grand, le chiffre clé avant et après (solvabilité, liquidité) et le seuil réglementaire bien visible ;
  - un mode « Démo guidée » : un bouton lance un scénario prêt sur une banque du panel et montre les 4 étapes une par une, une phrase courte chacune ;
  - le détail (variables, formules, sources, modèles) derrière ⓘ et les volets, jamais au premier écran ;
  - la critique indépendante répond « oui » à « Après 10 secondes, peux-tu dire ce que fait cette page ? ».
- **EXT-92 — Accueil fiable et lisible** (demande du 13/11/2026) : Renforce UI-01, EXT-20, EXT-86, EXT-90, NFR-01.
  *Acceptation :*
  - « Ouvrir le simulateur » toujours visible dans la barre de navigation, à toutes les largeurs, connecté ou non, pendant le chargement de la session comme après ; un test reproduit d'abord la disparition, le parcours e2e le vérifie ;
  - « Résumé des marchés » et « Économie » affichés en moins d'une seconde : cache côté serveur et instantané préparé à l'avance, jamais un calcul à chaque visite ; jamais de section vide : sans réponse fraîche, les dernières valeurs connues avec leur date ; pendant le chargement, des squelettes à la bonne taille ; temps de réponse mesuré avant et après, avec une capture ;
  - plus aucun bouton « ? » sur le site : le chiffre ou le mot lui-même ouvre la petite fenêtre d'explication ; il se signale par un soulignement pointillé discret et un curseur main ; c'est un vrai bouton (Entrée, Échap) et il marche au toucher ;
  - FAQ « Qui a construit Floorlight ? » : « Floorlight est construit par Mouhamed Ali ABIDI, avec l'accompagnement de ses deux encadrants, Mme Shema Essaddi et M. Mustapha Trabelsi. C'est le projet intégré d'ESPRIT, option Fintech, 2026-2027. », suivie du lien « À propos » ; la page À propos dit la même chose ;
  - la bande « En pleine lumière » du pied de page a une vidéo ou une image d'arrière-plan sous licence libre, assombrie (contraste AA), créditée dans la page des sources.
- **EXT-93 — Accueil : effets au défilement** (demande du 13/11/2026) : Renforce EXT-86, NFR-02, NFR-03.
  *Acceptation :*
  - tous les effets existants gardés, d'autres ajoutés, élégants et fluides (par exemple apparition section par section, chiffres qui comptent jusqu'à leur valeur, léger parallaxe des images, bande du résumé des marchés qui défile, barre de progression de lecture) ;
  - un seul gestionnaire de défilement limité par `requestAnimationFrame` ; `prefers-reduced-motion` respecté ;
  - Lighthouse téléphone de l'accueil à 90 au moins.
- **EXT-94 — Connexion et inscription : page fixe devant la vidéo** (demande du 13/11/2026) : Renforce EXT-88, EXT-67.
  *Acceptation :*
  - la page ne défile jamais, à aucune taille d'écran : aucune barre de défilement et rien de coupé à 1 440 × 900, 1 280 × 720, 768 × 1 024 et 390 × 667 ;
  - la vidéo en plein écran en arrière-plan ; le formulaire posé devant elle, dans un panneau lisible (contraste AA) ;
  - les phrases « Prix réels de sources publiques ou simulés, toujours signalés · argent virtuel · aucun conseil en investissement » et « Vidéo d'ambiance : Tima Miroshnichenko, Pexels » retirées de ces pages ; le crédit de la vidéo reste dans la page des sources ;
  - « Continuer avec Fournisseur de test » n'apparaît jamais au public : il n'existe que dans l'environnement de test.
- **EXT-95 — Connexion avec Google, Microsoft, Facebook et X** (demande du 13/11/2026) : Renforce SEC-01, EXT-50.
  *Acceptation :*
  - les quatre boutons toujours visibles sur la connexion et l'inscription ;
  - Facebook et X ajoutés au même mécanisme que Google et Microsoft (code d'autorisation + PKCE), testés avec le faux fournisseur ; si un fournisseur ne donne pas d'adresse e-mail vérifiée, l'utilisateur confirme son adresse par un lien envoyé par e-mail ;
  - tant que les clés d'un fournisseur ne sont pas dans `.env`, son bouton reste visible mais affiche « Ce fournisseur n'est pas encore activé » au lieu d'une erreur ;
  - `docs/guides/connexion-sociale.md` décrit les étapes gratuites pour Facebook et X ; ce qui marche de bout en bout et ce qui attend les clés est dit clairement.
- **EXT-96 — Mot de passe oublié, de bout en bout** (demande du 13/11/2026) : Renforce SEC-01, SEC-07.
  *Acceptation :*
  - « Mot de passe oublié » visible sur la page de connexion ;
  - e-mail avec lien (Mailpit en local) ; lien à usage unique qui expire ; nouveau mot de passe avec les mêmes règles qu'à l'inscription ; déconnexion des autres sessions ; action inscrite au journal d'audit ;
  - parcours e2e complet.
- **EXT-97 — Partie publique : un rôle par page** (demande du 13/11/2026, soir) : Renforce UI-01, EXT-21, EXT-29, EXT-87.
  *Acceptation :*
  - inventaire de tous les liens de la barre publique et du pied de page ; chaque page a un rôle unique, sans doublon : Marchés (catalogue public), Découvrir Floorlight (ce qu'est le site et ce qu'on y fait, en visuels), Comment fonctionne une salle de marché (récit illustré : front, middle et back office, les métiers, la vie d'un ordre, le rôle du risque, avec un schéma), Apprendre (entrée publique de l'Académie : parcours, leçon d'exemple, inscription), Sources et méthodologie (sources officielles et nature des valeurs, en court), À propos (projet, auteur, encadrants, ESPRIT, technologies) ;
  - les liens filtrés du pied de page (`?classe=EQUITY`, `FOREX`, `COMMODITY`, `BOND`, `INDEX`, `?place=BVMT`) arrivent sur Marchés avec le filtre actif et visible ; l'URL reste partageable ;
  - le Design system est présentable au visiteur ou retiré du pied de page public, décision expliquée ;
  - chaque page : contenu clair et intéressant, images, peu de texte, registre de l'accueil, objectif en une ligne (règle n° 1).
- **EXT-98 — Barre et liens selon la connexion** (demande du 13/11/2026, soir) : Renforce EXT-92, SEC-01. *(Remplace, pour un visiteur, le premier point d'EXT-92 : « Ouvrir le simulateur » n'est plus montré aux visiteurs.)*
  *Acceptation :*
  - visiteur : « Se connecter » (lien discret) et « Commencer gratuitement » (bouton principal), sans « Ouvrir le simulateur » ;
  - connecté : « Ouvrir le simulateur » (bouton principal) et l'avatar avec son menu (Profil, Se déconnecter), sans « Se connecter » ni « Commencer gratuitement » ;
  - pendant le chargement de l'état de connexion : place réservée, aucun clignotement, aucun bouton qui disparaît ; les deux états testés à toutes les largeurs ;
  - les liens « Simulateur » du pied de page (Tableau de bord, Trader, Portefeuilles, Stratégies, Mes analyses) mènent un visiteur à la connexion, puis à la page demandée une fois connecté.
- **EXT-99 — Boutons de connexion : un logo, un libellé** (demande du 13/11/2026, soir) : Renforce EXT-95.
  *Acceptation :* chaque bouton de fournisseur a un seul logo et le libellé « Continuer avec <fournisseur> » (le « X » n'apparaît plus deux fois) ; les quatre boutons vérifiés de la même façon.
- **EXT-100 — Panneaux, menus et fenêtres : le défilement reste à l'intérieur** (demande du 13/11/2026, soir) : Renforce NFR-02, NFR-03.
  *Acceptation :* le panneau des places de cotation (tableau de bord) a une liste à hauteur maximale avec son propre défilement, `overscroll-behavior: contain`, la page bloquée pendant l'ouverture, fermeture par Échap et clic extérieur ; le même contrôle sur tous les panneaux, menus et fenêtres de l'application.
- **EXT-101 — Notifications claires** (demande du 13/11/2026, soir) : Renforce EXT-53, EXT-54, UI-01.
  *Acceptation :* chaque notification commence par le module ou la page (avec son icône), qui (« Vous », ou l'utilisateur concerné pour un administrateur), ce qui s'est passé exactement avec l'objet et le chiffre clé, puis l'heure (ex. « Trader · Vous · Achat de 10 KO exécuté à 61,20 USD · 14:05 ») ; un clic mène à l'écran exact concerné ; les notifications répétitives sont regroupées.
- **EXT-102 — Profil professionnel** (demande du 13/11/2026, soir) : Renforce SEC-01, SEC-03, SEC-08.
  *Acceptation :*
  - photo : téléversement (formats et taille vérifiés, recadrage carré, redimensionnement, métadonnées EXIF retirées, stockage sûr) ou avatar choisi dans une galerie d'illustrations sous licence libre, dans le style des icônes de l'application ;
  - identité et rôle ; en un coup d'œil : performance du portefeuille, progression dans l'Académie, score de la Salle des jeux, badges ;
  - sécurité : mot de passe, 2FA, sessions actives, comptes reliés (Google, Microsoft, Facebook, X) ;
  - préférences : notifications par type, devise de référence ; données : export et suppression du compte.
- **EXT-103 — Dali comprend n'importe quelle question** (demande du 13/11/2026, soir) : Renforce EXT-84, EXT-08.
  *Acceptation :*
  - questions même mal écrites, en français, en anglais ou en derja tunisienne en lettres latines ; réponse dans la langue de la question, courte d'abord, détail sur demande ;
  - contexte : page actuelle, instrument ou écran ouvert ; rôle et données propres de la personne seulement (portefeuille, ordres, progression, analyses), droits vérifiés côté serveur ; rien de l'administration montré à un client ;
  - fil de la conversation gardé ; question de précision quand c'est ambigu ; proposition d'ouvrir le bon écran ; explication du graphique affiché ou d'un chiffre précis ;
  - réponses fondées sur les contenus du site (guide, glossaire, formules, ADR, objectifs des pages, sources) et ses données, source toujours citée ; « je ne sais pas » quand rien ne justifie une réponse ; aucun conseil en investissement ; instructions cachées dans les questions ignorées ;
  - moteur à 0 € : ADR comparant un modèle local gratuit (Ollama, petit modèle, mémoire et disque du Mac) et un service gratuit avec clé dans `.env` (limites, ce qui sort de la machine) ; le moteur actuel gardé comme repli qui marche toujours ; guide si une clé est à créer.
- **EXT-104 — Dali : qualité mesurée** (demande du 13/11/2026, soir) : Renforce EXT-103, NFR-06.
  *Acceptation :* un jeu d'au moins 80 questions variées (fautes, derja, anglais, questions vagues, questions sur la page ouverte, pièges), chacune avec la réponse attendue et sa source ; taux de bonnes réponses mesuré avant et après ; un test bloque toute régression.
- **EXT-107 — Fondations visuelles : typographie et organisation** (demande du 14/11/2026, soir) : Renforce UI-01, EXT-89, NFR-02.
  *Acceptation :* titres, texte et chiffres plus lisibles (échelle et interlignes revus, hiérarchie nette) ; grille, espacements, cartes, tableaux et graphiques harmonisés dans toute l'application ; états de chargement, vide et erreur soignés ; peu de texte, une idée par phrase, l'essentiel d'abord ; les tests de budget de mots, de chevauchement et de texte coupé restent bloquants.
- **EXT-108 — Une image ou une courte vidéo par page** (demande du 14/11/2026, soir) : Renforce EXT-107.
  *Acceptation :* une image ou une courte vidéo par page, ou par section quand elle aide à comprendre (bandeau de page, illustration de section, état vide) ; licence libre seulement, crédit dans les sources ; image AVIF ou WebP de 150 Ko au plus ; vidéo de 3 Mo au plus, sans son, avec image d'attente, en pause hors de l'écran, remplacée par l'image sur téléphone et si l'on réduit les animations.
- **EXT-109 — Effets au défilement dans l'application** (demande du 14/11/2026, soir) : Renforce EXT-107.
  *Acceptation :* apparition section par section, chiffres qui comptent jusqu'à leur valeur, en-têtes avec léger parallaxe, navigation de section collante, barre de progression sur les pages longues ; un seul gestionnaire de défilement ; `prefers-reduced-motion` respecté ; rien qui bouge au chargement.
- **EXT-110 — Pages principales au niveau des meilleures plateformes** (demande du 14/11/2026, soir) : Renforce EXT-89, EXT-107 à EXT-109.
  *Acceptation :* Tableau de bord, Marchés, fiche d'instrument, Trader, Portefeuilles et Historique reprennent les fondations, chacune avec son image, sa hiérarchie, ses chiffres clés en premier et ses explications derrière ⓘ ; Lighthouse téléphone 90 au moins sur le tableau de bord.
- **EXT-111 — Catalogue des parcours de l'Académie** (demande du 14/11/2026, soir) : Renforce FOR-01.
  *Acceptation :* cartes illustrées des parcours (niveau, durée, progression) ; prochaine leçon conseillée.
- **EXT-112 — Leçon de niveau professionnel** (demande du 14/11/2026, soir) : Renforce FOR-02, FOR-03.
  *Acceptation :* chapitres ; étapes illustrées (image, schéma animé ou courte vidéo) ; points à retenir ; quiz intégrés avec l'explication de chaque réponse ; exercice guidé dans le simulateur avec retour immédiat ; Lighthouse téléphone 90 au moins sur une leçon.
- **EXT-113 — Exercices, évaluations, scénarios, Arène et Salle des jeux guidés** (demande du 14/11/2026, soir) : Renforce FOR-03 à FOR-06, EXT-40.
  *Acceptation :* même niveau de soin que la leçon, guidés pas à pas, avec images.
- **EXT-114 — Progression et badges motivants** (demande du 14/11/2026, soir) : Renforce FOR-07, FOR-06.
  *Acceptation :* progression, badges et suivi visibles et motivants.
- **EXT-115 — Laboratoire, Risk Lab et administration au même niveau** (demande du 14/11/2026, soir) : Renforce EXT-107 à EXT-109.
  *Acceptation :* Stratégies, Agent IA, Mes analyses, Stress testing, Actuariat et les pages d'administration reprennent les fondations, au même niveau de finition.
- **EXT-116 — Historique des conversations avec Dali** (demande du 14/11/2026, soir) : Renforce EXT-84, SEC-00.
  *Acceptation :* chaque conversation de chaque utilisateur est enregistrée ; liste de ses conversations, reprise, renommage, suppression, export ; incluses dans l'export et la suppression du compte ; aucun administrateur n'en lit le contenu (seulement des compteurs) ; page de confidentialité mise à jour.
- **EXT-117 — Dali rapide** (demande du 14/11/2026, soir) : Renforce EXT-103, NFR-01.
  *Acceptation :* réponse affichée au fur et à mesure ; cache des réponses fréquentes par langue et version du contenu ; prompts plus courts ; recherches en parallèle ; gestion du quota avec priorité aux vraies conversations ; première phrase en moins de 2 s et réponse complète en moins de 6 s au 95e centile, mesurées avant et après sans consommer de quota inutilement.
- **EXT-118 — Dali connaît tout le site** (demande du 14/11/2026, soir) : Renforce EXT-84, EXT-103.
  *Acceptation :* corpus généré à partir du code et des documents (chaque route, chaque section, chaque bouton important, chaque formule, chaque source, chaque ADR, le guide de compréhension et le guide utilisateur), régénéré à chaque construction ; un test vérifie que chaque route et chaque section a ses passages.
- **EXT-119 — Dali mis en valeur** (demande du 14/11/2026, soir) : Renforce EXT-84.
  *Acceptation :* bouton « Demander à Dali sur cette page » dans chaque en-tête ; trois questions suggérées propres à chaque page ; carte d'accueil soignée ; panneau plus beau et plus lisible.
- **EXT-120 — Dali : réponses du modèle enregistrées, rejouées sans fournisseur ; mesure finale** (demande du 14/11/2026, soir) : Renforce EXT-104.
  *Acceptation :* les réponses du modèle sont enregistrées une fois, lors de la mesure finale des conversations (lundi soir, après la professeure, quota plein, une seule fois) ; un test les rejoue sans fournisseur à chaque changement et bloque toute baisse.

---

## 13. Exigences non fonctionnelles (ajouts de l'équipe)

- **NFR-01 — Performance** : prix affiché moins d'1 seconde après sa génération ; API p95 < 300 ms hors calculs longs ; calculs longs en jobs asynchrones avec barre de progression.
- **NFR-02 — Accessibilité** : WCAG 2.2 niveau AA, navigation au clavier, information jamais portée par la couleur seule.
- **NFR-03 — Responsive** : desktop prioritaire (≥ 1280 px), tablette correcte, mobile en consultation.
- **NFR-04 — Thèmes** : un thème fixe par espace, clair pour la partie publique, sombre pour l'application ; aucun bouton de thème *(modifiée le 12/11/2026 par EXT-88 ; auparavant : thèmes sombre et clair basculés par un bouton de la barre du haut, mémorisés dans le profil)*. Une seule palette gain / perte (docs/02 §3) : la couleur n'est jamais le seul signal, flèches ▲ ▼ et signes + / − toujours affichés (NFR-02). *(Décision du 28/10/2026 : la palette pour daltoniens est retirée.)*
- **NFR-05 — Observabilité** : logs JSON, correlation-id de bout en bout, métriques Prometheus, tableau de bord Grafana, healthchecks.
- **NFR-06 — Tests** : couverture ≥ 80 % sur le domaine et les formules, tests de bout en bout des parcours critiques, CI verte obligatoire.
- **NFR-07 — Déploiement** : toute la plateforme démarre avec une commande ; données de démonstration et un compte par rôle via `task seed`.
- **NFR-08 — Documentation** : README pas à pas, architecture (C4 niveaux 1 et 2), OpenAPI, ADR, formules, guide utilisateur, guide de soutenance.
- **NFR-09 — Reproductibilité ML** : graines, versions des données et des modèles, suivi MLflow.
- **NFR-10 — Avertissement** : bandeau visible sur chaque écran, qui dit d'où viennent les prix dans le mode actif, puis « argent virtuel · aucun conseil en investissement » (décision du 28/10/2026, remplace « Simulateur éducatif — aucun conseil en investissement »). Exception (décision du 05/11/2026) : la page d'accueil n'a pas ce bandeau ; l'avertissement y reste discret, dans le pied de page, et dans l'espace connecté avant le premier ordre.
  *Acceptation :* mode Réel différé : « Prix réels de sources publiques, en direct ou différés selon la source ; instruments sans source réelle simulés et signalés » ; mode Simulé, repli sur le Simulé ou fil arrêté : prix simulés ou figés, dits comme tels ; mode Rejeu : « Prix historiques rejoués » ; mode inconnu (avant la connexion) : « Prix réels de sources publiques ou simulés, toujours signalés ». Jamais un prix simulé présenté comme réel (règle d'or 6). Quand toutes les cotations viendront de sources officielles (étape « données réelles et officielles »), le texte du mode Réel différé deviendra « Prix réels issus de sources officielles et publiques (en direct ou différés selon la source) ».
- **NFR-11 — Base de données hébergée** : en préproduction et en production, PostgreSQL est hébergé sur **Supabase** (ajout du 27/10/2026, Phase 2B).
  *Acceptation :* Supabase sert uniquement d'hébergeur PostgreSQL, l'authentification de la Phase 2 est conservée ; un schéma et un rôle par service conservés (`core`, `market`, `ai`, `risklab`) ; migrations Flyway et Alembic appliquées automatiquement au déploiement ; Data API de Supabase désactivée ; connexion chiffrée en TLS via le pooler ; identifiants uniquement en variables d'environnement et secrets ; sauvegarde et restauration documentées ; le développement local et les tests restent sur le PostgreSQL de Docker.
- **NFR-12 — Mise en ligne** : la plateforme est accessible en ligne (ajout du 27/10/2026, Phase 2B).
  *Acceptation :* URL publique en HTTPS ; déploiement automatique par GitHub Actions à chaque push sur `main`, seulement si la CI est verte ; un environnement de préproduction distinct de la production.
- **NFR-13 — Référencement (SEO)** : les pages publiques sont trouvables par les moteurs de recherche (ajout du 27/10/2026, Phase 2B).
  *Acceptation :* pages publiques (accueil, présentation, benchmark, aperçu de l'Académie) pré-rendues et indexables ; titre, meta description, Open Graph, données structurées, `sitemap.xml`, `robots.txt`, URL lisibles ; score Lighthouse SEO ≥ 95 ; pages connectées en `noindex` ; procédure Google Search Console documentée.
