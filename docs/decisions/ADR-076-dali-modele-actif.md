# ADR-076 — Dali avec son modèle de rédaction actif : choix du modèle, fidélité, rôle, mesures

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026, [`docs/demandes/2026-11-14-cles-dali-analyse.md`](../demandes/2026-11-14-cles-dali-analyse.md), parties 1 et 2).
- **Exigences :** EXT-103, EXT-104 ; NFR-10 (aucun conseil), SEC-00, SEC-06.
- **Prolonge :** [ADR-074](ADR-074-dali-comprendre-et-mesurer.md) ; guide [`docs/guides/dali-modele.md`](../guides/dali-modele.md).

## D1 — Le modèle : une liste, essayée dans l'ordre

Avec la clé Groq posée, Dali répondait encore avec son seul moteur : `llama-3.3-70b-versatile`, conseillé par ADR-074, **n'est pas ouvert à ce compte** (404, « does not exist or you do not have access to it »). Les modèles ouverts, lus avec la clé : `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`, `allam-2-7b` et des modèles audio.

| Modèle | Anglais | Derja | Temps |
|---|---|---|---|
| `qwen/qwen3.8-27b` | juste | naturelle | 0,4 à 0,5 s |
| `openai/gpt-oss-120b` | juste | **vide à 300 jetons** (le raisonnement les prend tous) ; juste à 600 | 0,8 à 1 s |
| `openai/gpt-oss-20b` | juste | vide à 300 jetons | 0,4 à 0,8 s |

**Choix :** `DALI_MODEL_NAME=qwen/qwen3.8-27b,openai/gpt-oss-120b`. Le premier modèle qui répond l'emporte ; un modèle retiré, au bout de son quota (chaque modèle a le sien chez Groq) ou muet laisse la place au suivant ; tous en échec : le moteur du site répond seul (vérifié en ligne : avec le modèle refusé, la réponse et sa source étaient là). La place de la réponse passe de 300 à 600 jetons, sans paramètre propre à un modèle.

## D2 — Rien d'inventé : le serveur refuse un nombre venu d'ailleurs

Le troisième jeu inédit a montré une réponse du modèle avec un nombre absent des passages. Désormais, **chaque nombre de la réponse rédigée doit figurer dans les passages cités ou dans la question** ; sinon, le texte du modèle est écarté et la réponse du moteur reste (`DaliPrompt.checked`). Par prudence, un « vingt » écrit « 20 » par le modèle est écarté aussi. Les chiffres de la derja écrite en lettres latines (« nasi7a », « 3la ») ne sont pas des nombres.

## D3 — Selon la personne, sans rien dire d'elle

- **Le rôle :** quand la réponse est dans un écran que ce rôle n'ouvre pas, Dali le dit (« « Utilisateurs et rôles » est réservé à un autre rôle que le vôtre ») au lieu de « je ne sais pas » ; seul le titre de l'écran est donné, jamais son contenu, et le droit reste vérifié par le serveur.
- **La page et le rôle pour le modèle :** une ligne de contexte (« rôle de la personne : trader ; page ouverte : /trade ») adapte la formulation ; jamais le nom, l'adresse, les portefeuilles ni la progression, qui ne quittent pas le serveur.
- **Ses propres données, la conversation :** inchangées (ADR-074 D1, D2) ; une suite sans sujet (« and how is it computed? ») reprend celui de la question précédente et le titre du passage qui y répondait.
- Les pages du visiteur non connecté (connexion, mot de passe oublié…) ne répondent plus à Dali, qui ne parle qu'à un compte connecté : « où changer mon mot de passe » mène au profil.

## D4 — Comprendre mieux

- **Équations des fiches de formules :** les 1 318 formules LaTeX de `docs/formules.md` sont écrites en clair dans le corpus (« score = R − 1/2 DD max ») au lieu d'être supprimées (« score . »).
- **Anglais :** expressions lues avant les mots (« yield curve » est la courbe des taux, « dividend yield », « market order »…), vocabulaire anglais de la finance ; le code de chaque terme du glossaire est son nom anglais (« overfitting ») et sert d'alias.
- **Derja :** verbes et noms courants (nzid, nchouf, soum, mektoub, nbaddel…) ; **français écrit vite :** « kesqe », « pourkoi », « coment ».
- « aide », « help », « je comprends rien » : la présentation de ce que Dali sait faire.
- Une décision (ADR) ne répond plus à « c'est quoi … » : elle explique un choix du projet, pas un mot.

## D5 — Les mesures

| Jeu | Questions | Sans le modèle | Avec le modèle | Statut |
|---|---|---|---|---|
| Jeu inédit du 13/11 | 15 | 93,3 % | 93,3 % ; réponse dans la langue 10 sur 11 (5 sans) ; fidèle 11 sur 11 | mesuré inédit, puis corrigé (« yield curve ») : 100 % après |
| Deuxième jeu inédit (écrit avant les corrections de cette série) | 30 | **63,3 %** | **63,3 %** ; dans la langue 19 sur 19 (10 sans) ; fidèle 19 sur 19 | mesuré une seule fois, puis corrigé : 83,3 % après |
| **Troisième jeu inédit** (écrit après toutes les corrections) | 20 | **65,0 %** | **65,0 %** ; dans la langue 10 sur 12 (5 sans) ; fidèle 11 sur 12 | mesuré une seule fois : **le chiffre propre** ; 80 % après les corrections de D2 et D4 |

« Réussite complète » : la nature (réponse, refus, précision…), la source et la langue attendues. Le modèle ne choisit pas la source : il ne change que la manière de dire, d'où le même taux avec et sans lui ; ce qu'il change se lit dans les deux colonnes suivantes (langue, fidélité). Les mesures avec le modèle sont faites sur la plateforme réelle (`infra/scripts/measure_dali_live.py`) ; celles du moteur, par `DaliEvaluationIntegrationTest`, qui bloque toute baisse sur les cinq jeux (196 questions) : seuils 97 %, 93 %, 93 %, 80 %, 75 %.

**Ce que disent ces chiffres :** sur des questions vraiment nouvelles, le moteur trouve la bonne source environ deux fois sur trois. Chaque série de corrections monte nettement le jeu qui l'a guidée, beaucoup moins le suivant : c'est la limite d'un moteur à lexique écrit à la main. Les questions ont aussi été écrites par l'auteur du moteur, qui partage son vocabulaire : un jeu écrit par d'autres personnes serait plus sévère.

## Options écartées

- **Laisser le modèle choisir la source** (recherche par le modèle) : il gagnerait en compréhension, mais citerait parfois un passage qu'il n'a pas lu ou inventerait ; la source resterait invérifiable, contre la règle « source toujours citée ».
- **Un modèle d'embeddings pour la recherche** (sens plutôt que mots) : la meilleure piste pour dépasser les deux tiers sur des questions nouvelles ; il faut un modèle de plus, son coût et ses limites : proposé dans la liste des améliorations, pas fait sans accord.

## Conséquences

- `DALI_MODEL_NAME` accepte une liste ; guide mis à jour.
- Une nature de réponse de plus (`RESTRICTED`) ; contrat OpenAPI à jour.
- Limites connues : 15 % environ des questions vagues ou très idiomatiques en derja restent sans réponse ; « what is murabaha in islamic banking » cite ADR-003 plutôt que le glossaire ; la derja de Dali (ses propres phrases) est à relire par un locuteur.
