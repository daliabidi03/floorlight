# ADR-097 — Stress testing : seulement de vraies banques, et des crises réelles prises dans des sources officielles

- **Statut :** accepté le 20/11/2026, décisions prises en autonomie (demande [`docs/demandes/2026-11-20-terminal-institutionnel.md`](../demandes/2026-11-20-terminal-institutionnel.md), partie A).
- **Exigences :** EXT-181 à EXT-190.
- **Prolonge :** ADR-095 (D4 : banques cotées ; D2 : crises rejouées ; D6 : la BTE montrée sans être stressée).

## D1 — Plus aucune banque fictive au lancement (EXT-181)

**Contexte.** Après ADR-095 D4, le lancement proposait encore trois banques islamiques fictives (« Banque islamique A, B, C »). La demande veut de vraies banques seulement, sans perdre les tests déjà enregistrés.

**Options.** (a) Supprimer les profils fictifs du code ; (b) les retirer du lancement, les garder lisibles ; (c) les renommer.

**Choix : (b).** Les six banques fictives passent dans `retired` : `GET /banks` ne les propose plus, et `POST /stress-tests` les refuse (`422 BANK_RETIRED`). `GET /banks/{code}` et les tests enregistrés les relisent. Une seule exception, la banque fictive C (`CONVENTIONAL-C`) de l'histoire de démonstration (`infra/scripts/seed_story.py`) : elle se lance encore par l'API, mais n'est pas dans le panneau. Ainsi, aucune vraie banque n'est montrée « fragile » sur un chiffre estimé.

**L'étiquette est calculée à la lecture**, pas enregistrée : `profile_note(code, origin)` donne « Banque fictive — démonstration » pour C et « Profil pédagogique (ancien) » pour les cinq autres. Les tests déjà enregistrés la reçoivent sans migration de données. L'écran l'ajoute au nom dans tous les blocs (verdict, trajectoires, pairs, tornade, exports), le rapport PDF aussi. Aucune donnée n'est supprimée.

**Les deux groupes de la BCT restent proposés.** « Banques conventionnelles tunisiennes (19) » et « Banques islamiques tunisiennes (3) » ne sont pas des banques fictives : ce sont des chiffres publiés par la BCT pour un groupe nommé. Ils portent la source « BCT ».

## D2 — La sélection par défaut selon le rôle (EXT-182)

**Choix.** L'analyste part des deux profils du sujet, chacun représenté par une vraie banque cotée : la **BIAT** (conventionnelle, la plus grande, solvabilité publiée de 15,38 %) et **Wifak Bank** (islamique, la seule cotée, 11,77 %). L'administrateur part des deux groupes de la BCT : c'est la vue du superviseur sur le secteur. Si ces codes manquent, la première banque conventionnelle et la première islamique de la liste, jamais une banque fictive. Les dernières banques lancées passent en tête de la liste (navigateur seulement, lecture et écriture protégées par `try/catch`).

**Les banques de l'EBA sont lues au premier geste** dans le panneau (frappe, filtre, focus), pas avec la page : la page reste sous 15 requêtes (ADR-094).

**La taille** se lit face aux banques de la même devise (un tiers chacune : grande, moyenne, petite) : comparer des dinars à des euros demanderait un taux de change que la page n'a pas.

## D3 — Les banques ajoutées, et celles qui ne sont pas stressées (EXT-184, EXT-185)

| Banque | Source | Stressée | Pourquoi |
|---|---|---|---|
| 7 banques de la Banque d'Angleterre (Barclays, HSBC, Lloyds, Nationwide, NatWest, Santander UK, Standard Chartered) | *Financial Stability Report* de décembre 2025, annexe 2, tableau A2.1, p. 146 | non | la Banque d'Angleterre publie le CET1 de départ, le minimum et le levier, pas de bilan détaillé dans un format commun : ce sont des résultats officiels, comme ceux de la Réserve fédérale |
| Banque Zitouna | états financiers 2024 au CMF et à la BVMT, rapport annuel 2024 | oui | hors cote, mais ses états financiers ont la même forme que ceux des banques cotées : 27 lignes relevées page par page |
| Dubai Islamic Bank | états financiers consolidés audités 2024, Dubai Financial Market | non | bilan en dirhams, plan de comptes IFRS différent de celui que la chaîne demande : repère pour le profil non conventionnel |
| Al Rajhi Bank | — | écartée | son site refuse le téléchargement automatique (page de protection), 20/11/2026 |

