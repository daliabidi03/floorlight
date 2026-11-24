# 05 — UX, UI, réactivité et accessibilité

Audit EXT-238 · commit `732163e6` · image web `0a0d1cd8d57d` · 24/11/2026.

**Méthode.** (1) Mesures automatiques sur la plateforme réelle, pour chaque page et son rôle, à **1 440, 1 024, 768 et 390 px** (script de captures : débordement horizontal, textes visibles sous 12 px, erreurs et avertissements de la console, requêtes en échec, réponses 429, temps jusqu'au réseau calme, titres) ; (2) `task audit:site` du dépôt (axe-core dans les deux thèmes, quatre largeurs, liens, textes, console) ; (3) Lighthouse téléphone, quatre catégories, médiane de 3 ; (4) lecture des captures selon la grille de `docs/02` § 11.

**Limite d'indépendance.** Les notes du § 6 sont celles de l'auteur du code, pas d'un sous-agent (voir `09` § 5). Elles viennent **après** les mesures automatiques et ne les remplacent pas ; pour cinq pages, les notes indépendantes d'EXT-236-R2 (sous-agents, images seules, 23-24/11) sont rappelées à côté.

## 1. Langage visuel

| Jeton | Référence de la mission | Thème de l'application (`styles/terminal.css`) | Écart |
|---|---|---|---|
| Fond | `#080D16` | `#080d16` | — |
| Surfaces | `#101927` / `#121C2B` | `#101927` / `#142033` | surface 2 un peu plus claire |
| Émeraude (gain) | `#00C98B` | `#00c98b` | — |
| Négatif (perte) | `#F04458` | `#f14b5e` | à peine plus clair |
| Texte | `#F5F7FA` | `#f5f7fa` | — |
| Texte atténué | `#8493A7` | `#a5b1c2` (et `#7b899e` pour le texte « faible ») | plus clair que la référence : meilleur contraste sur le fond |
| Bleu (action) | `#4C8DFF` | `#4c8dff` | — |
| Typographie | Inter ; chiffres en JetBrains Mono | `Inter Variable` ; `JetBrains Mono Variable` | — |
| Couleur de l'IA | — | `#9574e9` (violet, bouton Dali, panneaux d'IA) | ajout documenté (ADR-096) |

L'espace public (accueil, Découvrir, Apprendre, Sources, À propos) a sa propre identité claire (Atkinson Hyperlegible, thème « didone ») : c'est voulu (EXT-88, ADR-096) et vérifié pixel par pixel par `public-pixels.spec.ts` dans la suite d'interface.

Règles de couleur vérifiées par les tests du dépôt (`semantic-text-colors.test.ts`, `terminal-tokens.test.ts`) : vert et rouge réservés aux gains, pertes et sens d'ordre ; un seul bouton principal bleu ; « Passer un ordre » émeraude dans l'en-tête (ADR-105 D1).

## 2. Composants communs qui limitent l'Intelligence Lab (rapport EXT-236 § 7.7 et EXT-236-R2 § 11)

| Limite notée | Composant | Partagé ? | Autres pages qui l'utilisent (imports, 24/11) |
|---|---|---|---|
| Journal des décisions de l'agent | `DecisionJournal` | non (propre à l'Agent IA) | — |
| Explications SHAP | `ExplainCard`, `DivergingBars`, `HorizontalBars` | oui | `ExplainCard` : actuariat (2), Agent IA, portefeuilles, prédictions (4) ; `HorizontalBars` : Académie (5), actuariat (2), administration (6), Agent IA |
| Filtres de Mes analyses | dans `AllAnalysesPanel` | non | — |
| Étapier | `StepChain` | oui | Académie, Agent IA, Arène, prédictions, Structuration (2) |
| Tableaux sur téléphone | `DataTable` → `DataTableCards` | oui | 17 fonctionnalités : administration (30 tableaux), Stratégies (11), Mes analyses (9), Portefeuilles (9), actuariat (6), scénarios (4), Académie, Arène, Salle des jeux, Marchés, Trader… |
| Bouton désactivé lu « actif assombri » | `Button` | oui | toute l'application |
| Listes déroulantes en 16 px | `SelectField` | oui | toute l'application |
| Thème du graphique des bougies | `PriceChart` | oui | Marchés (fiche), Trader, Agent IA |

Conséquence : améliorer `DataTable` (cartes sur téléphone), `Button` (état désactivé) et `SelectField` profiterait à la plupart des écrans ; `DecisionJournal` et les filtres de Mes analyses ne concernent que leur page.

