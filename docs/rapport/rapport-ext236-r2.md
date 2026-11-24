# Rapport EXT-236-R2 — L'Intelligence Lab au plus près de cinq références, et un nouvel en-tête global

- **Demande :** [`docs/demandes/2026-11-23-ext236-r2.md`](../demandes/2026-11-23-ext236-r2.md) · **Décisions :** [ADR-105](../decisions/ADR-105-intelligence-lab-references-et-en-tete.md) · **Références :** `docs/design/references/ext236-r2/` (cinq maquettes).
- **Livraison :** cinq PR mergées une par une, chacune mise en ligne et vérifiée sur la plateforme réelle (ADR-032, sans CI) : `feat/ext236r2-entete`, `feat/ext236r2-strategies`, `feat/ext236r2-agent-ia`, `feat/ext236r2-mes-analyses`, `feat/ext236r2-structuration`.
- **Lecture :** « vérifié » = mesuré ou observé sur la plateforme réelle ou par un test qui passe ; « non vérifié » est dit chaque fois.

## 1. Les cinq références analysées

Les cinq images ont été lues avant toute modification et relues à chaque comparaison. Leur description écrite (zones, proportions, composants, ordre de lecture) est l'ADR-105 D1. Ce qui est repris : la composition, les zones, les proportions, la hiérarchie, la densité, le style des composants. Ce qui ne l'est pas (demande § 0.2) : les textes déformés, les chiffres, les cotes et annotations de maquette, la palette et la liste de polices dessinées, les photos de visages, le fond clair de l'image 3, les contrôles sans fonction réelle.

| Image | Page | Composition retenue |
|---|---|---|
| 1 | `/strategies` | configuration à gauche, résultats dominants au centre (courbe puis chiffres puis onglets), journal à droite |
| 2 | `/ai-agent` | bandeau d'avertissement ; configuration, performance comparée, analyse du modèle ; bande de provenance en pied |
| 3 | `/my-analyses` | historique filtrable à gauche, détail en sections à droite, en sombre |
| 4 | `/structuring` | onglets métier, paramètres 40 % et vue d'ensemble 60 % (anneau, barre empilée, tableau) |
| 5 | en-tête global | emplacement, recherche, état du marché et des données, agir, soi |

## 2. En-tête global (PR `feat/ext236r2-entete`)

### 2.1 Actuel → référence

