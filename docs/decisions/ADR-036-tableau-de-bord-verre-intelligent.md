# ADR-036 — Tableau de bord « verre intelligent »

- **Statut :** accepté le 06/11/2026 (demande de l'utilisateur du 05/11/2026).
- **Exigences concernées :** UI-02, UI-03, UI-05, UI-08, ADM-11, ADM-12, EXT-08, EXT-11.
- **Liens :** `docs/02-design-et-ux.md` §15 ; `docs/captures/design/tableau-de-bord-verre/` ; ADR-013 D6, ADR-030.

## Contexte

Le tableau de bord montrait ses widgets, sans dire ce qui comptait maintenant. Un compte sans portefeuille recevait huit cartes vides identiques, et un administrateur voyait « Comment va mon portefeuille ? ». L'utilisateur veut, en haut de l'écran, ce qui compte pour la personne, avec le geste à faire, et un écran de l'administrateur qui montre la plateforme d'un coup d'œil.

## D1 — « Ce qui compte maintenant », construit dans le navigateur à partir des API existantes

| Option | Pour | Contre |
|---|---|---|
| **Une fonction pure, `briefingItems`, sur les données déjà lues (retenue)** | aucun nouveau service ; chaque fait garde sa route, ses droits et son rafraîchissement ; test à la main facile | cinq lectures à l'ouverture, déjà faites par les widgets et mises en cache |
| Une route `core-api` qui agrège tout | une seule lecture | `core-api` devrait appeler `ai-service` et `market-engine` pour un écran ; une panne de l'un bloquerait tout |

Ordre : alertes, changements depuis la visite, position qui bouge le plus, feu de risque, prochaine échéance, proposition. Le fait se lit d'abord, en chiffres ; la phrase suit ; le lien mène au geste à faire. Une donnée qui manque retire sa ligne, sans bloquer les autres.

La position qui bouge le plus ne retient que des cours réels (règle d'or 19).

## D2 — « Depuis votre dernière visite »

`POST /portfolios/{id}/visits` note la visite et répond l'écart de valeur et le nombre d'ordres exécutés depuis la précédente. La table `portfolio_visits` garde la dernière visite et la précédente, avec leur valeur.

**Recharger la page n'est pas une visite :** une nouvelle visite n'est comptée qu'après 30 minutes. Sinon, l'écran dirait « rien n'a changé » dès le deuxième rechargement.

Écarté : une valeur historique lue dans la performance. Elle est journalière, alors qu'une visite tombe à n'importe quelle heure.

## D3 — L'administrateur voit la plateforme

Un compte qui a `supervision:read` voit « Comment va la plateforme ? » : services, sources à revoir, clients actifs, ordres du jour, erreurs, chacun menant à son écran. Les chiffres sont du texte, pas des tuiles. Sous 1 % d'erreurs, un service reste vert ; au-delà, il passe en alerte. Son portefeuille, s'il en a un, reste affiché dessous.

## D4 — Tout est expliqué, rien ne charge la page

- La description d'une carte passe dans une bulle à côté de son titre (`QuietCardsContext`, `CardHint`) : le titre pose déjà la question, et « À retenir » reste la seule phrase visible.
- Sources, méthode, légende et crédits sont repliés (`MoreDetails`), jamais retirés : les attributions restent à un clic.
- « Comment lire cet écran » répond en quatre lignes : quoi, comment, quand, d'où.
- Six nouveaux termes au glossaire (V57).

## D5 — Sans portefeuille, une seule invitation

Les widgets qui parlent d'un portefeuille sont masqués hors du mode « Personnaliser ». Une seule carte invite à en ouvrir un. Pendant le chargement, le titre ne change pas : il ne bascule qu'une fois la liste vide confirmée.

## D6 — Une variation garde sa largeur

Le passage de « 0,00 % » à « +0,01 % » changeait la largeur de la cellule et décalait la ligne. `PriceChange` réserve la place du signe et de la flèche. Ce décalage intermittent des parcours réels avait déjà fait échouer des vérifications.

## Boucle de design

- Skills : `frontend-design`, `ui-ux-pro-max`, `taste-skill` (écrans applicatifs).
- `21st` : recherche gratuite, blocs génériques ; aucun composant repris.
- Captures à 1 440, 768 et 390 px, sombre et clair, client et administrateur : `docs/captures/design/tableau-de-bord-verre/`.
- **Mesure, plateforme réelle :** 310 images en ouvrant l'explication puis en défilant, pire image 17 ms, aucune tâche longue, aucun décalage, console propre.
- **Écart assumé :** cette mesure passe par un script Playwright, pas par le serveur `chrome-devtools`. Ce dernier aurait demandé de saisir le mot de passe de démonstration dans un appel d'outil.
- **Critique indépendante non faite :** la limite de 3 sous-agents par session est atteinte. L'écran est relu contre la grille de `docs/02` §11 par son auteur, ce qui ne vaut pas une relecture indépendante. Elle reste à faire dans une prochaine session.

## Conséquences

- Une visite s'écrit à l'ouverture du tableau de bord : une requête de plus, sans effet sur les parcours.
- Les captures « avant » montrent un compte sans portefeuille, le cas le plus dégradé ; les captures « après » montrent un client de démonstration avec des positions, et le gain se juge aussi dans `apres/` et sur le GIF.
