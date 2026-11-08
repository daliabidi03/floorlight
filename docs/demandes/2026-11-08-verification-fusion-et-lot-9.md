# Demande de l'utilisateur du 08/11/2026 : vérification, fusion des lots 4 à 8, lot 9

> Enregistrée mot pour mot. À relire avec `2026-11-07-lots-0-a-8.md` à chaque reprise.

```text
Reprends la suite notée au journal (entrée « Lot 8 ») et travaille SANS T'ARRÊTER jusqu'à
la fin de tout ce qui est écrit ici. Je ne veux aucune pause en attente de ma réponse.

══ Décisions ══
Pour toute décision : prends la meilleure option, celle d'un ingénieur senior, écris
l'ADR, liste-la dans « Décisions prises à ta place », et continue immédiatement. Ne me
pose aucune question avant la fin.

══ Disque : il ne t'arrête plus ══
Il n'y a plus de seuil bloquant. Tu gères l'espace toi-même :
- autorisés à tout moment : docker builder prune -f et docker image prune -f (images sans
  nom seulement) ;
- construis famille par famille (task build:images), avec une surveillance de l'espace ;
- si l'espace libre descend sous 4 Go pendant une construction : interromps-la
  proprement, purge, attends, puis relance. Ne reste jamais immobile : pendant ce temps,
  avance le code et les tests ciblés de l'étape suivante, puis réessaie ;
- toujours interdits : volumes, docker system prune, docker image prune -a, et tout
  fichier en dehors du projet et des caches Docker.
- Arrête PostgreSQL lancé seul s'il ne sert plus.

══ Ordre ══
1. Images, plateforme, répétition du nettoyage en ROLLBACK, task seed, task check,
   task test:e2e:stack, export OpenAPI de core-api (diff vide).
2. Fusion des PR des lots 4 à 8, dans l'ordre, chacune après exit=0 et des écrans
   regardés à l'œil sur la vraie plateforme.
3. Lot 9 « reports », sur la vraie plateforme, avec les parcours réels pour détecter les
   régressions :
   - un seul composant d'onglets, un seul emplacement du lien de retour et du badge de
     nature dans l'en-tête, sur tous les écrans ;
   - hiérarchie du tableau de bord à 768 px, bouton « Acheter » visible sans défiler sur
     tablette, « Banques à tester » jamais vide ;
   - bulle ⓘ aussi sur « Fictif » et « Historique réel », en une phrase simple ;
   - places du monde : explique dans ADR-043 comment on arrive à 115 places, quelles
     places sont écartées et pourquoi, et ajoute toute place manquante qui a une source
     officielle gratuite ;
   - comptes de tests du §13 du rapport, puis task rapport (PDF et PPTX).
4. ADR-047 et ADR-048 sont validées (score, liste de suivi à 50, Q-learning en partie).

══ Qualité, toujours ══
- Erreur ou test rouge : trouve la cause, écris le test qui la reproduit, corrige,
  relance seulement ce qui est concerné, et continue.
- Un test rouge n'est jamais commité : lance les tests et le commit dans deux commandes
  séparées, et lis le code de sortie entre les deux.
- Coupure ou limite d'utilisation : à la reprise, relis le journal et
  docs/demandes/2026-11-07-lots-0-a-8.md, puis reprends à la dernière action non terminée.
- Toujours 0 €, aucun secret dans le dépôt, aucune donnée présentée comme réelle si elle
  ne l'est pas.
- À la fin de chaque étape : tableau « Ma demande → ce qui est fait → preuve », puis
  étape suivante immédiatement. À la toute fin : bilan complet de la série.

Commence maintenant.
```
