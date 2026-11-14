# ADR-082 — Historique des conversations avec Dali

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026 au soir, [`docs/demandes/2026-11-14-design-academie-dali.md`](../demandes/2026-11-14-design-academie-dali.md), lot 5).
- **Exigence :** EXT-116.
- **Prolonge :** ADR-062, ADR-074, [ADR-078](ADR-078-dali-rag.md) (Dali), ADR-044 (export et effacement des données), ADR-005 §3 (chiffrement des champs).

## Contexte

Jusqu'ici, une conversation avec Dali vivait le temps de l'écran : fermer l'onglet la perdait. La demande veut un historique par utilisateur, avec :
- la liste, la reprise, le renommage, la suppression et l'export ;
- l'inclusion dans l'export et la suppression du compte ;
- des compteurs seuls pour l'administration ;
- la page de confidentialité à jour.

## D1 — Gardé côté serveur, chiffré

Deux tables du schéma `core` (migration V89) :
- **`dali_conversations`** : le compte, le titre, les dates ;
- **`dali_exchanges`** : le rang, la question, la réponse, la date.

Le titre, la question et la réponse sont des `SensitiveText` : AES-GCM par le convertisseur JPA existant (SEC-03). La base ne garde aucun texte lisible. Le test d'intégration lit les octets en base et n'y trouve pas la question.

- **La réponse est gardée telle qu'elle a été rendue (JSON)**, pas recalculée. Une conversation relue montre exactement ce que la personne a lu, même si le corpus ou le modèle a changé depuis.
- Écarté :
  - **le stockage dans le navigateur (`localStorage`)** : il ne suit pas la personne d'un appareil à l'autre, et il échappe à l'export et à l'effacement du compte ;
  - **le texte en clair** : une question peut contenir une donnée personnelle (« mon portefeuille perd 3 000 USD »).

## D2 — Une conversation à son titulaire seul

- `POST /api/v1/dali/questions` prend un `conversationId` facultatif et rend celui de la conversation où l'échange est rangé. Sans identifiant, une conversation commence, titrée par la première question (une ligne, 80 signes au plus).
- `GET`, `PATCH` et `DELETE /api/v1/dali/conversations/{id}` : la conversation d'un autre compte est **introuvable (404)**, administrateur compris. Elle n'est pas « interdite » (403), ce qui révélerait qu'elle existe.
- **100 échanges au plus par conversation.** Au-delà, une nouvelle commence d'elle-même : une conversation doit se relire en entier.
- **Aucune limite au nombre de conversations.** Supprimer en silence les plus anciennes effacerait des données sans le dire. Le volume reste borné par la limite de requêtes du gateway.

## D3 — Export, effacement, administration

- **Export du compte** (`GET /api/v1/me/export`) : une section `dali`, avec chaque conversation, chaque question et chaque réponse.
- **Effacement du compte** : l'événement `AccountErased` (déjà écouté par les notifications) supprime les conversations dans la même transaction. La clé étrangère `ON DELETE CASCADE` emporte les échanges.
- **Administration** : `GET /api/v1/admin/statistics/dali` (permission `statistics:read`) rend trois nombres : conversations, échanges et comptes. Une carte « Dali » les montre dans « Usage de la plateforme ». Aucune route ne donne un titre ni un message à un administrateur.

## D4 — Dans le panneau

Deux boutons dans l'en-tête du panneau :
- **« Mes conversations »** : la liste, la plus récente d'abord. Le titre rouvre la conversation, telle qu'elle a été répondue. Trois actions par ligne :
  - **renommer** sur place ;
  - **exporter** en Markdown (titre, questions, réponses, sources) ;
  - **supprimer**, après une confirmation sur la même ligne.
- **« Nouvelle conversation »** : la précédente reste dans la liste.

Supprimer la conversation à l'écran en recommence une.

## D5 — Confidentialité

Le site n'a pas de page « confidentialité » à part. Ce qu'il dit des données personnelles est dans « Mes données » (profil) :
- l'export mentionne désormais « conversations avec Dali comprises » ;
- la confirmation de suppression du compte dit « Vos conversations avec Dali aussi » ;
- la liste des conversations rappelle « Visibles par vous seul ; chiffrées sur le serveur ».

Une page « Confidentialité » complète, qui ferait l'inventaire de toutes les données, est notée pour la suite. Elle n'est pas inventée ici.

## Conséquences

- Contrat OpenAPI de core-api : trois routes, cinq schémas ; `DaliQuestionRequest` et `DaliAnswerResponse` gagnent `conversationId`.
  - Le contrat a été produit par springdoc à partir du code de la branche, dans un test temporaire, sans mettre core-api en ligne avant la fusion d'EXT-106.
  - Le différentiel avec l'ancien contrat ne touche que Dali.
- Tests :
  - `DaliConversationTest` (titre, calculé à la main) ;
  - `DaliHistoryIntegrationTest` (suite, relecture, isolement entre comptes et face à l'administrateur, chiffrement en base, renommage, suppression, export, effacement, compteurs) ;
  - `DaliButton.test.tsx` (suite de conversation, liste, reprise, renommage, suppression confirmée, état vide) ;
  - `conversation-export.test.ts` ;
  - `StatisticsPage.test.tsx` (compteurs) ;
  - parcours réel `dali.spec.ts` (question gardée, renommée, supprimée).
