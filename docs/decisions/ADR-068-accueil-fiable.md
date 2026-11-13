# ADR-068 — Un accueil fiable : bouton toujours là, bandes jamais vides, chiffres qui s'expliquent

- **Statut :** accepté le 13/11/2026, décisions prises en autonomie (demande du 13/11/2026, [`docs/demandes/2026-11-13-accueil-connexion.md`](../demandes/2026-11-13-accueil-connexion.md), partie 1).
- **Exigences :** **EXT-92** ; EXT-20 (fiche de source d'un chiffre), EXT-90 (résumé des marchés et économie), NFR-10 (crédits).
- **Liens :** cache des lectures publiques ([ADR-029](ADR-029-site-public.md) D2) ; chorégraphie de l'accueil ([ADR-063](ADR-063-accueil-scroll-choregraphie.md)) ; bandes du résumé ([ADR-066](ADR-066-accueil-marches-economie-image.md)) ; nature des valeurs ([ADR-034](ADR-034-valeurs-de-marche.md)).

## D1 — « Ouvrir le simulateur » toujours dans la barre

**Cause trouvée.** Deux causes cumulées : le bouton portait l'attribut d'apparition (`data-rev`) alors qu'il naît après l'observateur quand la session arrive en retard ; il n'était donc jamais révélé (opacité 0). Et il était masqué sous 640 px.

**Choix.** Le bouton n'a plus d'animation d'apparition et reste visible à toutes les largeurs, connecté ou non (un visiteur y trouve la connexion, puis le simulateur). Pour qu'il tienne à 320 px : le logotype se replie sur le symbole sous 400 px (le nom reste lu par un lecteur d'écran), les cinq liens passent dans le menu sous 1 280 px, aucun libellé ne passe à la ligne. Test qui reproduit (session résolue après l'accueil) ; parcours à 320, 390, 768, 1 024 et 1 440 px, visiteur et connecté, avant et après défilement.

## D2 — « Résumé des marchés » et « Économie » : des données en moins d'une seconde, jamais vides

**Causes trouvées (trois).**

1. Le cache public gardait une réponse 15 s puis l'oubliait : le visiteur suivant attendait le calcul (classements d'un connecté : 667 ms en médiane, 1 020 ms au pire), et un calcul en échec ne laissait rien.
2. Les bandes ne lisaient leurs données qu'un écran avant d'apparaître, puis affichaient une ligne de texte de quelques pixels : la bande « sautait » en arrivant.
3. Trouvée en vérifiant l'effet au défilement : l'observateur d'apparition ne suivait que les éléments présents à son installation. La carte d'un indice et les six zones de « Économie », affichées après l'arrivée de leurs données, restaient à **opacité 0** avec les animations actives : la bande semblait vide. Les captures précédentes, faites avec « moins d'animations », ne pouvaient pas le montrer.

**Choix.**

- **Instantanés préparés d'avance (market-engine).** Un préparateur (`SnapshotWarmer`) recalcule toutes les 10 s, avant leur expiration, les six réponses de l'accueil (résumé et classements, visiteur et connecté ; indicateurs macroéconomiques ; calendrier). Une réponse expirée depuis moins d'une heure est servie aussitôt et recalculée en arrière-plan (*stale-while-revalidate*) ; un calcul qui échoue ne l'efface jamais. Mesure sur la plateforme, 6 lectures à froid : classements d'un connecté de 667 ms à 12 ms en médiane, résumé d'un connecté de 112 à 23 ms ([`docs/captures/design/lot-5/latence-avant-apres.webp`](../captures/design/lot-5/latence-avant-apres.webp), données brutes à côté).
- **Lecture trois écrans avant** la bande, et des **squelettes à la taille** des cartes et des listes (mêmes hauteurs) : rien ne bouge à l'arrivée.
- **Dernières valeurs connues** (navigateur, `useLastKnown`) : sans réponse fraîche, la bande montre les dernières valeurs reçues, avec la phrase « Dernières valeurs connues, reçues le … ». Le message d'erreur ne paraît que si rien n'a jamais été reçu.
- **Observateur d'apparition** : un `MutationObserver` lui confie chaque élément marqué ajouté plus tard. Test qui reproduit (données en retard) ; le parcours vérifie qu'aucun élément passé au-dessus de l'écran n'est resté caché.

**Options écartées.** Un rendu côté serveur de l'accueil (refonte du déploiement) ; un délai de cache plus long seul (des chiffres plus vieux, et toujours un visiteur qui attend à l'expiration).

## D3 — Plus de bouton « ? » : on clique le chiffre

Le chiffre lui-même est le bouton qui ouvre sa fiche de source (`ExplainedFigure`, qui remplace `FigureQuestion`) : soulignement pointillé discret et curseur main ; soulignement plein au survol et quand la fiche est ouverte ; vrai bouton (Entrée, Espace, Échap, retour du focus, clic à l'extérieur), utilisable au toucher (44 px de haut). Son nom commence par le texte visible (« 956 Actions : d'où vient ce chiffre ? », WCAG 2.5.3). Concernés : « Quatre marchés », « Ce que vous trouvez ici », les chiffres de « Découvrir ». L'icône « ? » de « Horaires non connus » (places de cotation), qui semblait cliquable, est retirée ; le cadre pointillé suffit.

EXT-20 décrivait « un bouton « ? » à côté de chaque chiffre » : EXT-92, plus récent et demandé explicitement, en remplace la forme ; tous les autres critères d'EXT-20 restent vérifiés par les mêmes tests.

**Hors du périmètre, gardé :** les bulles ⓘ de l'application (`InfoBubble`, EXT-87), qui expliquent un terme et non un chiffre ; la demande vise les « ? ».

## D4 — « Qui a construit Floorlight ? »

La phrase demandée, mot pour mot, suivie du lien « À propos », vit à un seul endroit (`shared/lib/authorship.ts`) : FAQ de l'accueil, FAQ de « Découvrir » et section « Qui l'a construit ? » de la page À propos.

## D5 — Le bandeau « En pleine lumière »

Une photo plutôt qu'une vidéo : le pied de page est sur toutes les pages publiques, une vidéo y aurait coûté son poids partout. Candidate retenue : la façade du New York Stock Exchange éclairée la nuit (Georgio, Wikimedia Commons, **CC BY 2.0**), recadrée sur le fronton (les drapeaux, couronnes et chandeliers du bas sont écartés), en noir et blanc pour rester dans le registre de l'accueil. Le contraste est garanti dans le fichier même : le pixel le plus clair vaut 96 sur 255, le texte ivoire garde au moins 5,9:1 (AA pour un petit texte). Chargée à l'approche ; 10 à 33 Ko en AVIF. Crédit, licence liée et retouches dans Sources ; fiche dans [`docs/medias-accueil.md`](../medias-accueil.md).

## Conséquences

- Le premier bouton du site ne disparaît plus ; les bandes de l'accueil ont toujours des chiffres, datés.
- Un fil de plus dans market-engine (préparateur), arrêté avec le service ; désactivable (`SNAPSHOT_WARMER_ENABLED=false`, utilisé par les tests).
- Les chiffres expliqués n'occupent plus de place à côté d'eux ; ils restent signalés par leur soulignement.
