# Connexion avec Google, Microsoft et Apple — créer ses clés

> Pour : le responsable du projet, sur son poste. Durée : 15 minutes par fournisseur. Coût : 0 € pour Google et Microsoft.
> Décisions : [ADR-051](../decisions/ADR-051-connexion-sociale.md). Exigences : EXT-50 à EXT-52.

Les clés vont **uniquement** dans le fichier `.env` à la racine du dépôt (jamais dans git, jamais dans une conversation). Sans clés, le bouton du fournisseur n'apparaît pas : rien ne casse.

**Sur les captures.** Ce guide montre les écrans de Floorlight, pris sur la plateforme locale le 09/11/2026 avec le fournisseur de test (§4). Les consoles de Google et de Microsoft demandent un compte personnel : leurs écrans ne sont pas recopiés ici, chaque étape renvoie à la page officielle, qui fait foi si l'interface change.

## 0. L'adresse de retour à déclarer

Chaque fournisseur demande l'adresse où il renvoie l'utilisateur après la connexion. En local :

| Fournisseur | Adresse de retour |
|---|---|
| Google | `https://localhost:5443/api/v1/auth/oidc/google/callback` |
| Microsoft | `https://localhost:5443/api/v1/auth/oidc/microsoft/callback` |
| Apple | `https://<votre-domaine>/api/v1/auth/oidc/apple/callback` (Apple refuse `localhost`) |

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

## 3. Apple (payant, laissé éteint)

« Sign in with Apple » demande l'[Apple Developer Program](https://developer.apple.com/programs/) (99 USD par an) et un domaine réel vérifié ; Apple refuse `localhost`. Le code est prêt ; il suffit, le jour venu, de renseigner :

```dotenv
APPLE_CLIENT_ID=<Services ID, ex. tn.esprit.floorlight.web>
APPLE_TEAM_ID=<Team ID à 10 caractères>
APPLE_KEY_ID=<Key ID de la clé « Sign in with Apple »>
APPLE_PRIVATE_KEY=<contenu du fichier .p8, sur une ligne, \n pour les retours>
```

Le bouton Apple apparaît dès que les quatre valeurs sont présentes.

## 4. Vérifier

1. `task up` (core-api relit `.env` au démarrage).
2. Ouvrir `https://localhost:5443/login` : le bouton « Continuer avec Google » (ou Microsoft) apparaît.
3. Se connecter : un nouveau compte est créé au rôle TRADER ; un compte existant est relié selon ADR-051 D2.
4. Dans **Profil › Comptes reliés**, relier ou délier un fournisseur.
5. Les e-mails (confirmation, alerte de connexion) arrivent dans Mailpit : `http://localhost:8025`.

**Sans aucune clé**, le « Fournisseur de test » local (service `oidc-fake`, ADR-051 D5) permet d'essayer tout le parcours ; il ne se présente jamais comme Google ou Microsoft.

| Écran | Ce qu'on y voit |
|---|---|
| ![Page de connexion avec le bouton du fournisseur](captures/01-connexion.jpg) | **Connexion** : un bouton par fournisseur configuré, sous le formulaire. Avec les clés de Google, le bouton dit « Continuer avec Google ». |
| ![Page du fournisseur de test](captures/02-fournisseur-de-test.jpg) | **Le fournisseur de test** (`http://localhost:9400`) : on choisit l'adresse, le nom, et si l'adresse est « vérifiée ». Chez Google ou Microsoft, c'est leur propre page de connexion. |
| ![Retour : liaison à confirmer par e-mail](captures/03-liaison-a-confirmer.jpg) | **Retour sur Floorlight**, adresse non vérifiée et compte existant : aucune liaison, un lien part à l'adresse du compte (ADR-051 D2). |
| ![Carte Comptes reliés du profil](captures/04-comptes-relies.jpg) | **Profil › Comptes reliés** : relier un fournisseur (confirmé par e-mail), ou le délier s'il n'est pas le seul moyen d'entrer. |

## 5. Envoyer de vrais e-mails (facultatif, Gmail)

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

## 6. Ce qui ne doit jamais arriver

| Interdit | Pourquoi |
|---|---|
| Une clé dans le dépôt, un ticket, un e-mail ou une conversation | `.env` est hors de git ; une clé copiée ailleurs est une clé à renouveler |
| Une adresse de retour en `http://` hors de `localhost` | le code d'autorisation passerait en clair |
| Relier un compte sur une adresse non vérifiée | ADR-051 D2 : confirmation par e-mail obligatoire |
