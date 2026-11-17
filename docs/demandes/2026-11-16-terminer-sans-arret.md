# Demande de l'utilisateur du 16/11/2026, soir : terminer EXT-121 à EXT-130 sans s'arrêter

> Enregistrée mot pour mot. Elle complète la mission ([2026-11-16-roles-et-tableaux-de-bord.md](2026-11-16-roles-et-tableaux-de-bord.md)) et le calendrier ([2026-11-16-calendrier-midi.md](2026-11-16-calendrier-midi.md)).

```text
Reprends et TERMINE la mission EXT-121 → EXT-130 SANS T'ARRÊTER, quoi qu'il arrive. Ne me pose aucune question : décide seul, note chaque décision dans le rapport et continue. Si une étape est bloquée, passe à la suivante qui ne dépend pas d'elle, puis reviens à l'étape bloquée toutes les 10 minutes. Tu ne t'arrêtes qu'une fois tout fini, vérifié et fusionné.

J'ai fermé MyTrainia, l'émulateur Android et le simulateur iOS : la machine est à toi.

1. ESPACE DISQUE
   - Tu peux supprimer UNIQUEMENT ces anciennes étiquettes d'images de retour, une par une avec `docker image rm <dépôt:étiquette>` : `avant-ext106`, `avant-ext106-empreinte`, `avant-ext107`, `avant-ext107-trader`, `avant-ext107-typo`, `en-ligne-ext106`. Vérifie d'abord qu'aucun conteneur en service ne les utilise.
   - Tu peux aussi vider `apps/web/test-results` et `apps/web/playwright-report` (régénérés à chaque série).
   - Puis `docker builder prune -f` et `df -k /`.
   - Nouveau seuil pour le web SEUL (image de 120 Mo) : il se construit dès 10 Go libres ; arrêt propre sous 6 Go, nettoyage, reprise. Les autres images gardent la règle des 15 Go.

2. WEB : reconstruis-le, mets-le en ligne (santé vérifiée ; s'il ne repart pas, retour à son image de ce matin), puis rejoue sur la plateforme réelle : home, responsive, site-audit, audited-screens et roles. Corrige tout échec et recommence jusqu'au vert.

3. LIGHTHOUSE quand la charge est sous 5 : accueil + tableau de bord des 4 rôles, sur téléphone. Note les scores dans le rapport.

4. PERFORMANCE DE L'ANALYSTE (cible 90) : ajoute à l'API des instruments un filtre « vedettes seulement » (les 62 du bandeau), utilisé par le bandeau des cotations au lieu du catalogue entier de 381 Ko. Fais-le proprement, avec ses tests, son contrat OpenAPI et le client régénéré, puis mets en ligne market-engine puis web, un conteneur à la fois, avec retour arrière. Remesure Lighthouse pour les 4 rôles.

5. VÉRIFICATION ET FUSION : `task check` complet, puis la série réelle complète (`task test:e2e:stack`). Corrige chaque échec qui vient du code ; rejoue seuls ceux qui viennent de la charge. Fusionne la PR #59 (et la suite, en PR séparée si tu préfères) seulement quand tout est vert.

6. FIN : termine `docs/rapport/rapport-ext121-130.md` et le journal (avant/après par rôle, tests, Lighthouse, décisions prises seul, reste à faire). Puis lance la mesure de Dali prévue ce soir, une seule fois (enregistrement et rejeu).

Si l'espace reste insuffisant malgré l'étape 1 : continue avec 3, 5 (sans build) et 6, prépare le code de 4 sur la branche, revérifie l'espace toutes les 10 minutes, et construis dès que le seuil est atteint. Ne supprime RIEN d'autre que ce qui est listé ici.

RÈGLES QUE TU NE CASSES JAMAIS :
- Interdits : `docker volume prune`, `docker system prune`, `docker image prune -a`, réduire la limite disque de Docker, « Clean/Purge data » ou « Reset » de Docker Desktop. Ne touche ni à `latest`, ni à `avant-ext121`, ni à `en-ligne-avant-ext121`, ni aux volumes, ni aux données des autres projets (MyTrainia, ~/Library/Android, ~/.gradle, ~/Library/Application Support/Claude).
- Clés et mots de passe : seulement dans .env, jamais affichés, jamais commités.
- 0 €, dépôt privé, 3 sous-agents au maximum.
- Mise en ligne conteneur par conteneur, toujours avec retour arrière ; le site reste consultable par le tunnel.
- Aucune donnée présentée comme réelle si elle ne l'est pas.
```
