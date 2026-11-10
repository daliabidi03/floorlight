# Audit de la provenance des prix

> Pour : le responsable du projet et le jury. Exigences : EXT-56 à EXT-60. Décisions : [ADR-053](decisions/ADR-053-prix-reels.md), [ADR-034](decisions/ADR-034-valeurs-de-marche.md), [ADR-010](decisions/ADR-010-sources-temps-reel.md), [ADR-014](decisions/ADR-014-donnees-officielles.md).
>
> Mesuré sur la plateforme locale, mode Réel différé. Refaire le relevé : `task audit:prices` (la plateforme doit tourner).

## En bref

| Moment | Instruments | Valeurs réelles | Simulés | dont simulés **avec** une source |
|---|---:|---:|---:|---:|
| 10/11/2026 12:03 UTC, avant la correction | 1 105 | 802 (72,6 %) | 303 | 229 |
| 10/11/2026 13:44 UTC, avant la correction, 2 h après un redémarrage | 1 105 | 1 016 (91,9 %) | 89 | 15 |
| 10/11/2026 après la correction (relevé ci-dessous) | 1 105 | 1 031 (93,3 %) | 74 | **0** |

Une valeur réelle est **officielle** (publiée par l'institution : la BCT), **différée** (cotation de Yahoo Finance, avec son heure) ou **calculée** (prix d'une obligation sur une courbe de taux officielle). Les 74 simulés restants n'ont aucune source gratuite et autorisée ; chacun le dit dans sa bulle ⓘ.

**Avant la correction, à 13:44 UTC, par classe** (instantané de la plateforme) :

| Classe | Instruments | Réelles | Simulées | Instruments simulés qui avaient une source |
|---|---:|---:|---:|---|
| Actions | 956 | 884 | 72 | KVUE (NYSE) |
| Obligations | 31 | 29 | 2 | — |
| Matières premières | 25 | 24 | 1 | ZR, riz brut (CBOT) |
| Devises | 44 | 31 | 13 | les 12 paires du dinar (BCT) et USD/INR |
| Indices | 49 | 48 | 1 | — |

## Pourquoi des valeurs connues affichaient « Simulé »

Trois causes, chacune reproduite par un test puis corrigée (ADR-053) :

1. **Un repli remplaçait le vrai prix par un prix simulé**, et un redémarrage gardait un prix simulé laissé par un démarrage en mode Simulé (les parcours réels en démarrent un). C'est ce qui touchait Coca-Cola (KO) et les 229 instruments du matin. Désormais : jamais un prix simulé pour un instrument qui a une source ; s'il se tait, son dernier vrai cours reste, avec son heure et la mention « fil interrompu ».
2. **La question groupée de Yahoo omet un symbole sans cours de 5 minutes ce jour-là**, et l'omis comptait comme relevé : KVUE, ZR et USD/INR n'avaient jamais de vrai cours. Désormais : une question détaillée pour un omis sans vrai cours (ou avec un vrai cours de plus de 4 jours).
3. **680 instruments « regardés » n'étaient relus que toutes les 45 minutes** (exclus des paquets) : KO gardait la clôture de la veille 20 minutes après l'ouverture de New York. Désormais : ils vont aussi dans les paquets. À 15:06 UTC, médiane de l'âge des cours : 1,9 min à New York, 1,8 min au Nasdaq ; environ 17 min à Londres, Paris et Francfort, soit le délai que Yahoo publie pour ces places (15 à 20 min).

## Captures

KO, AAPL, MSFT et l'indice S&P 500 en « Différé » avec leur heure, l'écran Marchés (part réelle, filtre) et Supervision (santé des sources) : `docs/captures/design/lot-b/`.

## Relevé après la correction

<!-- relevé : début (task audit:prices) -->

Relevé du 10/11/2026 15:10 UTC, mode « Réel différé » : 1105 instruments actifs, **93,3 % de valeurs réelles** (officielles, différées ou calculées).

| Nature | Instruments | Officielle | Différée | Calculée | Simulée | Aucun cours publié |
|---|---:|---:|---:|---:|---:|---:|
| Tous | 1105 | 12 | 990 | 29 | 74 | 0 |

#### Par classe d'actif

| Classe d'actif | Instruments | Officielle | Différée | Calculée | Simulée | Aucun cours publié |
|---|---:|---:|---:|---:|---:|---:|
| Actions | 956 | 0 | 885 | 0 | 71 | 0 |
| Obligations | 31 | 0 | 0 | 29 | 2 | 0 |
| Matières premières | 25 | 0 | 25 | 0 | 0 | 0 |
| Devises | 44 | 12 | 32 | 0 | 0 | 0 |
| Indices | 49 | 0 | 48 | 0 | 1 | 0 |

