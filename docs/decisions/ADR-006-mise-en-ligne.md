# ADR-006 — Mise en ligne : hébergement, Supabase, déploiement continu, SEO (Phase 2B)

- **Statut :** proposé le 27/10/2026, puis **en attente** le même jour : la Phase 2B est reportée et la mise en ligne doit coûter 0 € (voir §0). Les §7 et §8 seront réécrits pour l'option 0 € au lancement de la Phase 2B. Stratégie de taille de la base sur Supabase notée au §4 le 31/10/2026. **Autorisations de la BCT et de la CAS : à demander avant la Phase 2B** (ADR-010 D2 bis, ADR-020).
- **Exigences concernées :** NFR-11 (Supabase), NFR-12 (mise en ligne, préprod), NFR-13 (SEO). Exigences touchées : NFR-07 (déploiement), SEC-03 (HTTPS, clés hors du code).
- **Documents liés :**
  - [ADR-001](ADR-001-stack.md) : versions ;
  - [ADR-002](ADR-002-architecture.md) : D2 gateway, D8 jobs, D9 schémas ;
  - [ADR-004](ADR-004-socle-technique.md) : observabilité ;
  - [ADR-005](ADR-005-securite-identite-audit.md) : sécurité.
- **Offres vérifiées le 27/10/2026.** Les prix sont hors taxes. Une source secondaire (blog, comparateur) est signalée comme telle. Les liens sont au §10.

---

## 0. Mise à jour du 27/10/2026 : Phase 2B en attente, coût 0 €

**Décision de l'utilisateur.**

- La Phase 2B est **en attente**. Elle sera lancée plus tard, probablement avant la soutenance. Aucun compte n'est créé d'ici là.
- NFR-11, NFR-12 et NFR-13 sont **reportées** dans la matrice. Ce sont des ajouts de l'équipe, pas des exigences du sujet : elles ne bloquent pas les autres phases.
- **La mise en ligne doit coûter 0 €**, maintenant comme pour la soutenance. Aucun service payant n'est utilisé.

**Conséquence : les éléments payants de la recommandation du §7 sont abandonnés.** L'option prioritaire devient :

| Besoin | Option 0 € prioritaire | Remplace |
|---|---|---|
| Services (gateway, core-api, services Python, Redis, MLflow) | **Oracle Cloud Always Free**, VM Ampere A1 (**ARM64**) | Hetzner CX33 puis CX43 (D1) |
| Base de données | **Supabase Free** (2 projets) | inchangé, mais sans passage en Pro pour la soutenance (D7) |
| DNS, HTTPS, CDN | **Cloudflare Free** | inchangé |
| Nom de domaine | **`.me` offert un an par le GitHub Student Pack** | `.com` payant (D6) |
| E-mails | **Brevo Free** (300 par jour) | inchangé |
| Minutes de CI, secrets par environnement | GitHub Pro offert par le Student Pack ; sinon, secrets de dépôt préfixés `PREPROD_` et `PROD_` | GitHub Pro payant (D5) |

**Points à traiter au lancement de la Phase 2B.** Ce sont les risques de l'option D déjà relevés au §2.

1. **ARM64.**
   - Les images doivent être construites aussi pour `linux/arm64` (`docker buildx`).
   - Vérifier que chaque dépendance a une version ARM64 (PyTorch et XGBoost en ont).
   - Mesurer la durée de construction en CI : l'émulation est lente. Autre possibilité : construire sur la VM elle-même.
2. **Reprise des instances peu utilisées par Oracle.**
   - Relire la règle exacte au moment du lancement.
   - Surveiller la VM.
   - Écrire un script d'installation idempotent pour recréer le serveur en moins d'une heure.
3. **Capacité ARM parfois introuvable dans une région.** Créer la VM dès le lancement de la 2B, bien avant la soutenance.
4. **Mémoire limitée (12 Go signalés, à confirmer).**
   - Prod et préprod ne tiennent pas ensemble à partir de la Phase 7 (6 à 8 Go chacune).
   - La préprod ne sera donc démarrée que pendant les déploiements.
