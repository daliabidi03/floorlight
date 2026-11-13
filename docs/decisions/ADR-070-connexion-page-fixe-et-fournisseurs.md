# ADR-070 — Connexion : page fixe devant la vidéo, quatre fournisseurs, mot de passe oublié

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026, [`docs/demandes/2026-11-13-accueil-connexion.md`](../demandes/2026-11-13-accueil-connexion.md), partie 2).
- **Exigences :** **EXT-94, EXT-95, EXT-96** ; EXT-50 à EXT-52 (connexion sociale), EXT-67 (écran partagé), SEC-01 (mot de passe oublié), NFR-10 (avertissement).
- **Liens :** connexion sociale ([ADR-051](ADR-051-connexion-sociale.md)) ; registre public ([ADR-064](ADR-064-identite-unique-et-peu-de-texte.md)) ; guide [`docs/guides/connexion-sociale.md`](../guides/connexion-sociale.md).

## D1 — Une page fixe devant la vidéo

La vidéo du carnet d'ordres (Tima Miroshnichenko, licence Pexels) occupe tout l'écran, en noir et blanc, sous un voile noir à 62 % ; le formulaire est posé devant, sur un **panneau de papier opaque** (le contraste AA ne dépend jamais de l'instant de la vidéo). À partir de 1 024 px, le panneau se range à droite et le logo flotte en haut à gauche ; au-dessous, le panneau est centré sous le logo. Le logo est en ivoire sur le voile (5,9:1 au pire pixel).

**Aucun défilement, rien de coupé** à 1 440 × 900, 1 280 × 720, 768 × 1 024 et 390 × 667 (`e2e/auth-page.spec.ts`, 8 cas, sur l'interface seule et sur la plateforme réelle). Pour tenir l'inscription dans 390 × 667 :

- les deux mots de passe côte à côte dès 360 px, la règle commune en dessous (reliée aux deux champs pour les lecteurs d'écran) ;
- sur un écran de 760 px de haut au plus, les quatre fournisseurs en une ligne de marques (le nom reste dans le nom du bouton) et les deux aides secondaires de l'inscription réservées aux lecteurs d'écran ; sous 700 px, le séparateur décoratif s'efface et le panneau se resserre ;
- la vignette de la ligne d'objectif est retirée devant la vidéo ; la ligne reste (EXT-62).

Si des messages d'erreur allongent le formulaire sur un très petit écran, seul le panneau défile : rien n'est coupé, la page reste fixe.

**Retirées, comme demandé :** la ligne « Prix réels de sources publiques ou simulés… aucun conseil en investissement » (bandeau de l'écran de connexion ; elle reste sur toutes les autres pages, NFR-10) et « Vidéo d'ambiance : Tima Miroshnichenko, Pexels » (le crédit reste dans Sources).

## D2 — Google, Microsoft, Facebook et X toujours visibles

La liste du serveur rend toujours ces quatre boutons, chacun **activé ou non** selon ses clés dans `.env` ; Apple n'a de bouton qu'activé (programme payant, ADR-051 D3). Un bouton non activé reste visible et, au clic, dit « Ce fournisseur n'est pas encore activé » au lieu de partir ; le serveur refuse de toute façon de démarrer une connexion sans clés (même message). Si la liste ne répond pas, l'interface garde les quatre boutons (le serveur décide au clic) : la page ne se décale jamais. Marques d'un seul trait (Simple Icons, CC0 ; carrés de Microsoft redessinés), créditées dans Sources.

## D3 — Facebook et X : OAuth 2.0 avec lecture du profil

Facebook et X ne sont pas des fournisseurs OpenID Connect pour le Web : pas de jeton d'identité signé. Ils passent par **le même mécanisme** (code + PKCE S256, `state` et cookie de liaison du navigateur, ticket d'une minute, ADR-051 D1), puis core-api lit le profil une fois avec le jeton d'accès (jamais gardé) :

| | Facebook | X |
|---|---|---|
| Autorisation | `facebook.com/v23.0/dialog/oauth`, `public_profile,email` | `x.com/i/oauth2/authorize`, `users.read tweet.read` |
| Échange du code | `graph.facebook.com/v23.0/oauth/access_token` | `api.x.com/2/oauth2/token` (client authentifié en HTTP Basic, exigé par X) |
| Profil | `/me?fields=id,name,email` | `/2/users/me` (`data.id`, `data.name`) |
| Adresse | parfois, **jamais tenue pour vérifiée** | aucune |

Le domaine reste celui d'ADR-051 D2 : une adresse non vérifiée n'ouvre ni ne relie jamais un compte sans le lien reçu par e-mail.

**Sans adresse du fournisseur** (X, ou un refus de la partager) : l'identité attend 30 minutes, une seule fois (table `oidc_email_requests`, jeton gardé en empreinte), que la personne saisisse son adresse sur Floorlight. Un compte nouveau est créé en attente de confirmation de cette adresse ; un compte existant n'est relié qu'après le lien envoyé **à l'adresse du compte**. Avant, le retour échouait (« Adresse e-mail manquante »).

**Vérifié :** avec un faux fournisseur dans les tests automatiques (jeton d'accès, en-tête Basic, profil à la racine ou sous `data`, adresse absente, adresse non vérifiée, adresse saisie pour un compte nouveau ou existant, jeton à usage unique). **Pas vérifié :** un essai réel chez Facebook et X, impossible sans leurs clés ; les adresses d'API sont celles de leur documentation au 13/11/2026 et se règlent dans `application.yml`.

## D4 — Le fournisseur de test n'est jamais montré au public

Il laisse choisir n'importe quelle adresse « vérifiée » : sur la plateforme que l'on montre, c'était une porte d'entrée sur n'importe quel compte. Désormais, la liste ne le montre et le serveur ne l'accepte qu'avec la clé des tests (`OIDC_TEST_CLIENT_SECRET`, déjà dans `.env`), envoyée dans l'en-tête `X-Floorlight-Test-Provider`, comparée à temps constant ; l'en-tête n'est pas dans le contrat OpenAPI public. Les parcours réels l'envoient ; un parcours vérifie que le public ne voit que les quatre boutons et que le départ chez le fournisseur de test lui est refusé (404).

**Options écartées :** couper le faux fournisseur hors d'un profil Docker de test (les parcours réels de la nuit tournent sur la même plateforme : il aurait fallu la redémarrer chaque nuit) ; le cacher seulement dans l'interface (le serveur l'aurait encore accepté).

## D5 — Mot de passe oublié, de bout en bout

Le serveur faisait déjà le nécessaire (SEC-01) : lien à usage unique valable 30 minutes, mêmes règles que l'inscription, toutes les sessions fermées, demande et changement inscrits au journal d'audit. Ce qui manquait :

- le lien « Mot de passe oublié ? » était sous le formulaire, hors de l'écran sur un petit portable : il est sous le champ du mot de passe, toujours visible (cible de 40 px) ;
- un parcours réel complet (`e2e/identity.spec.ts`) : demande depuis la connexion, lien reçu dans Mailpit, mot de passe trop court refusé, nouveau mot de passe enregistré, lien rejoué refusé, session de l'autre navigateur fermée, ancien mot de passe refusé, nouveau accepté, action « Mot de passe réinitialisé » dans le journal d'audit.

## Conséquences

- Les écrans d'identité ont le même cadre que la demande ; tout ce qui s'y affiche reste lisible.
- Une table de plus dans core-api (`oidc_email_requests`, V84) ; Facebook et X marchent dès que leurs clés sont dans `.env` (guide, §3 et §4).
- Le champ mot de passe place désormais son bouton « afficher » dans le champ même : il reste centré quand le libellé passe sur deux lignes (défaut existant, corrigé pour tous les écrans).
