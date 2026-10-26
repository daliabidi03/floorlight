# ADR-003 — « Banques non conventionnelles » = banques islamiques (participatives)

- **Statut :** accepté le 26/10/2026 — l'encadrant laisse le choix libre ; **décision de l'équipe : « banque non conventionnelle » = banque islamique**
- **Date :** 26/10/2026
- **Exigences concernées :** OBJ-09, ST-BNK-01, ST-BNK-02, ST-BNK-03, ST-RES-06, XAI-ST-05, XAI-ST-06, EXT-05
- **À relire avant la Phase 8** (stress testing).

---

## 1. Contexte

Le sujet (§3.5.2) demande d'appliquer le stress testing à « deux catégories d'établissements (Banques conventionnelles / Banques non conventionnelles) » et de « prendre en considération les spécificités des modèles bancaires étudiés ». Il ne définit pas « non conventionnelles ». Interrogé, l'encadrant laisse l'équipe libre de son interprétation : cet ADR justifie le choix retenu.

## 2. Interprétations possibles

| Interprétation | Pour | Contre |
|---|---|---|
| **A. Banques islamiques (participatives)** | Sens usuel au Maghreb et au Moyen-Orient. Cadre légal tunisien : la loi n° 2016-48 du 11 juillet 2016 encadre les opérations de finance islamique. Trois banques islamiques en Tunisie : Al Baraka Bank Tunisia, Banque Zitouna, Wifak International Bank. Modèle économique **réellement différent** (pas d'intérêt, partage des profits et des pertes) : la comparaison demandée (ST-BNK-02) a du sens. Référentiel de stress test dédié : IFSB-13. | Données publiques moins abondantes que pour les banques conventionnelles. |
| B. Établissements non bancaires (microfinance, leasing, fintech) | Existent en Tunisie. | Ce ne sont pas des banques ; règles prudentielles très différentes ; le sujet parle de « banques ». |
| C. Banques mutualistes ou coopératives | Gouvernance différente. | Bilan proche d'une banque conventionnelle : un stress test montrerait peu de différences. |
| D. Néobanques | Sujet d'actualité. | Même modèle de bilan qu'une banque conventionnelle ; différence surtout technologique. |

## 3. Décision

**Option A — banques islamiques**, décidée par l'équipe le 26/10/2026 (l'encadrant laissant le choix libre). Le type de banque est une énumération `BankType` (`CONVENTIONAL`, `ISLAMIC`) **extensible** : si l'encadrant demande une autre catégorie (ex. microfinance), on l'ajoute sans refonte du modèle de données.

## 4. Spécificités à modéliser (ST-BNK-03)