#### Par place

| Place | Instruments | Officielle | Différée | Calculée | Simulée | Aucun cours publié |
|---|---:|---:|---:|---:|---:|---:|
| New York Stock Exchange | 348 | 0 | 348 | 0 | 0 | 0 |
| Nasdaq | 159 | 0 | 159 | 0 | 0 | 0 |
| London Stock Exchange | 98 | 0 | 98 | 0 | 0 | 0 |
| Bourse de Hong Kong | 87 | 0 | 87 | 0 | 0 | 0 |
| Bourse de Tunis (BVMT) | 72 | 0 | 0 | 0 | 72 | 0 |
| National Stock Exchange of India | 53 | 0 | 53 | 0 | 0 | 0 |
| Marché des changes (Forex, de gré à gré) | 44 | 12 | 32 | 0 | 0 | 0 |
| Xetra (Francfort) | 42 | 0 | 42 | 0 | 0 | 0 |
| Euronext Paris | 40 | 0 | 40 | 0 | 0 | 0 |
| Bourse de Tokyo | 31 | 0 | 31 | 0 | 0 | 0 |
| Emprunts d'État de la zone euro (de gré à gré) | 21 | 0 | 0 | 21 | 0 | 0 |
| SIX Swiss Exchange (Zurich) | 20 | 0 | 20 | 0 | 0 | 0 |
| CME Globex (NYMEX, COMEX) | 12 | 0 | 12 | 0 | 0 | 0 |
| Bons du Trésor américain (de gré à gré) | 8 | 0 | 0 | 8 | 0 | 0 |
| CBOT (CME Globex), céréales | 8 | 0 | 8 | 0 | 0 | 0 |
| Euronext Amsterdam | 7 | 0 | 7 | 0 | 0 | 0 |
| Euronext Milan (Borsa Italiana) | 6 | 0 | 6 | 0 | 0 | 0 |
| Bolsa de Madrid (BME) | 5 | 0 | 5 | 0 | 0 | 0 |
| Euronext Bruxelles | 3 | 0 | 3 | 0 | 0 | 0 |
| Nasdaq Helsinki | 3 | 0 | 3 | 0 | 0 | 0 |
| B3 (São Paulo) | 3 | 0 | 3 | 0 | 0 | 0 |
| Bons du Trésor tunisiens (BTA) | 2 | 0 | 0 | 0 | 2 | 0 |
| Cboe BZX (actions américaines) | 2 | 0 | 2 | 0 | 0 | 0 |
| Bourse de Corée | 2 | 0 | 2 | 0 | 0 | 0 |
| Bourse de Taïwan | 2 | 0 | 2 | 0 | 0 | 0 |
| ICE Futures U.S., cacao | 1 | 0 | 1 | 0 | 0 | 0 |
| ICE Futures U.S., café Arabica | 1 | 0 | 1 | 0 | 0 | 0 |
| ICE Futures U.S., coton n° 2 | 1 | 0 | 1 | 0 | 0 | 0 |
| ICE Futures U.S., jus d'orange (FCOJ-A) | 1 | 0 | 1 | 0 | 0 | 0 |
| ICE Futures U.S., sucre n° 11 | 1 | 0 | 1 | 0 | 0 | 0 |
| Australian Securities Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| The Stock Exchange of Thailand | 1 | 0 | 1 | 0 | 0 | 0 |
| Budapest Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Nasdaq Copenhagen A/s | 1 | 0 | 1 | 0 | 0 | 0 |
| Irish Stock Exchange - ALL Market | 1 | 0 | 1 | 0 | 0 | 0 |
| Indonesia Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Borsa İstanbul | 1 | 0 | 1 | 0 | 0 | 0 |
| Johannesburg Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Bursa Malaysia | 1 | 0 | 1 | 0 | 0 | 0 |
| Euronext - Euronext Lisbon | 1 | 0 | 1 | 0 | 0 | 0 |
| Bolsa Mexicana de Valores | 1 | 0 | 1 | 0 | 0 | 0 |
| NZX Limited | 1 | 0 | 1 | 0 | 0 | 0 |
| Oslo Bors | 1 | 0 | 1 | 0 | 0 | 0 |
| Philippine Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Saudi Tadawul Group (STG) | 1 | 0 | 1 | 0 | 0 | 0 |
| Singapore Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Shenzhen Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Shanghai Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Nasdaq Stockholm AB | 1 | 0 | 1 | 0 | 0 | 0 |
| TMX Group Limited | 1 | 0 | 1 | 0 | 0 | 0 |
| Warsaw Stock Exchange | 1 | 0 | 1 | 0 | 0 | 0 |
| Wiener Boerse AG | 1 | 0 | 1 | 0 | 0 | 0 |

