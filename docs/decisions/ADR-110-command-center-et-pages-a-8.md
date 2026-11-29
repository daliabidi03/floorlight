# ADR-110 — Financial Command Center, système visuel commun et toutes les pages à 8 sur 10

- **Statut :** accepté (29/11/2026)
- **Exigence :** EXT-243 ([`docs/demandes/2026-11-29-ext243.md`](../demandes/2026-11-29-ext243.md)). Cette mission peut ajouter des composants, une route de lecture agrégée et des calculs dérivés de données existantes. Elle n'ajoute aucune donnée inventée.
- **Rapport :** [`docs/rapport/rapport-ext243.md`](../rapport/rapport-ext243.md). Audit : [`docs/audit/ext243/`](../audit/ext243/).

## P1 — Les avertissements de nullité de l'éditeur (partie P)

**Constat.** VS Code montrait 487 avertissements Java le 29/11/2026, et aucune erreur : 473 dans core-api, 14 dans le gateway ; 398 dans `src/main`, 89 dans `src/test`. 471 sont du même type, « Null type safety … needs unchecked conversion to conform to '@NonNull …' ».

**Cause.** Le compilateur de l'éditeur (JDT, celui d'Eclipse) n'est pas celui de Maven. Spring 7 annote ses API avec JSpecify (`@NullMarked`, `@NonNull`, `@Nullable`). Le code du projet, lui, n'a aucune annotation de nullité. JDT signale chaque valeur non annotée (une référence de méthode, une lambda, une valeur rendue par le JDK) passée à une API annotée : il ne peut pas prouver qu'elle n'est pas nulle. Ce n'est pas un défaut du code.

**Côté Maven.** Le projet ne vérifie pas la nullité à la compilation : ni NullAway, ni Error Prone, ni Checker Framework, ni option `-Xlint`. Les gardes de nullité sont dans le code et les tests.

**Choix.** Une configuration du compilateur de l'éditeur, versionnée :
- `.vscode/settings.json` : le mode automatique de l'analyse de nullité est gardé, et `java.settings.url` mène à `.vscode/org.eclipse.jdt.core.prefs`.
- `.vscode/org.eclipse.jdt.core.prefs` : seule la catégorie « conversion non vérifiée » est ignorée (`nullUncheckedConversion=ignore`). Les accès possibles à null restent des avertissements.

**Pourquoi les annotations ne sont pas déclarées.** La demande les fait déclarer « si le projet utilise JSpecify ». Le code du projet n'en importe aucune. En mode automatique, l'extension prend la première annotation de sa liste présente dans les dépendances : celles de `jsr305` (`javax.annotation`), arrivées avec une dépendance. Je les ai d'abord forcées sur JSpecify. JDT a alors lu aussi les `@Nullable` de Spring 7, et l'éditeur est passé à 355 avertissements d'un autre genre (annotations héritées, types génériques peut-être nuls). Ce n'était pas la demande : j'ai rendu le choix au mode automatique.
- `.gitignore` laisse passer ces deux fichiers, et eux seuls, du dossier `.vscode/`.

**Mesure dans VS Code.** Avant : 487 avertissements, dont 471 « conversion non vérifiée » et les 16 de P2. Après : 0. Une sonde temporaire (un accès possible à null et un type brut) est toujours signalée, donc l'analyse reste active. Elle a été retirée ensuite. La même chose avec le compilateur de l'éditeur lancé seul sur les deux services, main et test : 702 conversions non vérifiées avec ses réglages par défaut, 0 avec ce fichier.

Refusés : désactiver toute l'analyse (`java.compile.nullAnalysis.mode: disabled`), récrire 471 références de méthode en lambdas, ajouter des `@SuppressWarnings` en masse.

## P2 — Les 16 autres avertissements sont corrigés dans le code

- `QuoteRelay` : le journal `LOGGER` n'était jamais utilisé ; il est retiré. Aucun événement du relais ne mérite une ligne de journal : les mesures `floorlight.quotes.delivery` et `floorlight.quotes.received` disent déjà le délai et le nombre de cotations, et une ligne par cotation serait du bruit.
- `OpenApiConfiguration` : Swagger rend une table de schémas sans type (`Map<String, Schema>`). La boucle parcourt les noms et lit chaque schéma comme `Schema<?>`, sans jamais écrire le type brut. `var` ne suffisait pas : javac voit encore le type brut qu'il déduit. Le contrat exporté ne change pas.
- Tests (8 accès possibles à null) : une boucle qui pouvait laisser `null`, suivie de `assertThat(x).isNotNull()`, devient une recherche qui échoue en nommant l'élément manquant (`findFirst().orElseThrow(...)`). JDT ne sait pas qu'AssertJ arrête le test. Aucune assertion n'est retirée ni affaiblie.
- Conteneurs de test (3 fuites signalées) :
  - core-api : Spring les arrête à la fermeture du contexte, c'est maintenant écrit (`@Bean(destroyMethod = "stop")`) ;
  - gateway : le conteneur Redis, partagé par tous les tests, est arrêté par Testcontainers (Ryuk) à la fin de la JVM, comme le dit son commentaire ;
  - dans les trois cas, l'objet créé est d'abord gardé dans une variable puis réglé. JDT ne le perd plus dans la chaîne d'appels, et aucun `@SuppressWarnings` n'est nécessaire.
- `GatewayRoutingTest` : la réponse de santé est lue comme `Map<String, Object>` (`ParameterizedTypeReference`), plus comme une table brute.

## P3 — Pour que ça ne revienne pas

Un profil Maven `avertissements`, dans core-api et le gateway, compile `main` et `test` avec `-Xlint:rawtypes,unchecked -Werror`. `task lint:java` le lance après Spotless, avec `clean` : sans lui, un fichier déjà compilé ne serait pas relu et son avertissement passerait.
