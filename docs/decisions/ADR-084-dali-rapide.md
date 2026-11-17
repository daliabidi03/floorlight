# ADR-084 — Dali rapide : réponses gardées, quota ménagé, recherches en parallèle, réponse au fur et à mesure

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 5). La mesure se fait lundi soir, avec EXT-120.
- **Exigence :** EXT-117.
- **Prolonge :** [ADR-078](ADR-078-dali-rag.md) (RAG, quota de Groq), [ADR-082](ADR-082-historique-des-conversations-dali.md).

## Où part le temps

Une question passe par cinq étapes :
1. **comprendre** : un appel au modèle ;
2. **chercher** : par les mots, par le sens (ai-service), les faits de l'écran ouvert ;
3. **rédiger** : un second appel au modèle ;
4. **vérifier** : citations et nombres ;
5. **garder** : historique, EXT-116.

Les deux appels au modèle font l'essentiel du temps. Chez Groq, une réponse de 400 signes s'écrit en 0,2 s une fois commencée. Le reste vient de l'attente avant le premier mot, des quotas et des replis.

## D1 — Les réponses fréquentes, gardées (cache)

**Quand une réponse est-elle gardée ?**
- **Seulement la première question d'une conversation** : une suite dépend de ce qui précède.
- **Seulement une réponse rédigée par le modèle**, à partir de nos contenus (`ANSWER`) ou de la finance générale (`GENERAL`).
- **Jamais** une donnée personnelle, un refus, une demande de précision ni un écran fermé.

**Ce qui fait qu'une réponse est la même** : la question normalisée (casse, espaces, ponctuation finale), la page, **la langue**, les permissions, le rôle et **la version des contenus**. La version est une empreinte de tous les passages : un passage ajouté ou corrigé invalide les réponses gardées.

**Limites** : 500 réponses au plus (la moins récemment servie part la première) ; 24 heures, car le modèle peut avoir changé.

**Pourquoi en mémoire :**
- aucune dépendance de plus ;
- les questions ne sortent pas du processus ;
- un redémarrage vide le cache, ce qui est acceptable.

**Effet** : une suggestion de page (EXT-119) déjà posée revient sans appel au modèle, donc sans attente ni quota.

Écarté : **Redis.** Il garderait les textes des questions hors de core-api, pour un gain qui ne vaut que sur plusieurs instances, et il n'y en a qu'une.

## D2 — Le quota ménagé

Un modèle qui répond 429 (quota atteint) n'est plus rappelé avant l'heure annoncée par l'en-tête `Retry-After` (une minute sans en-tête, un jour au plus). La question suivante va droit au modèle suivant de la liste ; si tous se reposent, au moteur du site, sans appel réseau.

Avant, chaque question réessayait d'abord le modèle épuisé. On l'a vu le 14/11 : 200 000 jetons par jour et par modèle chez Groq (ADR-078 D7).

Avec D1, les vraies conversations gardent le quota : une même question n'en consomme qu'une fois par jour.

## D3 — Les recherches en parallèle

Une fois la question comprise, trois tâches partent ensemble, chacune sur son fil virtuel (Java 21) :
- **le sens** de la question, calculé par ai-service ;
- **les faits** de l'écran ouvert, lus en base ;
- **la recherche par les mots**, qui n'attend pas les deux autres.

Si le sens échoue, la recherche par les mots suffit, et l'échec est journalisé.

## D4 — La réponse au fur et à mesure, sans texte non vérifié

`POST /api/v1/dali/questions/stream` (`text/event-stream`) envoie, dans l'ordre :
1. `progress` SEARCHING, tout de suite ;
2. `progress` READING, avec **les titres et les sources des trois premiers passages lus**, dès la recherche finie ;
3. `answer`, la réponse **vérifiée**, gardée dans la conversation ; ou `problem` (conversation introuvable, panne).

Le panneau montre « Je cherche dans les contenus du site… », puis « Je lis, puis je vérifie ma réponse : » avec ces sources, puis la réponse.

**Pourquoi pas le texte mot à mot :** la réponse n'est montrée qu'après la vérification de ses citations et de ses nombres (ADR-078 D4). Les garde-fous sont « inchangés », comme le demande la série du 14/11. Montrer des mots non vérifiés pour les retirer ensuite romprait cette règle, pour un gain de 0,2 s chez Groq.

Les passages annoncés sont lisibles par la personne : ils viennent de ses droits, et seuls leur titre et leur source partent.

**Ce que ça demande au reste de la plateforme :**
- L'en-tête `X-Accel-Buffering: no` fait relayer chaque événement par Nginx dès qu'il part.
- Le gateway garde son délai de 10 s, mesuré entre deux lectures : le premier événement part aussitôt.
- La route classique `POST /questions` reste, pour les scripts de mesure et les parcours existants.

