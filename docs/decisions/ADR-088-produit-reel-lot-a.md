# ADR-088 — Un vrai produit, lot A : barre du haut, icônes, données d'abord

- **Statut :** accepté le 17/11/2026, décisions prises en autonomie (mission [`docs/demandes/2026-11-17-produit-reel.md`](../demandes/2026-11-17-produit-reel.md), lot A).
- **Exigences :** EXT-131 (accueil), EXT-132 (barre du haut, notifications), EXT-133 (icônes), EXT-134 (moins de texte).
- **Prolonge :** ADR-065 (cadre de l'application), ADR-072 (notifications), ADR-079 (fondations visuelles), ADR-087 (tableaux de bord par rôle).

## Skills de design utilisés

Lus avant toute décision, comme la demande l'exige :

| Skill | Ce qu'il a décidé ici |
|---|---|
| `frontend-design` | une seule audace par écran, le reste discret ; pas d'étiquettes en capitales espacées ; le texte décrit ce que fait la chose |
| `design-taste-frontend` (taste-skill v2, chapitre « app screens ») | la couleur sur les données, pas sur le cadre ; navigation qui s'efface (entrée active en pilule neutre) ; pas d'icône dans un cercle teinté ; un écran répond à une question et ce qui la porte est le plus grand ; pas d'image décorative dans un écran de travail |
| `ui-ux-pro-max` | une famille d'icônes par surface, au trait (Lucide ou Phosphor) ; icône décorative cachée au lecteur d'écran quand un libellé la nomme ; un compteur annoncé avec son contexte (« Notifications : 3 non lues »), jamais un nombre seul |

`docs/02` reste la référence : le brief et ses règles priment sur ces skills (CLAUDE.md, règle 18).

## D1 — Accueil sans « Quatre profils, une seule salle » (EXT-131)

Composant, test et les quatre captures publiques (`public/images/roles/`) retirés. Le reste de l'accueil ne change pas : les bandes gardent leur alternance (le tableau des modules, sur papier, est suivi de la foire aux questions, teintée).

## D2 — Une seule pastille de séance (EXT-132)

**Avant :** trois puces voisines : l'heure avec un bouton « 38/71 ouverts », puis le mode des données, puis les alertes.

**Après :** une seule commande, `SessionClock` :

- un point (or s'il y a une séance en cours, gris sinon, orange si le fil des prix est interrompu ou arrêté), l'heure, les places en séance, le mode des données ;
- le texte dit toujours ce que dit la couleur ;
- un clic ouvre « Séance et marchés » :
  - l'heure en grand, le jour et le fuseau ;
  - la séance en deux nombres du moteur (bourses ouvertes, instruments négociables maintenant), repris du bloc « Séance » que le tableau de bord du formateur et de l'analyste affichait en double ;
  - le mode des données, son badge et sa phrase (la même que le bandeau) ;
  - chaque place, en séance d'abord, avec son prochain changement d'état ;
  - un lien vers les places du monde.

Le nom lu reprend le texte visible, dans l'ordre (« 13:21:17, marchés : 38/71 ouverts, Réel différé », WCAG 2.5.3).

Sur un téléphone : le point, l'heure sans les secondes et l'icône du mode ; le nombre de places reste lu par le lecteur d'écran.

**Le reste de la barre :**

- « Passer un ordre » reste le seul bouton principal. Il n'est plus répété dans les actions rapides du tableau de bord de l'apprenant.
- Avatar rond, initiales en police du texte (le carré à filet et la police de titre faisaient « vignette »).
- « 9+ » au plus : c'était déjà le cas (`badgeOf`), avec le nombre exact lu par le lecteur d'écran.

## D3 — Les 87 notifications non lues de l'administrateur

**Constat, lu dans la base le 17/11/2026 :**

| Compte | Non lues | Dont « Calcul terminé » | Arrivées |
|---|---|---|---|
| Admin (démo) | 87 | 84 | par paquets de 4 à 13, pendant les séries de nuit |
| Analyse (démo) | 159 | 156 | idem |

Les 3 autres de chaque compte sont de vraies alertes de connexion.

**Cause :** les parcours réels lancent des calculs (stress tests, entraînements, backtests) avec les comptes de `task seed`. Le nettoyage d'après-série (`clean_test_data.sql`, règle 3) retire bien ces analyses, mais oubliait leurs notifications, qui ne menaient alors plus à rien.

**Correction, à la cause :**

- le nettoyage retire désormais les notifications « Calcul terminé » des comptes de `task seed` ;
- les notifications de sécurité restent ;
- un test le garde (`test_finished_job_notifications_of_seed_accounts_leave_but_security_stays`).

**Nettoyage fait :**

- répété d'abord dans une transaction annulée (`ROLLBACK`) : 87 → 3 ;
- puis lancé par `task db:clean-test`, après la sauvegarde `20261117T121943Z-before-clean-test` ;
- l'administrateur garde ses 3 vraies alertes de connexion.

## D4 — Une seule famille d'icônes : Lucide (EXT-133)

| Option | Pour | Contre |
|---|---|---|
| **Lucide (retenue)** | déjà la bibliothèque du projet (CLAUDE.md §4, licence ISC, créditée) ; un seul trait ; aucune dépendance ni image de plus | aucun |
| Phosphor | six graisses | une seconde famille dans le même produit, contraire à la demande |
| Garder Fluent Emoji 3D | déjà en place | images décoratives en couleur, 28 fichiers ; style « jouet » à côté de chiffres |

**Ce qui change :**

- 18 px, trait de 1,75, la couleur du texte : l'entrée active et le survol changent l'icône avec le libellé.
- Une icône différente par entrée. Celles qui servaient deux fois sont remplacées :

  | Entrée | Icône |
  |---|---|
  | Suivi des apprenants | `School` |
  | Utilisateurs et rôles | `UserCog` |
  | Scénarios et seuils | `Gauge` |
  | Actuariat | `Umbrella` |
  | Suivi des joueurs | `Joystick` |
  | Résultats | `ClipboardCheck` |

- La même icône partout, par `screenIcon(path)` et `NavIcon` : barre latérale, dock du téléphone, tuiles du profil, notifications.
- Les entrées passent en minuscules (14 px) : les petites capitales espacées sont la première chose que les skills relèvent comme « gabarit ». `docs/02` est mis à jour.
- Les 28 images Fluent de la barre (`public/media/nav/`) et leur ligne de crédit sont retirées. Les avatars de la galerie du profil gardent les leurs.

## D5 — Les données d'abord au tableau de bord (EXT-134)

**Règle :** au plus une phrase visible par bloc ; le reste derrière ⓘ ou un volet.

- **En-tête :** sans photographie d'archive ni vignette (`PageHeader isDataFirst`). Les chiffres montent d'autant. Les autres pages gardent leur image.
- **Cartes :** au tableau de bord, toutes les descriptions passent derrière ⓘ, celles des blocs de rôle comprises (« Où en est la classe ? »). Avant, seuls les widgets personnalisables le faisaient.
- **Supprimé, car répété :**
  - le bloc « Séance » (heure, bourses ouvertes, mode des données), déjà dans la pastille de la barre du haut ;
  - « Passer un ordre » dans les actions rapides de l'apprenant ;
  - le sous-titre de « Que se passe-t-il sur les marchés ? », qui redisait le titre.
- **Replié :** les sources et les mises à jour des indicateurs économiques, derrière « Sources et mises à jour », comme la légende de la carte des places.
- **Raccourci :** « Ouvertes ou en pré-ouverture : places ouvertes, sur toutes celles de la ville » devient « Places ouvertes par ville ».

**Mesure :** mots visibles, avant et après, par rôle, dans le rapport final (`docs/rapport/rapport-ext131-160.md`). Méthode :

- page entière, après un défilement complet pour que chaque bloc apparaisse ;
- texte rendu dans `<main>`, hors lecteurs d'écran seuls et volets fermés ;
- deux nombres : tous les mots (chiffres et symboles compris) et les mots de texte (au moins une minuscule).

## Conséquences

- `MarketsStatusMenu` disparaît. `SessionClock`, `MarketsStatusPanel` et `dataModeSummary` le remplacent.
- `nav-art.ts` et son test disparaissent. `NavIcon` et `screenIcon` les remplacent.
- Tests :
  - `SessionClock.test.tsx` (une seule commande, nom lu, places ouvertes d'abord, mode expliqué, moteur absent) ;
  - `RoleDashboards.test.tsx`, `DashboardPage.test.tsx`, `MacroIndicatorsCard.test.tsx` mis à jour ;
  - les parcours qui cherchaient le bouton « Marchés : » cherchent « marchés : ».
