# ADR-050 — Série du 09/11/2026 : guide, corrections, connexion sociale, notifications

- **Statut :** accepté le 09/11/2026, décisions prises en autonomie (demande du 09/11/2026 : « décisions d'ingénieur senior avec ADR »).
- **Exigences :** EXT-45 à EXT-55.
- **Demande :** [`docs/demandes/2026-11-09-guide-et-corrections.md`](../demandes/2026-11-09-guide-et-corrections.md).

## D1 — Le guide de compréhension (EXT-45)

| Choix | Pourquoi |
|---|---|
| Un fichier Markdown, exporté en PDF par le même outil que le rapport (`task guide`, ou `task rapport` pour tout) | Une seule chaîne d'export, versions figées ; le guide seul s'exporte en une minute. |
| Sections enchaînées, sans saut de page par section | Le rapport ouvre chaque section sur une page ; le guide doit tenir en 20 pages : il en fait 18. |
| Chiffres relevés dans la base et le dépôt le 09/11/2026 (tables `ai.trend_models`, `ai.sentiment_runs`, `ai.asset_score_models`, `ai.agent_runs`, catalogue PostgreSQL) et dans les ADR | « Chaque fait vient du code, de la base ou des documents du dépôt ». |
| 10 captures neuves de la plateforme réelle, deux par ligne, dans `docs/rapport/captures/guide/` | La limite demandée ; deux par ligne gardent le guide court. Les comptes connectés gardent leur thème enregistré. |
| Capture de l'actuariat sur l'onglet « Provisions » | La liste des produits montrait des produits laissés par les parcours de test (voir la partie 5). |
| Diagramme des conteneurs (`c4-niveau-2.mmd`) mis à jour | Il disait encore « ai-service (Phase 7) » et ignorait les workers, Mailpit et la sauvegarde. |

**Écarté :** un guide en plusieurs fichiers (plus difficile à relire la veille de la soutenance) ; des captures de tous les écrans (au-delà des 10 demandées).

## D2 — Le thème : une synchronisation pour toute la session (EXT-46)

**Cause trouvée.** Le thème choisi est enregistré dans le navigateur et dans le profil. La synchronisation avec le profil vivait dans le cadre de l'application (`AppShell`). Or ce cadre est remonté quand on passe d'une page réservée aux comptes à une page ouverte aux visiteurs (Marchés, Places : `SessionAwareLayout`). Remontée, la synchronisation réappliquait le profil gardé en cache, lu avant le choix : le thème revenait en arrière. Un choix fait sur une page publique, connecté, n'était pas non plus enregistré.

| Choix | Pourquoi |
|---|---|
| La synchronisation monte une seule fois, à la racine (`Providers`), pour toutes les pages | Elle ne se remonte plus en changeant de page, et elle enregistre un choix fait n'importe où. |
| Chaque enregistrement met aussi à jour le profil en cache | Une relecture du cache ne ramène jamais un thème d'avant le choix. |
| Le thème reste appliqué avant l'affichage par `theme-init.js` (choix du navigateur, sinon système) | Aucun éclair ; vérifié par un parcours qui relève chaque thème posé sur `<html>` dès le premier octet. |

**Reproduit par :** `usePreferencesSync.test.tsx` (le cadre remonté garde le thème) et `e2e/theme.spec.ts` (visiteur sur les pages publiques ; compte connecté sur les pages client, publiques et d'administration, rechargées ou non) ; les deux échouent sur l'ancien code.

**Écarté :** un cookie lu par le serveur pour rendre le thème côté serveur (l'interface est une application sans rendu serveur) ; garder la synchronisation dans le cadre et invalider le cache à chaque montage (une lecture de plus par page, et la même course entre l'enregistrement et la lecture).

## D3 — L'administrateur teste la Salle des jeux hors classement (EXT-47)

- Une permission nouvelle, `game_room:manage`, au seul rôle ADMIN (migration core-api V70), lue par market-engine dans le jeton.
- Pour lui, tout niveau est ouvert, même désactivé ; seul un scénario archivé reste fermé (il n'y a plus de partie à jouer).
- Ses parties portent `is_test` : jamais au classement de l'Arène, jamais dans le suivi des joueurs. Le marquage est fait au départ de la partie : un compte qui perd ce rôle garde ses parties hors classement.
- L'écran le dit : « Mode test de l'administration ».

## D4 — Le suivi des joueurs (EXT-48)

| Choix | Pourquoi |
|---|---|
| core-api compose la liste : comptes (module Identité), leçons lues (module Formation), Salle des jeux (market-engine, route interne) | Chaque service garde ses données ; aucune jointure entre schémas. Deux API publiques nouvelles : `AccountRoster`, `LearningSummaries`. |
| Tous les comptes non supprimés, clients et collaborateurs, sans adresse e-mail | « Pour chaque utilisateur » ; un analyste ou un formateur joue aussi. |
| Recherche, filtres et export CSV à l'écran, sur la liste complète | Quelques centaines de comptes : une seule lecture, filtres instantanés ; l'export neutralise les formules de tableur comme les autres. |
| Temps passé : du début de chaque partie à sa dernière séance jouée | Mesurable sans suivre la souris ; une partie abandonnée compte jusqu'à sa dernière séance. |
| Dernière activité : la plus récente entre la Salle des jeux et l'Académie | Les deux mondes du joueur. |

## D5 — Le contrôle des niveaux et des joueurs (EXT-49)

| Choix | Pourquoi |
|---|---|
| Les actions vivent dans market-engine, qui tient la Salle des jeux ; audit par sa boîte d'envoi (actions `GAME_LEVEL_UPDATED`, `GAME_LEVEL_ENABLED`, `GAME_LEVEL_DISABLED`, `GAME_LEVEL_ACCESS_CHANGED`, `GAME_PROGRESS_RESET`) | Même chemin que les scénarios de marché ; l'action et sa trace sont écrites dans la même transaction. |
| Ouvrir ou fermer un niveau pour un joueur l'emporte sur l'ordre des réussites ; « selon ses réussites » efface ce choix | Trois états lisibles, réversibles. |
| Remise à zéro : les parties d'avant sont marquées (`reset_at`), jamais effacées | Règle du projet : aucune donnée supprimée ; l'historique reste lisible. Le marquage ne dépend pas de l'heure (un essai par comparaison de dates échouait quand la partie et la remise tombaient au même instant). |
| Désactiver un niveau le ferme à tous les joueurs, pas à l'administrateur qui teste | Préparer un niveau avant de l'ouvrir. |
| Capital et durée remplacent ceux du scénario ; la durée est répartie entre les phases au prorata (plus forts restes), chaque phase gardant son mouvement total | Le niveau reste la même histoire, plus courte ou plus longue. Bornes : 1 000 à 10 000 000 USD, 10 à 60 séances, 30 par phase, perte autorisée de 2 à 50 %. |
| Une crise réelle garde sa durée (refus `REAL_LEVEL_DURATION`) | Ses séances sont celles qui ont eu lieu ; les étirer inventerait des cours (règle d'or 19). |
| Les parties déjà commencées gardent leurs réglages | Le scénario ajusté est enregistré avec la partie. |

## D6 — Une vérification pour les parties 1 et 2, puis deux fusions dans l'ordre

Comme pour les lots 4 à 8 (ADR-049 D0) : la partie 2 est construite sur la partie 1. Une seule vérification complète (`task check`, plateforme arrêtée, puis `task test:e2e:stack`) est faite sur la pointe de la partie 2, qui contient les deux ; la PR #36 (partie 1) est fusionnée d'abord, la partie 2 ensuite. L'arbre final de `main` est celui qui a été vérifié.