**Côté interface** : `postEventStream` lit le flux. Il est écrit à côté de `fetchFile`, avec la même session et le même renouvellement du jeton, car orval ne génère pas de lecteur de flux. Les types des événements, eux, sont générés depuis le contrat (`DaliProgressResponse`, `DaliAnswerResponse`, `DaliProblemResponse`).

## D5 — Des prompts déjà raccourcis

Les prompts ont perdu un tiers le 14/11, mesuré en jetons :
- consigne de compréhension : 2 707 signes ;
- cinq passages de 450 signes.

Aucune coupe de plus avant la mesure de lundi : la version mesurée est celle en ligne.

## D6 — La mesure, sans quota gaspillé (avec EXT-120)

Objectifs : première phrase en moins de 2 s, réponse complète en moins de 6 s, au 95e centile.

1. **Lundi soir, une seule fois, quota plein** : les 45 conversations et les cas du matin, sur la plateforme réelle, par le flux (`DALI_STREAM=1`).
   - **Les réponses du modèle** sont enregistrées par core-api (`DALI_MODEL_RECORD_FILE`) : étape, question, modèle, durée, empreinte du prompt, réponse. Jamais la clé, jamais le prompt entier.
   - **Le résultat de chaque tour** est écrit par le script (`DALI_RECORD_TURNS`) : nature, source, langue, juste ou non.
   - **Les temps de chaque tour** sont relevés : premiers passages lus, réponse vérifiée. Leur 95e centile est le chiffre « après ».
2. **La qualité, rejouée à chaque changement, sans fournisseur** (`DaliReplayIntegrationTest`, prêt et ignoré tant que l'enregistrement manque).
   - Le modèle joué rend chaque réponse par **étape et question, dans l'ordre enregistré**. Le prompt peut contenir une donnée vivante, comme le prix de l'écran ouvert : une empreinte seule ne retrouverait pas ces tours.
   - Chaque tour juste lundi doit le rester : toute baisse fait échouer.
   - Une demande jamais enregistrée (prompt changé) fait échouer aussi, avec la consigne d'enregistrer de nouveau.
3. **Le chiffre « avant »** (la route classique, sans cache ni parallèle) se mesure sur les mêmes réponses, rejouées à leurs durées par un modèle joué (petit serveur à l'API compatible) : sans quota. Ce serveur reste à écrire lundi. Les tours dont le prompt contient une donnée vivante peuvent manquer : le rapport dira combien de tours sont comptés.
4. Le résultat va dans `docs/evaluations/`, avec le 95e centile de chaque temps et le nombre de tours mesurés.

Tant que la mesure n'est pas faite, EXT-117 reste « fait, à mesurer » dans la matrice, et EXT-120 « préparé ».

**Mise à jour du 17/11/2026 (mesure faite) :** résultats dans [`docs/evaluations/dali-2026-11-17-mesure-finale.md`](../evaluations/dali-2026-11-17-mesure-finale.md).

- Le rejeu (point 2) ne peut pas refaire la recherche par le sens : ai-service n'est pas dans les tests d'intégration. Les tours dont la source en dépend (11 sur 73 justes) sont nommés, avec la raison, dans `dali/recording/semantic-search-turns.json` ; les 62 autres sont gardés.
- Le modèle joué (point 3) retrouve une réponse par l'empreinte du prompt entier : il lit maintenant le corps envoyé par morceaux par core-api. Les prompts qui portent une donnée vivante ne s'y retrouvent pas, comme prévu.
- **Le point 3 (temps « avant » sans quota) ne tient pas**, essai du 17/11 : le prompt de réponse contient les passages trouvés, et hors de la plateforme réelle la recherche par le sens manque. Dans les tests, 116 appels au modèle sur 200 portaient un prompt inconnu ; le code d'avant ne peut pas tourner à côté de la plateforme réelle (base et fil des prix partagés). Aucun chiffre « avant » n'est publié. Un vrai « avant » demanderait une pile isolée et du quota (détail : `docs/evaluations/dali-2026-11-17-mesure-finale.md`).

## Conséquences

- Nouveaux : `DaliAnswerCache` ; `OpenAiCompatibleDaliWriter` (repos d'un modèle) ; `DaliAssistant` (fils virtuels, `Reading`) ; route `/questions/stream` ; `postEventStream`, `DaliPendingExchange`.
- Tests :
  - `DaliAssistantTest` : cache, suite, autre page, expiration, réponse personnelle jamais gardée ;
  - `OpenAiCompatibleDaliWriterTest` : modèle épuisé non rappelé avant 120 s, puis rappelé ; tous au repos, aucun appel ;
  - `DaliStreamIntegrationTest` : ordre des événements, en-tête Nginx, conversation d'un autre compte, question invalide ;
  - `event-stream.test.ts` ;
  - `DaliButton.test.tsx` : ce qu'il lit avant la réponse, problème en route ;
  - `DaliEvaluationIntegrationTest` et `DaliSuggestionsIntegrationTest` verts.
