# ADR-008 — Interface guidée et glossaire central (étape A)

- **Statut :** accepté le 28/10/2026 (décision de l'utilisateur ; mise en œuvre en autonomie)
- **Exigences :** CTX-02, EXT-08, NFR-04, NFR-02, UI-01
- **Documents liés :** [ADR-004](ADR-004-socle-technique.md) §4 (thème et palette), [`docs/02-design-et-ux.md`](../02-design-et-ux.md) §4 et §6

## Contexte

L'utilisateur a décidé de simplifier l'interface :

- plus de panneau de préférences ;
- un bouton de thème ;
- une seule palette ;
- un seul mode, guidé : « n'importe qui comprend chaque écran sans aide, sans surcharger la page ».

Il demande un **glossaire central** : un seul endroit, en français simple, avec un exemple chiffré par terme. Toutes les bulles « C'est quoi ? » le réutilisent, et l'Académie le réutilisera plus tard.

Avant, les définitions étaient écrites dans quatre fichiers de l'interface (indicateurs techniques, analyse fondamentale, macroéconomie, paramètres des modèles) et dans quelques composants. Certaines étaient en double, et rien ne garantissait qu'un terme affiché avait sa bulle.

## Options

| Option | Avantage | Inconvénient |
|---|---|---|
| A. Un fichier TypeScript dans l'interface | simple, aucune requête | contenu pédagogique figé dans le code de l'interface (règle d'or 15 : rien de codé en dur côté interface) ; l'Académie (Phase 6) et son éditeur de contenus (ADM-03) ne pourraient pas le modifier |
| B. **Une table dans core-api, servie par l'API** (retenue) | une seule source, modifiable plus tard par les formateurs (ADM-03), partagée avec l'Académie | une requête de plus (une seule par page, gardée en cache) |

## Décision

- **Table `core.glossary_terms`** (module `learning`, migration `V8`) : code stable, terme, définition, exemple, rubrique (8 rubriques, des marchés aux données).
  - La base refuse un exemple sans chiffre, un code mal formé ou une définition vide.
  - 80 termes au départ : toutes les définitions existantes, réunies, et les termes des écrans actuels qui n'avaient pas de bulle.
  - Les termes de la Phase 4 (ordres, portefeuille, risque) arrivent avec la Phase 4.
- **`GET /api/v1/glossary`** :
  - public, car les pages ouvertes sans compte ont aussi des bulles ;
  - mis en cache 5 minutes par le navigateur ;
  - trié selon l'ordre alphabétique français.
- **Interface** :
  - `InfoBubble` reçoit un **code** du glossaire et le **libellé affiché** à côté d'elle. Ce libellé donne le nom du bouton (« C'est quoi : PER ? »), qui reprend le texte visible (WCAG 2.5.3).
  - Une précision propre à l'écran peut s'ajouter sous l'exemple (« Ici : calculé sur 14 bougies »).
  - Le glossaire est lu **une fois** par page et gardé tant qu'elle reste ouverte.
  - Pendant le chargement, la bulle l'annonce. Si la plateforme ne répond pas, elle le dit, sans jamais rester vide.
- **Codes connus de l'interface** (`GLOSSARY_CODES`) : un test vérifie qu'ils sont **exactement** ceux du glossaire. Une bulle ne peut donc pas pointer vers un terme absent, et aucun terme n'est oublié.
- **Données de test** : `task api:export` exporte aussi le glossaire réel (`apps/web/src/test/fixtures/glossary.json`). Les tests de l'interface et les parcours sur l'interface seule l'utilisent ; les parcours réels lisent le vrai.

## Conséquences

- Ajouter un terme : une migration, puis `task api:export`, qui met à jour les données de test et le type des codes.
- Modifier une définition : une migration aujourd'hui ; avec l'éditeur de contenus (ADM-03, Phase 6), depuis l'interface.
- L'Académie (Phase 6) reliera chaque terme à sa leçon (`lessonHref` de la bulle, CTX-03).