| Élément | Actuel (`main` après la PR #89) | Référence (image 5) | Après |
|---|---|---|---|
| Composition | une rangée : recherche, pilule « heure │ places │ mode », bouton, icônes, nom et badge de rôle | trois zones : où l'on est, chercher, statut et actions | trois zones ; à droite, trois groupes (séance, agir, soi) |
| Où suis-je | rien dans la barre ; fil d'Ariane dans quelques pages | fil d'Ariane « … / page » | « rubrique / page » sur toutes les pages connectées, sur-titre au-dessus du titre des espaces de travail |
| État des marchés | texte collé « 20:49:16 UTC+1 │ 14/71 ouverts │ Réel différ… » (coupé) | pastille « 14/71 » sur « marchés ouverts » | pastille à deux lignes : places, filet, heure et fuseau |
| Provenance | dans la pilule, coupée sur le compte administrateur | badge distinct | badge distinct, sans cadre, statut renvoyé par le moteur (« Réel différé », jamais « temps réel ») |
| Action principale | bouton blanc « Passer un ordre » | bouton émeraude avec icône | bouton émeraude (icône seule quand la place manque) |
| Dali | icône de bulle grise | bouton distinct à étincelle | bouton à contour et étincelle violets (couleur de l'IA), « Demander à Dali » en toutes lettres quand la place le permet |
| Notifications | pastille bleue | pastille rouge | pastille rouge cerclée du fond |
| Profil | avatar et nom ; badge de rôle à part ; ampoule | avatar, nom, rôle, chevron | avatar, nom et rôle sur deux lignes, chevron (dès 1 296 px de barre) |
| Bandeau de cotations | 40 px, fond de surface, texte 14 px | 34 px, même fond que la barre | 36 px, même fond, texte 13 px, prix en gris, fondu aux bords |

### 2.2 Ce qui a été fait

Détail et seuils : ADR-105 D2. La barre du haut est la même sur toutes les pages connectées (elle n'existe que dans `AppShell`) ; l'accueil et les pages publiques ne la montent jamais (`public-pixels.spec.ts` vert).

- **Gauche, où l'on est** : `TopBarLocation` lit l'emplacement dans la carte des écrans (`screenLocation`, testé : rubrique puis page ; sur une fiche, la page parente en lien). Dans les espaces de travail, le fil d'Ariane de la page devient un sur-titre de rubrique, sauf quand il porte un lien vers une page parente.
- **Centre, chercher** : un champ de 40 px qui prend la place restante (11 à 26 rem), « Rechercher » jamais coupé, « ⌘K » dans sa case ; une loupe encadrée collée aux actions quand la fenêtre fait moins de 1 280 px ; dans le dock sur un téléphone.
- **Droite, trois groupes** : la séance (pastille « 14/71 » sur « marchés ouverts », filet, heure sur son fuseau ; compacte quand la barre est étroite) et la provenance (statut du moteur, toujours écrit) ; agir (« Passer un ordre » en émeraude, Dali à contour violet) ; soi (alertes de prix, cloche à pastille rouge, profil avec avatar, nom, rôle et chevron).
- **Bandeau de cotations** : même fond que la barre, 36 px, 13 px, prix en gris près de son symbole, logos assombris, fondu de 44 px aux bords. Aucune requête en plus : il lit ce qui était déjà lu.

### 2.3 Cinq différences visibles à l'œil nu

1. **Fil d'Ariane dans la barre** (à gauche, dès 1 440 px) : « Intelligence Lab / Stratégies », la page en blanc ; au-dessus du titre de la page, « Intelligence Lab » en sur-titre gris.
2. **Bouton émeraude « Passer un ordre »** (à droite) au lieu du bouton blanc ; Dali devient un carré à contour violet avec une étincelle (« Demander à Dali » écrit à 1 920 px).
3. **Pastille de séance à deux lignes** : « 13/71 » sur « marchés ouverts », un filet, l'heure sur « UTC+1 » ; plus de texte collé ni coupé.
4. **« Réel différé » à part**, sans cadre, icône grise, toujours écrit (« Différé » à 320 px).
5. **Bandeau de cotations fondu dans la barre** : même fond, texte plus petit, prix en gris, valeurs qui entrent et sortent en fondu ; la pastille de notifications passe du bleu au rouge.

### 2.4 Critique de design (sous-agent n° 1, image 5 et captures seulement, sans le code)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 8 | **8,5** |
| Séparation des zones | 6 | 8 | **8,5** |
| Lisibilité | 7 | 7,5 | **8** |
| Proportions | 7 | 7,5 | **8** |
| Ressemblance avec la référence | 7 | 7,5 | **8,5** |

Corrigé après le passage 1 : boîtes uniformes regroupées en trois groupes, provenance sans cadre et icône grise, recherche agrandie et jamais tronquée, barre et bandeau sur le même fond, bandeau en 13 px, marges de la barre égales à celles de la page (un seul bord à 32 px), chiffres moins gras, ampoule retirée du profil. Après le passage 2 : provenance toujours écrite (une icône seule se lisait comme une seconde horloge), pastille compacte sur barre étroite, page courante et loupe encadrée à 1 024 px, filets entre groupes à 1 920 px. Après le passage 3 (finitions conseillées, sans nouvelle note) : fondu du bandeau allongé à 44 px (une valeur à moitié sortie se lisait comme une autre), « Ordre » écrit avec son icône à 1 024 px, provenance détachée de Dali sur téléphone.

**Écarts volontaires, acceptés par la critique :** le sur-titre reste en casse de phrase (charte, docs/02 §11) ; l'avertissement réglementaire, partagé avec les pages publiques, n'est pas modifié ; à 320 px, le logo cède sa place à la provenance écrite.

### 2.5 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `SessionClock.test.tsx` (deux cas) | libellé changé : la pastille se nomme « 2/3 marchés ouverts, 20:49… » au lieu de « 20:49…, marchés : 2/3 ouverts, Simulé » ; le mode n'est plus dans la commande mais à côté, dans le même groupe (image 5) |
| `TopBar.test.tsx` « montre le rôle… » | contenu déplacé : le rôle entre dans le composant du profil, donc dans le nom de son bouton (« Mon compte : nom, rôle ») |
| `UserMenu.test.tsx` (cinq cas) | libellé changé : nom exact « Mon compte : Admin (démo) » → expression commençant par lui (le rôle suit) |
| `e2e/dashboard.spec.ts`, `e2e/markets.spec.ts`, `e2e/overlays.spec.ts` | libellé changé de la pastille (`/marchés : 14/71 ouverts/` → `/14/71 marchés ouverts/`) |
| `e2e/responsive.spec.ts` « la barre du haut tient sans chevauchement » | contenu déplacé : l'horloge est dans la zone de droite ; le test vérifie maintenant que chaque élément visible de la barre commence après la fin du précédent et reste dans l'écran (même intention, plus stricte) |

Ajoutés : `screen-location.test.ts` (4), `TopBar.test.tsx` « dit où l'on est » (1). Aucun test supprimé, affaibli ou sauté.

### 2.6 Défaut existant trouvé

`apps/web/src/shared/lib/page-purposes.ts` n'était pas au format Prettier depuis la PR #89 : `task lint:web` échouait sur `main`. Formaté (une ligne coupée en deux, texte identique ; corpus de Dali inchangé, vérifié par comparaison).

### 2.7 Captures avant / après

`docs/rapport/captures/ext236-r2/entete/` : `avant-apres-reference-1440.webp` (avant, après, après sur Stratégies, puis l'image 5), `avant-apres-390.webp`, et, pour les composants communs (`WorkspaceHeader`, barre, bandeau), le haut de chacune des pages qui les montrent, avant puis après : `pages-avant-apres-1440.webp` (marchés, trader, portefeuilles, historique, stress testing, stress tests publiés, agent IA, mes analyses, structuration, utilisateurs) et `pages-avant-apres-390.webp`. Les captures « après » viennent de la plateforme réelle (image `en-ligne-ext236r2e`).

### 2.8 Mesures et vérification (vérifié)

| Mesure | Résultat |
|---|---|
| Lint, formatage, types (`task lint:web`, `npm run typecheck`) | verts |
| Vitest | 1 856 réussis, 0 échec |
| Infrastructure (`task test:ci`) | 54 réussis |
| Dali (`DaliEvaluationIntegrationTest`, corpus régénéré avec l'ADR-105) | 97,0 / 80,0 / 80,0 %, identique à `main` |
| Suite d'interface (`task test:e2e`) | 464 réussis (dont `public-pixels.spec.ts` : pages publiques identiques au pixel près). Un premier passage a trouvé 10 échecs `label-content-name-mismatch` (axe) : le nom donné à la pastille de séance ne suivait pas son texte visible ; corrigé (nom tiré du contenu), suite rejouée entière |
| Série réelle (`task test:e2e:stack`, sans argument) | **309 réussis, 0 échec** (40,9 min), budget de requêtes compris |
| Images | web `04fc5d61bd5d`, core-api `c6c96f7dc9b5` (`en-ligne-ext236r2e`) ; retour `retour-ext236r2e` (web `f1c9a5f3d014`, core-api `bf7b0fae66b0`, les images d'avant) |
| Débordement horizontal | aucun à 1 920, 1 440, 1 280, 1 024, 768, 390 et 320 px sur l'en-tête ; Marchés à 390 px : 11 px **déjà présents avant** (section « Plus fortes hausses »), corrigés dans la PR suivante |
| Console | aucune erreur ni avertissement sur les pages capturées |

**Requêtes au premier affichage (plateforme réelle, `task requests:measure`), aucune 429 :**

| Page (compte) | Premier écran | Page entière |
|---|---|---|
| Tableau de bord (trader) | 14 | 17 |
| Marchés (trader) | 10 | 14 |
| Trader (trader) | 7 | 7 |
| Stratégies (trader) | 8 | 8 |
| Agent IA (trader) | 9 | 9 |
| Mes analyses (trader) | 7 | 7 |
| Structuration (trader) | 5 | 5 |
| Tableau de bord (administrateur) | 11 | 11 |
| Utilisateurs et rôles (administrateur) | 6 | 6 |

L'en-tête n'ajoute aucune lecture (emplacement calculé à partir de la carte des écrans, provenance et compte déjà lus). Le budget authentifié (≤ 15) est vérifié par `request-budget.spec.ts`, vert dans la série.

**Lighthouse téléphone (`task lighthouse:session`, médiane de trois passages, plateforme réelle) :**

| Page | Passages | Médiane | Accessibilité | CLS |
|---|---|---|---|---|
| Tableau de bord | 47, 95, 91 ; remesuré : 72, 95, 94 | 91 ; 94 | 100 | 0,002 |
| Marchés | 75, 94, 95 | 94 | 100 | 0 |
| Trader | 70, 98, 97 | 97 | 100 | 0,020 |
| Stratégies | 78, 98, 98 | 98 | 100 | 0 |
| Agent IA | 77, 96, 97 | 96 | 100 | 0 |
| Mes analyses | 79, 98, 98 | 98 | 100 | 0 |
| Structuration | 82, 99, 99 | 99 | 100 | 0 |
| Utilisateurs et rôles (admin) | 80, 98, 99 | 98 | 100 | 0 |

Le premier passage de chaque page est froid (cache vide, machine en swap) ; la médiane est au-dessus du seuil de 90 partout, sous l'objectif de 95 sur le tableau de bord (91, puis 94 remesuré machine moins chargée) et Marchés (94). Avant la PR, ces deux pages n'ont pas été remesurées dans les mêmes conditions (non vérifié) : les rapports précédents donnaient 96 (tableau de bord, EXT-110) et 94 à 98 (Marchés, EXT-226).

## 3. Stratégies (`/strategies`, PR `feat/ext236r2-strategies`)

### 3.1 Actuel → référence

| Zone | Actuel (après EXT-236, PR #86) | Référence (image 1) | Après |
|---|---|---|---|
| Grille | 23 / 52 / 25 % | ≈ 24 / 51 / 25 % | 24 / 51 / 25 % |
| Gauche | préréglages en trois cartes, puis stratégies, instrument et période, protections, capital et frais | instrument, sélection des stratégies (catalogue et stratégie personnalisée en lignes à chevron), paramètres, gestion du risque, bouton pleine largeur | même ordre ; bibliothèque et constructeur en lignes à chevron ; préréglages en rangées serrées ; résumé de section seulement replié ; bouton pleine largeur |
| Centre | six chiffres d'abord, courbe dans une carte à part, « analyse complémentaire » dessous | un panneau : symbole, période, état ; grande courbe ; rangée de chiffres ; onglets dessous | un panneau : nom (une ligne), « Terminé », rapport ; symbole et période ; « À retenir » puis la courbe ; résumé des performances avec le choix de la stratégie ; onglets Vue d'ensemble, Transactions, Risque, Explication |
| Droite | gagnantes et perdantes, journal des ordres sur trois niveaux, robustesse | « Journal de stratégie » : paramètres, état, frise des derniers backtests, avertissement | « Journal de stratégie » : ce backtest, autres chiffres, frise, avertissement ; puis « Éprouver puis faire tourner » |
| Sous la grille | « Comparer et comprendre », barre d'état, stratégies en direct | rien | les stratégies en direct seulement (le reste est dans les onglets et le journal) |

### 3.2 Cinq différences visibles à l'œil nu

1. **La courbe au centre du résultat** (1 440 px, premier écran) : « À retenir » puis la grande courbe dans le même panneau que le nom du backtest ; avant, six chiffres venaient d'abord et la courbe était une carte à part.
2. **Des onglets sous le résultat** : « Vue d'ensemble », « Transactions », « Risque », « Explication » ; le tableau des mesures garde ses libellés en place quand il défile de côté.
3. **Un « Journal de stratégie » à droite** : ce backtest (instrument, période, séances, durée, données, moteur), les autres chiffres, la frise des derniers backtests avec le backtest ouvert en bleu, l'avertissement.
4. **La colonne de gauche dans l'ordre de l'image** : instrument d'abord, puis stratégies avec « Bibliothèque » et « Construire une stratégie » en lignes à chevron, puis paramètres et gestion du risque, bouton de lancement sur toute la largeur.
5. **Le badge « Exécution simulée »** à côté du titre, et, sans résultat, un état vide qui reprend les quatre sections de gauche puis le lancement.

### 3.3 Critique de design (sous-agent n° 1, image 1 et captures seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 8 | **8** |
| Séparation des sections | 7,5 | 8 | **8,5** |
| Lisibilité | 7 | 7,5 | **8** |
| Proportions | 7 | 8 | **8** |
| Ressemblance avec la référence | 7,5 | 8 | **8** |

Corrigé après le passage 1 : titre du panneau sur une ligne (filets des trois colonnes alignés), instrument et période sur une ligne, « À retenir » au-dessus de la courbe, courbe à 300 px (presque entière dans le premier écran), choix de la stratégie dans l'en-tête du résumé, tuiles allégées et « Non calculé » en texte discret, journal en libellés lisibles, préréglages en rangées décrites, résumé de section caché quand elle est ouverte, ombre sur le pied collant, état vide calé sur les quatre sections, carte « Éprouver puis faire tourner ». Après le passage 2 : tableau des mesures à libellés figés et noms de stratégie sur deux lignes (plus de nombre coupé au milieu, plus de double défilement), « Ce backtest » en lignes courtes et longues, « Chiffres » en une colonne. Après le passage 3 (finitions, sans nouvelle note) : « Terminé » sur la ligne de l'instrument (le nom entier du backtest tient), titre du résumé aligné sur le libellé de la liste.

**Défauts restants, notés par la critique :** un fragment de la troisième colonne du tableau reste visible sous l'ombre de bord (ombre commune à tous les tableaux, non modifiée) ; des libellés des « Chiffres » passent sur deux lignes à cause de leur bulle ; l'en-tête du tableau monte à trois lignes pour « Croisement de moyennes mobiles ».

### 3.4 Demandé mais sans donnée (Stratégies)

| Sur l'image | Pourquoi absent |
|---|---|
| Zone « Notes / Observations » | aucune note de backtest n'est enregistrée par l'API ; une zone qui ne garde rien serait un faux contrôle |
| Bouton « Nouvelle stratégie » dans l'en-tête | le constructeur s'ouvre depuis la colonne de gauche (« Construire une stratégie ») ; aucun second chemin vers le même tiroir |
| « Fréquence » | le backtest est journalier (F-STR-03) : aucun choix n'existe |
| Rouages par stratégie | les paramètres de chaque stratégie sont dépliés sous elle |
| Rangée de six chiffres sur une ligne | gardée en trois par rangée sous 48 rem de panneau : chaque chiffre porte sa ligne en mots simples, demandée par EXT-236 |
| Bouton principal émeraude | la charte réserve le vert au gain, à la perte et au sens d'un ordre (docs/02 §17) ; le bouton reste bleu |

### 3.5 Tests modifiés, et pourquoi

| Test | Raison |
|---|---|
| `StrategiesPage.test.tsx` « propose quatre stratégies… » | libellé changé : la section des stratégies est la 2ᵉ (instrument d'abord, image 1) : `/^1 Stratégies/` → `/^2 Stratégies/` |
| `StrategiesPage.test.tsx` « une erreur dans une section repliée… » | libellé changé : le capital est dans « 3 Paramètres du backtest » (au lieu de « 4 Capital et frais ») |
| `StrategiesPage.test.tsx` « lance le backtest… », « détaille une stratégie… », « montre le taux de réussite… », « explique le résultat… » | contenu déplacé : règles, journal des ordres, positions, mois, drawdown et explication sont dans les onglets « Explication », « Transactions » et « Risque » ; un clic sur l'onglet est ajouté avant de lire |
| `e2e/strategies.spec.ts` (deux parcours) | contenu déplacé : clic sur l'onglet « Explication » avant les règles, sur « Transactions » avant le journal des ordres |

Ajouté : `e2e/responsive.spec.ts` « Marchés, sur la plateforme réelle : la veille des hausses et baisses tient dans 390 px » (a échoué, 11 px, contre l'image d'avant la correction). Aucun test supprimé, affaibli ou sauté.

### 3.6 Composants communs modifiés (§ 0.5 de la demande)

| Composant | Changement | Pages qui l'utilisent | Vérification |
|---|---|---|---|
| `Card` | option `isTitleOnOneLine` (facultative) | Stratégies seulement l'active | sans l'option, rendu inchangé (suite d'interface, Vitest) |
| `DataTable` | options `hasStickyFirstColumn` et colonne `isHeaderWrapped` (facultatives) | 84 fichiers utilisent `DataTable` ; seul `MetricsComparisonTable` les active | sans les options, classes identiques |
| `MetricsComparisonTable` | libellés sur une ligne, colonne figée, en-têtes sur deux lignes | Stratégies, Stratégies avancées (paires : deux colonnes, qui tiennent) | parcours `advanced-strategies.spec.ts` (interface et plateforme réelle) |
| `CollapsibleSection` | résumé visible seulement replié (gardé dans le nom lu) | Stratégies seulement | tests de Stratégies |
| `MarketIntelligence` (Marchés) | `grid-cols-1` sur téléphone | Marchés | parcours réel ajouté ; captures avant/après à 390 px |

### 3.7 Captures avant / après

`docs/rapport/captures/ext236-r2/strategies/` : `avant-apres-reference-resultat-1440.webp` (avant, après, image 1), `avant-apres-vide-1440.webp`, `avant-apres-resultat-390.webp`, `apres-resultat-1024.webp`, `apres-resultat-768.webp`, et `marches-avant-apres-390.webp` (le débordement corrigé). Aucun débordement horizontal aux quatre largeurs, console sans erreur ni avertissement.

### 3.8 Mesures et vérification (vérifié)

| Mesure | Résultat |
|---|---|
| Lint, formatage, types | verts |
| Vitest | 1 856 réussis (dont 62 de Stratégies) |
| Infrastructure | 54 réussis |
| Suite d'interface | 464 réussis (sur le code final) |
| Série réelle complète sur `456eefbe` | 301 réussis, 1 échec, 8 non lancés : le parcours « un client construit une stratégie… » lisait le tableau des mesures après avoir ouvert l'onglet « Explication » (erreur de ma réécriture du test, l'onglet ouvert seul est dessiné) ; test corrigé (`7b063c3d`), fichier rejoué : 6 réussis ; `request-budget.spec.ts` seul : 8 réussis |
| Lighthouse téléphone (avant correction) | Stratégies vide 97 ; Marchés 94 ; **résultat ouvert 74, CLS 0,515** : à l'arrivée du résultat, les réglages passaient en fin de page et un bouton apparaissait dans l'en-tête |
| Correction (`fix(strategies)`, image redéployée) | l'ordre suit l'adresse (`?backtest=`) dès le premier affichage : CLS mesuré 0,0001 ; **Lighthouse 70, 95, 96 → médiane 95**, accessibilité 100, CLS 0 |
| Après la correction | parcours réels ciblés (stratégies, responsive, états d'écran, densité de texte) 42 réussis ; budget de requêtes 8 réussis ; suite d'interface 464 réussis. La série complète n'a pas été relancée pour ce correctif d'une ligne (non vérifié au-delà de ces parcours) |
| Images | web `cfc29d62bde5` (`en-ligne-ext236r2s`), retour `retour-ext236r2s` (`04fc5d61bd5d`, l'en-tête seul) |
| Requêtes au premier affichage (trader), aucune 429 | `/strategies` 8 ; avec un résultat 11 (10 avant : la frise des derniers backtests, comme prévu) ; `/markets` 11 (page entière 15) |
| Marchés à 390 px | débordement 11 → 0 px (parcours réel ajouté, rouge contre l'image d'avant) |

## 4. Agent IA (`/ai-agent`, PR `feat/ext236r2-agent-ia`)

### 4.1 Actuel → référence

| Zone | Actuel (après EXT-236, PR #87) | Référence (image 2) | Après |
|---|---|---|---|
| Grille | 22 / 52 / 26 % | ≈ 22 / 53 / 25 % | 22 / 53 / 25 % |
| Bandeau d'avertissement | pleine largeur sous l'en-tête | pleine largeur, icône ⓘ | inchangé (déjà conforme) |
| Gauche | « Entraîner l'agent » : instrument, méthode, ce qu'elle apprend, bouton ; entraînements | « Configuration du modèle » : identité du modèle, paramètres, état, boutons | « Configuration du modèle » : identité (pictogramme, « Agent PPO », « Apprentissage par renforcement »), puis le formulaire et les entraînements |
| Centre | résumé (régime, verdict, « stratégie proposée »), tableau, puis courbe | « Performance comparée » : la courbe domine, chiffres dessous | « Performance comparée » : régime et verdict, règle du régime confrontée aux données, grande courbe, « À retenir », barres de rendement et de baisse, tableau, avertissement ; puis cours et décisions, régimes |
| Droite | quatre cartes : références en barres, fiche, explicabilité en texte, limites | « Analyse du modèle » : état du modèle ; explicabilité en barres ; limites dans un cadre d'alerte | « Analyse du modèle » : fiche ; SHAP en barres (poids moyen sur l'année de test) et LIME à part ; limites dans un cadre rouge pâle |
| Bas | journal, puis « Pour aller plus loin » | bande de provenance | bande de provenance (type, agent, environnement, références, données), puis journal et explication, puis « Pour aller plus loin » |

### 4.2 L'incohérence des régimes (§ 0.7) : source prouvée, texte corrigé

**Réponse réelle de l'API** (`GET /api/v1/ai/agent-runs/1edd359a-d84f-4ad7-b87f-18425ac52d51`, 200, compte trader, 24/11/2026, entraînement PPO sur KO du 08/11/2026) :

| `regime` | `label` | `sessions` | `exposure` | `strategy` |
|---|---|---|---|---|
| `CALM_RISE` | Hausse calme | 120 | 0,333 | « Rester investi : la tendance monte et le marché est calme. » |
| `AGITATED_RISE` | Hausse agitée | 81 | 0,198 | « Rester investi avec un stop suiveur : la hausse reste agitée. » |
| `CALM_FALL` | Baisse calme | 50 | **1** | « **Alléger et attendre** : la tendance baisse sans panique. » |
| `AGITATED_FALL` | Baisse agitée | 1 | **1** | « **Rester en liquidités** : le marché baisse et s'agite. » |

`currentRegime = AGITATED_RISE`, `proposedStrategy` = la phrase de `AGITATED_RISE`.

**Source.** `exposure` est calculé sur les décisions de l'agent (`_regime_lines`, `services/ai-service/app/services/trading_agent_service.py` : part des séances investies dans chaque régime). `strategy` et `proposedStrategy` viennent d'une table fixe, `STRATEGY_OF_REGIME` (`app/domain/trading_agent.py`) : une phrase par régime, la même pour tous les entraînements. Ce n'est donc ni une erreur de calcul ni un défaut du modèle : l'agent a appris autre chose que cette règle (ici, il est même à l'opposé dans les quatre régimes). **C'est l'interface qui ne suivait pas les données** : elle présentait la phrase comme « la stratégie apprise » (bulle ⓘ) et, en tête, comme la stratégie proposée par l'agent.

**Correction (interface seulement, aucune API ni modèle modifiés).** La phrase s'appelle « Règle prudente » (« Règle prudente pour ce régime : … » en tête) ; à côté, ce que l'agent a fait (« Sur le test, l'agent a été investi 20 % des 81 séances de ce régime », « investi 100 % de 50 séances ») ; et quand les deux divergent, « L'agent n'a pas suivi cette règle : il a appris seul, sans elle » (en tête) ou « Il ne l'a pas suivie » (par régime). Règle de divergence : `contradictsRegimeRule` (en baisse, investi plus de la moitié des séances ; en hausse, moins de la moitié), testée à l'unité et à l'écran avec cette réponse.

**Ce qui reste à décider (non fait, hors périmètre).** Si l'on veut une phrase qui décrive ce que l'agent a appris, il faudrait que l'ai-service la calcule à partir de ses décisions : c'est une évolution du service et de son contrat, que la demande interdit ici.

### 4.3 Cinq différences visibles à l'œil nu

1. **« Performance comparée » au centre** : le verdict en bande ambrée, puis tout de suite la grande courbe de l'agent et de ses deux références (premier écran à 1 440 px) ; avant, un résumé puis un tableau venaient d'abord.
2. **« Analyse du modèle » à droite** : les barres SHAP (poids moyen de chaque variable), LIME à part, et les limites dans un cadre rouge pâle ; avant, quatre cartes dont une explicabilité en deux phrases.
3. **La fiche du modèle à gauche**, sous la configuration et les entraînements, avec l'identité du modèle en tête (« Agent PPO », « Apprentissage par renforcement »).
4. **Une bande de provenance** sous les trois colonnes (type, agent, environnement, références, données), puis « Cours et décisions » et « Ce qu'il fait selon le marché » côte à côte.
5. **Les régimes dits honnêtement** : « Règle prudente : … », « investi 100 % de 50 séances », « Il ne l'a pas suivie », le régime « En cours » marqué ; rendement et baisse maximale sur la même échelle de barres.

### 4.4 Critique de design (sous-agent n° 2, image 2 et captures seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 6,5 | 7,5 | **8** |
| Séparation des sections | 7 | 8 | **8,5** |
| Lisibilité | 6,5 | 7 | **7,5** |
| Proportions | 5,5 | 6,5 | **7,5** |
| Ressemblance avec la référence | 6 | 7,5 | **8** |

Corrigé après le passage 1 : rangée à trois colonnes limitée à configuration, performance et analyse ; bande de provenance dessous, puis cours et régimes côte à côte ; plus de défilement interne à gauche ; colonnes 23 / 52 / 25 et en-têtes sur une ligne ; courbe remontée (verdict en bande, régime en légende, règle plus répétée) ; fiche lisible ; liste SHAP empilée (`HorizontalBars isStacked`) ; « PPO » en police de texte ; titre « Pour aller plus loin » réduit ; double point de la méthode supprimé (`ExplainCard`). Après le passage 2 : fiche du modèle à gauche (rangée équilibrée), barres de rendement et de baisse sur la même grille, carte des régimes à la hauteur du graphique, provenance sur deux parts, tableau à libellés figés.

**Après le passage 3, sans nouvelle note (limite de trois passages)** : les deux défauts que le critique jugeait suffisants pour 8 en lisibilité et en proportions sont corrigés — la dernière colonne du tableau était coupée (en-têtes de 6 rem au lieu de 8, libellés à la ligne : le tableau tient entier à 1 440 px, vérifié sur capture) et les deux groupes de barres avaient deux échelles (une seule échelle partagée, option `scaleMaximum` de `DivergingBars`) ; sur téléphone, la fiche passe après l'analyse, le verdict avant elle. **Écart noté** : les notes finales restent 7,5 en lisibilité et en proportions, faute de quatrième passage. Défauts restants nommés par la critique, dans des composants communs à d'autres pages et non modifiés ici : le thème du graphique des bougies (`PriceChart` : fond gris, police de repli, format des dates), le graphique d'explication d'une décision (`ExplainCard` : couleurs des contributions, axe zéro, signes), l'échelle de la courbe (80 à 140 pour des valeurs de 96 à 145) ; « 40000 » écrit tel quel par le service.

### 4.5 Demandé mais sans donnée (Agent IA)

| Sur l'image | Pourquoi absent |
|---|---|
| Bascule « SHAP \| LIME » sur un graphique global | l'API ne calcule pas de LIME global (LIME contrôle chaque changement de position) : SHAP global en barres, LIME décision par décision dans le journal, jamais mélangés |
| Curseur « Progress indicator », boutons « Comparer les modèles », « Journal d'entraînement », « Réinitialiser » | aucune action ni route correspondante ; la comparaison des modèles est dans l'administration (« Modèles IA »), la progression d'un entraînement s'affiche pendant qu'il tourne |
| Paramètres d'entraînement chiffrés (épisodes, fenêtre d'observation, espace d'actions, fonction de récompense) | seules les lignes de la fiche que l'ai-service renvoie sont montrées (configuration technique repliée) |
| Ligne de cinq KPI de l'agent sous la courbe | remplacée par les barres et le tableau, qui disent les mêmes mesures pour l'agent et ses deux références |
| Courbes d'apprentissage (récompense, perte) | non renvoyées par l'API (ADR-103 D8) |

### 4.6 Tests modifiés et ajoutés

Aucun test existant n'a eu besoin d'être modifié : les régions, tableaux, listes et textes cités par les tests (« Fiche du modèle », « Ses limites », « Cours et décisions », « Rendement de l'agent et de ses références », le verdict, la note « pas un conseil », le journal) sont gardés avec leurs noms. Ajoutés : `agent-text.test.ts` (deux cas : la règle prudente d'un régime face à ce que l'agent a fait) et `AiAgentPage.test.tsx` « dit la règle de chaque régime comme une règle fixe, et quand l'agent ne l'a pas suivie » (données de la réponse réelle du 24/11/2026).

### 4.7 Composants communs modifiés

| Composant | Changement | Pages | Vérification |
|---|---|---|---|
| `HorizontalBars` | option `isStacked` | seule la liste SHAP de l'agent l'active (16 fichiers l'utilisent) | rendu par défaut identique |
| `DivergingBars` | option `scaleMaximum` | seul le tableau de bord de l'agent l'active (`ExplainCard` aussi utilise le composant, sans l'option) | rendu par défaut identique |
| `DataTable` | colonne `isHeaderWrapped` : largeur minimale 6 rem au lieu de 8 | tableaux des mesures (Stratégies, paires) et comparaison de l'agent | suite d'interface et captures de Stratégies |
| `ExplainCard` | plus de double point après la phrase de méthode | toutes les explications SHAP / LIME (agent, prédiction, sentiment…) | texte seulement |
| `WorkspaceSection` | titre 16 px au lieu de 20 | Agent IA seulement | — |

### 4.8 Captures et mesures (vérifié)

Captures : `docs/rapport/captures/ext236-r2/agent-ia/` (`avant-apres-reference-1440.webp` avec l'image 2, `avant-apres-390.webp`, `apres-1024.webp`, `apres-768.webp`). Aucun débordement horizontal aux quatre largeurs, console sans erreur ni avertissement.

| Mesure | Résultat |
|---|---|
| Lint, formatage, types | verts |
| Vitest | 1 859 réussis (3 tests ajoutés) |
| Infrastructure | 54 réussis |
| Suite d'interface | 464 réussis |
| Série réelle complète (`task test:e2e:stack`, sans argument) | **310 réussis, 0 échec** (38,9 min) |
| Images | web `8e9a908f56c4` (`en-ligne-ext236r2a`) ; retour `retour-ext236r2a` (`cfc29d62bde5`, Stratégies) |
| Requêtes au premier affichage (`/ai-agent`, trader) | 9, comme avant ; aucune 429 |
| Lighthouse téléphone | passages 71, 93, 95 → **93** ; remesuré 73, 94, 94 → **94** ; accessibilité 100, CLS 0 (mesuré aussi au navigateur : 0) ; FCP 0,8 s, LCP 1,9 s, **TBT 270 ms**. Au-dessus du seuil de 90, sous l'objectif de 95 et sous les 97 d'EXT-236 : le temps de blocage vient du rendu de l'entraînement (courbe, barres, tableau, fiche) à son arrivée ; non corrigé dans cette PR |

## 5. Mes analyses (`/my-analyses`, PR `feat/ext236r2-mes-analyses`)

### 5.1 Actuel → référence

| Zone | Actuel (après EXT-236, PR #88) | Référence (image 3) | Après |
|---|---|---|---|
| Thème | sombre | clair (maquette) | sombre, gardé (ADR-096) |
| Grille | 34 / 66 % | ≈ 32 / 68 % | 34 / 66 % (à 32 %, les titres se coupaient) |
| En-tête | titre, compte d'analyses, description | titre, phrase ; « Nouvelle analyse » et « Exporter » | inchangé : « Exporter » essayé puis retiré (un troisième point d'export), « Nouvelle analyse » sans destination unique (§ 5.4) |
| Historique | « Historique » : recherche, filtres, tableau dense (titre, type, date, statut empilés) | recherche, filtres en listes, cartes compactes (titre et date ; instrument, catégorie, pastille d'état) ; sélection marquée en vert | « Historique des analyses » : recherche, filtres (repliés sous « Filtres · n actifs » sur téléphone), « n résultats », cartes compactes (titre seul ; type, instrument et date, pastille d'état cerclée à droite) ; flèche d'aperçu de 32 px ; analyse ouverte : filet émeraude, ligne entière éclairée |
| Détail | titre, quatre faits en grille, onglets, grands chiffres | bandeau de titre, sections : résumé en lignes, graphique, indicateurs soulignés, constats, provenance | titre, « Rouvrir » (seul bouton plein) et rapport ; « Résumé » en lignes libellé / valeur (type, instrument, date, statut en pastille, origine) ; onglets existants ; le résultat principal souligné d'un trait vert ou rouge selon son signe, ses références d'un trait neutre |

### 5.2 Cinq différences visibles à l'œil nu

1. **L'historique en cartes** (à gauche) : le titre seul sur sa ligne ; type, instrument et date dessous, et la pastille d'état cerclée à droite ; une flèche de 32 px ouvre l'aperçu.
2. **L'analyse ouverte marquée sur toute sa ligne** : filet émeraude et fond éclairci (option `selectedRowId` de `DataTable`).
3. **« Résumé » en lignes libellé / valeur** dans le détail, au lieu de quatre faits dispersés ; le statut en pastille, l'origine (IA, manuelle, automatique) sur une ligne.
4. **Le résultat principal souligné** : un trait vert sous « +22,9 % », rouge sous une valeur négative ; ses références ont un trait neutre.
5. **Sur téléphone, les filtres repliés** sous « Filtres · n actifs » : la première analyse est dans le premier écran.

### 5.3 Critique de design (sous-agent n° 3, image 3 et captures seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 6,5 | 7,5 | **8** |
| Séparation des sections | 7 | 7,5 | **8** |
| Lisibilité | 7 | 7,5 | **8** |
| Proportions | 6,5 | 7 | **7,5** |
| Ressemblance avec la référence | 7 | 7,5 | **8** |

Corrigé après le passage 1 : le fond de la ligne choisie couvre toute la ligne (`selectedRowId`), la pastille d'état a une place fixe (à droite de la ligne de méta), « Rouvrir » est le seul bouton plein, le résumé met chaque valeur près de son libellé (colonne fixe de 6 à 7 rem), le trait coloré seulement sous le résultat principal, et le bouton « Exporter » d'en-tête, trop gros et redondant, est retiré. Après le passage 2 : la colonne d'aperçu réduite à une flèche de 32 px (nom lu « Voir l'aperçu de … ») ; les filtres repliés sous « Filtres · n actifs » sur téléphone ; « n résultats » au-dessus de la liste ; « Résumé » et le titre du résultat en 16 px.

**Après le passage 3, sans nouvelle note (limite de trois passages)** : le défaut que le critique jugeait suffisant pour 8 en proportions est corrigé — la date passe dans la ligne de méta (« Agent de trading · KO · 08/11/2026 ») et le titre tient seul sur sa ligne ; la ligne « Origine » garde sa pastille et son texte sur une ligne. **Défaut trouvé ensuite sur la plateforme réelle** (après la série complète, sur la capture à 1 440 px) : la méta plus longue élargissait la première colonne, le tableau défilait de côté et la flèche d'aperçu sortait du cadre (invisible sans défiler ; les parcours la trouvaient quand même, Playwright fait défiler). Corrigé : la flèche passe dans la carte, à droite du titre ; la méta ne force plus la largeur (largeur nulle, au moins celle de la cellule) et passe à la ligne plutôt que de couper la date. Vérifié aux quatre largeurs, puis par les parcours ciblés sur la plateforme réelle (§ 5.8). **Écart noté** : la note finale reste 7,5 en proportions, faute de quatrième passage. Défauts restants nommés par la critique et non corrigés : le filet de la ligne choisie est posé dans la cellule, à environ 8 px du bord (le coller au bord demanderait un filet de ligne dans `DataTable`, utilisé par 38 composants) ; le triangle natif de « Dictionnaire des colonnes » et le retrait du bouton « Dictionnaire (CSV) » (exports détaillés, partagés avec d'autres pages) ; les valeurs des listes déroulantes en 16 px (`SelectField`, commun : 16 px évite le zoom automatique de Safari sur téléphone) ; à 1 440 px, la colonne du détail finit plus haut que la liste en vue statique (le détail reste collant au défilement).

### 5.4 Demandé mais sans donnée (Mes analyses)

| Sur l'image | Pourquoi absent |
|---|---|
| Graphique principal dans le détail | les résumés d'analyses n'ont pas de série (ADR-103 D11) ; le graphique est dans la page de l'analyse, ouverte par « Rouvrir » |
| Tableau « constats détaillés » (indicateur, valeur, interprétation, statut) | aucune interprétation par indicateur n'est calculée : rien à écrire sans l'inventer |
| Provenance par source et date de mise à jour | les résumés ne la portent pas (sauf la nature synthétique, affichée par le badge « Synthétique ») |
| Bouton « Nouvelle analyse » | une analyse se crée dans sa page (Stratégies, Agent IA, Stress testing, Actuariat…) : pas de destination unique |
| Bouton « Exporter » d'en-tête | essayé puis retiré : troisième point d'export à côté d'« Exporter en CSV » (la liste) et des exports détaillés |
| Filtres « Catégorie » et « État d'analyse » en puces | le type et le statut existent déjà, en listes déroulantes accessibles (libellés visibles) |
| Fond clair | la page reste sombre (ADR-096, demande § 0.2) |

### 5.5 Tests modifiés et ajoutés

Aucun test modifié ni ajouté : les noms cités par les tests sont gardés (tableau « Toutes mes analyses », boutons « Voir l'aperçu de … », région du détail, onglets « Vue d'ensemble », « Paramètres », « Méthodologie »). Recherche faite dans `apps/web/e2e` (aides comprises) pour « Historique », « Exporter » et « aperçu de » : aucune occurrence liée à cette page.

### 5.6 Composants communs modifiés

| Composant | Changement | Pages | Vérification |
|---|---|---|---|
| `DataTable` | option `selectedRowId` (fond de la ligne choisie) | seul l'historique de Mes analyses l'active (38 composants utilisent `DataTable`) | rendu par défaut identique ; suite d'interface et série réelle |
| `DataTableCards` | la liste de valeurs sous le titre n'est plus dessinée si elle est vide (un tableau d'une seule colonne) | cartes de téléphone des tableaux `hasCardsOnPhone` (28 composants) ; seul l'historique n'a qu'une colonne | ailleurs, rendu identique (la liste a toujours au moins une ligne) |

Une colonne au titre caché (`isHeaderVisuallyHidden`), ajoutée pour la flèche puis devenue inutile quand la flèche est passée dans la carte, a été retirée de `DataTable` et `DataTableCards` avant la fusion.

### 5.7 Captures avant / après

`docs/rapport/captures/ext236-r2/mes-analyses/` : `avant-apres-reference-1440.webp` (avant, après sur la plateforme réelle, puis l'image 3), `avant-apres-390.webp`, `apres-1024.webp`, `apres-768.webp`. Aucun débordement horizontal aux quatre largeurs, aucun texte utile sous 12 px, console sans erreur ni avertissement.

### 5.8 Mesures et vérification (vérifié)

| Mesure | Résultat |
|---|---|
| Lint, formatage, types | verts |
| Vitest | 1 859 réussis |
| Infrastructure (`task test:ci`) | 54 réussis |
| Suite d'interface | 464 réussis, sans relance |
| Série réelle complète (`task test:e2e:stack`, sans argument), image `14a1f53454a0` | **310 réussis, 0 échec** (38,7 min) |
| Après le correctif de la flèche, image `a7eb236e7f1f` : chaîne complète (lint, types, Vitest 1 859, infrastructure 54, interface 464), puis parcours ciblés sur la plateforme réelle (Mes analyses, écrans, états, densité, largeurs, audit du site, notes d'actifs, agent, prédiction, stratégies avancées, histoire de démonstration) | **56 réussis, 0 échec** ; budget de requêtes seul : **8 réussis** |
| Images | web `a7eb236e7f1f` (`en-ligne-ext236r2m`) ; retour `retour-ext236r2m` (`8e9a908f56c4`, Agent IA) |
| Requêtes au premier affichage (`/my-analyses`, trader) | 7, comme avant ; aucune 429 (tableau de bord : 14) |
| Lighthouse téléphone (`/my-analyses`) | passages 77, 98, 98 → **98** ; accessibilité 100 ; CLS 0 (mesuré aussi au navigateur : 0) |
| Corpus de Dali | inchangé (aucun titre, objet ni terme du glossaire modifié) |

## 6. Structuration (`/structuring`, onglet « Construire un modèle », PR `feat/ext236r2-structuration`)

L'image 4 montre la construction d'un modèle : c'est l'onglet « Construire un modèle » (réservé aux rôles qui ont `structuring:manage` : analyste, administrateur ; RBAC inchangé). Titre « Structuration financière », phrase et onglets gardés : corpus de Dali inchangé.

### 6.1 Actuel → référence

| Zone | Actuel (après EXT-236) | Référence (image 4) | Après |
|---|---|---|---|
| Haut de l'onglet | chaîne des cinq étapes, dépliée (≈ 150 px) | onglets, puis directement les deux panneaux | les deux panneaux d'abord ; les étapes repliées dessous (« Les cinq étapes de la construction ») |
| Grille | 40 / 60 % | ≈ 40 / 60 % | 40 / 60 % |
| Gauche | formulaire empilé : nom, description, devise, puis des paires « Symbole n » / « Part n (%) » avec leurs libellés | « Identité du modèle » ; « Configuration de l'allocation » : une ligne par composant (couleur, nom, %, mini-barre) ; total avec pastille ; bouton plein et « réinitialiser » | « Identité du modèle » (nom et devise côte à côte, description à la demande) ; « Configuration de l'allocation » : pastille de couleur, symbole, part alignée à droite avec « % », mini-barre, corbeille ; total toujours écrit avec son état ; « Construire le modèle » sur toute la largeur, sa raison quand il attend, « Réinitialiser » |
| Droite | « Aperçu de la répartition » : phrase du total, anneau avec légende chiffrée, barre | « Vue d'ensemble du modèle » : résumé avec badge de validation, anneau et légende, barre empilée, tableau des composants avec statut | « Vue d'ensemble du modèle » : résumé du brouillon (nom, état, devise, lignes prêtes, réparti) ; anneau de 208 px **sur 100 %** et légende des noms ; barre de 14 px ; tableau « État des lignes saisies » (ligne, part, état) |

### 6.2 Cinq différences visibles à l'œil nu

1. **Les deux panneaux en premier** : la chaîne des étapes, qui ouvrait l'onglet, est repliée dessous.
2. **Une ligne d'allocation par instrument**, avec la pastille de sa couleur dans l'anneau, la part alignée à droite avec « % » et une mini-barre de sa part.
3. **« Vue d'ensemble du modèle »** : un résumé du brouillon avec son état (« Brouillon », « À ajuster », « Nom à saisir », « Prêt à construire »).
4. **Un anneau honnête** : sur une échelle fixe de 100 %, avec une part grise « Non réparti » tant que le total n'y est pas.
5. **Le tableau « État des lignes saisies »** : chaque ligne, sa part et son état (« Prête », « Part à revoir », « Symbole à saisir », « Vide »).

### 6.3 Critique de design (sous-agent n° 3, image 4 et captures seulement)

| Critère | Passage 1 | Passage 2 | Passage 3 |
|---|---|---|---|
| Hiérarchie | 7 | 8 | **8** |
| Séparation des sections | 8 | 8,5 | **8,5** |
| Lisibilité | 7 | 8 | **8** |
| Proportions | 6,5 | 7,5 | **8** |
| Ressemblance avec la référence | 7,5 | 8 | **8** |

**Seuil de 8 atteint sur les cinq critères au passage 3.**

Corrigé après le passage 1 : **un défaut d'honnêteté** — à 90 %, l'anneau et la barre se remplissaient entièrement alors que le centre disait « 90,0 % » ; ils sont tracés sur une échelle fixe de 100 % avec une part « Non réparti » (et, au-delà de 100 %, une phrase au lieu d'un anneau) ; le total de gauche disait « — » au même moment : il écrit toujours la somme saisie, avec un état assorti à celui de la vue d'ensemble ; une seule précision (deux décimales) ; légende réduite aux noms (les parts dans le tableau) ; phrase redondante retirée du résumé ; raison écrite sous le bouton qui attend ; anneau de 208 px, barre de 14 px ; parts alignées à droite avec « % » ; étapes repliées. Après le passage 2 : plus de série verte (ordre des couleurs des répartitions, ci-dessous) ; « Non réparti » en gris clair bien visible ; description à la demande ; ronds en pointillés pour une ligne sans couleur ; légende en rangée et méta par groupes sur téléphone.

**Après le passage 3, sans nouvelle note** : le seul défaut introduit par le passage (deux bleus voisins dans l'anneau, AAPL et JNJ) est corrigé par un nouvel ordre de la même palette (bleu, or, rose, vermillon, puis vert-bleu et bleu foncé à partir de cinq et six parts) ; la colonne « État » a une largeur fixe (la colonne des parts ne saute plus) ; la méta du résumé tient en deux lignes voulues ; la raison sous le bouton prend sa largeur. **Écarts notés** : le bouton désactivé garde le style du composant commun `Button` (il se lit encore « actif assombri », à régler dans le système de design pour toute l'application) ; « Construire le modèle » reste sous le pli à 1 440 × 900 avec quatre lignes saisies (champs de 44 px et libellés au-dessus des champs, choix communs à toute l'application) ; avec six parts ou plus, le bleu foncé (6ᵉ) touche encore le premier bleu dans l'anneau.

### 6.4 Demandé mais sans donnée (Structuration)

| Sur l'image | Pourquoi absent |
|---|---|
| Boutons d'en-tête « Nouveau modèle » et « Mes modèles » | ils doubleraient les onglets « Construire un modèle » et « Portefeuilles modèles » |
| Champ « Catégorie » | l'API d'un modèle n'a pas de catégorie (nom, description, devise, lignes) |
| Case à cocher et deux icônes par ligne ; groupe de boutons-icônes | aucune action derrière (une ligne se retire par sa corbeille) |
| Date et badge « Validation » du résumé | un brouillon n'a pas de date ; l'état du brouillon tient lieu de validation, la vraie validation est celle du serveur à l'enregistrement |
| Colonne « Détail » du tableau | aucune information de plus par ligne avant l'enregistrement |
| Pourcentages écrits autour de l'anneau | le tableau les donne, la légende nomme les parts |
| Liste « Model objective / Configuration summary / Validation messages / Data provenance / Available analysis outputs » sous les panneaux | annotations de maquette ; l'objectif et la provenance d'un modèle n'existent qu'une fois enregistré (fiche du modèle) |

### 6.5 Tests modifiés et ajoutés

- `StructuringPage.test.tsx`, « construit un modèle dont les parts font 100 % » : le panneau de droite s'appelle « Vue d'ensemble du modèle » (au lieu d'« Aperçu de la répartition ») et sa phrase « Total de 100 % » est remplacée par l'état « Prêt à construire » ; le test cherche ces nouveaux libellés, il vérifie toujours le même comportement (aperçu juste, envoi des parts).
- Ajoutés, dans `draft-allocation.test.ts` : la couleur de chaque ligne d'après son rang dans l'anneau (deux exemples calculés à la main, dont sept parts réunies dans « Autres »), l'état de chaque ligne saisie, la somme des parts lisibles (90 % = 9 000 points de base).
- Ajouté : `DraftAllocationRing.test.tsx` (trois tests), qui reproduit le défaut d'EXT-236 décrit après le § 6.6.
- Aucun parcours de bout en bout modifié : la région « Paramètres du modèle », les libellés « Nom », « Symbole n », « Part n (%) » et le bouton « Construire le modèle » sont gardés (`e2e/structuring.spec.ts` ; recherche faite dans `apps/web/e2e`, aides comprises).

### 6.6 Composants communs modifiés

| Composant | Changement | Pages | Vérification |
|---|---|---|---|
| `DonutChart` | option `hasLegendValues` (légende des seuls noms, en rangée sur une case étroite) | seule la construction d'un modèle l'active ; 4 autres usages (pertes du stress test, positions d'un backtest, répartition d'un portefeuille, fiche d'un modèle) gardent le rendu par défaut | mêmes classes sans l'option ; suites d'interface et série réelle |
| `AllocationRing` (Structuration) | couleurs données par `allocationColorOf` : le même ordre que la construction | fiche d'un modèle, onglet « Portefeuilles modèles » | avant / après : `anneau-modele-avant-apres.webp` (capture faite sur une réponse d'API simulée pour la capture seulement : aucun modèle n'existe sur la plateforme de démonstration) |

**Défaut existant trouvé et corrigé** (en comparant l'avant et l'après, règle du projet : signaler, reproduire, corriger) : avant cette PR, l'aperçu de la répartition d'EXT-236 dessinait un anneau plein et une barre pleine pour des parts de 90 %, avec « 90,0 % du modèle » au centre. `DraftAllocationRing.test.tsx` le reproduit (trois tests : part « Non réparti » à 90 %, phrase au-delà de 100 %, aucune part vide à 100 %) ; ils échoueraient sur l'ancien aperçu.

### 6.7 Captures avant / après

`docs/rapport/captures/ext236-r2/structuration/` : `avant-apres-reference-1440.webp` (avant rempli, après rempli sur la plateforme réelle, puis l'image 4), `etats-avant-apres-1440.webp` (total à 90 % avant puis après, puis l'état vide), `avant-apres-390.webp`, `apres-1024.webp`, `apres-768.webp`, et `anneau-modele-avant-apres.webp` (l'anneau de la fiche d'un modèle, même ordre de couleurs ; réponse d'API simulée pour la seule capture, sur le serveur de développement, car aucun modèle n'existe sur la plateforme de démonstration et aucun n'a été créé pour une capture). Les captures de la construction sont faites en saisissant un brouillon, jamais envoyé. Aucun débordement horizontal aux quatre largeurs, aucun texte utile sous 12 px, console sans erreur ni avertissement.

### 6.8 Mesures et vérification (vérifié)

| Mesure | Résultat |
|---|---|
| Lint, formatage, types | verts |
| Vitest | 1 863 réussis (4 tests ajoutés), puis les 3 tests du défaut reproduit : réussis |
| Infrastructure (`task test:ci`) | 54 réussis |
| Suite d'interface | 464 réussis, sans relance |
| Série réelle complète (`task test:e2e:stack`, sans argument), image `0a0d1cd8d57d` | **310 réussis, 0 échec** (39,0 min) |
| Images | web `0a0d1cd8d57d` (`en-ligne-ext236r2t`) ; retour `retour-ext236r2t` (`a7eb236e7f1f`, Mes analyses) |
| Requêtes au premier affichage | `/structuring` (trader) 5, comme avant ; construction (`/structuring?onglet=builder`, analyste) 4 ; aucune 429 |
| Lighthouse téléphone | `/structuring` (trader) 82, 99, 99 → **99** ; construction (analyste) 81, 99, 99 → **99** ; accessibilité 100 ; CLS 0 |
| Corpus de Dali | inchangé |

## 7. Synthèse

### 7.1 Les cinq PR

| PR | Page | Fusion | Image web en ligne | Image de retour | Critique finale (hiérarchie / séparation / lisibilité / proportions / ressemblance) | Série réelle |
|---|---|---|---|---|---|---|
| #90 | en-tête global | `80f4b6be` | `04fc5d61bd5d` `en-ligne-ext236r2e` (et core-api `c6c96f7dc9b5`) | `f1c9a5f3d014` `retour-ext236r2e` (core-api `bf7b0fae66b0`) | 8,5 / 8,5 / 8 / 8 / 8,5 | 309 réussis, 0 échec |
| #91 | Stratégies | `504b51c2` | `cfc29d62bde5` `en-ligne-ext236r2s` | `04fc5d61bd5d` `retour-ext236r2s` | 8 / 8,5 / 8 / 8 / 8 | 301 + rejeux (6, 8) ; après le correctif du CLS, ciblés 42 et budget 8 |
| #92 | Agent IA | `5b7a66c9` | `8e9a908f56c4` `en-ligne-ext236r2a` | `cfc29d62bde5` `retour-ext236r2a` | 8 / 8,5 / 7,5 / 7,5 / 8 | 310 réussis, 0 échec |
| #93 | Mes analyses | `052f7669` | `a7eb236e7f1f` `en-ligne-ext236r2m` | `8e9a908f56c4` `retour-ext236r2m` | 8 / 8 / 8 / 7,5 / 8 | 310 réussis, 0 échec ; après le correctif de la flèche, ciblés 56 et budget 8 |
| #94 | Structuration | cette PR | `0a0d1cd8d57d` `en-ligne-ext236r2t` | `a7eb236e7f1f` `retour-ext236r2t` | 8 / 8,5 / 8 / 8 / 8 | 310 réussis, 0 échec |

Seuil de 8 atteint partout pour l'en-tête, Stratégies et Structuration. **Écarts notés** : Agent IA, 7,5 en lisibilité et en proportions ; Mes analyses, 7,5 en proportions — dans les deux cas, les défauts nommés au dernier passage ont été corrigés, sans quatrième note (limite de trois passages).

### 7.2 Composants communs modifiés (récapitulatif)

Toutes les modifications sont des options facultatives : sans elles, le rendu est identique. Chaque fois, les pages qui utilisent le composant ont été recherchées, et l'avant / après capturé quand le rendu changeait.

| Composant | Changement | PR | Détail |
|---|---|---|---|
| `WorkspaceHeader` | sur-titre de rubrique au lieu d'un fil d'Ariane sans lien | #90 | § 2 |
| `Card` | `isTitleOnOneLine` | #91 | § 3.6 |
| `CollapsibleSection` | résumé visible seulement replié | #91 | § 3.6 |
| `DataTable` | `hasStickyFirstColumn`, colonne `isHeaderWrapped` (#91, 6 rem en #92), `selectedRowId` (#93) | #91 à #93 | § 3.6, § 4.7, § 5.6 |
| `DataTableCards` | pas de liste de valeurs vide | #93 | § 5.6 |
| `HorizontalBars` | `isStacked` | #92 | § 4.7 |
| `DivergingBars` | `scaleMaximum` | #92 | § 4.7 |
| `ExplainCard` | plus de double point après la méthode | #92 | § 4.7 |
| `WorkspaceSection` | titre 16 px | #92 | § 4.7 |
| `DonutChart` | `hasLegendValues` | #94 | § 6.6 |
| `MarketIntelligence` (Marchés) | défaut corrigé : débordement de 11 px à 390 px | #91 | § 3.6 |

### 7.3 Largeurs, console et texte

Aux largeurs 1 440, 1 024, 768 et 390 px, sur les pages refaites : aucun débordement horizontal, aucun texte utile sous 12 px, console sans erreur ni avertissement (script de capture `docs/captures/design/ext236r2-captures.mjs`). L'accueil et les pages publiques sont identiques au pixel près (`public-pixels.spec.ts`, vert dans la suite d'interface de chaque PR ; il ne tourne pas sur la plateforme réelle, où les données changent). Un seul style d'onglets (ADR-049 D1). Le thème sombre de l'application est gardé partout (ADR-096), y compris pour Mes analyses dont la maquette était claire.

### 7.4 Remettre l'image précédente en ligne

Chaque mise en ligne a gardé l'image d'avant sous l'étiquette `retour-ext236r2X` (une lettre par PR : e, s, a, m, t). Pour revenir en arrière d'une PR, par exemple la dernière :

```sh
docker tag floorlight-web:retour-ext236r2t floorlight-web:latest
docker compose up -d --no-build --wait web
```

Pour la PR de l'en-tête, faire de même avec `floorlight-core-api:retour-ext236r2e` (le corpus de Dali avait été reconstruit). Les volumes ne sont jamais touchés.

### 7.5 Mesures finales, après la cinquième PR (vérifié, plateforme réelle)

**Requêtes au premier affichage** (`task requests:measure`), aucune 429 :

| Page (compte) | Premier écran | Page entière |
|---|---|---|
| Tableau de bord (trader) | 14 | 17 |
| Marchés (trader) | 11 | 15 |
| Trader (trader) | 7 | 7 |
| Stratégies (trader) | 8 | 8 |
| Agent IA (trader) | 9 | 9 |
| Mes analyses (trader) | 7 | 7 |
| Structuration (trader) | 5 | 5 |
| Construire un modèle (analyste) | 4 | 4 |
| Tableau de bord (administrateur) | 11 | 11 |
| Utilisateurs et rôles (administrateur) | 6 | 6 |

**Lighthouse téléphone** (`task lighthouse:session`, médiane de trois passages ; le premier est froid) :

| Page | Passages | Médiane | Accessibilité | CLS |
|---|---|---|---|---|
| Tableau de bord | 72, 94, 93 | 93 | 100 | 0,002 |
| Marchés | 75, 97, 93 | 93 | 100 | 0 |
| Trader | 70, 93, 98 | 93 | 100 | 0,020 |
| Stratégies | 74, 98, 98 | 98 | 100 | 0 |
| Agent IA | 75, 94, 94 | 94 | 100 | 0 |
| Mes analyses | 79, 98, 97 | 97 | 100 | 0 |
| Structuration | 82, 99, 99 | 99 | 100 | 0 |
| Construire un modèle (analyste) | 81, 99, 99 | 99 | 100 | 0 |
| Utilisateurs et rôles (administrateur) | 79, 98, 99 | 98 | 100 | 0 |

Seuil de 90 tenu partout, accessibilité 100, CLS ≤ 0,02. **Sous l'objectif de 95** : tableau de bord, Marchés et Trader (93), Agent IA (94, temps de blocage au rendu de l'entraînement, § 4.8). Ces trois premières pages n'ont été touchées que par l'en-tête ; leurs scores varient d'une mesure à l'autre sur cette machine chargée (Trader 97 au § 2.8). Non corrigé dans EXT-236-R2.

## 8. Demandé mais sans donnée (récapitulatif)

Règle suivie (demande § 0.2, règle d'or 19) : un contrôle sans fonction réelle ou une valeur sans source n'est pas dessiné ; il est nommé ici, page par page, avec sa raison. Le détail est dans chaque section (§ 3.4, § 4.5, § 5.4, § 6.4).

| Page | Absent de l'écran | Raison en une ligne |
|---|---|---|
| En-tête | photo de visage ; tout libellé « temps réel » ; annotations de la maquette (zones, polices, espacements) | avatar en initiales ; la provenance affichée est le statut renvoyé par le moteur (« Réel différé ») ; annotations non reprises (ADR-105 D1) |
| Stratégies | zone « Notes / Observations », « Nouvelle stratégie » d'en-tête, « Fréquence », rouages par stratégie, bouton émeraude | aucune note enregistrée par l'API ; un seul chemin vers le constructeur ; backtest journalier seulement ; paramètres dépliés sous chaque stratégie ; le vert reste au gain et au sens d'ordre |
| Agent IA | bascule SHAP / LIME globale, « Comparer les modèles », « Journal d'entraînement », « Réinitialiser », paramètres chiffrés de l'entraînement, courbes d'apprentissage | l'API ne calcule pas de LIME global ; ni route ni action derrière ces boutons ; seules les lignes de la fiche renvoyées par l'ai-service sont montrées ; courbes non renvoyées (ADR-103 D8) |
| Mes analyses | graphique principal du détail, « constats détaillés » avec interprétation, provenance par source, « Nouvelle analyse », « Exporter » d'en-tête, fond clair | les résumés n'ont ni série, ni interprétation, ni provenance par source ; une analyse se crée dans sa page ; trois points d'export suffisent ; page sombre (ADR-096) |
| Structuration | « Nouveau modèle » et « Mes modèles », « Catégorie », cases à cocher et icônes par ligne, date et badge du résumé, colonne « Détail », pourcentages autour de l'anneau | doublons des onglets ; pas de catégorie dans l'API ; aucune action ; un brouillon n'a pas de date ; rien de plus par ligne avant l'enregistrement ; le tableau donne les parts |

Les annotations de maquette (« 64px », « 32% », « 40% », « Left Zone », listes de couleurs et de polices dessinées sur les images) et les photos de visage n'ont jamais été reprises : l'avatar est fait d'initiales.

## 9. Questions probables du jury

**Pourquoi ne pas avoir copié les maquettes au pixel près ?**
Les images fixent une composition, pas des données. Leurs textes et chiffres sont inventés (« Global market », « Validation », pourcentages autour de l'anneau). La règle d'or 19 interdit d'afficher une valeur sans source, et la demande (§ 0.2) interdit de reprendre les annotations. On a donc repris les zones, les proportions, la hiérarchie et le style des composants, et chaque écart est nommé (§ 8).

**Comment savez-vous que le résultat ressemble aux références ?**
Un sous-agent « critique de design » ne voyait que l'image de référence et des captures avant / après, jamais le code. Il notait cinq critères sur 10, avec un seuil de 8 et trois passages au plus. Résultat : seuil atteint pour l'en-tête, Stratégies et Structuration ; pour l'Agent IA et Mes analyses, il manque un demi-point sur un ou deux critères. Ces écarts sont notés tels quels (§ 4.4, § 5.3) ; les défauts nommés au dernier passage ont été corrigés sans nouvelle note.

**L'agent disait « 100 % investi en marché baissier » alors que le texte conseillait d'alléger : qui avait raison ?**
Les deux disaient vrai, sur deux choses différentes. La phrase vient d'une règle fixe de l'ai-service (`STRATEGY_OF_REGIME`) ; l'exposition est ce que l'agent a appris. La réponse réelle de l'API le prouve (§ 4.2). L'écran nomme maintenant la phrase « Règle prudente » et signale quand l'agent ne l'a pas suivie. Le modèle n'a pas été changé : ce n'était pas l'objet de la demande, et le cacher aurait été malhonnête.

**Pourquoi l'anneau de la construction d'un modèle garde-t-il une part grise ?**
Avec un total de 90 %, un anneau redessiné « au prorata » remplissait tout le cercle : il montrait un modèle complet qui n'existe pas. L'anneau est maintenant tracé sur une échelle fixe de 100 %, et ce qui manque reste visible (« Non réparti »). Au-delà de 100 %, aucun anneau ne peut le montrer : une phrase le dit.

**Avez-vous touché aux calculs, à l'API ou aux droits ?**
Non. Aucun changement d'API, de DTO, de calcul, de base ni de RBAC. Les écrans relisent les réponses existantes. Le nombre de requêtes au premier affichage est resté sous 15 partout, sans aucune 429 (§ 7.5).

**Des composants communs ont changé : comment éviter les régressions ailleurs ?**
Chaque changement est une option facultative : sans elle, le rendu est identique. Les pages qui utilisent le composant ont été recherchées, et l'avant / après capturé quand le rendu changeait. Les suites complètes ont tourné à chaque PR : Vitest, la suite d'interface et la série réelle (§ 7.2). Une option devenue inutile (`isHeaderVisuallyHidden`) a été retirée avant la fusion.

**Pourquoi le bouton principal reste-t-il bleu alors que les maquettes le font vert ?**
Dans Floorlight, le vert signifie gain, hausse ou sens d'achat (docs/02 §17). Un bouton vert « Valider » brouillerait ce code. Seul « Passer un ordre », dans l'en-tête, est émeraude, parce qu'il s'agit justement d'un ordre. Pour la même raison, le vert-bleu de la palette ne colore plus les premières parts d'une répartition.

**Pourquoi pas de CI verte ?**
Les minutes de GitHub Actions sont épuisées depuis le 05/11/2026. La règle temporaire (ADR-032) s'applique : chaque PR a été vérifiée en local sur le commit fusionné (lint, types, Vitest, suite d'interface, série réelle complète), et les résultats sont notés. La CI sera rejouée sur `main` dès le retour des minutes.

**Que se passe-t-il si une mise en ligne casse quelque chose ?**
Chaque PR a son image de retour (`retour-ext236r2X`) : une commande remet l'image précédente en ligne (§ 7.4).

## 10. Vérifié et non vérifié

**Vérifié** (mesuré, observé sur la plateforme réelle, ou couvert par un test qui passe) : les cinq compositions aux quatre largeurs ; la console propre ; les notes de la critique (images seules) ; la source de la phrase des régimes (réponse de l'API, § 4.2) ; l'anneau de la construction sur 100 % (tests) ; les requêtes et l'absence de 429 ; Lighthouse ; les séries réelles complètes de chaque PR ; le corpus de Dali (régénéré une fois, à la première PR, pour le contexte de l'ADR-105 : évaluation 97,0 / 80,0 / 80,0 %, identique à `main`, § 2.8 ; inchangé ensuite, vérifié à chaque PR) ; les images de retour présentes.

**Non vérifié** : la CI de GitHub (minutes épuisées, ADR-032 : vérification locale à la place, à rejouer sur `main` et sur chaque PR fusionnée dès le retour des minutes) ; le rendu dans Safari et Firefox (captures faites avec Chromium) ; la lecture par un vrai lecteur d'écran (vérifiée par axe et par les noms lus des tests, pas à l'oreille) ; l'anneau de la fiche d'un modèle sur la plateforme réelle (aucun modèle de démonstration : capture sur une réponse simulée, et parcours réel « Anneau » vert).

## 11. Ce qui reste

- Agent IA : lisibilité et proportions à 7,5 ; Lighthouse 94 (temps de blocage au rendu de l'entraînement).
- Mes analyses : proportions à 7,5 ; filet de sélection posé dans la cellule ; triangle natif du dictionnaire des colonnes.
- Composants communs signalés par les critiques, non modifiés : style du bouton désactivé (`Button`), listes déroulantes en 16 px (`SelectField`), thème du graphique des bougies, graphique d'explication d'une décision.
- Lighthouse sous 95 sur le tableau de bord, Marchés et Trader (93).
- Rejouer la CI dès le retour des minutes (ADR-032). EXT-238 et EXT-239 ne sont pas commencés, comme demandé.
