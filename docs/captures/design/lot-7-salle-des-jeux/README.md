# Lot 7 — Salle des jeux : captures de la boucle de design

Écrans nouveaux (pas de « avant ») : la salle, une partie en cours avec ses outils, le rapport de fin de niveau, le classement de l'Arène. Données : réponses réelles exportées de market-engine (`apps/web/src/test/fixtures/game-room.json`), interface servie par `vite preview`.

Corrections faites pendant la boucle (08/11/2026) :

- la salle : grille de cartes à 4 colonnes (chapitres de 3 et 5 niveaux, cartes orphelines) remplacée par une liste ordonnée par chapitre, une ligne par niveau ; « Fermé » au lieu d'une phrase répétée 19 fois, la raison reste dite aux lecteurs d'écran ;
- la partie : montants coupés dans les tuiles du statut (« 101860,00 U ») à 768 px et à côté de la contrainte : statut sur toute la largeur, 2 tuiles par ligne jusqu'à 1 280 px (corrige aussi les scénarios de l'Académie) ; la contrainte devient une bande au-dessus ;
- les outils : « 1,1 séances, » (virgule finale), « période du rsi » en minuscules ;
- le rapport : titre de l'avis qui répétait le titre de la page, « Or +0,0 % » signé.
