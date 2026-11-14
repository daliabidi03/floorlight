# ADR-083 — Dali connaît tout le site et se montre sur chaque page

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 5).
- **Exigences :** EXT-118, EXT-119.
- **Prolonge :** ADR-062, ADR-074, ADR-076, [ADR-078](ADR-078-dali-rag.md), [ADR-082](ADR-082-historique-des-conversations-dali.md).

## D1 — Le corpus lu dans le code et les documents (EXT-118)

`infra/scripts/build_dali_corpus.py` réunissait déjà les pages, le guide de l'utilisateur, les méthodes, les formules, les ADR et les jeux de données. Il ajoute deux sources.

- **Les onglets de chaque écran.** Le script suit chaque route jusqu'au composant de son écran (`routes.tsx`), puis lit les onglets de son `Tabs` :
  - écrits sur place, dans une constante, ou rendus par une fonction ;
  - libellé conditionnel (« Actualités et sentiment ») ;
  - onglet inséré à part (« Prédiction IA ») ;
  - libellé à compteur (« Quiz (n) »).

  Un onglet ajouté à un écran entre au corpus à la construction suivante, sans rien écrire à la main. 15 écrans, en passages de type `PAGE` (même poids de navigation, même fermeture par permission).
- **Le guide de compréhension** (`docs/rapport/guide-comprehension.md`), section par section, et **chaque ligne de ses tableaux** en un passage. Une ligne dit, pour chaque écran, rôle par rôle, « ce qu'on y voit », « ce que ça veut dire » et **« ce qu'on peut y faire »** : les boutons importants. 213 passages.
  - Les écrans de l'administrateur sont fermés à qui n'administre pas les comptes.
  - Écartés : les formules et le glossaire, déjà présents, et les questions du jury, écrites pour la soutenance.
- **Régénéré à chaque construction** : `task build` commence par `task dali:corpus`. Le test « le corpus du dépôt est à jour » reste bloquant dans `task check`.
- **603 passages**, contre 371.
- **Tests :**
  - chaque route a son passage ;
  - chaque onglet de chaque écran a le sien (relevé à la main sur le stress testing) ;
  - « ce qu'on peut y faire » est présent ;
  - les onglets d'administration restent fermés.
- La qualité mesurée sans modèle (`DaliEvaluationIntegrationTest`) reste verte avec le corpus agrandi.

Écarté : **décrire à la main le contenu de chaque onglet.** Ce serait 70 phrases à tenir à jour, qui finiraient par mentir. Le nom des onglets vient du code ; ce qu'on y fait vient du guide de compréhension, relu par l'auteur.

## D2 — Dali sur chaque page (EXT-119)

- **Un bouton « Dali » dans l'en-tête de chaque page de l'application**, au bout de la ligne d'objectif.
  - Un mot visible : les budgets de 120 mots restent tenus ; 300 parcours de l'interface sont verts.
  - Les lecteurs d'écran lisent « Interroger Dali sur cette page ».
  - Il ouvre le même panneau que l'icône de la barre du haut, sur la même conversation.
  - `PageHeader` (design system) ne dépend d'aucune fonctionnalité : le cadre de l'application lui fournit le bouton par un contexte (`PageAssistantContext`). Les pages publiques n'en ont pas.
- **Trois questions par page**, écrites dans `core-api` (`dali/suggestions.json`, 17 pages et trois questions générales), servies par `GET /api/v1/dali/suggestions?page=…`.
  - Une adresse à paramètre prend celles de son motif.
  - **Un test pose chacune des 54 questions au moteur seul, sans modèle**, sur sa page, avec un compte qui ouvre toutes les pages. Aucune ne mène à « je ne sais pas », à « précisez » ni à un écran fermé. Ce test a trouvé que « À quoi sert cette page ? » ne répond pas à un client sur le stress testing, qui lui est fermé : un client ne voit jamais cette page, donc jamais sa suggestion.
- **L'accueil du panneau vide** : « Sur cette page », les trois questions (un clic les pose), puis les langues comprises.
  - Si les questions ne se chargent pas, le bloc s'efface et le panneau reste utilisable.
  - Le panneau se ferme avec la barre du haut (déconnexion) : il ne reste pas ouvert d'une session à l'autre.

## Conséquences

- Contrat OpenAPI : une route, un schéma. Le contrat est produit par springdoc à partir du code de la branche ; le différentiel ne touche que Dali.
- Tests :
  - `test_dali_corpus.py` (10) ;
  - `DaliSuggestionsTest` ;
  - `DaliSuggestionsIntegrationTest` ;
  - `DaliButton.test.tsx` (14), Vitest complet (1 600) ;
  - audits de l'interface (300).
