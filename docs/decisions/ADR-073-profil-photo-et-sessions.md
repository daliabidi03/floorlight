# ADR-073 — Profil : photo, résultats en un coup d'œil, sessions actives

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026 au soir, [`docs/demandes/2026-11-13-public-profil-dali.md`](../demandes/2026-11-13-public-profil-dali.md), lot 2.3).
- **Exigences :** **EXT-102** ; EXT-08 (profil), EXT-50 (comptes reliés), EXT-54 (notifications par type), NFR-04 (devise de référence), SEC-01 (mot de passe, 2FA, sessions), SEC-05 (export et suppression), SEC-07 (fermeture d'une session tracée).
- **Liens :** sessions et jetons ([ADR-005](ADR-005-securite-identite-audit.md)), connexion sociale ([ADR-051](ADR-051-connexion-sociale.md), [ADR-070](ADR-070-connexion-page-fixe-et-fournisseurs.md)).

## D1 — La page en sections

En-tête (photo, pseudonyme, rôles, type de compte, date d'inscription, « Changer la photo »), puis **En un coup d'œil**, puis quatre sections, chacune avec son ancre :

| Section | Cartes |
|---|---|
| Identité `#identite` | nom affiché (pseudonyme), adresse e-mail |
| Sécurité `#securite` | mot de passe, double authentification, sessions actives, comptes reliés (Google, Microsoft, Facebook, X) |
| Préférences `#preferences` | devise de référence et fuseau, notifications par type |
| Données `#donnees` | export JSON, suppression du compte |

Les notifications de sécurité mènent à `/profile#securite` (ADR-072 D2). Les cartes passent au niveau de titre 3 sous le titre de leur section (contexte `CardHeadingLevelContext`, sans toucher aux autres écrans).

## D2 — La photo : téléversée ou choisie dans la galerie

**Option choisie : les deux.** La demande offrait l'une ou l'autre ; la galerie sert qui ne veut pas montrer son visage, la photo sert le profil « professionnel ».

| Étape | Où | Règle |
|---|---|---|
| Format, poids | interface, puis serveur | JPEG ou PNG, 2 Mo au plus (refus avant envoi ; le serveur refait tout) |
| Vrai format | serveur | lu dans les premiers octets du fichier, jamais dans son nom ou son type déclaré |
| Taille de l'image | serveur | 4 096 px de côté au plus, lus **avant** de décoder (une image piégée de 50 000 × 50 000 ne remplit pas la mémoire) |
| Recadrage | serveur | carré centré, réduit à 256 px |
| Métadonnées (EXIF : lieu, appareil) | serveur | retirées : l'image est **ré-encodée** en PNG, rien de l'original ne survit |
| Stockage | core-api, table `user_avatars` (V87) | PNG de 512 Ko au plus, une ligne par compte, effacée avec le compte et incluse dans l'export |
| Lecture | `GET /api/v1/me/avatar/image` | son titulaire seul, cache privé d'une heure |

La galerie : douze images Fluent Emoji 3D de Microsoft (licence MIT, le même jeu que la barre latérale, EXT-89), réduites à 128 px, créditées dans Sources. Le serveur n'accepte que leurs clés.

**Afficher une image protégée.** Une balise `<img>` ne peut pas porter le jeton de session (il n'est pas dans un cookie, ADR-005) : l'interface lit l'image avec le jeton, puis la montre en adresse `data:` (déjà permise par la politique de sécurité du contenu, contrairement à `blob:`). La photo apparaît dans l'en-tête du profil et dans les deux barres (application et partie publique).

**Options écartées :** stockage sur disque ou dans un service d'objets (un volume ou un service de plus à sauvegarder, pour quelques Ko par compte) ; une adresse d'image publique non devinable (la photo d'un compte ne doit pas sortir sans sa session).

## D3 — En un coup d'œil

Quatre tuiles, chacune présente **seulement si le rôle a accès au module**, et lue dans son propre service :

| Tuile | Chiffre | Source | Permission |
|---|---|---|---|
| Portefeuille | gain depuis le début du portefeuille personnel le plus ancien, en % du capital initial ([F-TRD-02](../formules.md)) | core-api `/portfolios` | `portfolio:manage` |
| Académie | leçons lues / leçons publiées | core-api `/me/learning-progress` | `academy:learn` |
| Salle de jeu | score cumulé, niveaux réussis | market-engine `/market/game-room` | `academy:learn` |
| Badges | badges gagnés / défis | core-api `/me/challenges` | `arena:compete` |

Une tuile en panne dit « Indisponible pour le moment » sans bloquer les autres ; toute la tuile mène à l'écran du module.

## D4 — Sessions actives

Une session est une **famille de jetons de rafraîchissement** : une connexion, puis ses rotations. Chaque famille garde désormais le nom de l'appareil (« Chrome sur macOS », V86). Le jeton d'accès porte l'identifiant de sa session (revendication `sid`) : c'est ainsi que le serveur reconnaît « cet appareil », car le cookie de rafraîchissement n'est envoyé qu'aux routes `/api/v1/auth`.

- `GET /api/v1/me/sessions` : les sessions ouvertes, la plus récente d'abord, avec début et dernière activité.
- `DELETE /api/v1/me/sessions/{id}` : révoque la famille ; refusé pour la session courante (la déconnexion sert à cela, 400) et pour celle d'un autre compte (404, sans dire qu'elle existe). Inscrit au journal d'audit (« Session d'un autre appareil fermée »).

## Décisions prises à ta place

- Photo **et** galerie, plutôt que l'une ou l'autre (D2).
- Le portefeuille montré est le **personnel le plus ancien** : ni celui d'un concours, ni l'exemple créé par la plateforme.
- Les initiales de l'avatar sont dessinées par CSS : le bouton qui le porte n'a pour texte que son nom (« Mon compte : … »), sans quoi l'audit d'accessibilité (axe, `label-content-name-mismatch`) le refusait sur chaque écran.

## Conséquences

- Deux migrations (V86 `refresh_tokens.device_label`, V87 `user_avatars`), six routes ; envoi limité à 2 Mo par Spring et à 3 Mo par nginx.
- Tests : `AvatarImagesTest` (recadrage, format lu dans les octets, image trop grande refusée avant décodage), `AvatarIntegrationTest`, `MySessionsIntegrationTest`, `ProfileOverview.test.tsx` (tuiles selon le rôle, sessions, galerie, photo refusée sans envoi, photo envoyée, photo lue avec le jeton).
