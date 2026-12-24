# ADR-120 — Comptes sur un site sans messagerie

Date : 24/12/2026. Exigences : SEC-01, EXT-52.

## Contexte

SEC-01 et EXT-52 demandent la confirmation de l'adresse à l'inscription. Le site Azure n'a pas de
serveur de messagerie : un visiteur ne pouvait pas activer son compte, et un collaborateur invité ne
recevait pas son lien. L'utilisateur demande que ces deux parcours marchent, sans rien payer.

## Décision

Une exception explicite, désactivée par défaut : `ACCOUNTS_WITHOUT_MAIL=true`.

- Elle n'a d'effet que si `MAIL_HOST` est vide, local ou Mailpit. Un vrai serveur SMTP (Gmail) rétablit
  la règle normale sans autre changement.
- L'inscription crée un compte Trader utilisable tout de suite, marqué `is_email_unconfirmed`.
  Une connexion par un fournisseur n'est jamais reliée d'office à un tel compte.
- L'administrateur reçoit le lien d'invitation (72 heures, une seule fois) à remettre à la main.
- Les limites d'inscription et de connexion ne changent pas.

## Conséquences

Sur ce site, personne ne prouve qu'une adresse lui appartient. « Mot de passe oublié » et les autres
e-mails n'arrivent toujours pas.
