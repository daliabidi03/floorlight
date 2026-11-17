# Rapport — Chaque rôle, son tableau de bord, ni plus ni moins (EXT-121 à EXT-130)

> Demande : [`docs/demandes/2026-11-16-roles-et-tableaux-de-bord.md`](../demandes/2026-11-16-roles-et-tableaux-de-bord.md). Décisions : [ADR-086](../decisions/ADR-086-roles-ni-plus-ni-moins.md), [ADR-087](../decisions/ADR-087-tableaux-de-bord-par-role.md). Matrice : [`docs/securite/matrice-roles.md`](../securite/matrice-roles.md) (avant, puis après).

## 1. Chaque rôle, avant et après

### Apprenant (TRADER)

| | Avant | Après |
|---|---|---|
| Menu | 11 entrées | 11 entrées, inchangées |
| Permissions | 7 | 8 : `game_room:play` ajoutée (jouer devient une permission à part) |
| Tableau de bord | portefeuille seul | « Bonjour, prénom » et badge ; « Où en suis-je ? » (Académie, Salle des jeux, rang dans l'Arène) ; portefeuille ; Passer un ordre, Continuer la leçon, Rejoindre le concours |
| Ajouté | — | tableau de bord par rôle, visite de 5 étapes, « Mes droits » |
| Retiré | — | rien |

### Formateur (INSTRUCTOR)

| | Avant | Après |
|---|---|---|
| Menu | 9 entrées | 7 : Tableau de bord, Marchés, Académie, Arène, Suivi des apprenants, Contenus pédagogiques, Scénarios de marché |
| Permissions | 7 | 6 : `arena:compete` retirée |
| Tableau de bord | résumé de la séance | classe active, en difficulté, concours ; progression par parcours ; qui aider ; concours ouverts ; dernières leçons ; Créer un concours, Écrire une leçon, Voir les apprenants |
| Ajouté | — | tableau de bord du formateur (`GET /learners/overview`), suivi de l'Arène et du classement de la Salle des jeux sans y jouer |
| Retiré | — | « Mes analyses » (vide pour lui), jouer la Salle des jeux, défis et badges personnels |

### Analyste de risque (ANALYST)

| | Avant | Après |
|---|---|---|
| Menu | 10 entrées | 9 : Tableau de bord, Marchés, Stratégies, Agent IA, Mes analyses, Académie, Stress testing, Scénarios et seuils, Actuariat |
| Permissions | 7 | 6 : `arena:compete` retirée |
| Tableau de bord | résumé de la séance | dernier stress test et son feu, banques fragiles, banques sous le seuil de la BCT, dernier calcul actuariel ; Lancer un stress test, Ouvrir l'actuariat |
| Ajouté | — | Scénarios et seuils en lecture seule (le serveur ouvre les deux lectures à `stress_test:run`) |
| Retiré | — | Salle des jeux, Arène |

### Administrateur (ADMIN)

| | Avant | Après |
|---|---|---|
| Menu | 28 entrées | 28 entrées |
| Permissions | 27 | 28 : `game_room:play` |
| Tableau de bord | pilotage, puis portefeuille d'exemple | pilotage ; comptes par rôle et nouveaux inscrits ; dernières entrées d'audit ; modèles de Dali et leur quota ; aperçu des autres rôles |
| Ajouté | — | « Aperçu par rôle », en lecture seule, chaque ouverture auditée |
| Retiré | — | rien |

### Visiteur

Inchangé : pages publiques, connexion, inscription. Toute adresse de l'application renvoie à la connexion ; toute route API non publique répond 401 (prouvé route par route).

## 2. Tests et résultats

| Suite | Résultat |
|---|---|
| core-api (Java) | 1 063 tests verts, dont la matrice route × rôle (165 routes, chaque rôle et le visiteur), l'IDOR des 19 routes `{portfolioId}`, `RoleBoundariesIntegrationTest`, les lectures des tableaux de bord et `role_permissions.json` comparé à la base |
| Services Python | market-engine 1 437, risk-lab 263, ai-service 301 : verts, dont la matrice des 185 routes protégées × rôles |
| Interface (Vitest) | 1 648 tests verts, 299 fichiers |
| Parcours de l'interface | 454 verts ; accueil, petit mobile et audit du site rejoués après les corrections : 155 verts |
| `e2e/roles.spec.ts`, plateforme réelle | 5 sur 5 : menu exact de chaque compte, chaque adresse interdite → « Accès non autorisé », tableau de bord du rôle, console propre, captures |
| Série réelle complète (16/11, 16 h 10 → 17 h 10) | 282 réussis, 11 échecs, 306 propres à l'interface seule (sautés), 2 non lancés |
| Accueil, petit mobile, audit du site, rôles, plateforme réelle après la mise en ligne du filtre (17/11, 0 h 30) | **59 réussis, 0 échec** |
| `task check` complet (17/11, 0 h 47 → 1 h 22) | lint, types, Vitest 1 650, Python (market-engine 1 440, ai-service 263, risk-lab 301), parcours de l'interface 449, constructions et images : verts. core-api : 1 097 sur 1 098, l'échec venant de minuit UTC (décision 22), corrigé et rejoué |

**Les 11 échecs de la série réelle, un par un :**

- **4 venaient de cette mission (2 causes), corrigés :**
  - 3 parcours (accueil et petit mobile) : l'accueil débordait de 3 px à 320 px, « Administrateur », dans « Quatre profils », était trop grand ; sa taille est désormais fluide ;
  - 1 parcours (audit du site) : le journal d'audit affichait « ROLE ANALYST » pour un aperçu par rôle ; il affiche « Rôle Analyste », avec un test.
- **2 parcours fragiles, corrigés à leur cause :**
  - `risk-limits` supposait Coca-Cola à 90 USD, alors que le cours simulé avait dérivé à 100 USD ; les quantités suivent maintenant le cours du moment ;
  - `trading` cliquait sur un ordre que sa notification recouvrait ; les notifications sont fermées avant.
- **5 dus à la saturation de la machine** (asset-classes, demo-story, notifications, sentiment, simulation-settings) pendant la série : un autre projet construisait une application et faisait tourner un simulateur iOS (charge jusqu'à 168, mémoire d'échange pleine), d'où des 504 et des délais dépassés. Ces 5 fichiers et les 2 parcours corrigés, rejoués seuls à 17 h 25 : **20 réussis sur 20**.

## 3. Lighthouse (téléphone)

Mesuré sur la plateforme réelle, la nuit du 16 au 17/11, après la mise en ligne du filtre `featuredOnly` (market-engine 00 h 13, web 00 h 15). Téléphone : 4G lente simulée, processeur ×4, médiane de 3 passages (`task lighthouse`, `task lighthouse:session -- /dashboard`). Rapports complets : [`lighthouse-roles/`](lighthouse-roles/).

| Page | Avant (16/11, 18 h–21 h) | Après (17/11, 0 h 37–0 h 45) | Accessibilité | Décalage |
|---|---|---|---|---|
| Accueil `/` | 92 (13/11, avant « Quatre profils ») | **90** (90, 91, 80) | 100 | 0 |
| Apprenant | 83 | **93** (73, 93, 94) | 100 | 0 |
| Formateur | 94 | **96** (76, 96, 97) | 100 | 0,010 |
| Analyste | 79 | **94** (77, 94, 94) | 100 | 0 |
| Administrateur | 83 | **92** (74, 92, 95) | 100 | 0 |

- **L'analyste passe de 79 à 94** : le bandeau des cotations lit 62 instruments (21 Kio) au lieu des 1 105 du catalogue entier (390 Kio). Les autres rôles en profitent aussi.
- **Le premier passage est toujours le plus bas** (73 à 80) : caches froids du navigateur et de la plateforme. La médiane des trois l'écarte, comme prévu par le script.
- **Mesures prises quand la charge sur 1 minute était sous 5.** Une première mesure de l'accueil et de l'apprenant (89 et 87), faite alors que la charge sur 5 minutes était encore à 9 et la mémoire d'échange pleine, a été refaite quand la charge sur 5 minutes est aussi passée sous 5 : 90 et 93. Les « avant » de 83 avaient été pris sous forte charge, d'où leur part de bruit.
- **Ce qui pèse encore** : le temps de blocage (240 à 300 ms) vient des rendus de React quand plusieurs lectures arrivent ensemble (attribués à TanStack Query). C'est commun à tous les rôles et sous la cible de Lighthouse ; l'accueil est juste à 90 (92 le 13/11) : ses captures « Quatre profils » sont chargées à l'approche (`loading="lazy"`) et ne pèsent pas sur le premier écran ; l'écart reste dans le bruit de la machine partagée, et le glossaire public (149 Kio) se lit après le premier affichage.

## 4. Décisions prises seul, et pourquoi

1. **Une nouvelle permission, `game_room:play`.** Jouer demandait `academy:learn` : on ne pouvait pas laisser apprendre le formateur et l'analyste sans les laisser jouer (ADR-086 D2).
2. **Le formateur suit l'Arène sans concourir ; l'analyste n'a pas d'Arène** (moindre privilège, ADR-086 D3).
3. **L'analyste lit les scénarios et les seuils, l'administration seule les écrit** (ADR-086 D4).
4. **« Mes analyses » demande une permission d'analyse** : le formateur ne la voit plus (ADR-086 D5).
5. **Le feu de risque de l'analyste** est celui de son dernier stress test : F-RSK-11 est le feu d'un ordre dans un portefeuille, et l'analyste n'en a pas (ADR-087 D3).
6. **Seuils du formateur :** actif en 7 jours, en difficulté à partir de 2 quiz ratés (ADR-087 D4, F-EXT-18).
7. **Aperçu par rôle sans chiffres de démonstration.** Il montre le menu, les blocs et les droits du rôle, audité, sans identité empruntée. Les vrais chiffres sont dans les captures des comptes de démonstration (ADR-087 D5).
8. **Invitation à la visite retenue par compte**, et non plus une fois par navigateur (ADR-087 D6).
9. **« Suivi des apprenants » partout**, au lieu de « Suivi des élèves » dans le titre (ADR-086 D8).
10. **Calendrier du 16/11.** La mise en ligne était prévue après 13 h ; à ta demande de 10 h 20, elle a été faite à 10 h 21, conteneur par conteneur, puis gelée de 11 h 30 à 16 h ([`docs/demandes/2026-11-16-calendrier-midi.md`](../demandes/2026-11-16-calendrier-midi.md)).
11. **Retour arrière :** les images en service de core-api et web n'avaient plus d'enregistrement ; le retour se fait vers la reconstruction de nuit du même `main`.

**Le soir du 16/11** ([demande mot pour mot](../demandes/2026-11-16-terminer-sans-arret.md)) :

12. **Étiquettes supprimées :** les 13 étiquettes autorisées, une par une, sauf `floorlight-ai-service:en-ligne-ext106`. C'est l'image qui fait tourner ai-service (elle porte aussi `avant-ext121`) : la retirer ne libérait rien, et la consigne excluait toute image en service.
13. **Image web d'avant ce soir gardée** sous `floorlight-web:en-ligne-ext121-16h` : un retour possible à 16 h comme à ce matin (`en-ligne-ext121-matin`).
14. **`roles.spec` dans les règles du quota :** son compte administrateur passe dans la file des parcours de ce compte (`@admin`, un à la fois), comme les autres ; la page se met au repos entre deux adresses interdites. Cinq chargements complets en deux secondes, soit 135 requêtes, dépassaient le quota du compte (rafale de 80, puis 20 par seconde) : un 429 dans la console.
15. **Filtre `featuredOnly`** sur `GET /api/v1/market/instruments` plutôt qu'une nouvelle route : la même ressource, filtrée ; réponse gardée par version du catalogue comme le catalogue entier (ADR-016 D11). Le filtre restreint aussi une classe ou une recherche, pour qu'il ne soit jamais ignoré en silence.
16. **Phrase « Pas encore de cotation »** raccourcie de 16 à 10 mots : la règle de densité de l'application (15 mots au plus) la refusait, mais l'audit ne la voyait que par moments.
17. **Machine partagée :** MyTrainia (vérification de types d'un worktree, simulateur iOS) a repris vers 21 h ; la mémoire d'échange (16 Go) a repris l'espace disque libéré. Je n'y ai pas touché ; les séries lourdes attendent une charge basse, et les échecs qui viennent de la charge sont rejoués seuls.
18. **Erreur de ma part, corrigée :** à 21 h, j'ai lancé les tests d'intégration du catalogue pendant une série réelle (règle : une série lourde à la fois). La série a pris des 504 dans l'audit du site ; elle est rejouée seule.
19. **Une seule image market-engine reconstruite** pour le filtre : les autres services Python partagent son Dockerfile mais pas la route du catalogue. Retours gardés : `floorlight-market-engine:en-ligne-ext121-matin` (image de 10 h 21) et `floorlight-web:en-ligne-ext121-soir` (image de 20 h 50). Construites à 18 Go libres, mises en ligne une à une, saines, tunnel 200 sur l'accueil, la connexion et le tableau de bord.
20. **Attendre que MyTrainia finisse sa construction** (pré-rendu de son site, vers 0 h 25) avant les parcours réels : une série lourde à la fois sur la machine.
21. **Lighthouse refait sous charge calme** pour l'accueil et l'apprenant (section 3), plutôt que de chercher à optimiser un écart de 1 à 3 points mesuré sous charge.
22. **`task check` avec la plateforme en marche**, contrairement à mon habitude (je l'arrêtais pour éviter les délais dépassés de Vitest) : ta consigne garde le site consultable par le tunnel. Un seul échec, hors de cette mission : `StatisticsApiIntegrationTest` a tourné une minute après minuit UTC, quand « hier » n'était pas encore clos. Corrigé à sa cause, avec un test qui reproduit ce cas (journal du 17/11).
23. **Le jeu des rôles mesuré aussi avec le modèle**, dans la même séance unique que les conversations : deux comptes de démonstration ajoutés au script (formateur, analyste), 35 s entre deux questions. Le script le notait mal (33,3 %, il ne connaissait pas l'attente « écran fermé au rôle ») : corrigé avec un test, le résultat imprimé gardé et annoté plutôt que remesuré, pour ne pas appeler le fournisseur une seconde fois.
24. **Rejeu des rôles par le modèle joué abandonné :** les prompts portent des données vivantes, aucune empreinte ne correspondait ; core-api est revenu à son modèle réel aussitôt, sans enregistrement. Le modèle joué avait en plus un défaut (corps envoyé par morceaux), corrigé avec un test.
25. **11 tours du rejeu nommés à part**, avec la raison : leur source vient de la recherche par le sens, absente des tests d'intégration. Les 62 autres tours justes sont gardés par `DaliReplayIntegrationTest` ; un tour volontairement faussé le fait bien échouer.

## 5. Ce qui reste à faire

1. **Tableau de bord de l'analyste sur téléphone** : la cause (le bandeau des cotations lisait le catalogue entier, 381 Kio, pour en garder 62 instruments) est corrigée par le filtre `featuredOnly` (décision 15) ; le résultat mesuré est en section 3.
2. **Dali :** mesuré une fois le 17/11, quota plein ([`docs/evaluations/dali-2026-11-17-mesure-finale.md`](../evaluations/dali-2026-11-17-mesure-finale.md)) : 69,8 % justes et utiles sur 45 conversations, 95e centile 1,88 s. Restent les temps « avant » par le modèle joué (sans quota) et la vérification des liens du jeu des rôles avec le modèle à la prochaine mesure.
3. **Aperçu par rôle avec des chiffres de démonstration** (ADR-087 D5) : écarté pour l'instant ; les vraies captures le remplacent.
4. **Rejouer la CI sur `main`** dès le retour des minutes de GitHub Actions (ADR-032).
