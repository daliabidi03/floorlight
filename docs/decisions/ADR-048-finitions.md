# ADR-048 — Finitions : tableau de bord au niveau de référence

- **Statut :** accepté le 08/11/2026 (lot 8), validé par l'utilisateur le 08/11/2026 (liste de suivi à 50 instruments).
- **Exigences :** EXT-42 (harmonisation), EXT-43 (relecture à 768 px, critique indépendante), EXT-44 (documentation finale).
- **Documents liés :** [ADR-012](ADR-012-trading-portefeuille-risque.md) D20 (tableau de bord personnalisé), [ADR-036](ADR-036-tableau-de-bord-verre-intelligent.md) (« Ce qui compte maintenant »), `docs/02-design-et-ux.md` §11.

## Contexte

La demande du 07/11/2026 fixe le niveau de référence : les tableaux de bord des grandes plateformes financières internationales, en principe seulement (densité lisible, listes de suivi, carte de chaleur, plus fortes variations, horloge des places, calendrier macro). Le tableau de bord avait déjà la planète des marchés (horloge des places, EXT-11), les plus fortes variations (« Ce qui compte maintenant ») et les indicateurs macroéconomiques ; il lui manquait la liste de suivi, la carte de chaleur et le calendrier.

## D1 — Une liste de suivi par utilisateur, 50 instruments au plus

Chaque utilisateur suit jusqu'à 50 instruments du catalogue (`core.watchlist_items`, V68), ajoutés depuis la fiche d'un instrument (« Suivre ») et retirés depuis la fiche ou le widget. Ajouter ou retirer deux fois ne change rien. La liste est dans l'export des données personnelles et part avec le compte (ADR-044 D1), et avec les comptes de parcours (`task db:clean-test`). Les cours ne sont pas stockés : le widget lit les cotations en direct, comme le reste de l'interface.

**Écarté :** plusieurs listes nommées. Une liste suffit à l'usage de la salle de marché pédagogique, et l'écran reste simple ; la table permettrait d'ajouter un nom de liste plus tard sans perdre les lignes.

**Écarté :** une liste d'exemple créée par `task seed`. Une liste de suivi est un choix personnel : vide, le widget dit comment la remplir.

## D2 — Trois widgets nouveaux, dans les dispositions par défaut

`WATCHLIST`, `MARKET_HEATMAP` et `ECONOMIC_CALENDAR` rejoignent le catalogue des widgets (`market:read`). Trader : la liste de suivi juste après la planète, la carte de chaleur et le calendrier avant « Marchés en direct ». Analyste et formateur : la carte de chaleur après la planète, le calendrier ensuite. L'administrateur garde sa disposition de supervision. Une disposition compte jusqu'à 16 widgets (V68 relève la contrainte de V24). Les dispositions déjà enregistrées ne changent pas : chacun ajoute les nouveaux widgets depuis « Personnaliser ».

## D3 — La carte de chaleur : les 62 instruments vedettes

Les instruments vedettes du catalogue (`is_featured`, ADR-016 : indices, actions, obligations, matières premières, devises), regroupés par classe d'actifs, chacun teinté selon sa variation du jour par paliers (0,25 %, 1 %, 2 %). Le sens est dit aussi par la flèche et le signe (NFR-02, NFR-04) ; une cotation d'une autre catégorie que le mode du moment porte sa marque (règle d'or 19) ; chaque tuile mène à la fiche.

**Écarté :** des tuiles de taille proportionnelle à la capitalisation. La capitalisation n'est connue que pour une partie des actions ; une taille inventée pour le reste serait une valeur non sourcée.

## D4 — Le calendrier : la carte des marchés, réutilisée

Le widget reprend `EconomicCalendarCard` en version compacte (prochaines publications officielles, compte à rebours, lien vers le calendrier complet), sous la question du widget. Rien n'est recopié.

## Conséquences

- Migration core-api V68 ; nouveaux endpoints `GET`, `PUT`, `DELETE /api/v1/me/watchlist` ; client régénéré.
- Les parcours du tableau de bord suivent la nouvelle disposition par défaut du trader.
- À relire par l'utilisateur : la limite de 50 instruments et la liste unique (D1).
