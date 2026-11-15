# Demande de l'utilisateur du 15/11/2026 (nuit) : disque, fin de la série EXT-106, mise en ligne de la série EXT-107

> Enregistrée mot pour mot. À relire à chaque reprise, avec le journal de bord.

```text
Décision sur le disque, puis travaille SANS T'ARRÊTER jusqu'à ce que tout soit terminé,
quoi qu'il arrive. Ne t'arrête pour aucune question : prends la meilleure décision
d'ingénieur senior, écris-la dans un ADR et dans « Décisions prises à ta place », et
continue.

══ Disque ══
1. Autorisé maintenant et à tout moment : docker builder prune --all -f (cache de
   construction seulement). Les images de retour d'EXT-105 peuvent aussi être
   supprimées, à une condition : garde, pour chaque service, l'étiquette de retour de
   l'image qui tourne en ce moment. Jamais les volumes, jamais docker system prune.
2. Nouvelle règle de construction, à ajouter à CLAUDE.md §14 (protection levée puis
   remise) : une famille d'images à la fois, docker builder prune -f entre deux
   familles, 15 Go libres avant chacune, arrêt propre sous 6 Go pendant une
   construction.
3. S'il manque encore de la place : purge, attends que l'espace revienne, réessaie. Ne
   reste jamais immobile : pendant ce temps, avance le code, les tests et les documents.

══ À terminer, dans l'ordre ══
4. Finis l'étape build, ouvre la PR d'EXT-106 et fusionne-la.
5. Mets en ligne la nouvelle série (EXT-107 à EXT-120) conteneur par conteneur, image
   précédente étiquetée, retour en une commande, puis Lighthouse.
6. Cette nuit (1 h – 7 h) : série complète des parcours réels sur la nouvelle série,
   task check, fusion si tout est vert. Un échec : cause racine, test qui la reproduit,
   correction, nouvelle série, jusqu'au vert.
7. Coupure, erreur réseau ou limite : à la reprise, relis le journal et docs/demandes/,
   puis reprends à la dernière action non terminée.

══ Sécurité pour lundi ══
8. La professeure regarde le site lundi matin. À 7 h, la plateforme doit tourner sur
   une version entièrement verte. Si quelque chose reste rouge à 7 h, reviens aux
   dernières images vertes, écris-le dans le résumé, puis continue à corriger sans
   remettre en ligne avant le vert.
9. La mesure de Dali reste prévue lundi soir, une seule fois, quota plein.

══ Toujours ══
Clés jamais affichées, 0 €, rien d'inventé, aucune donnée supprimée en dehors de ce qui
est autorisé ici. À la fin : tableau « Ma demande → ce qui est fait → preuve ».
```