#### Chaque instrument simulé, et pourquoi

| Instrument | Classe | Place | Raison |
|---|---|---|---|
| TN-2033 — BTA Tunisie 8,50 % 2033 (simulé) | Obligations | Bons du Trésor tunisiens (BTA) | Aucune cotation gratuite des BTA en séance, et aucune courbe de taux officielle quotidienne publiée en données ouvertes pour le Trésor tunisien (ADR-014). |
| TUNINDEX — TUNINDEX | Indices | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| AETEC — AeTech | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| AL — Air liquide | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| AB — Amen Bank | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ATB — Arab Tunisian Bank | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ARTES — Artès | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ASSAD — Assad | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ASSMA — Assurances Maghrébia | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| AMV — Assurances Maghrébia Vie | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| AST — Astree | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TJL — Atiijari Leasing | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ATL — ATL | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TJARI — Attijari Bank | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BT — Banque de Tunisie | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BTE — Banque de Tunisie et des Émirats | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BIAT — Banque internationale arabe de Tunisie | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BNA — Banque nationale agricole | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BL — Best Lease | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BHASS — BH Assurances | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BH — BH Bank | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| BHL — BH Leasing | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| CC-TN — Carthage Cement | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| CELL — Cellcom | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SCB — Ciments de Bizerte | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| CITY — City Cars | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| CIL — Compagnie internationale de leasing | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| DH — Délice Holding | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| NAKL — Ennakl Automobiles | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOKNA — Essoukna | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ECYCL — Euro-Cycles | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| HL — Hannibal Lease | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| ICF — ICF | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| LNDOR — Land'or | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| MAG — Magasin général | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| MNP — Monoprix | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| MPBS — MPBS | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| NBL — New Body Line | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| PLAST — Officeplast | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| OTH — OneTech Holding | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| PLTU — Placements Tunisie-SICAF | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| PGH — Poulina Groupe Holding | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SMD — Sanimed | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SIAME — Siame | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SIMPA — Simpar | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SITS — SITS | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SMART — Smart Tunisie | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SFBT — Société de fabrication des boissons de Tunisie | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SAH — Société des articles hygiéniques | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SAM — Société Meuble Intérieurs | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STAR — Société tunisienne d'assurance et de réassurance | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STB — Société tunisienne de banque | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STA — Société tunisienne des automobiles | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STIP — Société tunisienne des industries de pneumatiques | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOMOC — Somocer | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOPAT — SOPAT | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOTEM — Sotemail | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOTET — Sotetel | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STPAP — Sotipapier | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| STPIL — Sotrapil | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| MGR — Sotumag | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SOTUV — Sotuver | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| SPDIT — SPDIT - SICAF | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TGH — Tawasol Group Holding | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TLNET — Telnet | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TPR-TN — TPR | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TINV — Tuninvest SICAR | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TRE — Tunis Re | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TLS — Tunisie Leasing et Factoring | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| UBCI — UBCI | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| UMED — UNIMED | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| UIB — Union internationale de banques | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| WIFAK — Wifack International Bank | Actions | Bourse de Tunis (BVMT) | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel : aucune source gratuite et autorisée (ADR-010). |
| TN-2030 — BTA 8 % 2030 | Obligations | Bons du Trésor tunisiens (BTA) | Aucune cotation gratuite des BTA en séance, et aucune courbe de taux officielle quotidienne publiée en données ouvertes pour le Trésor tunisien (ADR-014). |

#### Vrais cours anciens (plus de 5 jours)

| Instrument | Nature | Dernier vrai cours |
|---|---|---|
| KVUE — Kenvue | Différée | 30/10/2026 20:00 UTC |

<!-- relevé : fin -->

## Ce qui reste simulé, et pourquoi

| Instruments | Raison | Source |
|---|---|---|
| 71 actions et l'indice TUNINDEX de la Bourse de Tunis | La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site à un usage personnel. | ADR-010 (comparaison des sources, 28/10/2026) |
| 2 BTA (TN-2030, TN-2033) | Aucune cotation gratuite en séance ; aucune courbe de taux officielle quotidienne en données ouvertes pour le Trésor tunisien. | ADR-014 |

Sources demandées et non ajoutées comme cours (ADR-053 D7) : les taux de référence de la BCE et les séries EIA et FRED. Les devises et les matières premières sont déjà toutes réelles, avec des cours différés de quelques minutes ; une valeur quotidienne serait moins fraîche. Les courbes du Trésor américain, de la BCE et de la Bundesbank servent déjà les 29 obligations calculées.
