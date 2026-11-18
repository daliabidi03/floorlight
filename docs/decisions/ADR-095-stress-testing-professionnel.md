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
