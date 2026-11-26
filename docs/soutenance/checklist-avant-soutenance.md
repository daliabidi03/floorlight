# Liste de contrôle avant la soutenance

> Pour l'étudiant, la veille et le matin de la soutenance. La plupart des points se vérifient d'une seule commande : **`task demo:check`**. Elle n'affiche aucun secret et finit par « prêt » ou par la liste de ce qui manque. Le scénario de la démonstration est dans [`scenario-demo.md`](scenario-demo.md).

## La veille

1. **Fermer les autres projets lourds.** Un simulateur iOS, un émulateur Android, Maestro ou une construction d'un autre projet ont porté la charge du Mac à 300 et plus pendant la préparation (25/11/2026) : réponses lentes, et même des déconnexions avant le correctif V-16. Quitter Xcode, le simulateur, l'émulateur Android et les autres serveurs de développement.
2. **Charge et disque.** `sysctl -n vm.loadavg` : le premier nombre doit rester sous 6. `df -h /` : 10 Go libres au moins. Ne jamais réduire le disque virtuel de Docker Desktop (40 Go) : cela efface la base.
3. **Démarrer la plateforme** : `task up` (sans `MARKET_SESSION_HOURS=ignored` : les horaires de séance doivent être appliqués, sinon « Ouverts maintenant » compte tout le catalogue). Attendre que tous les services soient en bonne santé (`task ps`).
4. **Lancer `task demo:check`.** Il vérifie :
   - la charge (avertissement au-dessus de 6) et le disque (10 Go) ;
   - qu'aucune série de tests ne tourne (une série change le mode du moteur et les horaires) ;
   - les services démarrés et en bonne santé, le site en HTTPS, l'API par le gateway ;
   - le mode du moteur (Réel différé) et les horaires appliqués ;
   - la connexion des cinq comptes de démonstration (mot de passe lu dans `.env`, jamais affiché) ;
   - les données de démonstration, compte par compte (portefeuilles, ordres, backtests, analyses de l'agent, stress tests, concours) ;
   - la garde de provenance des 24 dernières heures (0 attendu) ;
   - la vidéo et la présentation de secours.
5. **Le mot de passe des comptes.** Il est dans `.env` (`DEMO_ACCOUNTS_PASSWORD`). Le relire et le garder pour soi : il ne s'écrit ni au tableau ni dans les diapositives.
6. **Les dates des concours.** « Concours de la promotion » finit le **28/11/2026** : après cette date, son classement est figé (il se montre encore, comme résultat final). « Concours de démonstration » court jusqu'au 04/12/2026.
7. **Fermer les sessions accumulées des comptes de démonstration.** Les séries de tests se connectent des centaines de fois avec ces comptes : le profil affichait « et 396 autres sessions » (V-30). Pour chaque compte montré : Profil › « Fermer les autres sessions ».
8. **Choisir la place du premier ordre selon l'heure.** Euronext Paris est ouverte de 9 h 00 à 17 h 30 (heure de Paris), New York de 15 h 30 à 22 h 00 (heure de Paris), les changes 24 h sur 24 en semaine. La carte « Marchés ouverts » de la barre du haut dit ce qui est ouvert.

## Le matin

1. `sysctl -n vm.loadavg`, puis `task demo:check` : il doit dire « prêt ».
2. **Le tunnel des enseignants.** Il passe par le **transfert de port de VS Code** : panneau « Ports », port **5443**, visibilité **publique**. VS Code doit **rester ouvert** pendant toute la soutenance (le fermer coupe le tunnel). Ouvrir l'adresse publique depuis un téléphone en 4G pour vérifier.
3. Ouvrir à l'avance, dans deux fenêtres : `https://localhost:5443` (Floorlight, déjà connecté en trader) et le diaporama.
4. Couper les notifications du Mac (mode « Ne pas déranger »).

## Plan B si le réseau tombe

1. La démonstration se fait sur **`https://localhost:5443`**, sur le Mac lui-même, projeté : rien ne dépend d'Internet sauf les cotations différées (le site le dit et passe au dernier cours connu ou au mode Simulé, avec le badge).
2. Si la plateforme elle-même ne répond plus : la vidéo **`docs/rapport/demo.webm`** (parcours principal : accueil, inscription, ordre, portefeuille, backtest).
3. Si un fichier de secours manque : `git checkout -- docs/rapport/demo.webm docs/rapport/presentation.pptx`.

## Ce qu'il ne faut pas montrer

Les points encore ouverts du registre [`docs/audit/ext241/visite.md`](../audit/ext241/visite.md) (statut « Ouvert ») et de [`docs/rapport/rapport-ext241.md`](../rapport/rapport-ext241.md) § « Ce qui reste ouvert ». En particulier :

- **ne pas lancer de série de tests** (`task test:e2e:stack`) ni de test de charge pendant la soutenance : ils changent le mode du moteur et chargent la machine ;
- **ne pas changer le mode du moteur** (Administration › Paramètres de simulation) en direct sans le remettre en Réel différé ;
- la page de supervision de l'administrateur montre des requêtes SQL lentes et des codes de flux : c'est un outil d'exploitation, à ne montrer que si la question porte sur la surveillance.
- **la fiche d'un indice** (S&P 500, CAC 40…) : sa valeur s'écrit dans la devise de sa place au lieu de « points » (V-34) ; montrer plutôt une action ;
- **la ligne de provenance sous un graphique** de fiche : elle cite les sources du mode, pas celle de l'instrument (V-46), et pour une obligation elle parle de la courbe, pas du prix calculé (V-39). Montrer la provenance depuis le badge du prix, qui est juste ;
- **la liste des sessions du profil** tant qu'elle n'a pas été vidée la veille (V-30).