5. **Supabase Free le jour de la soutenance** (pas de passage en Pro) :
   - pause évitée par la tâche quotidienne ;
   - sauvegarde chiffrée chaque nuit ;
   - **plan B hors ligne obligatoire** : `task up` sur le portable avec la dernière sauvegarde.
6. **Domaine `.me` gratuit la première année seulement.**
   - Le prendre de façon que la soutenance tombe dans l'année gratuite.
   - Si l'offre n'existe plus, utiliser un sous-domaine gratuit. Le SEO (NFR-13) en souffrira, ce qui sera signalé.
7. **Oracle demande une carte bancaire** pour vérifier l'identité à l'inscription. Garder uniquement des ressources Always Free pour ne jamais être débité.

---

## 1. Contexte et contraintes

**Ce qui doit tourner en ligne.**

- 7 composants : `web` (nginx), `gateway`, `core-api`, `market-engine`, `ai-service`, `risk-lab`, Redis.
- MLflow, et la supervision (Prometheus, Grafana).
- Plus tard, un worker de jobs par service Python (ADR-002 D8).
- PostgreSQL part chez Supabase (NFR-11). Mailpit reste en développement.

**Mémoire mesurée le 27/10/2026** (`docker stats`, plateforme au repos) :

| Composant | Mémoire | Composant | Mémoire |
|---|---|---|---|
| gateway | 386 Mo | MLflow | 366 Mo |
| core-api | 559 Mo | Prometheus | 111 Mo |
| market-engine | 74 Mo | Grafana | 1 076 Mo |
| ai-service | 74 Mo | Redis | 12 Mo |
| risk-lab | 75 Mo | web (nginx) | 12 Mo |

Total sans PostgreSQL ni Mailpit : **environ 2,7 Go** par environnement.

**Estimation après les Phases 7 et 8 : 6 à 8 Go par environnement.**

- PyTorch et FinBERT : environ 1 Go chacun à l'inférence.
- 3 workers de jobs, plusieurs centaines de Mo chacun pendant un entraînement.

**Contraintes qui éliminent certaines offres.**

1. **Toujours allumé.**
   - Le moteur publie des prix en continu (Redis pub/sub).
   - Le navigateur reste connecté en WebSocket (STOMP).
   - Les workers attendent des jobs (`FOR UPDATE SKIP LOCKED`).
   - Une plateforme qui « s'endort » ou qui coupe les connexions longues ne convient donc pas.
2. **Même site pour l'interface et l'API.**
   - Le cookie de rafraîchissement est en `SameSite=Strict`, avec `Path=/api/v1/auth` (ADR-005 §1).
   - L'interface et l'API doivent donc partager le même site, sinon la session ne se renouvelle pas.
3. **Petit budget étudiant**, et un seul développeur pour l'exploitation.
4. **Dépôt GitHub privé sur un compte gratuit.**
   - 2 000 minutes d'Actions par mois.
   - Pas d'*environments* GitHub (secrets par environnement) : ils demandent GitHub Pro, Team ou Enterprise pour un dépôt privé.
5. **Supabase est imposé** pour PostgreSQL en préprod et en prod (NFR-11), uniquement comme hébergeur.

---

## 2. Services : gateway, core-api, services Python, Redis, MLflow

