# ADR-075 — Connexion Google depuis le site local ou son tunnel

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026, [`docs/demandes/2026-11-14-cles-dali-analyse.md`](../demandes/2026-11-14-cles-dali-analyse.md), partie 1).
- **Exigences :** EXT-50, EXT-95 (connexion avec un fournisseur), SEC-01.
- **Liens :** [ADR-051](ADR-051-connexion-sociale.md), [ADR-070](ADR-070-connexion-page-fixe-et-fournisseurs.md) ; guide [`docs/guides/connexion-sociale.md`](../guides/connexion-sociale.md).

## Contexte

Les clés Google sont dans `.env` depuis le 14/11/2026. Depuis `https://localhost:5443`, Google accepte la demande et montre sa page de connexion (vérifié). Mais l'adresse de retour était fixe (`APP_PUBLIC_URL`) : depuis le tunnel `https://3c3cp945-5443.eun1.devtunnels.ms`, par lequel la professeure consulte le site, Google aurait renvoyé le navigateur vers `localhost`, inaccessible pour elle, et le cookie qui lie la demande au navigateur (posé sur le domaine du tunnel) aurait manqué.

## D1 — L'adresse de retour suit la page, parmi des adresses permises

- `APP_ADDITIONAL_PUBLIC_URLS` (`.env`, séparées par des virgules) liste les autres adresses publiques permises ; `APP_PUBLIC_URL` reste l'adresse par défaut.
- Au début de la connexion, l'interface envoie l'adresse de sa page (`window.location.origin`) dans l'en-tête `X-Floorlight-Page-Origin`. Le serveur ne la garde que si elle est permise ; sinon, l'adresse par défaut. On ne peut donc pas s'en servir pour renvoyer quelqu'un ailleurs.
- L'adresse choisie est gardée avec la demande (`oidc_requests.redirect_base`, V88) : l'échange du code reprend exactement la même adresse de retour, comme l'exige Google.
- Le retour vers la page `/auth/social` est relatif : le navigateur reste sur l'adresse où Google l'a renvoyé.

**Pourquoi pas l'en-tête `Origin` :** constaté le 14/11/2026, le tunnel de développement réécrit l'en-tête `Origin` de sa propre adresse vers `https://localhost:5443` (une origine quelconque, elle, passe intacte et la passerelle la refuse). Un en-tête propre à l'application passe tel quel.

## D2 — Ce qu'il faut déclarer dans la console Google

Vérifié : depuis le tunnel, l'adresse de retour envoyée est désormais celle du tunnel, et Google répond `redirect_uri_mismatch` tant qu'elle n'est pas déclarée. Dans **Google Cloud Console → API et services → Identifiants → l'ID client OAuth** :

| Champ | À ajouter |
|---|---|
| Origines JavaScript autorisées | `https://3c3cp945-5443.eun1.devtunnels.ms` |
| URI de redirection autorisés | `https://3c3cp945-5443.eun1.devtunnels.ms/api/v1/auth/oidc/google/callback` |

Les adresses locales (`https://localhost:5443` et `…/api/v1/auth/oidc/google/callback`) sont déjà acceptées. Si l'adresse du tunnel change, mettre à jour `APP_ADDITIONAL_PUBLIC_URLS` et la console, puis recréer core-api seul.

## Ce qui n'a pas pu être vérifié

La connexion jusqu'au bout (choix du compte Google, retour, compte créé ou relié) demande un compte Google et son mot de passe : elle est à faire par une personne. Tout ce qui précède la page de Google et tout ce qui suit le retour est vérifié par les tests (`SocialLoginIntegrationTest`, fournisseur joué qui refuse une adresse de retour différente de celle du départ).

## Conséquences

- Une colonne de plus dans `core.oidc_requests` (V88, contrainte `https://…` sans chemin).
- Un en-tête de plus au début d'une connexion ou d'une liaison (contrat OpenAPI à jour).
- ~~Les liens envoyés par e-mail restent construits sur `APP_PUBLIC_URL`.~~ **Revu le 14/11/2026** (demande du 14/11/2026 après-midi) :
  - l'interface envoie `X-Floorlight-Page-Origin` avec chaque requête ;
  - les liens d'un e-mail de compte (confirmation d'adresse, mot de passe oublié, invitation, liaison, changement d'adresse) partent de cette adresse si elle est permise, sinon d'`APP_PUBLIC_URL` (`MailLinkBase`) ;
  - les e-mails de notification, envoyés hors d'une requête, gardent `APP_PUBLIC_URL`.
  - **Limite :** en développement, les e-mails sont capturés par Mailpit (`MAIL_HOST=mailpit`) et n'arrivent dans aucune vraie boîte. Pour que la professeure les reçoive, il faut un serveur SMTP réel (`MAIL_HOST`, `MAIL_PORT`, identifiants dans `.env`), avec un compte du propriétaire du projet.
