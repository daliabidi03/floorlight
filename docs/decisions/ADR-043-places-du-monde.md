# ADR-043 — Toutes les places boursières du monde

- **Statut :** accepté le 07/11/2026 (lot 3) ; complété le 08/11/2026 (lot 9, D6).
- **Exigences :** EXT-24, EXT-25, EXT-26.
- **Documents liés :** [ADR-010](ADR-010-sources-temps-reel.md), [ADR-016](ADR-016-catalogue-de-500-instruments.md).

## D1 — D'où vient la liste

`data/seeds/places/construire_places.py` lit la liste ISO 10383 et la page des membres de la WFE, et s'arrête si un code MIC n'existe pas ou si un membre a disparu. `table_des_places.py` relie les deux : c'est la seule partie choisie par Floorlight (fuseau, calendrier, indice principal). Le fichier produit, `places_du_monde.json`, est relu par la migration 0046 : aucune place n'est écrite à la main dans la base.

**Résultat du 07/11/2026 : 115 places.** Les membres de la WFE sans lieu de marché (dépositaires, chambres de compensation) ne sont pas repris.

## D2 — Une place sans horaires reste listée

La bibliothèque `exchange_calendars` couvre 62 places sur 115. Pour les 53 autres, l'écran affiche « Horaires non connus », et ne dit jamais « fermée » par défaut. Quatre calendriers de la bibliothèque ne passent pas sur la version de pandas utilisée (Athènes, Belgrade, Chypre, Tel-Aviv) : leurs places sont dans ce cas.

**Écarté :** recopier des horaires à la main depuis 53 sites, sans jours fériés ni mise à jour.

## D3 — Un indice sans horaires de place n'a pas d'instrument

Un indice n'entre au catalogue que si Yahoo Finance le cote et si sa place a des horaires : sans eux, Floorlight ne saurait pas dire si le cours est du jour. **23 nouveaux indices** sont importés. Les autres indices principaux sont nommés sur la fiche de leur place, avec la raison.

**Écart à la demande :** « ce qui n'a pas de source gratuite est simulé et étiqueté ». Aucun indice sans source n'est simulé : il n'existe pas de niveau de départ vérifié, et en inventer un contredirait la règle d'or 19. Le fait est dit sur la fiche.

## D4 — Les composants

Une liste de composants existe pour neuf indices (ADR-016 D1). Aucune autre n'est importée : les fournisseurs vendent ces listes. La fiche de la place le dit. Le Nikkei 225 renvoie au TOPIX Core30, seule liste libre.

## D5 — Coordonnées et prix

Coordonnées : Natural Earth, comme la planète (2 villes sans correspondance restent hors de la carte). Prix : mêmes règles qu'ADR-010, délai non publié pour les nouveaux indices.

## D6 — Comment on arrive au compte des places, et ce qui est écarté (lot 9, 08/11/2026)

Le registre part de deux listes publiques, relues à chaque construction ; seule la table `table_des_places.py` est choisie par Floorlight.

**1. Les membres et affiliés de la WFE.** Sa page en compte 88 : 74 membres et 14 affiliés. Chacun est relié à son code MIC opérant de la liste ISO 10383. Un même membre peut tenir plusieurs places : nuam exchange en tient trois (Santiago, Lima, Bogota), Vietnam Exchange deux (Ho Chi Minh-Ville, Hanoï). Cela donne **86 places** au 07/11/2026.

**2. Les grandes places hors de la WFE.** 29 places européennes, asiatiques et africaines sont des bourses nationales sans être membres de la fédération : Euronext (Paris, Amsterdam, Bruxelles, Lisbonne, Dublin, Oslo, Milan), Londres, Madrid, le groupe Nasdaq nordique et balte, Athènes, Vienne, Prague, Budapest, Ljubljana, Zagreb, Belgrade, Bratislava, la BSE de Bombay, Moscou, l'Ouganda, la Zambie et le Zimbabwe. Total du lot 3 : **115 places**.

**3. Ajout du lot 9 : une bourse de valeurs par pays qui n'en avait aucune.** La liste ISO 10383 est la source officielle et gratuite : chaque bourse de valeurs active (code MIC opérant) d'un pays absent du registre y entre. Quand un pays en a plusieurs, la bourse principale est retenue :
- Bosnie-Herzégovine : Sarajevo (XSSE), plutôt que Banja Luka ;
- Équateur : Quito (XQUI), la capitale, plutôt que Guayaquil ;
- Iran : la bourse de Téhéran (XTEH), plutôt que Fara Bourse ;
- Ukraine : PFTS, seul marché réglementé ;
- Uruguay : la Bourse de Montevideo (XMNT), plutôt que BEVSA, marché électronique des obligations ;
- Albanie : la bourse d'Albanie (XALS), seul marché réglementé.

**48 pays** sont ajoutés, avec MIAX, affilié de la WFE qui tient des marchés (MIC opérant MIHI). Total : **164 places**. Aucune place nouvelle n'a d'horaires : la bibliothèque `exchange_calendars` ne couvre que Bucarest, et son calendrier ne passe pas sur la version de pandas utilisée, comme ceux d'Athènes et de Belgrade ; elles affichent « Horaires non connus » (D2). Aucun indice n'est ajouté pour elles, faute de cotation vérifiée (D3).

**Écartés, avec la raison :**
- **Pas un lieu de marché :** trois membres de la WFE, la China Securities Depository and Clearing Corporation et DTCC (dépositaires), et l'OCC (chambre de compensation).
- **Aucun code MIC à l'ISO 10383 :** FMDQ Group (Nigeria). Une place sans code MIC n'a pas d'identifiant officiel.
- **Pas une bourse de valeurs :** les autres codes MIC d'un pays déjà présent, qui sont des segments, des plateformes multilatérales, des marchés de gré à gré ou des courtiers. Le registre tient une place par bourse, pas une ligne par segment.

**Coordonnées.** Huit villes nouvelles s'écrivent autrement dans l'ISO 10383 et dans Natural Earth (« Nasau », « Lao », « Ulaan baatar »…) : des alias les relient, et Chittagong reçoit aussi les siennes (Chattogram). Saint-Pierre-Port et Princeton (MIAX) n'ont pas de ville dans Natural Earth : elles restent hors de la carte, sous leur vrai nom.
