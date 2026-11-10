# ADR-051 — Connexion avec Google, Microsoft et Apple ; e-mails de sécurité

- **Statut :** accepté le 09/11/2026, décisions prises en autonomie (demande du 09/11/2026).
- **Exigences :** EXT-50, EXT-51, EXT-52 ; renforce SEC-01, SEC-05.
- **Liens :** [ADR-005](ADR-005-securite-identite-audit.md) (identité, jetons, 2FA), [ADR-050](ADR-050-serie-guide-et-corrections.md), guide [`docs/guides/connexion-sociale.md`](../guides/connexion-sociale.md).

## Contexte

L'utilisateur demande la connexion avec Google et Microsoft (OpenID Connect, flux code + PKCE), un compte créé au rôle TRADER, la liaison d'un compte existant depuis le profil, aucune liaison automatique sur une adresse non vérifiée par le fournisseur, Apple préparé derrière une configuration, des e-mails de sécurité, et des tests sur un faux fournisseur dans Docker. Coût : 0 €.

## D1 — Le flux, écrit dans core-api plutôt que confié à Spring Security OAuth2 Client

| Option | Pour | Contre |
|---|---|---|
| **Flux écrit dans core-api avec Nimbus (déjà présent pour nos JWT), retenue** | se lit et se défend ligne à ligne ; s'accorde avec nos jetons sans session serveur ; la liaison des comptes est à nous | plus de code à tester |
| `spring-boot-starter-oauth2-client` | flux standard tout fait | pensé pour une session HTTP ; la liaison, la 2FA et nos jetons se greffent mal |

Étapes :
1. L'écran demande `POST /api/v1/auth/oidc/{fournisseur}/start` : core-api tire `state` et `nonce`, garde la demande 10 minutes (`state` et cookie hachés), pose un cookie de liaison `HttpOnly; Secure; SameSite=None` et rend l'adresse du fournisseur avec `code_challenge` (S256). Le `code_verifier` n'est **gardé nulle part** : c'est un HMAC du `state` avec une clé du serveur, recalculé au retour ; sans la clé, un code volé avec son `state` ne s'échange pas. (Un premier essai le chiffrait en base avec le chiffrement interne d'un autre module : les frontières de modules le refusaient, et ne rien garder est plus sûr.)
2. Le fournisseur revient sur `/api/v1/auth/oidc/{fournisseur}/callback` (GET, ou POST pour Apple) : `state` et cookie doivent correspondre, la demande ne sert qu'une fois.
3. core-api échange le code contre les jetons (avec `code_verifier`), vérifie le jeton d'identité : signature (JWKS du fournisseur), émetteur, audience, expiration, `nonce`.
4. Il ne pose **aucun cookie de session** sur ce retour venu d'un autre site : il rend un ticket à usage unique (1 minute) dans le fragment de l'adresse (`/auth/social#ticket=…`) ; la page de Floorlight l'échange (`POST /api/v1/auth/oidc/complete`) comme une connexion ordinaire : jeton d'accès en mémoire, rafraîchissement en cookie `SameSite=Strict`, et la 2FA si elle est activée.

## D2 — Lier un compte sans jamais se fier à une adresse non vérifiée

| Cas | Ce qui se passe |
|---|---|
| L'identité du fournisseur est déjà reliée | connexion (2FA si activée) |
| Aucune liaison ; un compte a cette adresse ; le fournisseur dit l'adresse **vérifiée** | liaison faite, e-mail d'alerte « compte relié », connexion |
| Aucune liaison ; un compte a cette adresse ; adresse **non vérifiée** | **aucune liaison** : un lien de confirmation part à l'adresse du compte ; la liaison n'existe qu'après le clic |
| Aucun compte | compte client créé au rôle TRADER ; actif si l'adresse est vérifiée, sinon confirmation de l'adresse comme à l'inscription |
| Liaison demandée depuis le profil (connecté) | toujours confirmée par un lien envoyé à l'adresse du compte : un tiers qui aurait la session ne relie pas son propre compte en silence |

« Vérifiée » se lit dans le jeton : `email_verified` (Google, Apple). Microsoft ne garantit pas son champ `email` : il est traité comme **non vérifié**. Une liaison se défait depuis le profil, sauf si elle est le seul moyen d'entrer (ni mot de passe ni autre liaison).

## D3 — Apple préparé, éteint à 0 €

« Sign in with Apple » demande le programme développeur d'Apple (99 USD par an) et un domaine réel vérifié : impossible à 0 €, en local. Le code est prêt : secret client JWT signé ES256 (identifiant d'équipe, de clé et clé privée `.p8`), retour en `form_post`. Le bouton n'apparaît que si `APPLE_CLIENT_ID`, `APPLE_TEAM_ID`, `APPLE_KEY_ID` et `APPLE_PRIVATE_KEY` sont présents ; le faux fournisseur sait répondre en `form_post` pour le tester.

## D4 — Les clés, seulement dans `.env`

Identifiants et secrets dans `.env` (jamais dans le dépôt ni dans la conversation), documentés dans `.env.example` sans valeur. Un fournisseur sans clés n'existe pas pour l'écran (`GET /api/v1/auth/oidc/providers`). Le guide `docs/guides/connexion-sociale.md` décrit pas à pas la création des clés gratuites de Google et de Microsoft.

## D5 — Un faux fournisseur écrit pour le projet

`infra/oidc-fake` (FastAPI, 200 lignes, testé) plutôt qu'une image tierce : il vérifie vraiment PKCE, laisse choisir si l'adresse est vérifiée, sait répondre en `form_post`. Service Docker `oidc-fake` en local ; « Fournisseur de test » n'apparaît que si `OIDC_TEST_*` est configuré, jamais sous le nom de Google.

## D6 — Les e-mails de sécurité

