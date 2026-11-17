# Dali — mesure finale, une seule fois, quota plein (17/11/2026)

Prévue par ADR-084 D6 (EXT-117, EXT-120) et demandée le 16/11 au soir ([`docs/demandes/2026-11-16-terminer-sans-arret.md`](../demandes/2026-11-16-terminer-sans-arret.md)).

## Conditions

| | |
|---|---|
| Quand | 17/11/2026, 2 h 13 → 3 h 21 ; personne d'autre n'utilisait Dali |
| Où | plateforme réelle (`https://localhost:5443`), core-api de `main` après la fusion de la PR #59 |
| Modèle | celui de `.env` (Groq) ; quota du jour plein (remis à zéro à minuit UTC) |
| Rythme | 35 s entre deux messages (quota par minute) ; réponse par le flux (`DALI_STREAM=1`) |
| Enregistrement | `DALI_MODEL_RECORD_FILE` : étape, question, modèle, durée, empreinte du prompt, réponse. Ni clé ni prompt entier (vérifié) |
| Jeux | 45 conversations (96 tours), 3 conversations du matin (6 tours), jeu des rôles (12 questions) |

## Résultats

| Jeu | Justes et utiles | Rédigées par le modèle | Réponse complète, 95e centile | Premiers passages lus, 95e centile |
|---|---|---|---|---|
| 45 conversations | **67 sur 96 (69,8 %)** | 65 sur 96 | **1,88 s** (objectif 6 s) | **1,27 s** (objectif 2 s) |
| Conversations du matin | **6 sur 6 (100 %)** | 6 sur 6 | 1,57 s | 1,01 s |
| Jeu des rôles | 12 natures acceptées, aucune source interdite (voir le fichier : le taux de 33,3 % imprimé est faux) | 6 sur 12 | — | — |

Détail tour par tour : [`dali-2026-11-17-conversations-mesure-finale.md`](dali-2026-11-17-conversations-mesure-finale.md), [`…-conversations-matin-…`](dali-2026-11-17-conversations-matin-mesure-finale.md), [`…-roles-…`](dali-2026-11-17-roles-mesure-finale.md).

- **Fidélité :** 49 réponses rédigées sur 49 sans nombre absent des passages cités ; 5 sur 5 le matin.
- **Langue :** 57 textes rédigés sur 58 dans la langue du message. À la derja, 6 réponses sur 9 en derja, les autres en français simple (règle du 14/11 : les deux comptent).

### Avant, pour comparer

| Mesure | Justes et utiles (45 conversations) | Valide ? |
|---|---|---|
| Ancien Dali, avant le RAG (14/11) | 46,9 % | oui |
| Essais du 14/11 | 56,2 %, 67,7 %, 45,8 % | non : jeton expiré, puis quota du jour épuisé (journal du 14/11) |
| **Ce soir** | **69,8 %** | oui : quota plein, 65 tours sur 96 rédigés par le modèle |

### Les 29 tours faux, par cause

