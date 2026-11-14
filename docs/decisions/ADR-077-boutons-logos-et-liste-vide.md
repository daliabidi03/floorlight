# ADR-077 — Boutons de connexion en logos seuls ; « Ma liste » vide sans phrase

- **Statut :** accepté le 14/11/2026, décisions prises en autonomie (demande du 14/11/2026, [`docs/demandes/2026-11-14-cles-dali-analyse.md`](../demandes/2026-11-14-cles-dali-analyse.md), partie 3).
- **Exigences :** EXT-50, EXT-95 ; EXT-89 (barre latérale) ; NFR-02 (accessibilité).
- **Remplace :** [ADR-071](ADR-071-pages-publiques-et-barre.md) D7 (« un logo et « Continuer avec … », un par ligne ») et la marque d'un seul trait d'[ADR-070](ADR-070-connexion-page-fixe-et-fournisseurs.md) D2.

## D1 — Quatre logos officiels, en couleur, côte à côte

| Fournisseur | Logo | Source |
|---|---|---|
| Google | l'image du bouton « G seul » (fond blanc, filet `#747775`, « G » en dégradé), **telle quelle**, 40 px, en 1×, 2× et 3× | kit de marque Google (`signin-assets.zip`, [guide](https://developers.google.com/identity/branding-guidelines)) : « Use the Google "G" by itself for action button if needed » ; couleurs et taille du « G » à ne pas changer, fond blanc, dans un bouton |
| Microsoft | quatre carrés `#f25022`, `#7fba00`, `#00a4ef`, `#ffb900` | logo officiel du [guide « Sign in with Microsoft »](https://learn.microsoft.com/en-us/entra/identity-platform/howto-add-branding-in-apps) (« don't alter the Microsoft logo ») |
| Facebook | « f » dans un cercle, `#0866FF` | tracé Simple Icons 13.21.0 (CC0) ; couleur de la [charte de Meta](https://about.meta.com/brand/resources/facebook/logo) |
| X | logo `#000000` | tracé Simple Icons 13.21.0 (CC0) ; couleur de la [charte de X](https://about.x.com/en/who-we-are/brand-toolkit) |

Les trois autres logos sont posés dans la même tuile que celle de Google (40 px, fond blanc, même filet, coins de 4 px) : quatre boutons identiques. Chaque bouton fait **44 px** (zone de clic), porte le nom « Continuer avec Google… » pour les lecteurs d'écran, et le montre en **infobulle au survol et au focus clavier** (Radix Tooltip). Aucun texte écrit. Un fournisseur sans clés garde son bouton, qui dit « Ce fournisseur n'est pas encore activé » (ADR-070 D2).

## D2 — « Ma liste » vide : le bloc disparaît

La phrase « Suivez un instrument depuis sa fiche » est retirée. Vide, ou pendant sa lecture, le bloc entier disparaît, titre compris.

| Option | Pour | Contre |
|---|---|---|
| **Bloc masqué, retenu** | aucune ligne inutile dans la barre ; rien ne bouge (la navigation est au-dessus, « Replier » reste en bas) | on ne découvre la liste qu'en suivant un premier instrument (bouton sur sa fiche) |
| Petite action vers Marchés | invite à suivre | répète l'entrée « Marchés » de la même barre, quelques lignes plus haut |

Le widget « Ma liste » du tableau de bord, qu'on ajoute soi-même, garde son état vide (« Aucun instrument suivi », « Parcourir les marchés ») : il est demandé, pas imposé.

## Conséquences

- Trois fichiers d'image Google dans `public/media/auth/providers/` ; crédits dans Sources.
- Tests : `SocialLogin.test.tsx` (un logo, aucun texte, 44 px, nom accessible, infobulle au clavier), `SidebarWatchlist.test.tsx` (vide : ni titre ni phrase).