| E-mail | Quand |
|---|---|
| Confirmation de l'adresse | inscription, et compte créé par un fournisseur dont l'adresse n'est pas vérifiée |
| Confirmation d'un changement d'adresse | à la nouvelle adresse ; un avis part à l'ancienne ; le changement n'a lieu qu'après le clic |
| Confirmation d'une liaison | voir D2 |
| Alerte de nouvelle connexion | connexion depuis un appareil inconnu de ce compte : famille du navigateur, système et réseau (trois premiers octets), gardés en empreinte HMAC, jamais l'adresse IP en clair ; la première connexion d'un compte n'alerte pas (aucun appareil connu à comparer) |
| Alerte de changement de 2FA | activation ou désactivation |

En local, tout arrive dans Mailpit. L'envoi réel est possible par SMTP (Gmail et un mot de passe d'application, lus dans `.env`), documenté dans le même guide.

## D7 — Les écrans

| Choix | Pourquoi |
|---|---|
| La liste des fournisseurs est lue par un chargeur de la route (`/login`, `/register`) avant l'affichage, 1,5 s au plus | Arrivés après coup, les boutons décalaient la page (0,033, relevé par `screens.spec.ts`) ; reproduit par `SocialLogin.test.tsx`. Si la liste tarde, la page s'affiche et la redemande. |
| Un bouton « Continuer avec … » par fournisseur configuré, sous le formulaire de connexion et d'inscription, avec une icône neutre (clé) | Aucun logo de marque copié dans le dépôt ; les règles de marque de Google et de Microsoft s'appliqueront avec leurs fichiers officiels le jour où les clés réelles seront posées. Sans fournisseur, rien ne s'affiche. |
| Page `/auth/social` : lit le fragment une seule fois puis l'efface de l'adresse et de l'historique ; échange le ticket, puis la 2FA si elle est activée | Le ticket ne reste nulle part ; une seconde lecture (bouton Précédent) ne peut pas le rejouer. |
| L'échange du ticket attend la fin de la restauration de session | Un ancien cookie refusé fermerait sinon la session que le ticket vient d'ouvrir. |
| L'écran demandé avant le départ est gardé dans `sessionStorage` (onglet seulement), relu une fois au retour | Le fournisseur ne le transporte pas ; s'il est perdu, le tableau de bord sert de destination. |
| Pages `/link-account` et `/confirm-email-change` sur le modèle de `/verify-email` | Même lien à fragment, même envoi unique du jeton. |
| Profil : cartes « Adresse e-mail » (mot de passe actuel demandé) et « Comptes reliés » (relier, délier, liaison en attente, fournisseur retiré mais encore relié) | Un compte ouvert par un fournisseur, sans mot de passe, en crée un par « Mot de passe oublié ». |
| La sortie vers le fournisseur passe par une fonction à part (`leaveForProvider`) | Les tests la remplacent : le navigateur de test ne change pas de site. |

## D8 — Les quotas du gateway

Le départ chez un fournisseur (il écrit une demande), le retour (il appelle le fournisseur et peut envoyer un e-mail) et le changement d'adresse (il vérifie le mot de passe) suivent le **quota strict par adresse IP** des routes de connexion (ADR-005 §6). L'échange du ticket et l'ouverture des liens reçus par e-mail portent un jeton impossible à deviner : ils suivent le quota général, comme `/auth/refresh`. Vérifié par `GatewayRateLimitTest`.

**L'adresse du client, lue au seul endroit de confiance.** Le gateway lit l'adresse réelle (la dernière valeur de `X-Forwarded-For`, écrite par le Nginx) pour ses quotas et la transmet aux services dans `X-Floorlight-Client-Address`, toujours réécrit : la valeur envoyée par un client est remplacée. core-api ne lit que cet en-tête. Une première version prenait le début de `X-Forwarded-For`, que le client écrit lui-même : un en-tête forgé aurait pu cacher une nouvelle connexion. Trouvé en vérifiant l'alerte sur la plateforme ; reproduit par `DeviceOfRequestTest` (échec sur l'ancien code) et `GatewayRoutingTest`.

## D9 — Écran partagé (lot C, EXT-67, 10/11/2026)

| Choix | Pourquoi |
|---|---|
| Connexion, inscription et liens reçus par e-mail dans leur propre cadre (`AuthLayout`) : vidéo d'un côté, formulaire de l'autre, sans pied de page, à la hauteur de la fenêtre dès 768 px | demandé ; mesuré sur la plateforme : aucun défilement de la page à 1 440 et 768 px ; sur téléphone, le formulaire seul (l'inscription défile, plus haute que l'écran) |
| Vidéo : un carnet d'ordres sur un écran de marché, de Tima Miroshnichenko (licence Pexels), 960 px, 1,6 Mo | libre, sur le sujet, discrète ; décorative, ses chiffres ne sont pas des données (crédit sur la page et sur la page des sources) |
| L'image fixe d'abord, la vidéo une fois la page au repos ; rien avec « réduire les animations » ; ni chargée ni jouée sur téléphone | même règle que la vidéo de l'accueil (ADR-033 D2) ; vérifié : aucune vidéo avec `prefers-reduced-motion: reduce` |
| Le fournisseur d'abord, puis « ou avec votre adresse e-mail », puis le formulaire | l'ordre des références de design ; **tous les fournisseurs en boutons pleine largeur**, pas en boutons carrés : sans le logo officiel (D7, posé seulement avec les vraies clés), un carré ne dirait pas quel fournisseur il ouvre |
| La déconnexion volontaire est terminée par ce cadre comme par le cadre public (`useAcknowledgeSignOut`) | sans elle, revenir sur un écran protégé ne renvoyait plus à la connexion (`UserMenu.test.tsx`) |
