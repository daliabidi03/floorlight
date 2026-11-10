# ADR-056 — Les références de design appliquées en principes

- **Statut :** accepté le 10/11/2026, décisions prises en autonomie (programme de la semaine, lot C).
- **Exigence :** EXT-68 ; renforce UI-01, UI-02, EXT-65.
- **Liens :** [docs/02 §16](../02-design-et-ux.md), [ADR-055](ADR-055-logos-des-instruments.md), [ADR-036](ADR-036-tableau-de-bord-verre-intelligent.md).

## Contexte

La demande donne huit références (barre du haut, rangée de cartes, grilles de quatre cartes, pied de page, connexion, tableau de suivi, tableau de bord d'investissement, version sombre) à appliquer **en principes seulement**, sans rien inventer : chaque chiffre vient de l'API.

## D1 — Mini-courbes : la période « 1 semaine » du serveur, une question par instrument

| Option | Pour | Contre |
|---|---|---|
| **`GET /api/v1/market/overview/series/{symbol}?period=ONE_WEEK`, existant, gardé 5 minutes par le navigateur, retenue** | aucune route de plus ; mêmes points que les autres courbes ; vraie donnée | une question par instrument affiché (quelques-unes : positions, liste de suivi) |
| Nouvelle route groupée | une seule question | une route, un contrat et des tests de plus pour un gain faible aujourd'hui |

Sans courbe (trop peu de points, erreur), la place reste vide : jamais une forme inventée. La variation de la semaine est dite aux lecteurs d'écran.

## D2 — Le tableau des positions tient dans la largeur

Avec la mini-courbe, « Investi » et « Acheter », le tableau débordait de 183 px à 1 440 px. Le prix moyen passe sous la quantité (« à 95,70 USD », lu « prix moyen » par les lecteurs d'écran) et l'investi sous la valeur actuelle : 1 083 px pour 1 084 disponibles. Le tableau garde son défilement horizontal en dernier recours.

## D3 — Variation de la semaine sur le tableau de bord

La période « 1 semaine » de la performance (F-PRF-02), ramenée à la valeur en direct comme celle du jour (sinon l'en-tête se contredit) ; « Depuis l'ouverture » pour un portefeuille de moins d'une semaine.

## D4 — « Dernière mise à jour il y a … »

En réel différé, le dernier relevé réussi d'un fournisseur ; en simulé, le dernier calcul du moteur ; rien si aucune heure n'est connue. L'heure exacte au survol et dans `<time>`.

## D5 — Ce qui n'est pas repris

- **Boutons carrés des fournisseurs à la connexion :** Floorlight n'en a que deux (Google, Microsoft), en pleine largeur : un rang de carrés n'aurait servi qu'à imiter.
- **Carrousel de portefeuilles, carte d'alerte de prix, « Demander à l'IA » :** déjà couverts (sélecteur de portefeuille, alertes du lot A) ou prévus avec Dali (lot I).
- **Conversion rapide :** non reprise dans ce lot. Les cours de change existent (paires du catalogue, taux de la BCT) : elle pourra devenir un widget du tableau de bord, avec la source et l'heure de chaque taux.

## D6 — Capitales du pied de page : une exception écrite

La grille de relecture (docs/02 §11) interdit les étiquettes en capitales espacées, retirées du pied de page à la passe 3. La demande du 10/11/2026 demande explicitement des titres de colonnes en petites capitales grises et une bannière finale en grandes capitales espacées : la demande la plus récente l'emporte, et l'exception est écrite dans docs/02 §16, limitée au pied de page. La critique indépendante l'a relevée : elle est gardée en connaissance de cause.

## D7 — Suites de la critique indépendante du lot C

Corrigé dans le lot : flèche et couleur d'une variation arrondie à 0,00 % ; symbole neutre et flèche dans « Ce qui compte maintenant » ; flux du journal sans vert ni rouge ; « Gain depuis le début » signé et fléché ; trois tailles de logo ; logos dans les positions et les variations du tableau de bord ; devise du dernier cours des positions ; logo seul dans le ticket ; voile sur l'image de la connexion ; filtres de Découvrir sur une ligne ; espace double de « Dernière mise à jour ».

Repris par le lot qui refait l'écran (journal de bord) : ticket Trader à 1 440 × 900 et tableau des ordres (lot F) ; mur des villes, axe du TUNINDEX, rythme vertical de l'accueil et de Découvrir (lot E) ; hauteurs des cartes et étiquettes du graphique face à l'indice du tableau de bord, en-tête du portefeuille à 390 px (lot J, finitions).
