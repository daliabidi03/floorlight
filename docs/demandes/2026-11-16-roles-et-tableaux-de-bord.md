# Demande de l'utilisateur du 15-16/11/2026 (nuit) : chaque rôle, son tableau de bord (EXT-121 à EXT-130)

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord. Les identifiants EXT-121 à EXT-130 sont ceux de la demande ; ils sont suivis dans la matrice de traçabilité, sans modifier `docs/01` (aucune demande explicite de le faire, CLAUDE.md règle 10).

```text
MISSION EXT-121 → EXT-130 — « Chaque rôle, son tableau de bord, ni plus ni moins » + mise en valeur du site

Tu travailles en senior engineer, en autonomie complète, SANS T'ARRÊTER jusqu'à ce que tout soit fini, vérifié et fusionné. Ne me pose aucune question : quand un choix est ambigu, applique le principe du moindre privilège, note ta décision dans le rapport final et continue. Si une étape échoue, corrige la cause et reprends ; ne t'arrête que si une règle de sécurité ci-dessous l'exige.

═══ PHASE 0 — Vérifier que la voie est libre ═══
1. `git status`, `git log --oneline -15`, liste des PR ouvertes. Si la série de nuit EXT-107 → EXT-120 n'est pas fusionnée et verte : fais UNIQUEMENT la phase 1 (audit, lecture seule, aucun build, aucun redéploiement), puis attends en vérifiant toutes les 15 min. Tu reprends à la phase 2 dès qu'elle est fusionnée.
2. Pose un tag de retour `avant-ext121` sur main avant toute modification.
3. Disque : `docker builder prune -f` puis `df -k /`. Il faut ≥ 15 Go libres avant un build. Construis famille par famille. Sous 6 Go, stoppe les builds, nettoie (caches npm/uv/brew, builder prune) et reprends.
4. Charge machine : si la charge dépasse 10, attends au maximum 15 min puis continue.

═══ PHASE 1 — Audit : la matrice réelle rôle × écran × API ═══
Construis la matrice À PARTIR DU CODE, pas de mémoire :
- frontend : apps/web/src/app/navigation.ts, le routeur, les gardes de route, la barre latérale, la page /dashboard et ses widgets ;
- backend : les 27 permissions, leur attribution aux 4 rôles, chaque contrôleur (core-api, gateway) et chaque contrôle `@PreAuthorize` ou équivalent, plus les services Python appelés via la gateway ;
- les WebSocket (topics Redis), les notifications et Dali.
Livrable : docs/securite/matrice-roles.md avec, pour le VISITEUR, TRADER, INSTRUCTOR, ANALYST et ADMIN :
  (a) les entrées de menu visibles, (b) les routes accessibles, (c) les endpoints API autorisés, (d) les widgets du tableau de bord, (e) les écarts trouvés.
Un écart est soit une fonction MANQUANTE (le rôle en a besoin mais ne l'a pas), soit une fonction EN TROP (menu visible mais 403, route ouverte sans permission, API qui répond alors que l'écran est caché, widget qui montre des données d'un autre rôle).

Matrice cible (à confronter au code ; en cas de divergence, moindre privilège + justification écrite) :
- VISITEUR : landing, pages publiques, connexion, inscription, mot de passe oublié. Aucune donnée de l'application.
- TRADER (apprenant) : Tableau de bord, Marchés, Trader (ordres), Portefeuilles, Historique des transactions, Stratégies, Agent IA, Mes analyses, Académie, Salle des jeux, Arène (participer), Notifications, Profil. Il ne voit QUE ses propres données.
- INSTRUCTOR (formateur) : Tableau de bord formateur, Marchés (lecture), Académie, Suivi des apprenants, Contenus pédagogiques, Scénarios de marché et concours de l'Arène, Notifications, Profil. Aucun ordre, aucun portefeuille personnel, aucune administration.
- ANALYST (analyste de risque) : Tableau de bord analyste, Marchés, Stratégies, Agent IA, Mes analyses, Académie, Stress testing, Scénarios et seuils (lecture), Actuariat, Notifications, Profil. Aucun ordre, aucun portefeuille.
- ADMIN : contrôle total. Tous les écrans de tous les rôles, plus /admin/* (utilisateurs et rôles, données de marché, paramètres de simulation, modèles IA, scénarios et seuils en écriture, résultats, statistiques, supervision, journal d'audit, suivi des joueurs, annonces).
Pour la Salle des jeux et l'Arène côté INSTRUCTOR et ANALYST : décide à partir du code et des ADR, avec le moindre privilège ; le formateur voit les résultats de ses apprenants, il ne joue pas à leur place.

═══ PHASE 2 — Corriger : ni plus ni moins (EXT-121 → EXT-124) ═══
1. Source unique de vérité : un seul fichier de correspondance rôle → permissions → entrées de menu → routes, utilisé à la fois par la barre latérale, le routeur et le tableau de bord. Plus aucune liste codée en double.
2. Barre latérale : un rôle ne voit QUE les entrées qu'il peut ouvrir. Aucune entrée grisée « pour faire joli ».
3. Gardes de route : une URL tapée à la main sans la permission mène à une page « Accès non autorisé » propre (aux couleurs du site, bouton « Retour à mon tableau de bord »), jamais à un écran vide ni à une erreur brute.
4. Serveur : chaque endpoint vérifie la permission côté serveur (403 sinon), indépendamment du frontend. Chaque endpoint qui retourne des données personnelles filtre par propriétaire (un TRADER ne lit jamais le portefeuille d'un autre en changeant un id : test IDOR obligatoire).
5. WebSocket et notifications : un utilisateur ne reçoit que les flux et notifications de son rôle et les siens.
6. Dali : il connaît le rôle de l'utilisateur et ne propose QUE des pages et actions que ce rôle peut ouvrir (il n'envoie jamais un TRADER vers le Stress testing). Ajoute ces cas à son jeu de tests rejoués. Jamais de conseil en investissement, aucune donnée personnelle envoyée au fournisseur.
7. Garde-fous ADMIN : un admin ne peut ni retirer son propre rôle ADMIN ni désactiver le dernier admin ; chaque changement de rôle ou d'état d'un compte est écrit dans le journal d'audit chaîné.
Ne crée une nouvelle permission que si c'est indispensable, et documente-la dans un nouvel ADR.

═══ PHASE 3 — Un vrai tableau de bord par rôle (EXT-125 → EXT-127) ═══
/dashboard affiche un contenu différent selon le rôle, avec le design EXT-107+, peu de texte, des données réelles et les badges d'honnêteté existants :
- TRADER : valeur et P&L du portefeuille, derniers ordres, positions, progression dans l'Académie (niveau, prochaine leçon), meilleur score Salle des jeux et rang Arène, 3 actions rapides (Passer un ordre, Continuer la leçon, Rejoindre le concours).
- INSTRUCTOR : nombre d'apprenants actifs, progression moyenne par chapitre, apprenants en difficulté, concours en cours et à venir, derniers contenus publiés, actions rapides (Créer un concours, Écrire une leçon, Voir les apprenants).
- ANALYST : dernier stress test et son verdict, feu de risque (F-RSK-11), banques sous le seuil de 10 %, dernier calcul actuariel, actions rapides (Lancer un stress test, Ouvrir l'actuariat).
- ADMIN : santé de la plateforme (services, flux de données « fil interrompu »), utilisateurs par rôle et nouveaux inscrits, dernières entrées du journal d'audit, alertes, quotas Dali, plus un accès direct aux tableaux de bord des autres rôles.
Pour chaque rôle : un en-tête « Bonjour, prénom » avec un badge du rôle, des états vides qui expliquent quoi faire en une phrase, et un court parcours de découverte (4 à 5 étapes) au premier login, qui peut être passé et relancé depuis le Profil.
Dans le Profil, une section « Mes droits » liste en français simple ce que le rôle permet.
Pour l'ADMIN : un « Aperçu par rôle » en LECTURE SEULE, qui montre le menu et le tableau de bord d'un rôle avec des données de démonstration. Il ne prend jamais l'identité d'un vrai utilisateur, ne permet aucune action et chaque ouverture est inscrite dans l'audit. Si ce n'est pas faisable sans affaiblir la sécurité, ne le fais pas et explique pourquoi dans le rapport.

═══ PHASE 4 — Mettre le site en valeur (EXT-128 → EXT-129) ═══
- Landing : une section « Quatre profils, une seule salle » (Apprenant, Formateur, Analyste, Administrateur), une carte par profil avec une capture RÉELLE de son tableau de bord, 3 verbes clés et une animation au scroll cohérente avec l'existant (pas de rose, pas de faux témoignages, pas de faux logos, pas de chiffres inventés).
- Chaque page du tableau de bord : titre clair, une phrase « à quoi sert cette page », aucune zone vide, aucun texte coupé, aucun débordement sur téléphone.
- Cohérence visuelle partout : icônes, espacements, couleurs, focus clavier, contrastes AA.
- Performance : Lighthouse ≥ 90 en performance et 100 en accessibilité sur la landing et sur le tableau de bord de chaque rôle, en mobile.

═══ PHASE 5 — Prouver (EXT-130) ═══
1. Tests backend paramétrés : chaque endpoint × chaque rôle (+ visiteur) → code attendu (200/403/401). Plus les tests IDOR et les garde-fous admin.
2. Playwright : pour chaque compte de démonstration (et le visiteur), connexion, puis vérification que la liste du menu est EXACTEMENT celle de la matrice (ni plus ni moins), que chaque route interdite mène à « Accès non autorisé », que le tableau de bord affiche les bons widgets. Capture d'écran du tableau de bord de chaque rôle en bureau et en mobile, rangées dans docs/rapport/captures/roles/.
3. Vitest pour la source unique de vérité et les gardes.
4. Vérification locale complète selon l'ADR-032 (la CI GitHub n'a plus de minutes).
5. Mets à jour : docs/securite/matrice-roles.md (avant/après), docs/guide-utilisateur.md (une section par rôle), README (comptes de démonstration par rôle, SANS mot de passe), un ADR « Matrice des rôles et tableaux de bord par rôle ».

═══ DÉPLOIEMENT ═══
- Une PR par lot, fusion seulement si tout est vert.
- Redéploiement conteneur par conteneur, en vérifiant la santé de chacun avant le suivant ; si un conteneur ne repart pas, retour immédiat au tag `avant-ext121` pour ce service.
- Le site reste consultable par le tunnel pendant tout le travail.

═══ RÈGLES QUE TU NE CASSES JAMAIS ═══
- Clés et mots de passe : uniquement dans .env, jamais commités, jamais affichés dans le terminal, les logs, les captures ou les rapports.
- 0 € : aucun service payant. Le dépôt reste privé.
- Interdits : `docker volume prune`, `docker system prune`, `docker image prune -a`, réduire la limite disque de Docker, « Clean/Purge data » ou « Reset to factory defaults » de Docker Desktop. Ne touche ni à ~/Library/Application Support/Claude, ni à ~/.gradle, ni à ~/Library/Android, ni aux données Docker.
- Ne lance jamais MyTrainia en même temps.
- 3 sous-agents au maximum.
- Aucune donnée présentée comme réelle si elle ne l'est pas.

═══ FIN ═══
Quand tout est fusionné et vert, écris docs/rapport/rapport-ext121-130.md, avec pour chaque rôle : avant / après (fonctions ajoutées, fonctions retirées), la liste des tests et leurs résultats, les scores Lighthouse, les décisions prises seul et pourquoi, et ce qui reste à faire. Puis arrête-toi.
```