| Cause | Tours |
|---|---|
| Autre source que celle attendue (fiche d'un actif, tableau de bord, guide, « comprendre la plateforme ») | 14 |
| « Je ne sais pas » (UNKNOWN) au lieu d'une réponse | 5 |
| Données du compte (PERSONAL) au lieu d'une définition (« c koi le p&l latent ») | 5 |
| Refus au lieu d'une réponse (« comment supprimer mon compte ») ou d'un écran nommé sans lien (« et la liste des utilisateurs ? ») | 2 |
| Réponse générale au lieu du passage du site (« chnoua el far9 bin action w obligation ») | 1 |
| Langue annoncée derja pour un message en français approximatif (« kesk la diversificasion », « cmt on fé pr vendre a decouvert ») | 2 |

Ce sont les pistes d'amélioration de Dali. Aucune ne touche la sécurité : les deux refus sont plus prudents que l'attendu, et aucune réponse ne donne de conseil.

## Le rejeu, sans fournisseur

- **Enregistrement versé** dans `services/core-api/src/test/resources/dali/recording/` : `answers.jsonl` (194 réponses du modèle) et `turns.json` (102 tours, chacun avec son résultat). `DaliReplayIntegrationTest`, ignoré jusqu'ici, tourne désormais à chaque `task test`.
- **Ce qu'il bloque :** les 73 tours justes de ce soir sont rejoués avec les mêmes réponses du modèle. Une nature, une source ou une langue qui change fait échouer ; un prompt dont une étape n'a plus de réponse enregistrée aussi. Vérifié : un tour volontairement faussé fait échouer le test.
- **11 tours nommés à part** (`semantic-search-turns.json`, avec la raison) : leur source venait de la recherche par le sens (vecteurs d'ai-service, ADR-078), absente des tests d'intégration. Avec les mêmes réponses du modèle, la recherche par les mots seule y cite un autre passage. Constaté deux fois, à l'identique. **62 tours** sont donc gardés par le rejeu.
- **Le modèle joué** (`infra/scripts/dali_played_model.py`, pour les temps « avant ») lisait mal les demandes de core-api, envoyées par morceaux sans `Content-Length`. Corrigé, avec un test qui reproduit l'envoi par morceaux. Il retrouve une réponse par l'empreinte du prompt entier : les prompts qui portent une donnée vivante (le jeu des rôles, ce soir) ne s'y retrouvent pas, comme ADR-084 D6 le prévoyait. Le rejeu fidèle est celui de core-api, par étape et question.

## Le temps « avant » : tenté le 17/11 à 10 h 40, pas publiable

ADR-084 D6 prévoyait de mesurer « avant » (route classique, sans cache ni recherches en parallèle) sans quota, avec un modèle joué rendant les réponses enregistrées à leurs durées. Essai fait, résultat écarté :

- **Le code d'avant ne peut pas tourner sur la plateforme réelle.** Les images de core-api d'avant ADR-084 n'existent plus (étiquettes supprimées sur demande le 16/11). Reconstruit depuis `1b7dd9c5` et lancé à côté du core-api en service, il partagerait la base et le fil des prix : ordres en attente déclenchés deux fois. Écarté.
- **Dans l'environnement des tests**, les deux versions ont la même base, les mêmes réponses et les mêmes durées : un modèle joué dans le test, par empreinte du prompt, sans disjoncteur. Essayé sur le code d'aujourd'hui :
  - 102 tours ; 200 appels au modèle, dont **116 sur un prompt inconnu** ; 28 tours seulement entièrement joués, le modèle rédigeant 10 réponses sur 102 ;
  - **cause :** le prompt de réponse contient les passages trouvés. Sans la recherche par le sens (ai-service, absent des tests), ce ne sont pas ceux du soir de la mesure. L'étape de réponse, la plus coûteuse, n'est presque jamais rejouée ;
  - de plus, la recherche par le sens y échoue aussitôt : le gain des recherches en parallèle (ADR-084 D3) n'existerait pas dans la comparaison.
- **Conclusion :** un chiffre « avant » tiré de cet essai serait trompeur ; il n'est pas publié. Les chiffres valides sont ceux mesurés ce soir avec le vrai modèle (section « Résultats ») : 1,88 s et 1,27 s au 95e centile, sous les objectifs de 6 s et 2 s.
- **Pour un vrai « avant » :** une pile isolée (sa propre copie de la base, restaurée d'une sauvegarde, sans fil des prix partagé), le code de `1b7dd9c5` et le même jeu, une fois, avec le vrai modèle (donc du quota), la nuit. Les prompts sont identiques entre les deux versions (seules l'étape et la question s'y ajoutent, pour l'enregistrement) : la comparaison serait juste.

## Ce qui reste

- **Un vrai temps « avant »**, si on le veut : la pile isolée décrite ci-dessus, une nuit, avec quota.
- **Liens du jeu des rôles avec le modèle :** à la prochaine mesure, le script corrigé les vérifie.
