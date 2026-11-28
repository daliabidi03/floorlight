# Liste de contrôle avant la soutenance

> Pour l'étudiant, la veille et le matin de la soutenance. La plupart des points se vérifient d'une seule commande : **`task demo:check`**. Elle n'affiche aucun secret et finit par « prêt » ou par la liste de ce qui manque. Le scénario de la démonstration est dans [`scenario-demo.md`](scenario-demo.md).

## La veille

1. **Fermer les autres projets lourds.** Un simulateur iOS, un émulateur Android, Maestro ou une construction d'un autre projet ont porté la charge du Mac à 300 et plus pendant la préparation (25/11/2026) : réponses lentes, et même des déconnexions avant le correctif V-16. Quitter Xcode, le simulateur, l'émulateur Android et les autres serveurs de développement. Aucun émulateur ni simulateur ne doit tourner pendant la démonstration.
2. **Le Mac sur secteur, couvercle ouvert.** Sur batterie, couvercle fermé, le Mac s'endort toutes les quinze minutes et la plateforme s'arrête avec lui (constaté le 27/11/2026 : les calculs restaient en suspens pendant des heures). Brancher le chargeur la veille au soir et le garder branché jusqu'à la fin.
3. **Charge et disque.** `sysctl -n vm.loadavg` : le premier nombre doit rester sous 6. `df -h /` : 10 Go libres au moins. Le 28/11/2026, `task demo:check` a refusé à 8,3 Go : l'espace d'échange du Mac en occupait 13 (`sysctl vm.swapusage`). Il a dit « prêt » une fois l'échange redescendu à 11 Go (10 Go libres, 49 minutes plus tard). Redémarrer le Mac la veille le libère ; relancer ensuite `task up`. Ne jamais réduire le disque virtuel de Docker Desktop (40 Go) : cela efface la base.
4. **Démarrer la plateforme** : `task up` (sans `MARKET_SESSION_HOURS=ignored` : les horaires de séance doivent être appliqués, sinon « Ouverts maintenant » compte tout le catalogue). Attendre que tous les services soient en bonne santé (`task ps`).
5. **Lancer `task demo:check`.** Il vérifie :
   - la charge (avertissement au-dessus de 6) et le disque (10 Go) ;
   - qu'aucune série de tests ne tourne (une série change le mode du moteur et les horaires) ;
   - les services démarrés et en bonne santé, le site en HTTPS, l'API par le gateway ;
   - le mode du moteur (Réel différé) et les horaires appliqués ;
   - la connexion des cinq comptes de démonstration (mot de passe lu dans `.env`, jamais affiché) ;
   - les données de démonstration, compte par compte (portefeuilles, ordres, backtests, analyses de l'agent, stress tests, concours) ;
   - la garde de provenance des 24 dernières heures (0 attendu) ;
   - la vidéo et la présentation de secours.
6. **Le mot de passe des comptes.** Il est dans `.env` (`DEMO_ACCOUNTS_PASSWORD`). Le relire et le garder pour soi : il ne s'écrit ni au tableau ni dans les diapositives.
7. **Le concours à montrer.** « Concours de la promotion — décembre 2026 » court du 26/11 au **27/12/2026** avec 5 inscrits, dont le trader : c'est lui qu'on montre. « Concours de la promotion » finit le 28/11/2026 ; après, son classement est figé (résultat final). « Concours de démonstration » (jusqu'au 04/12/2026) n'a aucun inscrit.
8. **Fermer les sessions accumulées des comptes de démonstration.** Le nettoyage du 26/11/2026 en a fermé 2 509, mais chaque série de tests en rouvre (V-30). Pour chaque compte montré : Profil › « Fermer les autres sessions ».
9. **Changer le mot de passe de Redis.** Il a été affiché par erreur dans une sortie d'outil le 26/11/2026. Écrire une nouvelle valeur pour `REDIS_PASSWORD` dans `.env`, puis `task up` (les conteneurs qui le lisent sont recréés), puis `task demo:check`.
10. **Choisir la place du premier ordre selon l'heure.** Euronext Paris est ouverte de 9 h 00 à 17 h 30 (heure de Paris), New York de 15 h 30 à 22 h 00 (heure de Paris), les changes 24 h sur 24 en semaine. La carte « Marchés ouverts » de la barre du haut dit ce qui est ouvert. Le samedi et le dimanche, aucune place n'est ouverte (« 0/71 marchés ouverts ») : un ordre au marché reste en attente jusqu'au lundi.

## Le matin

1. Le chargeur branché, le couvercle ouvert. `sysctl -n vm.loadavg`, puis `task demo:check` : il doit dire « prêt ».
2. **Le tunnel des enseignants.** Il passe par le **transfert de port de VS Code** : panneau « Ports », port **5443**, visibilité **publique**. VS Code doit **rester ouvert** pendant toute la soutenance (le fermer coupe le tunnel). Ouvrir l'adresse publique depuis un téléphone en 4G pour vérifier.
3. Ouvrir à l'avance, dans deux fenêtres : `https://localhost:5443` (Floorlight, déjà connecté en trader) et le diaporama.
4. Couper les notifications du Mac (mode « Ne pas déranger »).

## Plan B si le réseau tombe

1. La démonstration se fait sur **`https://localhost:5443`**, sur le Mac lui-même, projeté : rien ne dépend d'Internet sauf les cotations différées (le site le dit et passe au dernier cours connu ou au mode Simulé, avec le badge).
2. Si la plateforme elle-même ne répond plus : la vidéo **`docs/rapport/demo.webm`** (parcours principal : accueil, inscription, ordre, portefeuille, backtest).
3. Si un fichier de secours manque : `git checkout -- docs/rapport/demo.webm docs/rapport/presentation.pptx`.

## Ce qu'il ne faut pas montrer

Le registre d'EXT-242 ([`docs/audit/ext242/reste.md`](../audit/ext242/reste.md)) n'a plus de défaut « à éviter » : l'unité des indices (V-34), la provenance sous le graphique (V-46), celle d'un prix calculé (V-39) et le SQL déplié de la supervision sont corrigés. Ce qui reste ouvert est dans [`docs/rapport/rapport-ext242.md`](../rapport/rapport-ext242.md) § « Ce qui reste ouvert ». Restent deux consignes d'exploitation et un point de la veille :

- **ne pas lancer de série de tests** (`task test:e2e:stack`) ni de test de charge pendant la soutenance : ils changent le mode du moteur et chargent la machine ;
- **ne pas changer le mode du moteur** (Administration › Paramètres de simulation) en direct sans le remettre en Réel différé ;
- **la liste des sessions du profil** tant qu'elle n'a pas été vidée la veille (point 8) : le 28/11/2026, `task demo:check` en comptait 95 pour le trader ;
- **« Modèles IA » en premier écran d'administration** : la page lit tout le catalogue et met plusieurs secondes à s'afficher (Lighthouse 73, rapport § 6) ; l'ouvrir après une autre page, ou pas du tout ;
- **un ordre au marché un week-end** : il reste en attente (point 10).
