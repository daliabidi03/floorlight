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

## D4 — De vraies banques cotées, chaque chiffre avec sa page (EXT-171)

**Contexte.** Le panel avait deux groupes réels (secteur, banques islamiques, BCT) et six banques fictives. Le sujet veut de vraies banques chaque fois que leurs états financiers le permettent.

**Options.** (a) Garder les banques fictives et ajouter une liste de vraies banques à côté ; (b) relever les états financiers publiés des banques cotées et en faire des banques du panel, stressables ; (c) attendre un fichier structuré (BVMT, APTBEF), introuvable ou inaccessible le 18/11/2026.

**Choix : (b).** Sept banques cotées publient leurs états financiers 2024 au CMF sous un nom de fichier stable : BIAT, BNA, STB, BT, UIB, ATB, UBCI. Chaque chiffre est relevé à la main avec sa page ; une ligne est **lue**, **calculée** (somme de lignes du même tableau) ou **estimée** (non publiée, ratio du secteur, méthode écrite). Le profil de stress suit les définitions du secteur (F-ST-02, F-ST-30). Un contrôle refait le produit net bancaire de chaque banque à partir des lignes relevées : une faute de frappe se voit.

**Licence.** Le site du CMF n'affiche aucune condition d'utilisation. Ce sont des publications légales obligatoires ; nous reprenons des chiffres (des faits) avec leur source et leur page, et les PDF ne sont pas redistribués, comme pour les rapports de la BCT (ADR-020). Point à confirmer avec l'encadrant avant toute diffusion publique.

**Les banques fictives.** Les trois banques conventionnelles fictives sont **retirées** du panel : les banques cotées les remplacent. Elles restent lisibles pour les stress tests déjà enregistrés et pour l'histoire de démonstration (`infra/scripts/seed_story.py`), **qui reste sur la banque fictive C** : elle montre une banque « fragile » face à une hausse des taux, et la seule banque cotée qui passe sous le minimum dans ce scénario est l'ATB, dont la solvabilité de départ est estimée. Mettre en scène une vraie banque comme fragile sur un chiffre estimé serait un jugement que le simulateur s'interdit (ADR-003) ; la banque C porte son badge « Synthétique ». Aucune banque islamique n'est cotée avec des états publiés au CMF : les trois banques islamiques fictives restent, avec leur badge « Synthétique ».

**Conséquences.** Le ratio de solvabilité n'est publié dans les états financiers que par la BNA ; celui de la BIAT, de la STB, de l'UIB et de l'UBCI est relevé dans leur rapport annuel 2024 au CMF, avec sa page. Pour la BT (rapport absent du CMF) et l'ATB (ratio absent de son rapport), les actifs pondérés restent estimés (densité du secteur) et la fiche le dit. Les liquidités d'une banque sont lues au sens étroit (caisse, BCT, banques) : une banque qui détient beaucoup de bons du Trésor, comme la BNA, paraît moins liquide qu'au sens du LCR, et la méthode l'écrit.

## D5 — Les banques de l'EBA, stressables et comparées à l'EBA (EXT-172, EXT-173)

**Contexte.** Les banques internationales n'étaient qu'une liste de résultats publiés. Le sujet veut pouvoir les stresser, et comparer notre résultat à celui du superviseur.

**Options.** (a) Comparer nos banques tunisiennes à la distribution européenne (déjà fait, EXT-136) ; (b) stresser chaque banque de l'EBA avec un de nos scénarios ; (c) stresser chaque banque de l'EBA avec **le scénario de l'EBA**, celui de l'ESRB pour son pays, et comparer la baisse de CET1 à celle publiée.

**Choix : (c), qui contient (b).** Le profil vient de la transparence 2025 (fin 2024, millions d'euros), les fonds propres sont le CET1 *fully loaded* et les actifs pondérés le montant total d'exposition au risque : notre ratio de départ est celui de l'EBA. Le scénario est l'adverse de l'ESRB, transformé en écart au scénario de base, la convention de nos scénarios. Sept banques sur 63 manquent d'une ligne de résultat ou de bilan et ne sont pas stressées.

**Le résultat, dit tel quel (18/11/2026).** Sur 56 banques, notre chaîne retrouve la baisse de l'EBA à un point près pour 11, à deux points près pour 24 ; baisse médiane : 4,4 points pour nous, 2,6 pour l'EBA ; corrélation des rangs : −0,06. Notre chaîne est donc du **bon ordre de grandeur en moyenne, mais ne classe pas les banques comme l'EBA**. Les raisons, écrites banque par banque d'après le choc qui pèse le plus (Shapley) : une sensibilité du crédit estimée sur les banques américaines, pas sur les modèles internes ; des titres réévalués sans les couvertures ; pas de risque opérationnel ni de conduite.

**Une correction faite en chemin.** Le premier relevé comptait comme titres les actifs de transaction (des dérivés compensés au passif), les actifs désignés à la juste valeur (les prêts hypothécaires danois, adossés à des obligations réévaluées de même) et les titres au coût amorti (non réévalués en IFRS 9) : baisse médiane de 9,4 points et un écart de 23,6 points pour Nykredit. Ces lignes sont maintenant écartées, et la commande dit pourquoi.

**Conséquences.** Les banques de l'EBA ne rejoignent pas le panel tunisien (ni la carte de chaleur, ni le classement), pour garder ces écrans lisibles ; elles se choisissent à part dans le lancement d'un test. Une nouvelle dépendance de développement : `defusedxml` (ADR-001), pour lire le classeur de l'ESRB sans risque d'attaque XML.