## 3. En-tête à 1 440 px : « Demander à Dali » et le profil

Lecture du code puis des captures (§ 4) :

- **Dali** : le libellé « Demander à Dali » n'est visible que si la barre du haut mesure au moins 88 rem (1 408 px), soit un écran d'environ 1 650 px avec la barre latérale (`DaliButton.tsx:31`). À 1 440 px comme à 1 280 px (portables 13 pouces), il ne reste qu'une **étincelle violette** dans un carré, sans info-bulle visible (le nom existe pour les lecteurs d'écran). Un nouveau venu ne peut pas deviner qu'elle ouvre un assistant : **réponse : non, pas sûrement** (AUD-17).
- **Profil** : le nom et le rôle apparaissent à partir de 81 rem de barre (≈ 1 540 px d'écran) ; en dessous, un rond avec les **initiales**, nommé « Mon compte : nom » pour les lecteurs d'écran. Convention répandue : **réponse : oui**.

## 4. Mesures automatiques par page et par largeur

Captures du 24/11, 11:05 → 11:25, comptes de démonstration, thème de chaque espace, pages pleines (planches : `captures/`, une par page et par rôle, quatre largeurs côte à côte). Les deux « échecs » de Marchés sont des requêtes de cotations annulées par l'application elle-même quand la liste change (`net::ERR_ABORTED`), pas des erreurs.

**78 pages × rôles mesurées à 4 largeurs** (312 captures) : débordement horizontal sur 0 ; textes visibles sous 12 px sur 0 ; messages de console sur 0 ; requêtes en échec (hors 401 attendus) sur 1 ; réponses 429 : 0 ; captures en erreur : 0.

| Page (rôle) | Débordement max | Textes < 12 px (max) | Console (erreurs, avert.) | Requêtes API en échec | 429 | Réseau calme (1 440 px) |
|---|---|---|---|---|---|---|
| `/` (visiteur) | 0 | 0 | 0 | 0 | 0 | 1,1 s |
| `/about` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/academy` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/academy/advanced-strategies` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/academy/evaluations/BEGINNER` (trader) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/academy/learners` (instructeur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/academy/learners/ce9e1c84-3a70-4069-b86d-46a5525250bb` (instructeur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/academy/lessons/la-salle-de-marche` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/academy/progress` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/academy/scenarios` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/academy/scenarios/runs/25937e4d-f62e-4369-9649-654e24013994` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/actuarial` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/ai-data` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/ai-models` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/announcements` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/audit-log` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/learning-content` (instructeur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/learning-content` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/learning-content/lessons/la-salle-de-marche` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/learning-content/new-lesson` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/market-data` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/market-scenarios` (instructeur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/market-scenarios` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/players` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/results` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/role-preview` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/simulation-settings` (admin) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/admin/statistics` (admin) | 0 | 0 | 0 | 0 | 0 | 1,0 s |
| `/admin/stress-scenarios` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/supervision` (admin) | 0 | 0 | 0 | 0 | 0 | 0,9 s |
| `/admin/users` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/admin/users` (admin) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/ai-agent` (trader) | 0 | 0 | 0 | 0 | 0 | 1,2 s |
| `/arena` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/arena` (instructeur) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/arena/competitions/947acf33-f81c-48d1-b7a4-a13207703a4f` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/dali` (trader) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/dashboard` (trader) | 0 | 0 | 0 | 0 | 0 | 1,0 s |
| `/dashboard` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/dashboard` (instructeur) | 0 | 0 | 0 | 0 | 0 | 1,0 s |
| `/dashboard` (admin) | 0 | 0 | 0 | 0 | 0 | 0,9 s |
| `/dashboard` (debutant) | 0 | 0 | 0 | 0 | 0 | 0,9 s |
| `/discover` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/discover/trading-floor` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,9 s |
| `/forgot-password` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,5 s |
| `/game-room` (trader) | 0 | 0 | 0 | 0 | 0 | 0,8 s |
| `/learn` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/learn/lecon-exemple` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/login` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/markets` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/markets` (trader) | 0 | 0 | 0 | 2 : échec net::ERR_ABORTED /api/v1/quotes?symbol=1378&symbol=AAL, échec net::ERR_ABORTED /api/v1/quotes?symbol=DELL&symbol=LIT | 0 | 2,9 s |
| `/markets/KO` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/markets/KO` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/markets/UST-2031` (trader) | 0 | 0 | 0 | 0 | 0 | 1,5 s |
| `/markets/places` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/markets/places` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/markets/places/XPAR` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/my-analyses` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/my-analyses` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/notifications` (trader) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/page-qui-n-existe-pas` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/portfolios` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/portfolios` (trader) | 0 | 0 | 0 | 0 | 0 | 0,8 s |
| `/portfolios/6aeea4e3-1ace-4d8c-be38-57cab0d4e240` (trader) | 0 | 0 | 0 | 0 | 0 | 1,3 s |
| `/profile` (trader) | 0 | 0 | 0 | 0 | 0 | 1,0 s |
| `/register` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,5 s |
| `/sources` (visiteur) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/strategies` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/stress-testing` (trader) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/stress-testing` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/stress-testing/published` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/stress-testing/results/8f34553f-ce85-4795-b4da-0610e55d8ab1` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/stress-testing/scenarios-and-thresholds` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/structuring` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/structuring?onglet=builder` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/trade` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |
| `/trade` (analyste) | 0 | 0 | 0 | 0 | 0 | 0,6 s |
| `/transactions` (trader) | 0 | 0 | 0 | 0 | 0 | 0,7 s |

## 5. Lighthouse téléphone (24/11, médiane de 3)

Mesures de 11:27 à 11:41, `lighthouse@13.5.0` dans le Chromium de Playwright, session ouverte par l'écran de connexion, **quatre catégories** (copie du script du dépôt avec `best-practices` et `seo` en plus), charge sur 1 minute attendue sous 6 avant chaque page. Le premier passage est toujours froid (70 à 82).

| Page (compte) | Passages | Médiane | Médiane du 23/11 (PR #94) | Accessibilité | Bonnes pratiques | SEO | CLS | FCP / LCP / TBT |
|---|---|---|---|---|---|---|---|---|
| `/dashboard` (trader) | 72, 91, 93 | **91** | 93 | 100 | 100 | 91 | 0,002 | 878 / 2 007 / 339 ms |
| `/markets` (trader) | 74, 94, 94 | **94** | 93 | 100 | 100 | 91 | 0 000 | 804 / 1 902 / 274 ms |
| `/trade` (trader) | 70, 99, 97 | **97** | 93 | 100 | 96 | 92 | 0 020 | 803 / 1 747 / 194 ms |
| `/portfolios` (trader) | 72, 95, 97 | **95** | — | 100 | 96 | 91 | 0 000 | 801 / 1 893 / 252 ms |
| `/transactions` (trader) | 77, 96, 95 | **95** | — | 100 | 100 | 91 | 0 000 | 891 / 1 873 / 241 ms |
| `/strategies` (trader) | 73, 94, 97 | **94** | 98 | 100 | 96 | 91 | 0 000 | 877 / 2 004 / 273 ms |
| `/ai-agent` (trader) | 73, 94, 94 | **94** | 94 | 100 | 100 | 91 | 0 000 | 799 / 1 892 / 281 ms |
| `/my-analyses` (trader) | 79, 98, 98 | **98** | 97 | 100 | 100 | 91 | 0 000 | 802 / 1 896 / 135 ms |
| `/structuring` (trader) | 82, 99, 98 | **98** | 99 | 100 | 100 | 92 | 0 000 | 836 / 1 966 / 127 ms |
| `/academy` (trader) | 82, 98, 98 | **98** | — | 100 | 100 | 92 | 0 046 | 798 / 2 041 / 121 ms |
| `/game-room` (trader) | 82, 99, 99 | **99** | — | 100 | 100 | 92 | 0 000 | 795 / 1 733 / 104 ms |
| `/arena` (trader) | 76, 99, 99 | **99** | — | 100 | 96 | 92 | 0 000 | 799 / 1 890 / 72 ms |
| `/stress-testing` (analyste) | 79, 98, 98 | **98** | — | 100 | 100 | 91 | 0 014 | 804 / 1 901 / 150 ms |
| `/actuarial` (analyste) | 74, 97, 95 | **95** | — | 100 | 96 | 92 | 0 076 | 828 / 2 102 / 178 ms |
| `/admin/users` (administrateur) | 80, 99, 99 | **99** | 98 | 100 | 96 | 92 | 0 000 | 798 / 1 887 / 123 ms |
| `/admin/audit-log` (administrateur) | 81, 98, 98 | **98** | — | 100 | 96 | 92 | 0 000 | 843 / 1 939 / 118 ms |
| `/admin/statistics` (administrateur) | 72, 90, 88 | **88** | — | 99 | 100 | 92 | 0 000 | 864 / 1 833 / 445 ms |
| `/` (visiteur, `task lighthouse`) | 85, 89, 90 | **89** | — | 100 | — | — | 0 | 2 637 / 3 162 / 0 ms |

**Lecture.**
- **Seuil de 90** : tenu sur les 17 pages de l'application (`/admin/statistics` : 88 sous charge, **95** sur machine calme, § 5 bis) ; accueil public **non vérifiable** pendant l'audit (89 puis 84, deux fois sous forte charge).
- **Objectif de 95** : manqué par le tableau de bord (91), Marchés (94), Stratégies (94, 98 la veille), Agent IA (94). Cause commune : le temps de blocage (TBT 273 à 339 ms), comme le 23/11 (`06` § 4.1). Trader passe de 93 à 97 d'un jour à l'autre : l'écart entre deux mesures sur cette machine atteint 4 points.
- **Accessibilité** : 100 partout sauf `/admin/statistics` (99 : titre `h3` sans `h2` avant, AUD-36).
- **Bonnes pratiques** : 96 sur 7 pages (signalement CSP de Chrome, AUD-35), 100 ailleurs.
- **SEO** : 91-92 partout, à cause de `robots.txt` absent (AUD-34) ; sans enjeu pour une application connectée.
- **Accueil** : la perte vient de l'affichage initial (FCP 2,6 s, LCP 3,2 s), pas du JavaScript (TBT 0).

### 5 bis. Nouvelles mesures

| Page | Première mesure | Nouvelle mesure | Conclusion |
|---|---|---|---|
| `/admin/statistics` (administrateur) | 72, 90, 88 → **88** (11:40, charge 16) | 78, 95, 96 → **95**, accessibilité 99, TBT 243 ms (12:23, machine calme) | seuil tenu ; l'écart venait de la charge ; accessibilité 99 confirmée (AUD-36) |
| `/` accueil public (visiteur) | 85, 89, 90 → **89** (11:41, juste après la mesure précédente, charge ≈ 16) | 80, 90, 84 → **84** (12:29, charge 1 minute 374 : simulateur iOS d'un autre projet lancé sur la machine) | **non vérifiable** pendant l'audit : aucune des deux mesures n'a eu lieu sur machine calme ; à refaire (`task lighthouse`, machine calme). La perte porte sur l'affichage initial (FCP 2,6 s, LCP 3,2 s), pas sur le JavaScript |

## 6. Notes de lecture (grille de `docs/02` § 11)

Lecture des planches et de captures agrandies, après les mesures automatiques. Notes **de l'auditeur, auteur du code** (voir la limite en tête) sur cinq critères : hiérarchie / lisibilité / densité et défilement / cohérence / réactivité. Pour Stratégies, Agent IA, Mes analyses et Structuration, la note indépendante d'EXT-236-R2 est rappelée.

| Page | Lecture | 
|---|---|
| `/dashboard` | Hiérarchie nette (salutation, « Où en suis-je ? », chiffres du portefeuille, valeur et répartition, pouls du marché) ; à 768 px la barre latérale passe en icônes, à 390 px tout s'empile proprement. Défauts : « 0,0 % » à côté de « +0,03 % » (AUD-30) ; Dali en pictogramme seul à 1 440 px (AUD-17) ; Salle des jeux à 0 pour le compte de démonstration. Note de l'auditeur (hiérarchie / lisibilité / densité / cohérence / réactivité) : 8 / 7,5 / 7 / 8 / 8. |
| `/markets` | Rangée de chiffres de la plateforme, liste avec provenance ligne par ligne (« délai non publié », « temps réel »), veille des marchés à droite ; dense mais ordonné ; à 390 px la liste passe en cartes. Note : 8 / 8 / 7 / 8 / 8. |
| `/markets/:symbol` | En-tête de l'instrument, onglets, graphique en chandeliers, cotation, alerte, horaires, caractéristiques ; provenance écrite sous le graphique. Défaut visible : « Volume de la séance 29 988 173 » dans la bande de cotation contre 490 466 774 dans la bougie du même jour (AUD-03). Note : 8 / 8 / 7 / 8 / 7,5. |
| `/trade` | Ticket à gauche, zone de l'instrument à droite ; état initial clair (« Choisissez un instrument »). À 1 440 × 900, le feu de risque est caché sous le pied fixe du ticket (AUD-31) ; liste de suivi vide pour le compte de démonstration. Note : 7,5 / 8 / 7 / 8 / 8. |
| `/portfolios` | Synthèse par portefeuille avec courbe et spectre de répartition ; badges « Concours », « Exemple ». Note : 8 / 8 / 7,5 / 8 / 8. |
| `/portfolios/:portfolioId` | Quatre chiffres clés, performance contre le S&P 500 avec tableau des périodes, puis positions, risque, journal ; très long à 390 px (17 390 px). Badge « Simulé » (argent virtuel) à côté du titre, « Réel différé » sur la performance. Note : 8 / 8 / 6,5 / 8 / 7. |
| `/transactions` | Chiffres de l'historique, filtres compacts, registre ; la première ligne est la vente AAPL à 221,49 USD du rejeu (AUD-01) ; frais à 4 ou 5 décimales (AUD-33). Note : 8 / 7 / 8 / 7,5 / 8. |
| `/strategies` | Trois colonnes à 1 440 px (réglages, espace de backtest, journal), état vide en cinq étapes ; stratégie en direct listée. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8,5 / 8 / 8 / 8). |
| `/ai-agent` | Configuration, performance comparée (« Ne bat pas sa référence sur le test »), analyse du modèle (SHAP, LIME, limites), fiche du modèle ; très long à 390 px (13 537 px). Note : 8 / 7,5 / 6,5 / 8 / 7 (critique indépendante EXT-236-R2 : 8 / 8,5 / 7,5 / 7,5 / 8). |
| `/my-analyses` | Historique filtrable à gauche, aperçu à droite ; seulement deux analyses pour le trader de démonstration. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8 / 8 / 7,5 / 8). |
| `/structuring` | Trader : onglet « Portefeuilles modèles » vide (« Aucun portefeuille modèle pour l'instant ») ; analyste : construction en deux panneaux, propre. Note : 8 / 8 / 8 / 8 / 8 (critique indépendante EXT-236-R2 : 8 / 8,5 / 8 / 8 / 8). |
| `/stress-testing` | Chaîne d'étapes, banque, scénario, sévérité, grande tuile « Lancer le test » en vert (AUD-32) ; le verdict affiché est celui du dernier test (07/11, anciens profils pédagogiques, étiquetés « Simulé »), sous une banque réelle sélectionnée. Note : 7,5 / 8 / 7 / 7 / 8. |
| `/stress-testing/published` | État vide clair, bouton d'export désactivé ; parcours de transparence dessous ; fil d'Ariane complet différent des autres pages (AUD-32). Note : 7,5 / 8 / 7 / 7 / 8. |
| `/actuarial` | Parcours guidé « De la donnée à la ruine » avec la source du jeu (freMTPL2), puis onglets métier. Note : 8 / 8 / 7,5 / 8 / 8. |
| `/academy` | Prochaine étape mise en avant, question libre, fiches des classes d'actifs. Note : 8 / 8 / 8 / 8 / 8. |
| `/game-room` | Score cumulé, niveaux réussis, chapitres et niveaux (fermés tant que le précédent n'est pas réussi) ; tout à 0 pour le compte de démonstration. Note : 8 / 8 / 8 / 8 / 8. |
| `/arena` | Étapes d'un concours, concours listés avec dates et capital, explication du score (formule) ; le « Concours de démonstration » n'a aucun inscrit. Note : 8 / 8 / 7,5 / 8 / 8. |
| `/admin/users` | Tableau des comptes avec tri, colonnes, vues, export ; la liste commence par le compte de test « Parcours chiffres » créé par l'audit du site (avant nettoyage). Note : 8 / 8 / 8 / 8 / 8. |
| `/admin/statistics` | Chiffres d'usage et graphique des ordres ; « Clients réels » compte en fait les comptes de test (AUD-28). Note : 8 / 8 / 8 / 8 / 8. |
| `/admin/supervision` | Quatre services et leurs bases, mesures Prometheus, latence p95 du gateway (90 ms) ; clair. Note : 8,5 / 8 / 8 / 8 / 8. |
| `/admin/simulation-settings` | Mode actuel et fournisseurs, puis changement de mode ; aucun avertissement sur l'effet d'un changement de mode sur les ordres en attente (AUD-01). Note : 8 / 8 / 8 / 8 / 8. |
| `/admin/audit-log` | Vérification d'intégrité en tête, recherche, filtres, registre avec empreintes. Note : 8 / 8 / 8 / 8 / 8. |
| `/dali` | Panneau de conversation pleine largeur et « Ce qu'il sait faire / Ce qu'il ne fait jamais » ; ne dit pas que la question part chez un fournisseur externe (AUD-25). Note : 8 / 8 / 8 / 8 / 8. |
| `/academy/learners` | Tableau des élèves, 200 clients synthétiques marqués « Démonstration ». Note : 8 / 8 / 8 / 8 / 8. |

**Constats transversaux.**
- Le langage visuel est homogène dans l'application (en-tête, sur-titre, cartes, tableaux, badges de provenance, bulles « C'est quoi ? ») ; deux écarts : le stress testing garde un fil d'Ariane complet et une tuile d'action verte (AUD-32).
- Densité : les pages d'analyse (portefeuille, Agent IA) deviennent très longues sur téléphone (13 500 à 17 400 px de haut à 390 px) ; rien ne déborde, mais l'essentiel n'est pas toujours dans le premier écran.
- Les pages vides des comptes de démonstration (portefeuilles modèles, stress tests publiés, Salle des jeux, annonces, liste de suivi) disent clairement qu'elles sont vides et comment les remplir : l'état vide est bien traité ; c'est la préparation de la démonstration qui manque (AUD-10).
- Honnêteté visible : « Simulé », « Exemple », « Réel différé », « délai non publié », « Visible après connexion » (licence Yahoo pour les visiteurs), « Ne bat pas sa référence sur le test » ; la contradiction à corriger est celle du portefeuille d'exemple (AUD-01) et des volumes (AUD-03).

## 7. Accessibilité (WCAG 2.2 AA)

| Contrôle | Résultat (24/11) | Statut |
|---|---|---|
| Lighthouse, catégorie accessibilité | 100 sur toutes les pages mesurées (§ 5) | Conforme |
| axe-core par `task audit:site`, visiteur, thème réel (clair) | 0 violation | Conforme |
| axe-core, thème sombre forcé sur les pages publiques | 15 contrastes insuffisants, dans un thème qu'aucun visiteur ne voit (thème fixe depuis EXT-88) | Sans effet pour l'utilisateur ; outil à corriger (AUD-26) |
| axe-core, parties client et administrateur | `audit:site` arrêté à la connexion (AUD-26) ; rejoué avec le mot de passe : 1 violation dans le thème réel (AUD-38) | § 7 bis |
| Parcours axe « … respecte WCAG 2.2 AA » | plateforme réelle (série du 24/11) : Marchés, Découvrir, accueil, planète, vitrine, **5 verts** ; suite d'interface (réponses simulées) : **13 verts**, dont Trader, Portefeuilles, identité, cadre de l'application, paramètres de simulation | Conforme ; ces 8 derniers ne tournent pas sur la plateforme réelle |
| Navigation au clavier (lien d'évitement, barre latérale) | parcours `navigation.spec.ts` vert | Conforme |
| Textes visibles sous 12 px | 0 sur 312 captures | Conforme |
| Noms accessibles des boutons-icônes de l'en-tête | présents (« Demander à Dali », « Mon compte : nom ») ; libellé visible absent à 1 440 px (AUD-17) | Conforme pour les lecteurs d'écran ; P3 pour les voyants |
| Débordement horizontal | 0 à 1 440, 1 024, 768 et 390 px sur 78 pages × rôles ; 8 px à 320 px sur `/markets/places` (AUD-27) | Conforme à 390 px |

### 7 bis. axe-core sur l'application (rejeu de `audit:site` avec le mot de passe)

`npx playwright test e2e/site-audit.spec.ts --grep "client|administrateur"`, mot de passe en variable d'environnement, 11:46 → 12:17 : exploration complète cette fois (client 9,5 min, administrateur 20,3 min), quatre largeurs et axe dans les deux thèmes sur chaque page visitée.

| Rôle | Constats | Dans le thème réel de la page | Dans un thème que personne ne voit | Autres |
|---|---|---|---|---|
| Client | 11 | **1** : `label-content-name-mismatch` sur `/portfolios` (bouton « Affiché », AUD-38) | 8 contrastes (sombre forcé sur des pages publiques), 1 nom/libellé (clair forcé) | débordement de 6 px à 320 px sur `/markets/places` (AUD-27) |
| Administrateur | 9 | **0** | 8 contrastes (sombre forcé sur des pages publiques) | même débordement à 320 px |

**Bilan accessibilité** : sur toutes les pages explorées par les trois rôles, **une seule violation axe dans le thème que voient les utilisateurs** (AUD-38, niveau A, mineure) ; aucun débordement à 390 px et au-dessus. Constats bruts : `preuves/resultats/audit-site-roles-constats.json`.
