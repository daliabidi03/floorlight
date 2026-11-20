# Demande de l'utilisateur du 20/11/2026 au matin : design « Terminal institutionnel » et stress testing 100 % réel (EXT-181 à EXT-210)

> Enregistrée mot pour mot. Découpage, branches et suivi : section « Découpage » à la fin, et [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md) (EXT-181 à EXT-210).

```text
# MISSION EXT-181 → EXT-210 — Design « Terminal institutionnel » + Stress testing 100 % réel

Tu es un **Senior FinTech Product Designer, Lead UI/UX et Senior Full-Stack Engineer**. Tu travailles **sans t'arrêter** jusqu'à la fin de la mission : tu ne me poses pas de question. Quand un choix est ambigu, tu prends la décision la plus prudente, tu la notes dans un ADR, et tu continues.

Utilise les skills disponibles (frontend-design, dataviz, etc.) avant de dessiner une page ou un graphique.

---

## 0. RÈGLES ABSOLUES (rien ne passe avant)

1. **Point de départ.** La PR #69 (stress testing pro, EXT-161 à EXT-180) est déjà mergée le 20/11 à 1 h (f80a02ee).
   - Pars de `main` à jour.
   - Crée une branche par PR (voir section 8).
   - Mesure le disque (`df -k /` et disque interne de Docker) **avant chaque build**, et lance `docker builder prune -f` entre les familles.
2. **Le code existant est la référence technique.**
   - Pas de migration vers Next.js. Pas de shadcn, Zustand, TanStack, Framer Motion ou une autre librairie de graphiques si une solution équivalente existe déjà dans `apps/web`.
   - Tu réutilises d'abord. Tu n'ajoutes une dépendance que si elle manque vraiment, et tu le justifies dans un ADR.
3. **Aucune route supprimée ni renommée.**
   - `navigation.ts` reste la source unique de vérité.
   - Les routes citées dans la section 3 sont indicatives : tu gardes les routes réelles du projet.
   - Si un alias est utile, tu ajoutes une redirection, sans rien retirer.
4. **RBAC « ni plus ni moins ».**
   - Les 4 rôles (TRADER, INSTRUCTOR, ANALYST, ADMIN) et leurs permissions actuelles ne changent pas.
   - La matrice route × rôle, le test IDOR et le test de sabotage doivent rester verts.
5. **Aucune donnée inventée.**
   - Chaque chiffre affiché vient de l'application ou d'une source officielle citée avec lien et date.
   - Ce qui est simulé porte la mention « Simulation ».
   - Ce qui est estimé porte la mention « Estimé ».
   - Une prédiction IA n'est jamais présentée comme certaine.
   - Si une donnée n'existe pas, tu affiches un état vide honnête, jamais un chiffre de démonstration.
6. **Marque : Floorlight.** Pas de « MARKET FLOOR ». Pas de logos de marques tierces : on évite les problèmes de droits et les 429 sur les logos. Pour les banques, tu affiches le nom réel, le drapeau ou le code pays, et un monogramme.
7. **Contraintes machine** (MacBook Air, 0 €, dépôt privé) :
   - Jamais `docker volume prune`, `docker system prune` ou `docker image prune -a`. Ne réduis pas la limite disque de Docker.
   - Ne touche pas à `~/Library/Application Support/Claude`, `~/.gradle`, `~/Library/Android`, aux données Docker ni aux données MyTrainia.
   - Les clés restent dans `.env`, ne sont jamais commitées et jamais affichées.
   - Vérifications en local (ADR-032), sans minutes de CI GitHub.
   - **3 sous-agents maximum** pour toute la session.
8. **Déploiement** : conteneur par conteneur, avec un tag de rollback pour chacun. Si un professeur vient voir le site, aucun déploiement pendant sa visite.
9. **Budgets à ne pas dégrader** :
   - ≤ 15 requêtes par page (ADR-094), 0 réponse 429 ;
   - Lighthouse ≥ 90 et accessibilité 100 sur les pages mesurées ;
   - Dali : aucun conseil d'investissement, aucune donnée personnelle envoyée au fournisseur.

---

## 1. PARTIE A — Stress testing : tout est réel et nommé

### A1. « Lancer un stress test » : banques réelles uniquement

- **Supprime de la sélection toute banque anonyme ou fictive** (« Banque A », « Banque B », « Banque conventionnelle type », etc.).
  - Si le cahier des charges exige un profil « conventionnel » et un profil « non conventionnel », tu le représentes par une **vraie banque**. Par exemple, une banque cotée conventionnelle pour le premier profil, et Wifak ou une banque islamique publiant ses états financiers pour le second.
  - Une ancienne simulation enregistrée sur un profil fictif reste lisible dans l'historique, avec l'étiquette « Profil pédagogique (ancien) ». Elle ne peut plus être lancée.
- Le sélecteur de banque devient un **panneau de recherche professionnel**.
  - Il contient une recherche par nom et des filtres : Pays/zone, Type (Conventionnelle / Islamique), Source (CMF, EBA, Fed, BoE, …), Taille.
  - Chaque ligne affiche : **nom réel**, drapeau ou code pays, badge du type, total bilan, ratio de solvabilité publié, date des données, lien vers la source, et la mention « Publié » ou « Estimé ».
  - La banque est sélectionnée par défaut selon le rôle. Les dernières banques utilisées sont proposées en premier.
- Dans **toutes les vues** (comparaison entre pairs, tornado, rapport PDF, stress tests publiés, CSV), les banques apparaissent avec leur **nom réel**. Aucune anonymisation.
- Une banque exclue garde sa règle actuelle : elle est affichée mais pas stressée, avec la raison écrite (cas de BTE).
- **Exception unique** : l'histoire de démonstration (ADR-095 D4) garde sa **banque fictive C**. Ainsi, aucune vraie banque n'est montrée « fragile » sur un chiffre estimé.
  - Elle n'apparaît pas dans le sélecteur de lancement.
  - Elle porte partout l'étiquette « Banque fictive — démonstration ».
- Page des résultats : le chiffre clé « Dans le rouge, X sur Y » compte aussi une banque qui résiste. Remplace-le par **deux chiffres clairs**, « Fragiles » et « À surveiller », avec un test.

### A2. Plus de banques internationales (sources officielles uniquement)

1. Fais l'inventaire de ce qui existe déjà (64 banques EBA, 32 banques Fed, banques tunisiennes cotées).
2. Ajoute les banques couvertes par d'autres **exercices officiels publiés** :
   - en priorité, le stress test de la **Bank of England** (banques et résultats publiés) ;
   - puis tout autre superviseur dont les résultats par banque sont publics et téléchargeables.
3. Ajoute des **banques islamiques et régionales** (Maghreb, Golfe) uniquement si leurs **états financiers annuels sont publics**. Tu extrais les chiffres nécessaires, chaque chiffre avec sa page et son lien. Elles servent de comparables au profil non conventionnel.
4. Une banque n'entre que si chaque chiffre utilisé a une source vérifiable. Si une donnée manque, tu écris « Estimé » avec la méthode, ou tu n'ajoutes pas la banque. Tu documentes chaque exclusion.
5. Chaque banque a sa **fiche** :
   - identité (nom, pays, type, superviseur) ;
   - chiffres clés avec date ;
   - sources et liens ;
   - résultat officiel du superviseur, s'il existe, à comparer avec le résultat Floorlight.
6. La licence de chaque source est vérifiée et notée dans `services/risk-lab/app/data/README.md`. Ce qui reste incertain est marqué « à confirmer ».

### A3. Plus de crises rejouées (historiques réelles)

1. Fais l'inventaire des crises déjà présentes.
2. Ajoute les crises manquantes parmi la liste suivante, **seulement si les séries macro et financières sont trouvées sur des sources officielles** : FRED, Banque mondiale (WDI), FMI (WEO/IFS), BCE (Data Portal), Bank of England, BCT, INS Tunisie, Eurostat.
   - Mondiales : krach d'octobre 1987, crise obligataire de 1994, crise asiatique 1997, Russie/LTCM 1998, éclatement de la bulle internet 2000–2002, crise financière mondiale 2008–2009, crise des dettes souveraines de la zone euro 2010–2012, taper tantrum 2013, choc pétrolier et Chine 2014–2016, franc suisse 2015, Brexit 2016, COVID-19 2020, inflation et hausse des taux 2022, crise des gilts britanniques 2022, SVB et Credit Suisse 2023.
   - Tunisie : révolution 2011, attentats et choc touristique 2015, COVID-19 Tunisie 2020, dégradations de la notation souveraine.
3. Chaque crise a sa **fiche** :
   - période ;
   - déclencheur, en 2 lignes ;
   - trajectoire des variables (PIB, chômage, taux directeur, taux longs, indice actions, change, spreads, inflation) ;
   - ce qui est arrivé aux banques, avec des faits sourcés ;
   - liens vers les sources ;
   - un bouton « Rejouer sur une banque ».
4. Une crise sans données suffisantes n'est pas ajoutée. Tu la listes dans le rapport avec la raison.
5. Le moteur, les variables liées, l'explication des contributions (Shapley), les trajectoires sur 3 ans et la redirection vers l'espace de résultats fonctionnent à l'identique pour chaque nouvelle crise. Tu ajoutes des tests.

---

## 2. PARTIE B — Design system « Terminal institutionnel »

Cette partie concerne **uniquement l'application connectée**. La landing et les pages publiques ne changent pas (section 9).

La direction visuelle est celle d'un terminal financier institutionnel, à la Bloomberg ou TradingView, avec l'identité Floorlight. **Elle doit rester compréhensible pour tout le monde** : l'information est dense, mais il y a peu de texte.

### B1. Tokens (thème sombre principal)

| Token | Valeur de départ |
|---|---|
| Fond principal | #080D16 |
| Fond secondaire (sidebar) | #0D1522 |
| Surface | #101927 |
| Surface élevée | #142033 |
| Bordure | #253449 |
| Texte principal | #F5F7FA |
| Texte secondaire | #A5B1C2 |
| Texte atténué | #718096 (à éclaircir si le contraste échoue) |
| Positif | #00C98B |
| Négatif | #F04458 |
| Alerte | #F5A623 |
| Info / interactif | #4C8DFF |
| IA | #9270E8 |

- **Le contraste est vérifié pour chaque couple texte/fond**, au minimum 4,5:1 pour le petit texte (WCAG AA). Certains couples de départ sont limites, par exemple le texte atténué ou le rouge sur la surface élevée. Ajuste-les et note les valeurs finales dans le design system.
- Si un thème clair existe déjà, tu le conserves avec les mêmes tokens sémantiques.
- Une information n'est jamais transmise par la couleur seule : il y a toujours une icône ou un libellé (▲ ▼, « Gain », « Perte », « Alerte »).

### B2. Typographie et nombres

- **Inter** pour l'interface. **JetBrains Mono** pour les prix, %, quantités, horodatages et symboles.
- Les chiffres sont tabulaires (`font-variant-numeric: tabular-nums`) et alignés à droite dans les tableaux.
- Tu crées un seul module de formatage : devise, nombre de décimales par instrument, %, signe, dates et fuseau horaire. Il est utilisé partout.

### B3. Grammaire visuelle

- Grille de 12 colonnes, espacements de 8, 16 et 24 px, rayon de 8 px, bordures fines, ombres discrètes, animations minimales.
- Composants réutilisables :
  - `KpiTile`, `Panel` (titre + action + contenu), `DataTable` (tri, filtre, pagination) ;
  - `ChartFrame` (graphique + résumé accessible), `PriceChange` (variation de prix), `RiskBadge`, `StatusPill`, `SourceTag` (« Publié », « Estimé », « Simulation » + lien) ;
  - `EmptyState`, `ErrorState`, `Skeleton`, `InfoTip` (ⓘ).
- Tu réutilises et unifies les composants existants avant d'en créer de nouveaux.

### B4. RÈGLE DU TEXTE (la plus importante)

Le site doit être compris en 5 secondes.

- **Une idée par case.** Chaque information est dans son propre panneau, jamais collée à une autre.
- Une case contient : une icône, un titre de **4 mots maximum**, **une valeur principale**, et **une ligne** de contexte au maximum.
- **Aucun paragraphe sur les tableaux de bord.** Les explications vont dans :
  - les bulles ⓘ et les bulles de termes ;
  - « Comment lire cette page ? » (Dali) ;
  - les fiches détaillées.
- On préfère un graphique, un badge, une jauge ou une icône à une phrase.
- **Mesure obligatoire** : compte les mots visibles sur chaque tableau de bord avant et après la refonte, avec un script Playwright. Objectif : **au moins 50 % de mots en moins**, sans perdre aucune information utile.

---

## 3. PARTIE C — Coque de l'application

### Sidebar

Elle est repliable, avec des icônes Lucide, une infobulle quand elle est repliée, et l'état replié/déplié mémorisé (en `try/catch`). Les liens sont regroupés en sections :

- **Salle de marché** : Tableau de bord, Marchés, Trader
- **Mon capital** : Portefeuilles, Historique des transactions
- **Intelligence Lab** : Stratégies, Agent IA, Mes analyses, Structuration
- **Formation** : Académie, Salle des jeux, Arène, Suivi des apprenants
- **Risk & Quant Lab** : Stress testing, Stress tests publiés, Scénarios et seuils, Actuariat
- **Administration** : toutes les pages admin existantes

Un lien n'apparaît **que si le rôle peut ouvrir la page** (`canOpen`). Une section vide disparaît.

### En-tête compact

- Recherche globale (actifs, banques, crises, pages) avec le raccourci ⌘K.
- Statut du marché, **calculé à partir des données réelles du moteur**, jamais codé en dur.
- Heure et fuseau horaire, notifications, avatar, nom, badge du rôle, menu du profil, sélecteur de thème s'il existe.

### Espace principal

- Titre, sous-titre d'**une ligne**, fil d'Ariane si c'est utile, actions de la page à droite.
- États de chargement, vide et erreur identiques partout.

---

## 4. PARTIE D — Tableaux de bord par rôle

Chaque rôle a **son** tableau de bord, construit avec la même grammaire. Ils ne se ressemblent pas forcément, et aucun ne montre ce que le rôle ne peut pas ouvrir.

### Contraintes communes

- **≤ 15 requêtes** par tableau de bord. Utilise un endpoint groupé par rôle (étends `/me/startup`, ou crée `/me/dashboard` avec un test de contrat) et le WebSocket pour les prix.
- En-tête : « Bonjour, prénom », badge du rôle, sélecteur de période (Aujourd'hui, 1 S, 1 M, 3 M, 6 M, 1 A), heure de la dernière mise à jour, bouton Actualiser.
- Chaque case est cliquable vers la page détaillée correspondante.

### Apprenant / Trader : « Poste de commande »

- **Ligne 1** : 4 KPI. Capital virtuel (cash et investi), P&L total (% et sparkline), Positions ouvertes (nombre d'actifs), Score de risque (classe, tendance et alerte de seuil).
- **Ligne 2** :
  - Performance du portefeuille, environ 58 % de la largeur. Graphique historique réel, et indice de référence **seulement si la série existe**.
  - Répartition par classe d'actifs (donut), environ 20 %.
  - Pouls du marché (onglets Indices / Forex / Matières premières / Actions), le reste. Chaque valeur porte le badge « Temps réel » ou « Différé ».
- **Ligne 3** :
  - Watchlist, environ 28 %.
  - Positions ouvertes (actif, quantité, prix d'entrée, prix actuel, P&L latent, SL/TP, statut), environ 44 %.
  - Signal IA, environ 28 %. Il est branché sur le vrai service IA, avec un indice de confiance **seulement si le modèle le fournit**. La mention « Aide à la décision, pas un ordre » est affichée. Si le service est indisponible, la case affiche un état « indisponible ».
- **Ligne 4** :
  - Moniteur de risque du **portefeuille** (VaR 95 % si elle est calculée, drawdown maximal, exposition, seuils). Il ne contient pas les stress tests bancaires.
  - Dernières transactions.
- Ajoute une case « Progression Académie » seulement si elle tient sans texte.

### Formateur

- 4 KPI : apprenants actifs, progression moyenne, sessions de jeu ou Arène à venir, apprenants en difficulté.
- Tableau « À suivre » (nom, progression, dernier quiz, alerte).
- Graphique des résultats de quiz, calendrier des sessions, annonces.

### Analyste

- 4 KPI : stress tests lancés, banques sous le seuil, scénarios publiés, dernier résultat.
- **Carte de chaleur banques × scénarios** (noms réels), dernières simulations, comparaison avec le superviseur (EBA, Fed, BoE).

### Admin

- 4 KPI : utilisateurs par rôle, services en ligne sur le total, fraîcheur des données de marché, alertes de l'audit.
- Santé des conteneurs, activité récente, état des modèles IA, raccourcis d'administration.
- L'« Aperçu par rôle » existant est conservé.

Tu supprimes les doublons. Si une case existante n'a plus de place, elle va sur sa page détaillée, **elle n'est pas supprimée du produit**.

---

## 5. PARTIE E — Cohérence des autres modules (sans refonte risquée)

Tu appliques le design system (tokens, typographie, `Panel`, `DataTable`, `KpiTile`, règle du texte) aux pages suivantes, **page par page, en vérifiant après chacune** :

- Marchés, Trader, Portefeuilles, Historique ;
- Stratégies, Agent IA, Mes analyses, Structuration ;
- Académie, Salle des jeux, Arène, Suivi des apprenants ;
- Stress testing (toutes les vues), Actuariat ;
- pages Admin.

La logique métier ne change pas. Le Risk & Quant Lab garde une mise en page plus analytique : graphiques, tableaux, XAI seulement lorsque le modèle la calcule réellement.

---

## 6. VÉRIFICATION (avant tout merge)

1. Lint, typecheck, Vitest, tests core-api et Python, Playwright e2e : **tout vert**.
2. Matrice route × rôle, test IDOR et test de sabotage : inchangés et verts. `role_permissions.json` cohérent avec la base de données.
3. ≤ 15 requêtes par page sur les 4 tableaux de bord et les écrans de stress testing. Navigation rapide sur 5 pages en 3 s, sans 429.
4. Lighthouse ≥ 90 et accessibilité 100 sur les 4 tableaux de bord et les écrans de stress testing. Contraste vérifié.
5. Responsive en 1440, 1024, 768 et 390 px : aucun débordement horizontal de la page. Les tableaux défilent dans leur propre conteneur.
6. **Captures avant/après** de chaque tableau de bord et de chaque écran modifié, sombre et clair s'il existe. Ensuite, **critique de design** de chaque capture : alignements, densité, texte restant. Tu corriges et tu refais les captures.
7. Mesure des mots visibles avant/après sur chaque tableau de bord (objectif −50 %).
8. Contrôle des données : chaque banque, chaque crise et chaque chiffre nouveau a sa source cliquable. Aucun « Banque A ».

---

## 7. LIVRAISON

- Petits commits, et une description complète pour chaque PR (voir section 8).
- Déploiement conteneur par conteneur avec un tag de rollback. Si un indicateur passe au rouge, rollback immédiat.
- Merge **seulement si les points 1 à 8 sont verts**.
- Rapport `docs/rapport/rapport-ext181-210.md`, en français simple :
  - ce qui a été inspecté, modifié et conservé ;
  - les banques et crises ajoutées avec leurs sources, et celles écartées avec la raison ;
  - les tableaux avant/après (mots, requêtes, Lighthouse) et les captures ;
  - les intégrations API qui fonctionnent, ce qui reste à faire, les problèmes restants ;
  - une section « Questions probables du jury » avec les réponses.
- ADR-096 (design system « Terminal institutionnel ») et ADR-097 (sélection des banques et des crises réelles).

---

## 8. GARDE-FOUS SUPPLÉMENTAIRES

- **Trois PR séparées**, mergées une par une. Chacune n'est mergée que si tout est vert pour elle (section 6) :
  - **PR 1** : Partie A (stress testing réel), branche `feat/ext181-stress-reel` ;
  - **PR 2** : Parties B et C (design system et coque), branche `feat/ext191-design-system` ;
  - **PR 3** : Parties D et E (tableaux de bord et modules), branche `feat/ext201-dashboards`.
  Chaque PR part de `main` à jour, après le merge de la précédente.
- **Tests** :
  - Un test existant ne peut être modifié que si un libellé visible a changé.
  - Il est interdit de supprimer un test, d'affaiblir une assertion métier ou de marquer un test « skip ».
  - Chaque test modifié est listé dans le rapport avec sa raison.
- **Données existantes** : avant de retirer un profil fictif du lancement, migre ou étiquette les données qui l'utilisent (simulations enregistrées, seeds, tests). Aucune donnée existante n'est supprimée.
- **Si une PR ne peut pas être verte**, ne la merge pas. Laisse `main` intact, fais un rollback si quelque chose a été déployé, explique dans le rapport ce qui bloque, puis passe à ce qui peut avancer sans elle.
- Après une série réelle, remets `docs/rapport/captures/roles/` dans son état commité (`git checkout -- docs/rapport/captures/roles/`) avant de commiter.
- Si tu arrêtes une série `task test:e2e:stack` en cours, refais ses étapes de sortie à la main : redémarre market-feed et nettoie les données de test.

---

## 9. LANDING PAGE ET PAGES PUBLIQUES : NE PAS TOUCHER

- La page d'accueil (landing), la connexion, l'inscription et toutes les pages publiques restent **exactement** comme aujourd'hui : design, textes, couleurs, polices et animations.
- Les nouveaux tokens, polices et composants s'appliquent **uniquement à l'application connectée** (la coque avec sidebar).
  - Ils sont limités à cette coque par une classe ou un attribut sur le layout de l'application.
  - Ils ne sont jamais posés sur `:root` ni sur un style global partagé.
- **Preuve obligatoire** : captures avant/après de la landing et de la connexion, à 1440 et 390 px.
  - Elles doivent être identiques au pixel près (comparaison automatique Playwright, tolérance quasi nulle).
  - Si une différence apparaît, corrige avant tout merge.
- Lighthouse de la landing : les mêmes notes qu'avant, ou mieux.

Ne t'arrête pas avant d'avoir livré le rapport.
```

## Découpage

| Identifiants | Partie | PR et branche |
|---|---|---|
| EXT-181 à EXT-190 | A : stress testing réel (banques, crises, fiches), ADR-097 | PR 1, `feat/ext181-stress-reel` |
| EXT-191 à EXT-200 | B et C : design system « Terminal institutionnel » et coque, ADR-096 | PR 2, `feat/ext191-design-system` |
| EXT-201 à EXT-210 | D et E : tableaux de bord par rôle, modules, rapport `docs/rapport/rapport-ext181-210.md` | PR 3, `feat/ext201-dashboards` |

Le détail de chaque identifiant est dans la matrice.
