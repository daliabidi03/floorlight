# ADR-095 — Un stress testing de niveau professionnel : réel, expliqué, approfondi

- **Statut :** accepté le 18/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-18-stress-testing-pro.md`](../demandes/2026-11-18-stress-testing-pro.md)), complété au fil des tranches.
- **Exigences :** EXT-161 à EXT-180.
- **Prolonge :** ADR-037 (la chaîne de calcul), ADR-089 (sévérités, superviseurs, transparence). **Remplace** ADR-037 D1 sur un point : des banques réelles sont nommées (D4).

## Les données vérifiées avant de coder (18/11/2026)

| Source | Réutilisation | Ce qui en est pris |
|---|---|---|
| Banque mondiale, *World Development Indicators* (API v2) | CC BY 4.0, source citée | croissance, chômage (estimations modélisées de l'OIT), inflation, change, indices boursiers S&P Global, taux débiteur, recettes du tourisme ; 12 pays, 1990 à 2025 |
| Réserve fédérale de Saint-Louis (FRED), série `DCOILBRENTEU` | prix publié par l'EIA, domaine public | moyenne annuelle du Brent, calculée ici |
| États financiers 2024 des banques cotées, publiés au Conseil du marché financier (CMF) | publication légale obligatoire de chaque émetteur ; chiffres cités exactement, avec la page | bilan, résultat, créances classées et leurs provisions |
| EBA, exercice de transparence 2025 (déjà téléchargé, ADR-089) | « Reproduction of all EBA material on this site is authorised, provided the source is acknowledged » | bilan, résultat, CET1, actifs pondérés, encours par étape (l'étape 3 : non performants) de chaque banque |
| Rapports de référence des crises (FMI, BRI, Réserve fédérale, FDIC, BCE, FINMA, Banque mondiale, BCT) | cités par leur titre et leur lien, jamais reproduits | les faits et chiffres d'une fiche, chacun avec sa référence |

**L'API de la Banque mondiale répond lentement** (une à quatre minutes par requête, le 18/11/2026). La commande qui la lit (`build_crisis_macro`) garde les réponses brutes et réessaie ; les modèles lisent un extrait versionné, sans réseau.

## D1 — Le principe d'abord (EXT-161, EXT-162)

Un schéma en tête de page : Banque + Scénario → Moteur → Résultat. La case du scénario donne ses trois origines, une phrase chacune. Le formulaire range chaque scénario sous la sienne :

| Origine | Sortes rangées dessous |
|---|---|
| Crise rejouée | `HISTORICAL` |
| Scénario publié | `PREDEFINED` (hypothèses écrites par la plateforme) et `SHARED` (publiés par l'administration) |
| Scénario personnalisé | `CUSTOM`, `MONTE_CARLO`, `REVERSE` |

« Scénarios types » et « Publiés pour tous » ne font plus qu'une origine : dans les deux cas, quelqu'un a écrit une hypothèse ; la case dit qui.

## D2 — Les crises : seulement celles que les chiffres publics montrent (EXT-163)

- **Un pays par crise**, celui où elle a frappé le plus nettement, et la même méthode qu'ADR-037 D6 : la croissance par rapport à la moyenne des trois années d'avant ; chômage, taux et inflation par rapport à l'année d'avant ; marchés, change et pétrole en variation cumulée.
- **1987 est écarté.** Le krach du 19 octobre s'est effacé dans l'année : les chiffres annuels publics de 1987 ne montrent ni récession ni baisse annuelle des marchés, et la plupart des séries de la Banque mondiale commencent en 1990 ou plus tard. Le rejouer sur ces chiffres donnerait une crise sans choc.
- **2023 (SVB, Credit Suisse)** n'a pas de choc macroéconomique annuel : c'est une crise de liquidité. Ses chocs sont les retraits de dépôts publiés par les autorités (Réserve fédérale, FINMA), appliqués comme un choc de retraits ; elle est dite telle quelle.

*(Liste, pays et chocs : complétés à la tranche des crises.)*

## D3 — Des variables liées par des relations estimées, pas supposées (EXT-165 à EXT-167)

**Contexte.** Un scénario hypothétique où le tourisme chute sans que la croissance bouge est incohérent ; un auteur qui doit tout régler à la main fait des scénarios incohérents.

**Options.** (a) Des élasticités fixées par l'équipe ; (b) un VAR complet sur toutes les variables ; (c) quelques relations simples, chacune estimée par moindres carrés sur les séries annuelles publiées, et retenue seulement si les données la soutiennent.

**Choix : (c).** Un VAR sur une trentaine d'années annuelles et huit variables n'a pas assez de données : ses coefficients seraient du bruit. Des élasticités choisies seraient des valeurs inventées (règle 19). Sept relations sont estimées (`app/ml/variable_links.py`, F-ST-28) ; une relation n'est **retenue** que si |t| ≥ 2 (5 %) **et** si son signe est celui que la théorie attend : un choc plus dur ne doit jamais rendre une banque plus solide.

| Relation | Pays, années | Coefficient | t | Retenue |
|---|---|---|---|---|
| Variation du tourisme → croissance | Tunisie, 1996-2020 | +0,116 | 5,41 | oui |
| Variation du change, un an après → croissance | Tunisie, 1996-2020 | −0,123 | −2,00 | non (juste sous le seuil) |
| Croissance → variation du chômage (Okun) | Tunisie, 1992-2025 | −0,163 | −2,58 | oui |
| Inflation → taux directeur | États-Unis, 2000-2024 | +0,474 | 2,05 | oui |
| Variation du change → inflation | Tunisie, 1991-2025 | +0,006 | 0,12 | non |
| Variation du pétrole → inflation | Tunisie, 1991-2025 | +0,013 | 1,63 | non |
| Variation du pétrole → croissance | Tunisie, 1991-2025 | +0,035 | 2,04 | non (signe contraire à un choc de coût) |

Sources : Banque mondiale, World Development Indicators (CC BY 4.0) ; EIA, Brent annuel (domaine public) ; Réserve fédérale, H.15 (domaine public). Aucun taux directeur tunisien n'est publié dans ces sources : la relation du taux est estimée sur les États-Unis et dite telle.

**Verrou et déduction.** Une variable que l'auteur fixe est **verrouillée** et garde sa valeur ; les autres, si une de leurs causes bouge, sont **déduites** dans l'ordre croissance → chômage → taux. Les scénarios hypothétiques publiés (dinar, pétrole, liquidité, crédit tourisme, crédit immobilier) verrouillent leurs propres chocs et listent les variables déduites. Les chocs du dinar et du pétrole sont calibrés sur des épisodes observés : dinar −23 % et inflation +3,7 points de 2016 à 2018 (Banque mondiale) ; Brent +42 % et inflation +2,6 points de 2021 à 2022 (EIA, Banque mondiale).

**Conséquences.** Les relations non retenues sont montrées avec leur raison au lieu d'être cachées. Les coefficients sont recalculés à chaque démarrage depuis les fichiers de données versionnés ; un test fige les valeurs du 18/11/2026 pour qu'un changement de données se voie.

