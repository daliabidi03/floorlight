# Demande de l'utilisateur du 16/11/2026, 10 h 20 : changement de calendrier

> Enregistrée mot pour mot. Elle remplace l'heure de mise en ligne de la mission EXT-121 à EXT-130.

```text
Changement de calendrier : la professeure consulte le site à 12 h. Tu as une fenêtre MAINTENANT jusqu'à 11 h 30, puis gel complet de 11 h 30 à 16 h.

Annule le minuteur de 13 h et applique ce plan :

1. TOUT DE SUITE (fini avant 11 h 30, impérativement) :
   - mise en ligne conteneur par conteneur : core-api, market-engine, risk-lab, web ; santé vérifiée après chacun ; si un conteneur ne repart pas, retour immédiat à son image avant-ext121 ;
   - vérification rapide sur la plateforme réelle : connexion avec chaque compte de démonstration (admin, instructeur, analyste, trader) et le visiteur, menu exact, une adresse interdite par rôle → « Accès non autorisé », tableau de bord du bon rôle, aucune erreur dans la console ; lance e2e/roles.spec.ts seul (pas toute la série réelle) et garde ses captures ;
   - vérifie aussi par le tunnel (https://3c3cp945-5443.eun1.devtunnels.ms) que la page d'accueil et la connexion répondent.
   Si à 11 h 15 quelque chose n'est pas vert et pas corrigé en 5 minutes : retour complet à avant-ext121 pour les services touchés, vérifie que le site répond, et reprends après 16 h.

2. GEL de 11 h 30 à 16 h : aucun redéploiement, aucun redémarrage de conteneur, aucun build, aucune série e2e réelle (elle change le mode de market-feed), rien de lourd sur la machine. Tu peux seulement écrire de la documentation ou du code sans le mettre en ligne. Programme un minuteur pour reprendre à 16 h.

3. À PARTIR DE 16 h, sans t'arrêter : série réelle complète, section « Quatre profils, une seule salle » avec les vraies captures, reconstruction et remise en ligne du web, Lighthouse par rôle, PR, fusion si tout est vert, rapport final. Mêmes règles que la mission (disque, retour arrière, clés jamais affichées, 0 €, aucun prune de volumes).

Avant 11 h 30, écris-moi en trois lignes : ce qui est en ligne, ce qui a été vérifié, et si le site est stable pour la visite de 12 h.
```
