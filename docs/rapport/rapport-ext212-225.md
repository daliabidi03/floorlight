# Rapport — Mission EXT-212 à EXT-225 : la page Stress testing en « terminal de risque bancaire »

- **Demande :** [`docs/demandes/2026-11-20-stress-terminal.md`](../demandes/2026-11-20-stress-terminal.md), enregistrée telle quelle. La maquette jointe n'est pas versionnée : elle porte un autre nom de marque et des chiffres d'exemple.
- **PR :** `feat/ext212-stress-terminal`, partie de `main` `8cbc741b` (après la fusion d'EXT-211).
- **Décisions :** [ADR-100](../decisions/ADR-100-terminal-de-risque-bancaire.md).
- **Traçabilité :** EXT-212 à EXT-225 dans [`docs/matrice-tracabilite.md`](../matrice-tracabilite.md).
- **Sous-agents :** aucun : les trois de la session avaient déjà servi. La critique de design compare les captures à la maquette ; elle est faite sans sous-agent.
- **Avant cette mission, dans la même session :**
  - **EXT-211**, le texte du Poste de commande du trader : option 1, −28 % de mots et −37 % de prose, aucune donnée retirée ([ADR-099](../decisions/ADR-099-texte-du-poste-de-commande.md), PR #73, série réelle 304 réussis).
  - **Le nettoyage du disque Docker** autorisé : 4,6 → 7,8 Gio libres sur 40.

## 1. Ce qui a changé

La page `/stress-testing` n'est plus une rangée de six onglets. Elle suit, de haut en bas, le découpage de la maquette :

1. **L'en-tête** :
   - le fil d'Ariane, le bouclier, le titre et la ligne d'objectif de la page ;
   - « Guide & Documentation » : le guide et la démonstration guidée, dans un panneau latéral ;
   - « Exporter le rapport » : le PDF existant, éteint tant qu'aucun test n'existe ;
   - l'heure du dernier calcul.
2. **La barre d'étapes** : Configuration, Scénario, Simulation, Résultats, Analyse IA. Elle suit l'état réel : les choix faits, le calcul en cours, le résultat présent, les explications disponibles.
3. **Quatre cases de même hauteur** :
   - la banque sélectionnée, avec la recherche des banques dans un tiroir ;
   - le scénario choisi, avec un tiroir « Paramètres » à trois onglets et l'éditeur existant ;
   - la sévérité, avec le facteur du moteur, une jauge en trois segments et les chocs année par année dans une bulle ;
   - « Lancer le test », qui lance le vrai calcul, le suit, puis emmène aux résultats.
4. **Le dernier résultat** : le verdict, puis l'évolution des indicateurs.
5. **Trois cases d'analyse** : les pertes par canal, la comparaison des banques, les questions clés (Shapley).
6. **Sous la ligne de flottaison, lus à l'approche** (ADR-094) :
   - l'espace « Explainable AI & vulnérabilité », avec les cinq questions existantes ;
   - les données détaillées en onglets ;
   - puis la bibliothèque repliée : Scénarios, Crises, Modèles, Banques.

La page des résultats (`/stress-testing/results/:runId`) suit la même grammaire. Elle garde les trois chiffres du test et ajoute « Relancer avec ces paramètres ». La page « Stress tests publiés » la suit aussi, en lecture seule.

**Rien n'est retiré.** Chaque bloc d'avant a sa place dans le tableau D5 d'ADR-100.

## 2. De la maquette aux composants

| Zone de la maquette | Composant |
|---|---|
| Fil d'Ariane, bouclier, titre, sous-titre, deux boutons | `terminal/TerminalHeader.tsx` (avec `PageHeader`, `Button`) ; le guide dans `SidePanel` |
| Barre d'étapes | `terminal/TerminalSteps.tsx`, état calculé par `terminalSteps` (`utils/terminal.ts`) |
| Banque sélectionnée | `terminal/BankTile.tsx` (`Card` avec pastille d'icône, `SourceTag`, `BankSearchPanel` dans `SidePanel`) |
| Scénario choisi, Paramètres | `terminal/ScenarioTile.tsx` (`Tabs`, `TogglePill`, `ScenarioEditor`) |
| Sévérité | `terminal/SeverityTile.tsx` (`SegmentedControl` compact, `ShockTrajectories` dans une bulle) |
| Lancer le test | `StressTestForm.tsx` (la rangée entière), état dans `hooks/useStressLaunch.ts` |
| Verdict du stress test | `terminal/VerdictPanel.tsx` (règle existante : `utils/verdict.ts`) |
| Évolution des indicateurs | `terminal/IndicatorEvolution.tsx` avec `charts/LineChart` (seuil, valeurs au bout, légende cliquable) |
| Analyse par canal de pertes | `terminal/LossChannelsDonut.tsx` avec `charts/DonutChart` (nouveau) |
| Comparaison des banques | `terminal/BankComparison.tsx` avec `charts/GroupedColumnChart` (nouveau) |
| Questions clés (XAI) | `terminal/KeyDrivers.tsx` |
| Sous la ligne de flottaison | `terminal/RunView.tsx`, `StressQuestions.tsx`, `terminal/RunDetails.tsx`, bibliothèque dans `StressTestingPage.tsx` |

La sidebar et l'en-tête de l'application restent ceux de la plateforme : le logo Floorlight et le vrai compte connecté. Il n'y a pas de carte Dali en bas de la sidebar : elle était permise, pas demandée, et Dali est déjà dans l'en-tête de chaque page.

## 3. Les deux incohérences de la maquette, et ce qui a été fait

1. **« Résiste » à côté de « Résilience 15/100 ».**
   - Le projet a une règle, F-ST-11 : la part de la marge de solvabilité gardée au plus bas. Le score est donc affiché, dans une pastille neutre, **à côté de la marge au seuil** en points.
   - Sa bulle ⓘ dit qu'il mesure une marge et que le verdict suit la règle de la BCT.
   - Les trois chiffres disent la même chose. Un test le vérifie : une banque « Fragile » par la solvabilité a un score de 0 et une marge négative ; une banque qui « Résiste » garde une marge positive et un score au-dessus de 0.
   - Sous le verdict, une ligne dit à part la **conformité réglementaire**, et la bande « À surveiller » dit la **résilience globale**.
2. **« Marché 100 % + Marge 21 % ».**
   - L'anneau ne montre que les canaux en perte : leurs parts font 100 %, leurs montants redonnent le total au centre.
   - La marge peut rapporter, et le moteur le permet (F-ST-18). Elle est alors écrite sous l'anneau, puis la perte nette : la baisse des fonds propres, le même chiffre que « Pertes cumulées » du verdict.
   - Des tests le vérifient dans le web, sur un exemple calculé à la main, et dans le risk-lab, sur une vraie banque.

Il n'y a **pas de troisième état** du verdict : aucune règle existante ne le définit.

## 4. Avant / après (plateforme réelle, 21/11/2026)

### Mots visibles à 1 440 px, page entière parcourue

| Page | Avant (mots / prose) | Après (mots / prose) | Prose |
|---|---|---|---|
| `/stress-testing` (analyste) | 1 789 / 1 241 | 781 / 610 | **−51 %** |
| Résultats d'un test (analyste) | 1 361 / 959 | 734 / 572 | −40 % |
| `/stress-testing` (administrateur) | 1 236 / 897 | 733 / 577 | −36 % |
| Stress tests publiés (trader) | 883 / 712 | 895 / 724 | +2 % |

**La mesure corrigée** (ADR-100 D7) ne compte pas le contenu d'un volet `<details>` fermé, que Chrome met en page même fermé (les tableaux « Voir les données » des graphiques) :

| Page | Avant | Après | Prose |
|---|---|---|---|
| `/stress-testing` (analyste) | 1 567 / 1 084 | 559 / 453 | −58 % |
| Résultats d'un test (analyste) | 1 139 / 802 | 512 / 415 | −48 % |
| `/stress-testing` (administrateur) | 1 045 / 757 | 542 / 437 | −42 % |
| Stress tests publiés (trader) | 93 / 80 | 105 / 92 | +15 % |

- **L'objectif** (−50 % de prose sur `/stress-testing`) est atteint selon les deux mesures.
- **La page publiée du trader** n'a aucun test publié sur la plateforme ce jour-là. Elle montre son état vide et la transparence, plus le fil d'Ariane et l'export (éteint) : quelques mots de plus.
- **Les deux autres pages** baissent moins, car un test y compte plus de banques, donc plus de chiffres.

### Requêtes au premier affichage (ADR-094, budget 15)

| Page | Avant | Après | Réponses 429 |
|---|---|---|---|
| `/stress-testing` (analyste, premier chargement) | 14 | 11 (14 sur la page entière) | 0 |
| `/stress-testing` (administrateur) | 14 | 11 (14) | 0 |
| Résultats d'un test | — | 11 authentifiées (14 sur la page entière) | 0 |

Les trois comparaisons de banques de l'espace XAI sont maintenant lues à l'approche.

### Lighthouse, sur téléphone, machine calme

| Page | Avant | Après |
|---|---|---|
| `/stress-testing` (analyste) | 93, accessibilité 100 | **97**, accessibilité 100 |
| Résultats d'un test | — | **95**, accessibilité 100 |
| Stress tests publiés (trader) | — | **99**, accessibilité 100 |
| Accueil (inchangé) | 91 | 91, accessibilité 100 |

### Captures

- **Dossiers :** `docs/rapport/captures/stress-terminal/avant/` et `apres/`, 16 chacun. Quatre pages (analyste, résultats, administrateur, trader en lecture seule), à 1 440, 1 024, 768 et 390 px.
- **Mesures :** `mesures.json` dans chaque dossier.
- **Script :** `docs/captures/design/stress-terminal-captures.mjs`.
- **Contrôles :** aucune erreur de console, aucun débordement horizontal.

## 5. Critique de design : chaque capture face à la maquette

Les captures ont été critiquées face à la maquette, sur le découpage, les alignements, les hauteurs égales et la lecture. Corrigé avant les mesures :

1. **Les titres des cases se coupaient lettre par lettre**, poussés par les boutons et les badges. Les boutons « Changer » et « Paramètres » sont passés au pied de la case, comme sur la maquette, et le badge « Simulé » au pied de chaque case d'analyse.
2. **Le mot du verdict n'était pas en très grand.** La classe `text-5xl` n'existe pas dans l'échelle du design system, qui s'arrête à `text-3xl` (44 px) : c'est désormais `text-3xl`.
3. **« Faible / Modéré / Sévère » se chevauchaient** dans la case étroite. Le `SegmentedControl` partagé a reçu une taille « compacte » à parts égales.
4. **L'anneau et sa légende débordaient** de la case de 3 colonnes. Ils se placent côte à côte seulement quand la case est assez large (requête de conteneur).
5. **À 1 024 px**, les trois sous-cases du verdict étaient serrées : elles s'empilent sous 24 rem. Le titre de l'évolution, lui, se coupait en lettres.
6. **À 390 px**, la page débordait de 282 px, pour la même cause que sur le tableau de bord de l'analyste : les textes pour lecteurs d'écran de la barre d'étapes sortaient de sa zone qui défile. La zone est maintenant positionnée.
7. **La pastille « Résilience » coupait** « 48 / 100 » et « +3,6 pts ». Chaque chiffre reste désormais sur une ligne.
8. **La banque lue par défaut** est la première vraie banque du test ; une banque fictive n'est lue que si le test n'en a pas d'autre.
9. **Les noms de l'axe de la comparaison** étaient coupés à 14 caractères même avec de la place. Ils suivent maintenant la largeur de chaque groupe.

Ce qui reste différent de la maquette :
- le titre est en casse française, comme dans `navigation.ts` ;
- « Analyse par canal de pertes » devient « Pertes par canal » (quatre mots au plus) ;
- à 1 024 px, la colonne des boutons fait passer le titre sur deux lignes.

## 6. Ce que la vérification a trouvé, et corrigé

1. **Une requête en 400.** `GET /stress-tests//explanations` partait pendant le chargement, sans identifiant de test : les explications ne sont plus lues sans test.
2. **L'étiquette d'une banque fictive était écrite deux fois.** Les lectures l'ajoutent déjà, et la vue la rajoutait.
3. **Un lien interdit au trader.** Le fil d'Ariane de la page publiée liait au terminal, que son rôle ne peut pas ouvrir : ce n'est plus un lien pour lui. Le serveur décide ; l'écran masque.
4. **La densité de texte** (suite d'interface, EXT-87) a trouvé trois défauts :
   - le bouton « Lancer le test » contenait sa ligne de résumé ;
   - le bouton de la bibliothèque avait cinq mots : il devient « Bibliothèque » ;
   - le titre de la page des résultats, nom d'un test, n'était pas déclaré comme nom.

   Les trois sont corrigés, puis la suite repassée : 464 réussis.
5. **Série réelle, premier passage** : 295 réussis, 1 échec. L'aide `e2e/story-runs.ts` cherchait la carte « Banque conventionnelle C » sur la page des résultats ; la carte n'a pas changé de nom, seulement de place (onglet « Résultats complets », lu à l'approche). L'aide ouvre maintenant l'onglet. Second passage : 304 réussis.
6. **Le contrôle de types.** J'avais vérifié les types avec une commande qui ne couvre pas le code de l'application (`tsc -p .`). La commande du projet (`npm run typecheck`) a trouvé une erreur : un tableau d'années en lecture seule passé à un composant qui l'attendait modifiable. Le composant accepte maintenant un tableau en lecture seule ; toute la chaîne a été rejouée sur le commit final (§ 7).
7. **Héritée d'EXT-211.** « VaR 95 % à 1 jour » se coupait entre « 1 » et « jour » dans le tableau des limites à 390 px : l'espace est maintenant insécable, et un test le vérifie.

## 7. Vérification (ADR-032, sans CI), sur le commit `60d1de5a`

| Contrôle | Résultat |
|---|---|
| Lint, contrôle de types (`npm run typecheck`), Vitest | lint 0 erreur, types 0 erreur, Vitest **1 796 / 1 796** (330 fichiers) |
| risk-lab (pytest) | 491 réussis, dont les 2 nouveaux tests de cohérence |
| core-api, tests de Dali (corpus avec ADR-100) | 105 réussis, 0 échec |
| Infrastructure (`task test:ci`) | 54 / 54 |
| Suite d'interface, comparaison au pixel près de l'accueil et de la connexion comprise | **464 / 464** |
| Images `en-ligne-ext212` (web, core-api), retour `retour-ext212` | web 439c7584bb87, core-api fa07a7945231, en ligne et sains ; retour : web 73f3808fdad9, core-api 68a6bed6b4a0 |
| Série réelle complète | **304 réussis, 0 échec**, `exit=0`, aucune reprise (02 h 27 → 03 h 04), sur le commit vérifié `60d1de5a` |
| Rôles : matrice route × rôle, IDOR | Aucun fichier d'accès n'a changé sur la branche : ni `apps/web/src/app` (routes, `navigation.ts`), ni le code de core-api, du risk-lab ou du gateway (seuls le corpus de Dali et un test du risk-lab changent). Les tests des rôles passent : `navigation-roles.test.ts`, `access-control.test.tsx` et `routes.test.tsx` dans Vitest, `roles.spec.ts` dans la série réelle. `OwnershipIdorIntegrationTest` (core-api) porte sur du code inchangé. |

## 8. Tests existants modifiés, et pourquoi

Chaque test garde ses vérifications. Ce qui change, c'est le clic qui mène au contenu, quand celui-ci est passé dans un panneau, un tiroir, un onglet ou la bibliothèque, ou un libellé visible qui a changé. Aucun test n'est retiré, affaibli ni sauté.

| Test | Raison |
|---|---|
| `StressTestingPage.test.tsx` : la phrase et le principe ; « Comprendre » ; le guide qui ne se charge pas | Le guide et la démo s'ouvrent par « Guide & Documentation » (libellé « Comprendre » remplacé) |
| idem : la démo guidée | Ouvre le guide ; boutons cherchés dans la région de la démo, car le guide a aussi ses étapes dans le même panneau |
| idem : le verdict d'abord | Textes visibles changés : valeur finale, « plus bas », « minimum » ; vérifie en plus la ligne de conformité |
| idem : chaque scénario sous son origine | Onglet « Lancer un test » remplacé par le tiroir « Paramètres », onglet « Scénarios publiés » ; même groupe, même phrase |
| idem : types de banques, ouvrir une banque, carte de chaleur, classement, lien « Scénarios et seuils », enregistrer un scénario, deux tests des modèles | Ouvrent d'abord la bibliothèque repliée ; mêmes onglets |
| idem : le dernier stress test | Ouvre l'onglet « Résultats complets » |
| idem : trajectoires, export, types | Ouvre « Par type de banque » ; « Rapport PDF » devient « Exporter le rapport » |
| idem : réponses des questions ; explication qui échoue | Région « Questions » renommée « Explainable AI & vulnérabilité » |
| idem : « Banques à tester » jamais vide | La case le dit d'abord ; la recherche s'ouvre par « Changer » |
| `StressProfessional.test.tsx` : chocs du niveau ; ce qu'un superviseur regarde ; publier ; banques internationales ; tests publiés | Bulle « Chocs année par année » ; onglets « Analyses du superviseur » et « Résultats complets » ; bibliothèque |
| `StressResultsPage.test.tsx` : attente du guide ; guide en panne | La région du scénario joué est dans un onglet : la vérification porte sur le titre de la page, qui est ce scénario, et sur l'évolution des indicateurs |
| `RiskLimitsTable.test.tsx` (EXT-211) | Espace insécable dans « 1 jour » |
| `infra/ci/test_dali_corpus.py` | La liste des onglets de la page change : « Comprendre » est un panneau, « Lancer un test » le terminal lui-même |
| e2e `stress-testing.spec.ts` | Mêmes ouvertures (guide, bibliothèque, tiroir), attente de l'adresse des résultats et lecture à l'approche, onglets, libellés changés |
| e2e `stress-admin.spec.ts` | Le scénario partagé est dans le tiroir « Paramètres » |
| e2e `story-runs.ts` (aide de `demo-story.spec.ts` et `guide-captures.spec.ts`) | La carte de la banque est dans « Résultats complets » |

**Tests ajoutés :**
- `utils/terminal.test.ts` (11) : étapes, canaux à 100 % et réconciliés, Shapley et le reste, groupe, verdict et score, relance ;
- `StressResultsPage.test.tsx` (2) : relance et fil d'Ariane ; verdict, score, marge, donut, groupe, légende cliquable ;
- `test_stress_attribution.py` (2) : efficacité de Shapley sur une vraie banque ; parts des canaux à 100 % avec un canal en gain.

## 9. Ce qui reste, et les limites

- La page publiée du trader n'a pas de test publié sur la plateforme ce jour : sa grammaire avec un test est vérifiée par les tests du web, pas par une capture.
- Le corpus de Dali (ressource de core-api) contient l'ADR-100 et les fiches F-ST-11 et F-ST-18 mises à jour ; l'image core-api en ligne a le corpus du commit vérifié.
- CI à rejouer sur cette PR dès le retour des minutes (ADR-032).

## 10. Questions probables du jury

**Pourquoi afficher « Résiste » et un score de 15 / 100 ? La maquette en faisait une incohérence.**
Le score ne juge pas : il mesure la part de la marge au-dessus du minimum qui reste au plus bas (F-ST-11). « Résiste » dit que le minimum de la BCT n'est pas franchi. Les deux sont vrais ensemble : la banque tient, mais de peu. C'est pour cela que la marge en points est écrite à côté, et qu'un test vérifie que les trois chiffres ne se contredisent jamais.

**Pourquoi le donut ne montre-t-il pas la marge quand elle rapporte ?**
Un anneau partage un tout positif. Une marge qui s'élargit réduit la perte : elle n'en est pas une part. Elle est écrite dessous, et la perte nette redonne la baisse des fonds propres, le chiffre du verdict.

**La somme des contributions de Shapley est-elle vraiment égale à la baisse ?**
Oui, c'est la propriété d'efficacité, et un test du risk-lab la vérifie sur une vraie banque : la somme des contributions de chaque choc redonne la variation de solvabilité calculée par la chaîne.

**Un groupe comme « Banques conventionnelles tunisiennes (19) » est-il comparé à une banque ?**
Non. Dans la comparaison, il s'appelle « Groupe conv. (19) », son infobulle dit « Groupe publié par la BCT, pas une banque », et une note le rappelle sous le graphique. Un test le vérifie.

**Vous avez retiré beaucoup de texte : qu'est-ce qui a disparu ?**
Rien. Le guide est dans un panneau, la recherche et les scénarios dans des tiroirs, les résultats complets et les analyses du superviseur dans des onglets, la bibliothèque dans un volet. ADR-100 D5 donne la place de chaque bloc. La prose de la page baisse de 51 % selon la mesure de la demande, et de 58 % sans compter les volets fermés.

**Pourquoi la page fait-elle moins de requêtes qu'avant alors qu'elle montre plus de cases ?**
Ce qui est sous la ligne de flottaison (l'espace XAI et ses trois comparaisons de banques) n'est lu qu'à l'approche (ADR-094). Les cases du haut se partagent les mêmes lectures : le test, ses explications, le guide.

**Un trader peut-il lancer un stress test depuis la page publiée ?**
Non. La route du terminal exige `stress_test:run` côté serveur. La page publiée n'a ni lancement, ni publication, ni lien vers le terminal pour ce rôle.
