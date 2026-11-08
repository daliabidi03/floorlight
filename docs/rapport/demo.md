# Floorlight — Scénario de démonstration (10 minutes)

> Pour la soutenance ou une présentation. Une vidéo du parcours principal (accueil → inscription → ordre → portefeuille → backtest) est dans [`demo.webm`](demo.webm) ; elle se réenregistre avec `REPORT_VIDEO=1 task test:e2e:stack -- e2e/report-video.spec.ts`.

## Avant la démonstration (5 minutes, la veille)

```bash
MARKET_SESSION_HOURS=ignored task up   # démarre la plateforme ; les ordres s'exécutent à toute heure
task seed                              # comptes de démonstration (un par rôle)
```

- `MARKET_SESSION_HOURS=ignored` : sans ce réglage, un ordre passé quand la bourse est fermée (soir, week-end) attend l'ouverture, comme en vrai. Pour une démonstration à heure fixe, on ignore les horaires ; l'interface affiche alors « horaires de séance ignorés : démonstration ».
- Le mot de passe des comptes de démonstration est la valeur de `DEMO_ACCOUNTS_PASSWORD` dans `.env` (jamais écrit dans le dépôt).
- Ouvrir à l'avance deux onglets : https://localhost:5443 (Floorlight) et http://localhost:8025 (Mailpit : les e-mails envoyés).

| Compte | Rôle | Pour montrer |
|---|---|---|
| un nouveau compte, créé pendant la démo | TRADER (client) | inscription, ordre, portefeuille, stratégies |
| `trader@floorlight.test` | TRADER | solution de repli si l'inscription est lente |
| `admin@floorlight.test` | ADMIN | utilisateurs, journal d'audit, données, paramètres |
| `analyste@floorlight.test` | ANALYST | ce qu'un rôle ne voit pas (pas de ticket d'ordre) |

## Le scénario

| Minute | Écran (adresse) | Ce qu'on fait | Ce qu'on dit |
|---|---|---|---|
| 0:00 – 1:00 | Accueil `https://localhost:5443/` | Descendre : résumé des marchés, marchés par classe, stratégies, économie, actualités, pied de page. | « Les chiffres viennent de l'API ; chaque prix dit sa source. Un visiteur ne voit pas les cours de Yahoo : leurs conditions l'interdisent, d'où « Réservé aux inscrits ». » |
| 1:00 – 2:00 | `/register`, puis Mailpit, puis `/login` | Créer un compte, ouvrir l'e-mail de confirmation dans Mailpit, cliquer le lien, se connecter. | « Mot de passe haché en Argon2id, e-mail chiffré ; le jeton d'accès vit 15 minutes, en mémoire seulement. » |
| 2:00 – 3:30 | `/portfolios`, puis `/markets` | Ouvrir un portefeuille en USD ; dans Marchés, choisir « Actions », « En hausse », chercher « parbas » (faute volontaire : BNP Paribas). | « 1 105 instruments, 115 places du monde ; chaque filtre dit combien de résultats il donne ; la recherche tolère les fautes. » |
| 3:30 – 5:30 | `/markets/KO`, puis `/trade?symbol=KO` | Fiche de Coca-Cola (graphique, indicateurs, comptes publiés) ; ticket : 20 actions au marché ; montrer le coût estimé et le feu de risque ; acheter. | « Le coût (fourchette, glissement, frais) et le risque sont connus **avant** l'envoi ; le même modèle d'exécution sert au backtest. L'en-tête d'idempotence empêche un double ordre. » |
| 5:30 – 7:00 | `/portfolios/{id}`, `/dashboard` | Position en direct, P&L, VaR 95 % à 1 jour, diversification ; tableau de bord. | « Les prix arrivent par Redis puis WebSocket ; la VaR est une perte, affichée avec son niveau et son horizon. » |
| 7:00 – 8:00 | `/strategies` | Lancer le backtest des quatre stratégies ; lire « À retenir » et les mesures. | « Calcul long : un job en arrière-plan, sans biais d'anticipation (décision à la clôture, exécution à l'ouverture suivante). » |
| 8:00 – 10:00 | Se reconnecter en `admin@floorlight.test` : `/admin/users`, `/admin/audit-log`, `/admin/simulation-settings` | Ouvrir un compte dans le panneau latéral ; exporter en CSV ; dans le journal, cliquer « Vérifier l'intégrité » ; montrer le mode des données. | « Chaque action d'administration est inscrite dans un journal en ajout seul, chaîné par HMAC : une ligne modifiée casse la chaîne. » |

## Si quelque chose ne va pas

- **Un ordre reste « en attente »** : la bourse est fermée et les horaires ne sont pas ignorés ; relancer avec `MARKET_SESSION_HOURS=ignored task up`, ou montrer un ordre à cours limité.
- **Aucun e-mail dans Mailpit** : vérifier `task ps` (conteneur `mailpit`) ; sinon se connecter avec `trader@floorlight.test`.
- **Prix « Simulé » au lieu de « Réel différé »** : la source réelle ne répond pas ; la plateforme est passée au mode Simulé, comme prévu ([ADR-010](../decisions/ADR-010-sources-temps-reel.md)). C'est l'occasion de montrer le badge.
