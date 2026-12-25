# Connexion avec Google, Microsoft, Facebook, X et Apple — créer ses clés

> Pour : le responsable du projet, sur son poste. Durée : 15 minutes par fournisseur. Coût : 0 € pour Google, Microsoft, Facebook et X.
> Décisions : [ADR-051](../decisions/ADR-051-connexion-sociale.md), [ADR-070](../decisions/ADR-070-connexion-page-fixe-et-fournisseurs.md). Exigences : EXT-50 à EXT-52, EXT-94, EXT-95.

Les clés vont **uniquement** dans le fichier `.env` à la racine du dépôt (jamais dans git, jamais dans une conversation). Sans clés, les boutons Google, Microsoft, Facebook et X restent visibles et disent « Ce fournisseur n'est pas encore activé » : rien ne casse.

## Ce qui marche aujourd'hui, et ce qui attend des clés

| Fournisseur | Code dans Floorlight | Vérifié de bout en bout | Attend |
|---|---|---|---|
| Google, Microsoft | prêt (OpenID Connect, code + PKCE) | avec le fournisseur de test (même code, ADR-051 D5) | vos clés (§1, §2) |
| Facebook, X | prêt (OAuth 2.0, code + PKCE, lecture du profil) | avec un faux fournisseur dans les tests automatiques (jeton d'accès, profil, adresse à confirmer) | vos clés (§3, §4), puis un premier essai réel |
| Apple | prêt | non | programme payant (§5) |

Un essai réel avec Facebook et X n'a pas pu être fait sans leurs clés : les adresses de leurs API sont celles de leur documentation (relevées le 13/11/2026) ; si l'une a changé, la page officielle fait foi et l'adresse se règle dans `services/core-api/src/main/resources/application.yml`.

**Sur les captures.** Ce guide montre les écrans de Floorlight, pris sur la plateforme locale le 09/11/2026 avec le fournisseur de test (§4). Les consoles de Google et de Microsoft demandent un compte personnel : leurs écrans ne sont pas recopiés ici, chaque étape renvoie à la page officielle, qui fait foi si l'interface change.

## 0. L'adresse de retour à déclarer

Chaque fournisseur demande l'adresse où il renvoie l'utilisateur après la connexion. En local :

| Fournisseur | Adresse de retour |
|---|---|
| Google | `https://localhost:5443/api/v1/auth/oidc/google/callback` |
| Microsoft | `https://localhost:5443/api/v1/auth/oidc/microsoft/callback` |
| Facebook | `https://localhost:5443/api/v1/auth/oidc/facebook/callback` |
| X | `https://localhost:5443/api/v1/auth/oidc/x/callback` (si X refuse `localhost`, voir §4) |
| Apple | `https://<votre-domaine>/api/v1/auth/oidc/apple/callback` (Apple refuse `localhost`) |

**Depuis un tunnel** (ADR-075) : une connexion commencée sur l'adresse du tunnel y revient, si cette adresse est dans `APP_ADDITIONAL_PUBLIC_URLS` (`.env`, séparées par des virgules) et déclarée chez le fournisseur. Pour Google, dans l'ID client OAuth : « Origines JavaScript autorisées » `https://<tunnel>` et « URI de redirection autorisés » `https://<tunnel>/api/v1/auth/oidc/google/callback` (le 14/11/2026 : `https://3c3cp945-5443.eun1.devtunnels.ms`). Puis recréer core-api seul : `docker compose up -d --no-deps --wait core-api`. Tant que l'adresse n'est pas déclarée, Google répond « redirect_uri_mismatch ».

## 1. Google (gratuit)

1. Ouvrir la [console Google Cloud](https://console.cloud.google.com/), créer un projet « Floorlight ».
2. **Écran de consentement** ([page officielle](https://developers.google.com/workspace/guides/configure-oauth-consent)) : type « Externe », nom de l'application, adresse de contact ; portées `openid`, `email`, `profile` ; ajouter votre adresse comme utilisateur de test.
3. **Identifiants** › Créer › « ID client OAuth » ([page officielle](https://developers.google.com/identity/openid-connect/openid-connect)) : type « Application Web » ; dans « URI de redirection autorisés », coller l'adresse de retour Google du §0.
4. Copier l'**ID client** et le **code secret du client** dans `.env` :

```dotenv
OIDC_GOOGLE_CLIENT_ID=<ID client>
OIDC_GOOGLE_CLIENT_SECRET=<code secret>
```

## 2. Microsoft (gratuit)

1. Ouvrir le [centre d'administration Microsoft Entra](https://entra.microsoft.com/) avec un compte Microsoft personnel ou étudiant.
2. **Inscriptions d'applications** › Nouvelle inscription ([page officielle](https://learn.microsoft.com/entra/identity-platform/quickstart-register-app)) : nom « Floorlight » ; comptes pris en charge : « Comptes dans un annuaire organisationnel et comptes Microsoft personnels » ; URI de redirection, plateforme **Web** : l'adresse de retour Microsoft du §0.
3. **Certificats et secrets** › Nouveau secret client : copier la **valeur** (affichée une seule fois).
4. Copier l'**ID d'application (client)** et le secret dans `.env` :

```dotenv
OIDC_MICROSOFT_CLIENT_ID=<ID d'application>
OIDC_MICROSOFT_CLIENT_SECRET=<valeur du secret>
```

Microsoft ne garantit pas que l'adresse e-mail de son jeton a été vérifiée : Floorlight ne relie jamais un compte existant sans un lien de confirmation envoyé à l'adresse du compte (ADR-051 D2).

## 3. Facebook (gratuit)

1. Ouvrir [Meta for Developers](https://developers.facebook.com/apps/) avec votre compte Facebook, **Créer une app** ([page officielle](https://developers.facebook.com/docs/development/create-an-app/)) : cas d'usage « Authentifier et demander des données aux utilisateurs avec Facebook Login ».
2. **Facebook Login › Paramètres** ([page officielle](https://developers.facebook.com/docs/facebook-login/guides/advanced/manual-flow)) : dans « URI de redirection OAuth valides », coller l'adresse de retour Facebook du §0.
3. **Autorisations** : `public_profile` et `email` (accès standard, sans examen par Meta).
4. **Paramètres › Général** : copier l'**ID de l'app** et la **clé secrète** dans `.env` :

```dotenv
OIDC_FACEBOOK_CLIENT_ID=<ID de l'app>
OIDC_FACEBOOK_CLIENT_SECRET=<clé secrète>
```

En mode « Développement », seuls les comptes ajoutés à l'app (rôles › testeurs) peuvent se connecter : c'est assez pour la démonstration. Le mode « En ligne » est gratuit mais demande une page de politique de confidentialité.

Facebook ne dit pas si l'adresse a été vérifiée : un compte Floorlight n'est jamais ouvert ni relié sans le lien de confirmation reçu par e-mail. Une personne qui refuse de partager son adresse saisit la sienne sur Floorlight, puis la confirme de la même façon.

## 4. X (gratuit)

1. Ouvrir le [portail des développeurs X](https://developer.x.com/en/portal/dashboard), offre **Free** ; créer un projet et une app.
2. **User authentication settings** › Edit ([page officielle](https://docs.x.com/resources/fundamentals/authentication/oauth-2-0/authorization-code)) : OAuth 2.0 activé, type d'app **Web App (confidential client)**, « Callback URI » : l'adresse de retour X du §0 ; « Website URL » : celle de Floorlight.
3. **Keys and tokens** › OAuth 2.0 Client ID and Client Secret : copier les deux dans `.env` :

```dotenv
OIDC_X_CLIENT_ID=<Client ID>
OIDC_X_CLIENT_SECRET=<Client Secret>
```

X ne donne pas l'adresse e-mail : à la première connexion, Floorlight demande l'adresse, puis envoie un lien pour la confirmer (le compte s'ouvre après le lien ; un compte existant n'est relié qu'après le lien reçu à son adresse). Les autorisations demandées sont `users.read tweet.read` (lecture du profil seulement). L'offre Free limite le nombre de lectures du profil par jour : assez pour une démonstration.

Si X refuse `localhost` dans l'adresse de retour, déclarer `https://127.0.0.1:5443/api/v1/auth/oidc/x/callback` et mettre `APP_PUBLIC_URL=https://127.0.0.1:5443` dans `.env`, puis ouvrir Floorlight à cette adresse.

## 5. Apple (payant, laissé éteint)

« Sign in with Apple » demande l'[Apple Developer Program](https://developer.apple.com/programs/) (99 USD par an) et un domaine réel vérifié ; Apple refuse `localhost`. Le code est prêt ; il suffit, le jour venu, de renseigner :

```dotenv
APPLE_CLIENT_ID=<Services ID, ex. tn.esprit.floorlight.web>
APPLE_TEAM_ID=<Team ID à 10 caractères>
APPLE_KEY_ID=<Key ID de la clé « Sign in with Apple »>
APPLE_PRIVATE_KEY=<contenu du fichier .p8, sur une ligne, \n pour les retours>
```

Le bouton Apple apparaît dès que les quatre valeurs sont présentes.

## 6. Vérifier

1. `task up` (core-api relit `.env` au démarrage).
2. Ouvrir `https://localhost:5443/login` : le bouton du fournisseur activé ouvre sa page de connexion ; les autres disent « Ce fournisseur n'est pas encore activé ».
3. Se connecter : un nouveau compte est créé au rôle TRADER ; un compte existant est relié selon ADR-051 D2.
4. Dans **Profil › Comptes reliés**, relier ou délier un fournisseur.
5. Les e-mails (confirmation, alerte de connexion) arrivent dans Mailpit : `http://localhost:8025`.

**Sans aucune clé**, le « Fournisseur de test » local (service `oidc-fake`, ADR-051 D5) permet d'essayer tout le parcours ; il ne se présente jamais comme Google ou Microsoft, et **il n'est jamais montré au public** (EXT-94) : seuls les parcours de test le voient, en envoyant la valeur de `OIDC_TEST_CLIENT_SECRET` dans l'en-tête `X-Floorlight-Test-Provider`. Pour l'essayer à la main, une extension de navigateur qui ajoute cet en-tête suffit.

| Écran | Ce qu'on y voit |
|---|---|
| ![Page de connexion avec le bouton du fournisseur](captures/01-connexion.jpg) | **Connexion** (capture du 09/11, avant la page fixe du 13/11 : l'écran actuel est dans `docs/captures/design/lot-5/avant-apres/login-*`) : les boutons Google, Microsoft, Facebook et X au-dessus du formulaire ; un bouton activé part chez son fournisseur, les autres disent « Ce fournisseur n'est pas encore activé ». Le fournisseur de test n'apparaît qu'aux parcours de test. |
| ![Page du fournisseur de test](captures/02-fournisseur-de-test.jpg) | **Le fournisseur de test** (`http://localhost:9400`) : on choisit l'adresse, le nom, et si l'adresse est « vérifiée ». Chez Google ou Microsoft, c'est leur propre page de connexion. |
| ![Retour : liaison à confirmer par e-mail](captures/03-liaison-a-confirmer.jpg) | **Retour sur Floorlight**, adresse non vérifiée et compte existant : aucune liaison, un lien part à l'adresse du compte (ADR-051 D2). |
| ![Carte Comptes reliés du profil](captures/04-comptes-relies.jpg) | **Profil › Comptes reliés** : relier un fournisseur (confirmé par e-mail), ou le délier s'il n'est pas le seul moyen d'entrer. |

## 7. Envoyer de vrais e-mails (facultatif, Gmail)

En local, tous les e-mails vont dans Mailpit. Pour un envoi réel par Gmail :

1. Activer la validation en deux étapes du compte Google ([page officielle](https://support.google.com/accounts/answer/185839)).
2. Créer un **mot de passe d'application** ([page officielle](https://support.google.com/accounts/answer/185833)) : 16 caractères.
3. Dans `.env` :

```dotenv
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=<votre.adresse@gmail.com>
MAIL_PASSWORD=<mot de passe d'application>
MAIL_SMTP_AUTH=true
MAIL_STARTTLS=true
MAIL_FROM=Floorlight <votre.adresse@gmail.com>
```

4. `task up`, puis s'inscrire avec une vraie adresse : l'e-mail de confirmation arrive dans la boîte de réception.

Revenir à Mailpit : supprimer ces lignes de `.env` et relancer `task up`.

## 8. Ce qui ne doit jamais arriver

| Interdit | Pourquoi |
|---|---|
| Une clé dans le dépôt, un ticket, un e-mail ou une conversation | `.env` est hors de git ; une clé copiée ailleurs est une clé à renouveler |
| Une adresse de retour en `http://` hors de `localhost` | le code d'autorisation passerait en clair |
| Relier un compte sur une adresse non vérifiée | ADR-051 D2 : confirmation par e-mail obligatoire |
| Montrer le fournisseur de test au public | il laisse choisir n'importe quelle adresse « vérifiée » : réservé aux tests (EXT-94) |

### Site public sans messagerie

`ACCOUNTS_WITHOUT_MAIL=true` dans `.env` active les inscriptions sans confirmation et montre les liens
d'invitation à l'administrateur (exception à SEC-01 et EXT-52, ADR-120). Désactivé par défaut, et sans
effet dès qu'un vrai `MAIL_HOST` est réglé.
