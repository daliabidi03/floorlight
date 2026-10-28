# Certificat HTTPS local

Ce dossier reçoit le certificat de `localhost` (et de `127.0.0.1`, `::1`) créé par `task cert`, que `task up` lance avant de démarrer la plateforme.

| Fichier | Contenu |
|---|---|
| `localhost.crt` | certificat, signé par l'autorité de certification locale de mkcert |
| `localhost.key` | sa clé privée |

- **Jamais dans git** : seul ce README est versionné (`.gitignore`).
- Le conteneur `web` lit ce dossier en lecture seule (`/etc/nginx/local-certs`) et sert ce certificat sur https://localhost:5443. Le navigateur le reconnaît, sans avertissement, parce que `mkcert -install` a ajouté l'autorité locale aux magasins de confiance du système (et de Firefox).
- **Sans certificat ici** (CI, ou mkcert absent), le conteneur crée un certificat autosigné : le navigateur affiche alors un avertissement.
- **Renouveler** : supprimez les deux fichiers, puis `task cert` et `docker compose restart web`.
- La clé de l'**autorité** (`rootCA-key.pem`, dans le dossier donné par `mkcert -CAROOT`) ne doit jamais être copiée ni partagée : elle permettrait de créer un certificat reconnu par cette machine pour n'importe quel site.

Décision : [ADR-005](../../docs/decisions/ADR-005-securite-identite-audit.md) §3.