| Aspect | Banque conventionnelle | Banque islamique |
|---|---|---|
| Ressources | dépôts à vue et à terme rémunérés par un **taux d'intérêt** | comptes courants non rémunérés (garantis) + **comptes d'investissement participatifs** (PSIA) rémunérés par **partage des profits**, pertes supportées par les titulaires sauf faute de la banque |
| Emplois | crédits à taux fixe ou variable | **Murabaha** (vente avec marge fixée au contrat), **Ijara** (location, la banque possède l'actif), **Musharaka** (partenariat, profits et pertes partagés), **Moudaraba** (la banque apporte le capital), Salam / Istisna |
| Titres | obligations | **sukuk** ; pas de titres de sociétés non conformes |
| Revenus | marge nette d'intérêt | marge de financement + part du moudarib (gestionnaire) dans les profits des PSIA |
| Choc de taux | direct : refixation des taux (gap) et baisse de valeur des obligations (duration) | indirect : la marge des Murabaha en cours ne bouge pas ; si les taux du marché montent, les titulaires de PSIA attendent plus → **risque commercial déplacé** (la banque cède une partie de sa part pour rester compétitive) ou retraits (risque de liquidité) |
| Absorption des pertes | fonds propres seuls | fonds propres **+ titulaires de PSIA** (après les réserves) |
| Réserves de lissage | aucune | **PER** (réserve de lissage des profits) et **IRR** (réserve pour risque d'investissement) |
| Couverture | dérivés de taux et de change | instruments conformes limités |
| Concentration | diversifiée | souvent plus forte (immobilier, commerce) |
| Solvabilité | fonds propres / actifs pondérés (Bâle, BCT) | idem selon la BCT, ou formule IFSB-23 avec le paramètre **α** (voir M4) |

### Mécanismes à implémenter (formules détaillées dans `docs/formules.md` en Phase 8)

- **M1 — Transmission d'un choc de taux.** Conventionnelle : variation du revenu net d'intérêt = gap de refixation × variation de taux ; perte sur obligations ≈ − duration modifiée × variation de taux × valeur. Islamique : actifs Murabaha non refixés ; risque commercial déplacé = part du profit cédée aux titulaires de PSIA pour suivre le taux du marché ; retraits si l'écart persiste.
- **M2 — Pertes de crédit par catégorie.** PD × LGD × EAD par catégorie d'exposition ; Musharaka et Moudaraba traitées comme un risque de type actions (perte en capital) ; Ijara avec risque de valeur résiduelle de l'actif loué.
- **M3 — Partage des pertes.** La part des pertes sur actifs financés par les PSIA est absorbée d'abord par l'IRR, puis par les titulaires ; seule la part α (risque commercial déplacé) reste à la charge de la banque.
- **M4 — Ratio de solvabilité.** Conventionnel : fonds propres ÷ actifs pondérés. Islamique, variante IFSB (formule « à discrétion du superviseur ») : fonds propres ÷ [actifs pondérés totaux − actifs pondérés financés par les PSIA restreints − (1 − α) × actifs pondérés financés par les PSIA non restreints − α × actifs pondérés financés par la PER et l'IRR]. **Formule à recopier exactement depuis le texte IFSB-23 avant l'implémentation.**
- **M5 — Sukuk et obligations.** Valorisation par la même courbe des taux (Nelson-Siegel, EXT-06) avec un écart de crédit.
- **M6 — Concentration sectorielle.** Indice HHI par secteur ; choc sectoriel (ex. immobilier) appliqué aux expositions concernées.
- **M7 — Liquidité.** Ratio de liquidité avec actifs liquides restreints aux instruments conformes ; scénario de retraits des PSIA.

Les indicateurs gardent le même code dans les deux cas, avec un libellé adapté : `NPL_RATIO` s'affiche « créances douteuses » (conventionnelle) ou « financements non performants » (islamique) ; `NET_MARGIN` s'affiche « marge nette d'intérêt » ou « marge nette de financement ».

## 5. Données

- **Réelles :** états financiers annuels publiés par les banques (sites des banques, Bourse de Tunis pour les banques cotées), rapports de supervision bancaire de la BCT, séries macroéconomiques (BCT, INS, Banque mondiale, FMI). Chaque jeu a son `README.md` (source, licence, date).
- **Limite :** 3 banques islamiques × une dizaine d'années ≈ 30 observations : trop peu pour entraîner et comparer des modèles ML (ST-MDL-07).
- **Proposition :** compléter par un **panel synthétique calibré** sur les ratios réels (étiqueté « Synthétique » partout dans l'interface) et, si l'encadrant l'accepte, un panel international public.
- **Affichage :** banques **anonymisées par défaut** (« Banque islamique A ») pour qu'un résultat pédagogique ne soit pas lu comme un jugement sur une banque réelle.

## 6. Références

- IFSB-13, *Guiding Principles on Stress Testing for Institutions offering Islamic Financial Services*, adopté le 29/03/2012 — [annonce IFSB](https://www.ifsb.org/?p=10921)
- IFSB-23, *Revised Capital Adequacy Standard for IIFS [Banking Segment]*, décembre 2021, remplace IFSB-15 (2013) — [PDF IFSB](https://www.ifsb.org/wp-content/uploads/2023/10/IFSB-23_En.pdf)
- IFSB GN-4, *Guidance Note on the Determination of Alpha in the Capital Adequacy Ratio*, mars 2011 — [PDF IFSB](https://www.ifsb.org/wp-content/uploads/2023/10/eng-GN-4_IFSB-CAS-Alpha-in-Capital-Adequacy-Ratio-Mar_2011.pdf)
- IFSB-12, *Guiding Principles on Liquidity Risk Management for IIFS*, 2012
- AAOIFI, *Shari'ah Standards* (Murabaha, Ijara, Musharaka, Moudaraba, Sukuk)
- Loi n° 2016-48 du 11 juillet 2016 relative aux banques et aux établissements financiers — [texte, site du CMF](https://www.cmf.tn/sites/default/files/pdfs/reglementation/textes-reference/loi2016_48_fr.pdf)
- BCT, circulaire n° 2018-06 (normes d'adéquation des fonds propres, art. 50 à 52) — **seuils exacts à vérifier dans le texte**
- BCBS, *Stress testing principles*, octobre 2018 — [bis.org](https://www.bis.org/bcbs/publ/d450.htm)
- Paysage tunisien : [African Manager, « Trois banques islamiques, trois échelles »](https://africanmanager.com/?p=574569)

## 7. Choix par défaut pour la Phase 8

L'encadrant laissant l'équipe libre, les questions de détail reçoivent un choix par défaut. Il sera confirmé (ou ajusté, avec mise à jour de cet ADR) au début de la Phase 8.

| # | Question | Choix par défaut | Raison |
|---|---|---|---|
| 1 | Autre catégorie que « islamique » ? | non ; `BankType` reste extensible | périmètre du sujet |
| 2 | Périmètre géographique | banques tunisiennes réelles + panel synthétique calibré | données locales, volume suffisant pour le ML |
| 3 | Vrais noms des banques ? | anonymisés par défaut (« Banque islamique A ») | un résultat pédagogique ne doit pas passer pour un jugement sur une banque réelle |
| 4 | Règle de solvabilité islamique | les deux en comparaison : règle BCT commune et formule IFSB-23 avec α | montre l'effet du partage des pertes |
| 5 | Seuils des zones | seuils de la circulaire BCT n° 2018-06 (vérifiés dans le texte), paramétrables par l'administrateur | ST-MDL-04 |
| 6 | Horizon | annuel sur 3 ans | données publiées annuellement |
| 7 | Données synthétiques | oui, calibrées et étiquetées « Synthétique » | règle d'or 6 |
| 8 | Risque de non-conformité charaïque | documenté et affiché comme facteur qualitatif, non modélisé numériquement | absence de données publiques fiables |
| 9 | Seuils AAOIFI pour EXT-05 | ratios usuels du standard AAOIFI n° 21 (endettement, liquidités, revenus non conformes), vérifiés dans le texte et paramétrables | EXT-05 |

## 8. Conséquences

- Le modèle de données (`risklab.banks`, `bank_exposures`, `bank_financials.investment_accounts`) prévoit déjà ces catégories.
- Les mécanismes M1 à M7 deviennent des fiches de `docs/formules.md` avec un test calculé à la main chacun.
- `docs/01` (ST-BNK-01) et `CLAUDE.md` §1 ont été alignés sur cette décision.