| | **A. Un serveur virtuel (VPS) + Docker Compose** | **B. PaaS par service (Render)** | **C. Machines à la demande (Fly.io)** | **D. Gratuit (Oracle Cloud Always Free)** |
|---|---|---|---|---|
| Offre | Hetzner Cloud **CX33** : 4 vCPU, 8 Go, 80 Go SSD, x86 · **CX43** : 8 vCPU, 16 Go | 1 service = 1 instance ; Starter 512 Mo, Standard 2 Go | 1 service = 1 machine ; 1 Go partagé | VM Ampere A1 (ARM) |
| Prix | CX33 **8,49 €/mois** · CX43 **15,99 €/mois** · IPv4 0,50 €/mois | Starter **7 $** · Standard **25 $** par service et par mois ; offre gratuite limitée à 512 Mo | **7,73 $/mois** par Go à Francfort (6,70 $ aux États-Unis) · IPv4 dédiée 2 $/mois · pas d'offre gratuite | **0 €** |
| Coût pour Floorlight (prod + préprod) | **≈ 9 €/mois** (CX33) puis **≈ 16,50 €/mois** (CX43) dès la Phase 7, les deux environnements sur la même machine | JVM ≥ 1 Go donc Standard : ≈ 120 à 170 $ **par environnement** (gateway, core-api, ai-service en Standard ; le reste en Starter ; Redis managé en plus) | ≈ 10 machines de 1 Go : ≈ 80 à 95 $ **par environnement** | 0 € |
| Mise en veille | aucune | instances gratuites endormies après 15 min sans trafic | arrêt automatique possible (à désactiver ici) | instances peu utilisées pendant 7 jours **récupérables par Oracle** |
| WebSocket, flux continu, workers | oui | oui en payant | oui | oui |
| Nom de domaine, HTTPS | à configurer soi-même (Caddy + Let's Encrypt, automatique) | inclus | inclus | à configurer soi-même |
| Identique au local | **oui** : le même `docker-compose.yml`, avec un fichier de surcharge pour la production | non : un fichier de configuration par service | partiellement | oui, mais en ARM : images multi-architecture à construire |
| Effort d'exploitation | mises à jour du système et pare-feu à gérer (automatisables) | très faible | faible | comme A, plus le risque de reprise |
| Risques | CX et CAX signalés « indisponibles » à la commande les 13 et 20/10/2026 (source secondaire unique) ; repli prévu en §7 | coût élevé, au moins 10 fois A | coût, au moins 5 fois A | VM reprise ou capacité ARM introuvable dans la région : inacceptable le jour de la soutenance |

**Option écartée : *serverless*** (Google Cloud Run, avec Redis chez Upstash).

- La documentation de Cloud Run indique qu'une connexion WebSocket est **coupée à la fin du délai de requête** (60 minutes au maximum).
- Une instance qui garde une connexion ouverte est **facturée en continu**.
- L'offre gratuite d'Upstash (256 Mo, 500 000 commandes par mois) correspond à 0,19 commande par seconde. Un seul instrument coté une fois par seconde la dépasse dès le premier jour.

**Autres VPS équivalents, en repli de A** (prix relevés sur des sources secondaires, à confirmer au moment de commander) :

- OVHcloud VPS-2 : 8 Go, environ 8,49 €/mois ;
- Contabo Cloud VPS : 4 vCPU, 8 Go, environ 6,60 €/mois sans engagement.

---

## 3. Interface web (frontend)

| | **F1. Même serveur, même origine** | **F2. Cloudflare Pages** | **F3. Vercel Hobby ou Netlify Free** |
|---|---|---|---|
| Principe | le conteneur `web` actuel (nginx) sert les fichiers et relaie `/api` et `/ws` vers le gateway, derrière Caddy | fichiers statiques sur le CDN de Cloudflare ; API sur `api.<domaine>` | fichiers statiques et déploiements de prévisualisation |
| Prix | 0 € (inclus dans A) | gratuit | gratuit, avec quotas ; Vercel Hobby réservé aux usages non commerciaux |
| Cookie `SameSite=Strict` | fonctionne tel quel | fonctionne seulement si les deux sont sur le même domaine enregistré, avec CORS à ouvrir | idem F2 |
| Pages pré-rendues (NFR-13) | fichiers HTML servis par nginx | oui | oui |
| Écart avec le local | aucun | deux déploiements à synchroniser | deux déploiements à synchroniser |

---

## 4. Supabase (NFR-11)

**Offre.**

- **Free** :
  - 500 Mo de base par projet ;
  - 2 projets gratuits actifs ;
  - **pause après 7 jours d'inactivité** ;
  - **aucune sauvegarde**.
- **Pro** : 25 $/mois par organisation.
  - 8 Go par projet ;
  - sauvegardes quotidiennes conservées 7 jours ;
  - pas de pause ;
  - le premier projet est couvert par 10 $ de crédit de calcul ; chaque projet supplémentaire coûte environ 10 $/mois.

**Supabase sert uniquement d'hébergeur PostgreSQL.**

- L'authentification de la Phase 2 est conservée.
- Supabase Auth, Storage, Realtime et la Data API ne sont pas utilisés.

**Data API désactivée.**

- Elle est désactivée **à la création** : case « Enable Data API » décochée dans les options avancées.
- Elle peut aussi être désactivée ensuite dans les paramètres de l'API.
- Preuve en Phase 2B : `https://<ref>.supabase.co/rest/v1/` ne renvoie plus de données.

**Connexion.**

- Les services passent par le **pooler en mode session** : `aws-0-eu-central-1.pooler.supabase.com:5432`, en IPv4.
- Le nom d'utilisateur a la forme `core_app.<ref-du-projet>`.
- La connexion directe n'est pas utilisée : elle est en IPv6 seulement, sauf option payante.
- Le mode transaction (port 6543) n'est pas utilisé non plus :
  - il ne supporte pas les requêtes préparées, que JDBC et psycopg emploient ;
  - Flyway a besoin d'une session stable.
- TLS est obligatoire :
  - `sslmode=verify-full` avec le certificat racine téléchargé depuis le tableau de bord ;
  - option « Enforce SSL » activée.

**Schémas et rôles.**

- Un script idempotent crée les schémas `core`, `market`, `ai` et `risklab`, et un rôle de connexion par service (même principe qu'`infra/postgres/init/01-schemas-and-roles.sh`).
- Ce script est **adapté** à Supabase : il ne retire aucun droit aux rôles internes de Supabase.
- Il réapplique les mots de passe à chaque déploiement, ce qui permet de les changer.

**Migrations.**

- Flyway s'exécute au démarrage de `core-api` (comportement actuel).
- `alembic upgrade head` s'exécute avant chaque service Python.
- Un échec de migration arrête le déploiement : la version précédente reste en ligne.

**Version de PostgreSQL : nouvelle décision.**

- Le développement utilise **PostgreSQL 18.6** (ADR-001).
- Le 27/10/2026, aucune source officielle ne confirme PostgreSQL 18 pour les nouveaux projets hébergés par Supabase. Les sources disponibles parlent de la 17.
- Nos migrations n'utilisent aujourd'hui aucune fonction propre à la 18 (vérifié : pas de `uuidv7()`, pas de colonne virtuelle).
- **Décision :** la version majeure locale (Docker et Testcontainers) sera alignée sur celle affichée à la création du projet Supabase.
  - Les tests tournent ainsi sur la même version que la production.
  - L'ADR-001 sera mis à jour en Phase 2B.

**Taille : 500 Mo en Free.**

- Identité et audit occupent quelques Mo.
- Le risque viendra des bougies de la Phase 3, qui demanderont une règle de conservation :
  - les ticks ne sont jamais écrits en base ;
  - les bougies d'une minute sont gardées sur une fenêtre glissante ;
  - les bougies journalières sont gardées.
- Une alerte se déclenche à 400 Mo.

**Stratégie retenue pour la Phase 2B (décision de l'utilisateur du 31/10/2026, rien n'est changé maintenant).** En local, les bougies occupent 462 Mo sur les 500 Mo de l'offre gratuite (ADR-018). En ligne :

- **gardées en base** : les bougies **journalières** de tout l'historique (quelques dizaines de Mo), et les bougies **fines** (1 minute, 5 minutes, 1 heure) **récentes** seulement, sur la fenêtre glissante déjà en place ;
- **historique fin ancien** : jamais chargé d'avance ; il est **recalculé** à partir des bougies d'une minute encore disponibles, ou **chargé à la demande** (import par l'administrateur, job asynchrone), puis effacé à la fin de la fenêtre ;
- la mesure de la taille réelle et le seuil d'alerte (400 Mo) sont vérifiés au lancement de la Phase 2B, avant le premier import.

**Sauvegarde, car Free n'en fait aucune.**

- Une tâche GitHub Actions planifiée chaque nuit exécute `pg_dump` sur la base.
- Le fichier est **chiffré avec une clé publique `age`**, dont la clé privée reste hors ligne chez toi.
- Il est conservé 7 jours comme artefact.
- La même tâche maintient le projet actif : elle évite la pause des 7 jours.
- La restauration est essayée une fois en Phase 2B, dans le PostgreSQL local, et la procédure est écrite dans le README.

---

## 5. Domaine, HTTPS, e-mails

**Nom de domaine.** Il est nécessaire pour :

- une adresse stable en HTTPS ;
- la Search Console (NFR-13) ;
- l'envoi d'e-mails non classés en spam (enregistrements SPF et DKIM).

| Option | Prix | Remarque |
|---|---|---|
| `.com` chez Cloudflare Registrar | ≈ 10,5 à 11,2 $/an (prix coûtant) | DNS Cloudflare gratuit ; renouvellement au même prix |
| `.me` offert un an par le GitHub Student Developer Pack (Namecheap) | 0 € la première année | offre à confirmer sur la page du Pack ; renouvellement payant |
| `.tn` | ≈ 38 à 55 $/an | conditions d'éligibilité tunisiennes, démarches plus longues |
| Aucun domaine (`<ip>.sslip.io`) | 0 € | HTTPS possible, mais e-mails et SEO de mauvaise qualité ; seulement en dépannage |

**HTTPS.**

- **Caddy** est placé devant le conteneur `web`.
- Il obtient et renouvelle les certificats Let's Encrypt automatiquement, et redirige HTTP vers HTTPS.
- HSTS est activé en production : `HSTS_MAX_AGE` passe de 0 à un an.

**E-mails** (vérification de l'adresse, mot de passe oublié, invitations) :

- **Brevo** gratuit : 300 e-mails par jour, relais SMTP standard ;
- Spring Mail l'utilise sans code nouveau, seulement avec des variables `MAIL_*` ;
- autre possibilité : Resend, 3 000 par mois et 100 par jour au maximum.

---

## 6. Déploiement continu (NFR-12)

```mermaid
flowchart LR
  push[push sur main] --> ci[CI : 9 jobs]
  ci -->|verte| img[images Docker<br/>poussées sur GHCR<br/>étiquette = SHA du commit]
  img --> pre[préprod<br/>docker compose pull + up]
  pre --> tests[tests de fumée<br/>+ Playwright sur la préprod]
  tests -->|verts| prod[production<br/>mêmes images, même SHA]
  prod --> check[tests de fumée<br/>+ Lighthouse SEO]
```

**Images.**

- Elles sont construites **une seule fois**, et les mêmes images vont en préprod puis en prod.
- Le registre est GHCR. Le stockage des images y est gratuit à ce jour, y compris pour un dépôt privé ; GitHub annonce tout changement un mois à l'avance.
- Repli sans registre : transfert par `docker save | ssh docker load`.

**Retour arrière.** On relance le déploiement avec le SHA précédent (déclenchement manuel du workflow).

**Préprod.**

- Elle tourne sur la même machine que la prod, mais en projet Compose distinct.
- Elle a son propre réseau, son propre projet Supabase et ses propres secrets.
- Elle est servie sur `preprod.<domaine>`, avec `noindex`.
- Grafana et Prometheus n'y tournent pas, pour économiser la mémoire.

**Lighthouse SEO** se mesure en production, car les pages de la préprod sont volontairement non indexables.

**Minutes de CI.**

- Une exécution de la CI consomme aujourd'hui environ 15 minutes facturées (arrondi à la minute par job).
- Avec le déploiement, il faut compter environ 30 minutes par push sur `main`.
- 2 000 minutes par mois permettent donc environ 65 pushes sur `main` par mois.
- **GitHub Pro** (gratuit avec le Student Pack, sinon 4 $/mois) donne 3 000 minutes **et** les *environments* pour un dépôt privé : secrets séparés `preprod` et `production`.
- Sans Pro : des secrets de dépôt préfixés `PREPROD_` et `PROD_`.

**Serveur.**

- Utilisateur `deploy`, connexion SSH par clé uniquement, connexion `root` désactivée.
- **Pare-feu Hetzner Cloud**, en dehors de la machine : il est efficace même face aux règles iptables de Docker. Seuls les ports 22, 80 et 443 sont ouverts.
- Mises à jour de sécurité automatiques (`unattended-upgrades`).
- Aucun port interne publié : PostgreSQL est chez Supabase, et Redis, MLflow, Prometheus et Grafana restent sur le réseau Docker.
- MLflow et Grafana sont consultés par tunnel SSH, en attendant les écrans d'administration de la Phase 10.

---

## 7. Décision

| # | Décision |
|---|---|
| D1 | **Services : un VPS Hetzner Cloud CX33** (x86, Falkenstein ou Nuremberg, Ubuntu 24.04 LTS), avec Docker Compose et un fichier de surcharge `docker-compose.prod.yml`. On passe au **CX43** au début de la Phase 7, en quelques minutes d'arrêt et en gardant la même IP. **Si les CX ne sont pas commandables :** OVHcloud VPS-2 ou Contabo (même architecture x86, même déploiement). |
| D2 | **Interface : même origine (F1)**, le conteneur `web` derrière Caddy (Let's Encrypt). DNS chez Cloudflare (proxy CDN facultatif). |
| D3 | **Supabase :** 2 projets Free en région **Francfort (eu-central-1)**, à quelques millisecondes de Hetzner Allemagne. Une organisation par environnement (`floorlight-preprod`, `floorlight-prod`), pour qu'un passage en Pro ne facture que la prod. Data API désactivée, pooler en mode session, TLS `verify-full`, script de rôles idempotent. Version majeure locale alignée sur Supabase. |
| D4 | **Sauvegarde :** `pg_dump` chiffré par `age` chaque nuit (GitHub Actions, conservé 7 jours), qui maintient aussi le projet actif. Restauration essayée et documentée. |
| D5 | **Déploiement :** GitHub Actions, puis GHCR (étiquette SHA), puis préprod, puis tests, puis production. Retour arrière par SHA. GitHub Pro via le Student Pack pour les *environments* et les 3 000 minutes. |
| D6 | **Domaine :** `.com` chez Cloudflare Registrar, ou `.me` offert par le Student Pack. **E-mails :** Brevo gratuit. |
| D7 | **Soutenance** (risques propres à l'offre Free de Supabase : pause, 500 Mo, aucune sauvegarde) : <ul><li>passer l'organisation `floorlight-prod` en **Pro pendant le mois de la soutenance (25 $)**, puis revenir en Free ;</li><li>aucun déploiement dans les 48 h qui précèdent ;</li><li>contrôle la veille (URL, connexion, sauvegarde du jour) ;</li><li>**plan B hors ligne :** `task up` sur le portable, avec restauration de la dernière sauvegarde de prod. La démonstration se fait alors avec les mêmes données, même sans réseau.</li></ul> |
| D8 | **SEO :** pré-rendu des pages publiques au moment du build. Le choix de la technique est noté au §9 pendant la Phase 2B : rendu statique de React 19 (`react-dom/static`) dans un build SSR de Vite, sans nouveau framework si possible. |

**Pourquoi A plutôt que B ou C.**

- C'est **5 à 15 fois moins cher**.
- C'est **le même `docker-compose.yml` qu'en local** : rien de nouveau à apprendre ni à défendre.
- Le flux continu (ticks, WebSocket, workers) y tourne sans limite artificielle.
- L'effort d'exploitation supplémentaire est réduit par l'automatisation : pare-feu externe, mises à jour automatiques, déploiement par la CI.

**Budget prévisionnel.**

| Période | Coût |
|---|---|
| Novembre 2026 → Phase 6 | ≈ 9 €/mois (CX33 + IPv4) |
| Phase 7 → soutenance | ≈ 16,50 €/mois (CX43 + IPv4) |
| Domaine | ≈ 11 $/an (0 € avec `.me` la première année) |
| Mois de la soutenance | + 25 $ (Supabase Pro, facultatif mais recommandé) |
| **Total estimé** de novembre 2026 à juin 2027 | **≈ 100 € + 11 $ + 25 $** |

---

## 8. Ce que l'utilisateur prépare avant la Phase 2B

> Aucun mot de passe, aucune clé ni aucun jeton ne passe par la conversation.
>
> - Tu crées les comptes et tu saisis les secrets toi-même, dans GitHub et dans ton gestionnaire de mots de passe.
> - Les secrets générés (clés JWT, clé de chiffrement…) le seront par une commande fournie en Phase 2B. Tu l'exécuteras toi-même : elle envoie les valeurs dans GitHub sans les afficher.

### Comptes à créer

1. **GitHub Student Developer Pack**, avec l'adresse `@esprit.tn`, sur le compte daliabidi03 : il active GitHub Pro.
2. **Hetzner Cloud** : la vérification d'identité peut être demandée.
   - Créer un projet `floorlight`.
   - Ajouter la **clé SSH publique** de ce Mac.
   - Créer un serveur **CX33**, Ubuntu 24.04, Falkenstein ou Nuremberg, avec IPv4 et IPv6.
   - Créer un pare-feu Hetzner : ports 22, 80 et 443 entrants.
3. **Supabase** : se connecter avec GitHub.
   - Créer 2 organisations Free, `floorlight-preprod` et `floorlight-prod`.
   - Dans chacune, créer un projet de même nom, région **Central EU (Frankfurt)**.
   - Utiliser un mot de passe de base fort, gardé dans ton gestionnaire.
   - **Décocher « Enable Data API »** dans les options avancées.
   - Après la création, activer « Enforce SSL ».
4. **Cloudflare** : acheter le domaine, ou y déplacer le DNS d'un `.me`.
5. **Brevo** : ajouter le domaine, poser dans Cloudflare les enregistrements SPF, DKIM et DMARC proposés, puis créer une clé SMTP.
6. **Google Search Console** : fait pendant la Phase 2B, une fois le site en ligne (validation par enregistrement DNS TXT).

### Achats

| Achat | Prix | Obligatoire |
|---|---|---|
| Hetzner CX33 + IPv4 | 8,49 € + 0,50 € par mois, facturé à l'heure | oui |
| Nom de domaine `.com` (Cloudflare) | ≈ 10,5 à 11,2 $ par an | oui, sauf `.me` du Student Pack |
| GitHub Pro | 4 $/mois | seulement si le Student Pack est refusé |
| Supabase Pro, organisation `floorlight-prod` | 25 $, pour le mois de la soutenance | recommandé, plus tard |

### Valeurs non secrètes à me donner dans la conversation

- le nom de domaine ;
- l'IPv4 et l'IPv6 du serveur ;
- les deux références de projet Supabase (dans l'URL du tableau de bord) ;
- l'hôte du pooler (fenêtre « Connect ») ;
- la version de PostgreSQL affichée par Supabase ;
- l'adresse d'expédition souhaitée (par exemple `no-reply@<domaine>`) ;
- l'identifiant SMTP de Brevo ;
- si le Student Pack est accepté.

### Secrets que tu saisis toi-même dans GitHub

Dans Settings › Environments, environnements `preprod` et `production` :

| Secret | Origine |
|---|---|
| `SUPABASE_DB_PASSWORD` | mot de passe de base choisi à la création du projet (un par environnement) |
| `MAIL_PASSWORD` | clé SMTP de Brevo |
| `DEPLOY_SSH_PRIVATE_KEY` | clé de déploiement créée par `ssh-keygen -t ed25519 -f ~/.ssh/floorlight_deploy -N ""` puis envoyée par `gh secret set DEPLOY_SSH_PRIVATE_KEY --env production < ~/.ssh/floorlight_deploy` (même chose pour `preprod`) : la clé n'est jamais affichée |
| `BACKUP_AGE_PUBLIC_KEY` (variable, pas secret) | clé publique `age` ; **la clé privée reste hors ligne** chez toi, elle seule permet de restaurer |
| `JWT_SIGNING_KEY`, `JWT_PUBLIC_KEY`, `FIELD_ENCRYPTION_KEY`, `EMAIL_LOOKUP_KEY`, `AUDIT_CHAIN_KEY`, `CORE_DB_PASSWORD`, `MARKET_DB_PASSWORD`, `AI_DB_PASSWORD`, `RISKLAB_DB_PASSWORD`, `REDIS_PASSWORD`, `GRAFANA_ADMIN_PASSWORD` | générés par la commande fournie en Phase 2B, qui les envoie dans GitHub sans les afficher |

**À garder hors ligne** : `FIELD_ENCRYPTION_KEY` et `AUDIT_CHAIN_KEY` de production **ne doivent plus jamais changer** après le premier déploiement.

- Si la première change, les données chiffrées deviennent illisibles.
- Si la seconde change, la chaîne d'audit devient invérifiable.
- En garder une copie dans ton gestionnaire de mots de passe.

---

## 9. Conséquences

- **Une seule façon de lancer la plateforme**, en local comme en ligne : Docker Compose. Seules changent la base (Supabase) et la surcharge de production.
- **La version de PostgreSQL** est fixée par Supabase. Toute fonction propre à PostgreSQL 18 est interdite tant que Supabase ne la propose pas.
- **La taille de la base** devient une contrainte de conception à partir de la Phase 3 : conservation des bougies, aucun tick en base.
- **Les minutes de CI** sont surveillées. Les jobs de déploiement ne tournent que sur `main`, et une exécution est annulée quand une plus récente arrive.
- **Points à compléter pendant la Phase 2B :** technique de pré-rendu, valeurs exactes des limites mémoire et procédure de restauration testée.

---

## 10. Sources (consultées le 27/10/2026)

- **Supabase :**
  - [tarifs](https://supabase.com/pricing) ;
  - [FAQ facturation (crédits de calcul, projets supplémentaires)](https://supabase.com/docs/guides/platform/billing-faq) ;
  - [Data API](https://supabase.com/docs/guides/database/data-api) ;
  - [durcissement de la Data API](https://supabase.com/docs/guides/database/hardening-data-api) ;
  - [IPv4 et IPv6, pooler](https://supabase.com/docs/guides/troubleshooting/supabase--your-network-ipv4-and-ipv6-compatibility-cHe3BP) ;
  - version PostgreSQL : [journal des changements, PostgreSQL 17](https://supabase.com/changelog/46080-self-hosted-supabase-upgrading-from-pg-15-to-17-breaking-change.md), et [demande communautaire pour la 18](https://supabase.com/contribute/t/860-66969-7729-gd_D_kwDODMpXOc4AkFPt).
- **Hetzner :**
  - [ajustement de prix du 15/06/2026](https://docs.hetzner.com/general/infrastructure-and-availability/price-adjustment/) ;
  - [prix de l'IPv4](https://docs.hetzner.com/general/others/ipv4-pricing/) ;
  - indisponibilité des CX et CAX : [Bitdoze, source secondaire](https://www.bitdoze.com/es/hetzner-cloud-precios-2026/).
- **Autres hébergeurs :**
  - [Render, tarifs](https://render.com/pricing) ;
  - [Fly.io, tarifs](https://fly.io/docs/about/pricing/) ;
  - [Oracle Cloud Always Free](https://docs.oracle.com/en-us/iaas/Content/FreeTier/resourceref.htm).
- **Cloud Run et Redis :**
  - [Cloud Run, WebSocket](https://docs.cloud.google.com/run/docs/triggering/websockets) ;
  - [Upstash Redis, tarifs](https://upstash.com/pricing/redis).
- **VPS de repli** (sources secondaires) :
  - OVHcloud : [page officielle](https://www.ovhcloud.com/en/vps/cheap-vps/) et [HostingCompass](https://hostingcompass.com/en/providers/ovhcloud/vps) ;
  - Contabo : [Toolradar](https://toolradar.com/tools/contabo/pricing).
- **GitHub :**
  - [environments et dépôts privés](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments) ;
  - [facturation d'Actions](https://docs.github.com/en/billing/managing-billing-for-your-products/managing-billing-for-github-actions/about-billing-for-github-actions) ;
  - [GHCR gratuit pour les conteneurs (discussion)](https://github.com/orgs/community/discussions/183054) ;
  - Student Pack : [page officielle](https://education.github.com/pack) et [analyse 2026, source secondaire](https://capitalandcompute.net/blog/github-student-developer-pack-2026/).
- **Domaine et e-mails :**
  - [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) ;
  - [Brevo, SMTP gratuit](https://www.brevo.com/free-smtp-server/) ;
  - [Resend, tarifs](https://resend.com/pricing).
