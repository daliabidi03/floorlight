# ADR-065 — Le tableau de bord professionnel et le cadre de toute l'application

- **Statut :** accepté le 12/11/2026, décisions prises en autonomie (demande du 12/11/2026, [`docs/demandes/2026-11-12-identite-tableau-de-bord-clarte.md`](../demandes/2026-11-12-identite-tableau-de-bord-clarte.md), lot 2).
- **Exigences :** **EXT-89** ; **EXT-87** (règle n° 1, étendue à toute l'application) ; UI-02 à UI-05, EXT-68, RSK-02, RSK-04, F-TRD-09.
- **Liens :** suit [ADR-064](ADR-064-identite-unique-et-peu-de-texte.md) (thème sombre fixe de l'application, en-tête commun, audit) ; remplace la grille de widgets comme première vue du tableau de bord ([ADR-030](ADR-030-direction-verre-et-lumiere.md)) ; respecte [ADR-034](ADR-034-valeurs-de-marche.md) (nature de chaque valeur).

## Contexte

La demande décrit un tableau de bord d'après les principes d'une capture de référence. La capture n'était pas jointe : seuls ses principes, écrits dans la demande, ont servi ; son nom, ses textes, ses données, son avatar et ses éléments crypto ne sont repris nulle part. Le même cadre (barre latérale, barre du haut, dock du téléphone) s'applique ensuite à toutes les pages de l'application, et la règle n° 1 (EXT-87) doit y être vérifiée sur chaque route.

## D1 — Le cadre

| Pièce | Choix |
|---|---|
| Barre latérale | logo et devise courte ; recherche en pilule (⌘K) ; groupes titrés (Salle, Mon argent virtuel, Laboratoire, Apprendre…) ; entrées en petites capitales, l'entrée active dans une pilule claire `#DEDAD0` ; liste de suivi compacte en bas, aux vraies cotations ; repliable (256 px, 76 px repliée) |
| Barre du haut | puces en pilule : état du marché, mode des données, alertes ; un seul bouton principal blanc (« Passer un ordre ») ; puis Dali, la cloche et le compte. Sous 1 024 px, le libellé du mode des données passe au lecteur d'écran seul, pour ne rien chevaucher |
| Téléphone | un dock flottant opaque : cinq entrées à images et la recherche |
| Surfaces | fond `#0A0A0B`, cartes `#131315`, bordure d'un pixel, rayons de 18 à 20 px, aucune ombre lourde, un seul accent or ; vert et rouge réservés aux gains et pertes |

Le groupe « Marchés » de la barre devient « Salle » : il contient aussi le tableau de bord et l'écran Trader, et « Les marchés » est déjà le nom d'une entrée.

## D2 — Les images de la barre latérale

Un seul jeu, **Fluent Emoji 3D** de Microsoft (licence MIT, fichier de licence dans `public/media/nav/`), choisi avec la critique indépendante parmi des jeux libres : il est le seul à couvrir toutes les entrées dans un même style. Tons chauds et neutres pour ne pas concurrencer l'or ; images de 48 px affichées à 22 px ; décoratives (le libellé de l'entrée suffit au lecteur d'écran) ; créditées dans Sources. Un test vérifie que chaque entrée a la sienne (`nav-art.test.ts`).

## D3 — Le tableau de bord

- **Onglets soulignés** : Vue d'ensemble (par défaut), Positions, Marchés, Mes widgets ; la grille personnalisable d'avant reste entière dans Mes widgets. Rien n'a disparu.
- **Ligne de contexte** : le portefeuille, ses badges de nature, les onglets.
- **Rangée principale** : la carte « Gain / perte » (résultat depuis l'ouverture, 30 séances en fines barres verticales, or pour un gain, gris pour une perte, places à venir en pointillé ; feu de risque en pilule lumineuse ; liquidités, investi, réalisé, latent) et la valeur du portefeuille en très grand, décimales atténuées, courbe fine sur grille pointillée avec réticule (souris et clavier), périodes 1J, 1S, 1M, 3M, YTD, 1A, 5A, Tout.
- **Bande de sept indicateurs** : VaR, volatilité, Sharpe, Sortino, baisse maximale, bêta, diversification ; libellé et ⓘ, chiffre en grand, effet du dernier ordre et mini-barres quand le serveur garde l'historique (RSK-04). Tout est calculé par le serveur.
- **Derniers ordres** : recherche par symbole, chiffres en police mono alignés à droite, Achat et Vente en pilules verte et rouge (demandé tel quel, bien que §11 de `docs/02` réserve le vert et le rouge aux gains et pertes : le sens d'un ordre est la couleur que les traders attendent), résultat réalisé coloré.

## D4 — Ce que le serveur ajoute

- **Résultat réalisé de chaque vente** : colonne `core.portfolio_transactions.realized_pnl` (migration V83, `NUMERIC(24,8)`), écrite dans la même transaction que la vente (F-TRD-09, ADR-002 D6) ; l'API la rend arrondie à la devise. Les ventes antérieures à V83 gardent un tiret, jamais un chiffre reconstruit.
- **Périodes YTD et 5 ans** du moteur de marché (`YEAR_TO_DATE` depuis le 31 décembre précédent, `FIVE_YEARS` sur 60 mois), documentées en F-PRF-02. Un bouton de période dont le serveur n'a pas la valeur est désactivé, jamais rempli.

## D5 — La règle n° 1 dans l'application

- **Le contenu d'une leçon ou d'une fiche** (texte de cours, quiz, schémas, actualités, explications XAI) est marqué `isContent` / `data-audit-content` : il est exempt des 15 mots par phrase et des 3 mots par libellé, pas du budget du premier écran ni des contrôles de chevauchement, de coupure et de taille.
- **Description d'une carte** de plus de 12 mots : derrière ⓘ, à côté du titre. Une description courte (un intervalle, une source, une date) reste visible. L'intervalle d'une prime ou d'une probabilité actuarielle reste toujours visible, et le modèle et sa date sont dits dans la carte (CLAUDE.md §10).
- **« À retenir » trop long** : la première proposition (fin de phrase, puis « ; », puis « : ») de 3 à 13 mots reste visible ; la phrase entière s'ouvre derrière ⓘ (`splitTakeaway`). Les phrases dont la réponse se trouvait après la coupure ont été réécrites pour la mettre en tête : mon rang avant le meneur d'un concours, le verdict de la ruine avant sa probabilité (déjà dans le titre), le rendement de la meilleure stratégie dans la première proposition.
- **Libellés** : un libellé de plus de 3 mots est raccourci ; quand le détail compte, il passe dans une aide visible sous le champ (`data-label-hint`).
- **Audit sur toutes les routes** : `e2e/text-density-app.spec.ts` audite désormais chaque écran de l'inventaire (`audited-screens.ts`) à 1 440, 768 et 390 px, sans liste d'exceptions ; une route ajoutée y entre d'office. L'audit compare les chevauchements couche par couche (une barre collante qui recouvre le contenu en défilant n'est pas un chevauchement de texte).

## Conséquences

- Le tableau de bord se lit en un coup d'œil, la grille de widgets reste à un onglet.
- La règle n° 1 est vérifiée sur 22 routes publiques et toutes les routes de l'application, à trois largeurs, dans `task check`.
- Une phrase générée trop longue n'est plus jamais tronquée : elle est découpée à une frontière d'idée ou réécrite.
- Coût : chaque nouvelle phrase calculée doit tenir sa réponse dans ses 13 premiers mots ; l'audit le rappelle.