Licence : les publications de la Banque d'Angleterre et les états financiers des banques restent la propriété de leurs auteurs. Nous citons des chiffres avec leur page, sans redistribuer les documents ; c'est noté **« à confirmer »** dans `services/risk-lab/app/data/README.md`.

## D4 — Les crises ajoutées et celles écartées (EXT-187, EXT-189)

**Règle.** Une crise n'est rejouée que si chaque choc vient d'une série officielle **et reste dans les bornes des curseurs**. Rogner un choc pour le faire entrer serait inventer une crise plus douce que la vraie ; la Corée de 1997 avait déjà été écartée ainsi (ADR-095 D2).

| Crise | Pays et séries | Décision |
|---|---|---|
| Taper tantrum 2013 | Indonésie, Banque mondiale | ajoutée |
| Franc suisse 2015 | Suisse, Banque mondiale | ajoutée ; le choc de change rejoué est celui du franc face au dollar, en moyenne annuelle |
| Brexit 2016 | Royaume-Uni, Banque mondiale et taux à 10 ans de la Banque d'Angleterre (OGL v3.0) | ajoutée |
| Russie et LTCM 1998 | Russie, Banque mondiale | écartée : change +386 %, inflation +71 points, marchés −84 % |
| Crise obligataire 1994 | États-Unis | écartée : actions américaines +59 % en cumulé sur 1994-1996 ; en données annuelles, la crise ne se voit que dans le taux long |
| Crise des gilts 2022 | Royaume-Uni | écartée : la croissance de 2022 se mesure face à 2019-2021, qui contient le recul de 10 % de 2020 (+5,2 points, hors bornes et sans sens) ; une crise de quelques semaines ne se voit pas dans des séries annuelles |
| Krach de 1987 | — | déjà écarté (ADR-095 D2) |
| Dégradations de la note souveraine tunisienne | — | écartées : une note n'est pas une série de chocs, et leurs années se confondent avec la COVID-19 et l'inflation de 2022 |
| Les autres crises de la liste | — | déjà présentes : 1997, 2001, 2008, 2010-2012, 2011, choc du tourisme 2015, pétrole 2014-2016, COVID-19, 2022, 2023 |

**Les séries déjà téléchargées ne changent pas.** La Russie et le Royaume-Uni sont demandés à part (`*-rus-gbr.json`) : les crises existantes gardent exactement leurs chocs, et leurs tests calculés à la main restent vrais.

**Chaque fait d'une fiche a été lu dans sa référence avant d'être écrit** (Réserve fédérale, Banque nationale suisse, Banque d'Angleterre). Deux faits trouvés dans la presse mais absents de la référence officielle (« in the next few meetings » de Ben Bernanke, la date du référendum dans le rapport d'août 2016) ne sont pas repris.

## D5 — « Fragiles » et « À surveiller » (EXT-181)

« Dans le rouge, 3 sur 4 » comptait aussi une banque qui résiste avec un indicateur secondaire en zone rouge. Les deux chiffres suivent maintenant exactement le verdict : « Fragiles » compte les verdicts « Fragile » ; « À surveiller », les banques qui résistent avec un autre indicateur en zone rouge. Une banque n'est jamais comptée deux fois. Sans guide des seuils (service indisponible), les deux chiffres affichent « — » plutôt qu'une valeur devinée.

## Conséquences

- Des tests existants changent parce que le comportement demandé change (profils fictifs refusés, banques et crises ajoutées) : chacun est listé dans `docs/rapport/rapport-ext181-210.md`, avec sa raison ; aucun n'est affaibli.
- La fiche d'une banque de l'EBA montre la baisse de CET1 publiée, la nôtre, l'écart et sa raison.
- Une crise se rejoue depuis sa fiche : « Rejouer sur une banque » ouvre le lancement avec cette crise.
