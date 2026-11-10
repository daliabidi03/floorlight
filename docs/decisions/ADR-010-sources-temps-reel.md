# ADR-010 — Sources des cotations réelles : Yahoo Finance et Banque centrale de Tunisie, Réel différé par défaut (étape B2)

- **Statut :** accepté le 28/10/2026 (demande de l'utilisateur ; comparaison et choix en autonomie). **Risque à revoir avant toute mise en ligne** (D2).
- **Exigences :** UI-06, OBJ-03, ADM-06 ; CLAUDE.md §5 (3 modes du moteur, `MarketDataProvider`, repli sur le Simulé)
- **Documents liés :** [ADR-007](ADR-007-marches-et-donnees.md) D17 (mode Réel différé, tranche 6 de la Phase 3) ; [ADR-009](ADR-009-catalogue-elargi-et-calendriers.md) ; [ADR-006](ADR-006-mise-en-ligne.md) ; migration `services/market-engine/alembic/versions/0015_fournisseurs_reel_differe.py`

## Contexte

L'utilisateur demande :

- le mode **Réel différé par défaut** pour les instruments qui ont une source gratuite, avec repli automatique sur le Simulé ;
- une comparaison des sources gratuites (fréquence, délai réel, quotas, licence) et la meilleure combinaison, **plusieurs fournisseurs** derrière `MarketDataProvider` ;
- à l'écran, l'heure et le délai de **chaque** cotation, honnêtement ; jamais un prix simulé présenté comme réel.

## Comparaison (vérifiée le 28/10/2026 par des appels réels et la lecture des conditions)

| Source | Clé | Quota gratuit | Délai | Couverture utile | Licence (clause déterminante) |
|---|---|---|---|---|---|
| **Yahoo Finance** (graphique v8, non officiel) | aucune | non publié ; 429 si l'agent HTTP est celui d'une bibliothèque | publié par place : Nasdaq, NSE, devises, indices S&P en temps réel ; Euronext, Xetra, Hong Kong, B3 15 min ; Tokyo, Taïwan, Corée 20 min ; CBOT, CME 10 min ; NYMEX, COMEX, ICE US, SIX 30 min ; NYSE et STOXX non publiés | **tout le catalogue** sauf les taux européens et la Bourse de Tunis | conditions du 04/08/2026 : collecte automatisée interdite sans accord préalable ; « You must not redistribute information displayed on or provided by Yahoo Finance » |
| **Finnhub** | oui | 60 appels/min, 30/s | temps réel actions US seulement | US ; marchés internationaux réservés à l'offre Enterprise | « strictly for personal use » ; aucune rediffusion sans accord écrit |
| **Twelve Data** | oui | 8 appels/min, 800/jour | temps réel US, devises | USD/TND et EUR/TND listés ; pas de Bourse de Tunis | offre gratuite : « Internal non-display usage … cannot be displayed to users » |
| **Alpha Vantage** | oui | 25 appels/jour | fin de journée en gratuit | devises quotidiennes, matières premières mensuelles | « personal, non-commercial use » ; interdit si d'autres personnes accèdent aux données |
| FMP, Tiingo, EODHD, Massive (ex-Polygon) | oui | 5 à 250 appels/jour ou par minute | fin de journée ou 15 min | partielle | affichage à des tiers interdit sans contrat |
| **Banque centrale de Tunisie** | aucune | — | un cours officiel par jour ouvré, publié avec environ un jour ouvré de retard | **USD/TND, EUR/TND** (et 18 autres devises) | donnée publique officielle ; **conditions du site : usage exclusivement personnel** (correction du 29/10/2026, voir D2) |
| BCE, Bundesbank, Trésor US, EIA | aucune (EIA : clé gratuite) | — | fin de journée | change de référence (sans TND), courbes de taux, énergie | réutilisation libre avec citation de la source |
| Bourse de Tunis | — | — | indices « en temps réel », actions 15 min, sur son site | TUNINDEX, actions tunisiennes | usage « personnel, privé et non commercial » ; données de marché vendues sous contrat |

Conclusion : **aucune offre gratuite avec clé n'autorise l'affichage à d'autres utilisateurs**, et leurs quotas ne suffisent pas pour 60 instruments. Les sources institutionnelles autorisent la réutilisation mais ne publient qu'en fin de journée et ne couvrent ni les actions ni les matières premières en séance.

## Décisions

### D1 — Deux fournisseurs, une route par instrument

| Instruments | Fournisseur | Pourquoi |
|---|---|---|
| 51 instruments qui ont un symbole chez Yahoo (actions, matières premières, devises sauf le dinar, S&P 500, Euro Stoxx 50) | Yahoo Finance | seule source gratuite qui couvre tout le catalogue en séance |
| USD/TND, EUR/TND | Banque centrale de Tunisie | **cours officiel** du dinar ; Yahoo affiche un cours indicatif figé plusieurs heures et décalé d'environ 0,4 % |
| 8 obligations, TUNINDEX | aucun : simulés, étiquetés « Simulé » | pas de cotation gratuite et licite en séance |

Chaque instrument porte sa route (`quote_provider`, symbole chez le fournisseur) et le **délai publié** par ce fournisseur pour sa place (`quote_delay_minutes` : 0 = temps réel, vide = non publié). Un administrateur qui ajoute un instrument avec un symbole Yahoo lui donne la route Yahoo et le délai de sa place ; sans symbole, l'instrument reste simulé. Les paires du dinar gardent la BCT.

### D2 — Réel différé par défaut, malgré les conditions de Yahoo : un risque assumé et signalé

| Option | Avantage | Inconvénient |
|---|---|---|
| A. Simulé par défaut, Réel différé en option (recommandation de la recherche) | aucun écart avec les conditions de Yahoo tant que personne n'active le mode | contraire à la demande de l'utilisateur |
| B. **Réel différé par défaut** (retenu, demande explicite de l'utilisateur) | des cours réels dès l'installation | les conditions de Yahoo interdisent la collecte automatisée sans accord ; acceptable pour un usage pédagogique local, **pas pour un service en ligne** |
| C. Sources institutionnelles seulement | aucune réserve de licence | fin de journée : pas de « temps réel » ; ni actions ni matières premières en séance |

Garde-fous :

- Floorlight se présente sous son nom (`User-Agent: Floorlight/0.1 (educational market simulator)`) au lieu d'imiter un navigateur ;
- politesse : une question toutes les 2 secondes au plus, chaque instrument au plus une fois par minute (en pratique toutes les 2 minutes environ pour 51 instruments) ; la BCT, une question par paire toutes les 5 minutes, ses pages gardées 10 minutes ;
- aucune rediffusion : les cours ne quittent pas la plateforme, la source et ses conditions sont citées à l'écran ;
- **avant toute mise en ligne publique (Phase 2B, ADR-006)**, revenir à l'option A ou obtenir une autorisation, et revoir ce choix avec l'utilisateur.

**Correction du 29/10/2026 (étape 3)** : cet ADR disait que la BCT ne publiait « aucune clause de réutilisation ». C'est faux. Ses « Termes et conditions d'utilisation » (`https://www.bct.gov.tn/bct/siteprod/documents/termes.pdf`, lus le 29/10/2026) disent :

> « Les usagers peuvent imprimer, télécharger des informations ou données du site à des fins exclusivement personnelles. Ils ne sont pas autorisés à recopier tout ou partie du site sur un autre site ou un réseau interne. Ils ne sont pas autorisés à vendre ou à distribuer le contenu du site… »

Les cours de la BCT relèvent donc de la **même réserve que Yahoo**. Ils restent acceptables pour un usage pédagogique local : les cours ne quittent pas la plateforme et la source est citée. Avant toute mise en ligne, il faut demander une autorisation à la BCT ou repasser les paires du dinar en Simulé. Le risque figure dans le rapport de fin d'étape.

Une installation où un administrateur a déjà choisi un mode le garde : la migration ne change que celles jamais réglées.

### D2 bis — Plan de remplacement de Yahoo et de la BCT avant toute mise en ligne (étape 3f, 29/10/2026)

Les conditions de Yahoo (collecte automatisée et rediffusion interdites sans accord) et celles de la BCT (usage exclusivement personnel) suffisent à un usage pédagogique local, pas à un service en ligne ouvert à d'autres. L'étape 3 a remplacé tout ce qui pouvait l'être par des sources officielles réutilisables (ADR-014) :
- obligations : courbes du Trésor américain, de la BCE et de la Bundesbank ;
- comptes des sociétés : SEC, ESEF ;
- macroéconomie : Fed de New York, INS, Banque mondiale ;
- calendrier : BEA, Eurostat, BNS, FOMC, BCE, INS.

Reste ce qu'aucune source officielle ne publie gratuitement en séance : les cours des actions, des matières premières et des devises.

Avant la mise en ligne (ADR-006, Phase 2B), dans cet ordre :

1. **Actions et matières premières** : passer leur `quote_provider` à vide, par l'écran d'administration des instruments ou par une migration. Les cours redeviennent simulés, étiquetés « Simulé », avec les paramètres du catalogue. L'historique téléchargé chez Yahoo reste sur le poste (`data/raw`, jamais versionné) et n'est pas importé en ligne : l'historique en ligne est l'historique synthétique, étiqueté « Synthétique ». Aucune source gratuite n'autorise l'affichage à des tiers (comparaison de D1). Une source payante sous contrat est hors budget (0 €) : c'est le chemin si le projet devient public au-delà de l'école, à décider par l'utilisateur.
2. **Devises sauf le dinar** : cours de référence quotidiens de la BCE (réutilisation libre avec citation, ADR-014), un par jour ouvré vers 16:00 heure de Francfort. Nouveau fournisseur `ECB_REFERENCE_RATES` derrière `MarketDataProvider`, datés comme les courbes : « cours de référence BCE du … ».
3. **Dinar (USD/TND, EUR/TND) et indicateurs de la BCT** : écrire à la BCT (bct@bct.gov.tn) pour demander l'autorisation de réafficher ses cours, en citant ses termes. Sans réponse favorable, ces paires et le taux directeur tunisien deviennent simulés et étiquetés (le taux directeur est alors seulement cité, avec un lien).
4. **Contrôle** : la CI vérifie qu'en configuration de production aucun instrument n'a `YAHOO_FINANCE` pour fournisseur (test à écrire avec la mise en ligne).
5. **Apprentissage automatique** (décision du 31/10/2026, ADR-020 D6) : l'historique Yahoo sert à entraîner les modèles en local seulement ; chaque pipeline le lit par une interface de source de données, remplacée par une source officielle avant la mise en ligne.

**Bandeau NFR-10.** Son texte « Prix réels issus de sources officielles et publiques » ne vaut que quand toutes les cotations viennent de sources officielles. Ce n'est pas le cas : Yahoo n'est pas une source officielle, et le BTA et le TUNINDEX sont simulés. Le bandeau garde donc « Prix réels de sources publiques, en direct ou différés selon la source ; instruments sans source réelle simulés et signalés » (règle d'or 6), jusqu'à l'exécution de ce plan.

### D3 — Santé et repli par fournisseur

> **Remplacé en partie par [ADR-053](ADR-053-prix-reels.md) D1 (10/11/2026).** Un fournisseur qui se tait ne fait plus passer ses instruments au simulé : chacun garde son dernier vrai cours, marqué « fil interrompu », et la plateforme reste « Réel différé ». La santé par fournisseur, ses règles d'attente et l'état publié ne changent pas.

Chaque fournisseur a sa santé (règles d'ADR-007 D17 : quota → repli immédiat, 15 min d'attente ; 3 échecs → repli, 5 min). Seuls **ses** instruments repassent au simulé, sans saut. La plateforme reste « Réel différé » tant qu'un fournisseur répond ; elle n'affiche « Simulé (repli) » que si tous sont en repli. L'état publié (`GET /status`, `/topic/market-status`) donne la liste des fournisseurs, chacun avec sa dernière réponse, sa raison de repli et son prochain essai ; core-api relaie la même forme.

### D4 — Ce que l'écran dit de chaque cotation

| Cas | Ligne du tableau | Fiche de l'instrument |
|---|---|---|
| Yahoo, délai 0 | « temps réel » | « Temps réel chez Yahoo Finance : cours du 28/10/2026 14:12:52. » |
| Yahoo, délai publié | « différé 15 min » | « Différé de 15 min par Yahoo Finance : cours du … » |
| Yahoo, délai non publié (NYSE, STOXX) | « délai non publié » | « Yahoo Finance ne publie pas le délai de cette place : cours du … » |
| BCT | « cours BCT du 26/10/2026 » | « Cours officiel de la Banque centrale de Tunisie, journée du 26/10/2026 : un seul cours par jour… » |
| Simulé, sans source | badge « Simulé » | « Prix simulé. » suivi de la raison exacte de l'instrument (ADR-053 D5) |
| Fournisseur muet (ADR-053 D1) | « fil interrompu » | « Fil interrompu depuis le … : Yahoo Finance ne répond plus. Voici son dernier vrai cours, du …. Aucun prix simulé ne le remplace. » |
| Simulé, en attente du premier vrai cours (aucun connu) | badge « Simulé » | « Prix simulé en attendant le premier vrai cours de la source : Yahoo Finance. » |
| Symbole inconnu du fournisseur (HTTP 404) | « symbole inconnu » | « Prix simulé : Yahoo Finance ne connaît pas ce symbole, aucun vrai cours n'est disponible. » |

La date accompagne toujours l'heure : place fermée, le dernier cours peut dater de la veille. Le délai affiché est celui que **le fournisseur publie** ; il n'est jamais deviné.

## Conséquences

- Migration `0015` : colonnes `quote_provider` et `quote_delay_minutes`, source `BCT_RATES`, mode par défaut `REAL_DELAYED`.
- `BctRatesProvider` lit la page d'archive de la BCT (HTML, ISO-8859-1) : fragile par nature ; une page inattendue rend le fournisseur indisponible (repli), jamais un prix faux. Tests : succès, cache, quota, panne, réseau, page inattendue, devise absente.
- Les parcours réels mesurent le délai d'affichage (NFR-01) sur un instrument simulé dans tous les modes, et rétablissent le mode d'origine après l'avoir changé. Depuis l'étape 3 (ADR-014), les obligations à courbe officielle sont « Calculé » : la mesure se fait sur le BTA tunisien (TN-2033).
- La CI interroge Yahoo et la BCT depuis ses machines ; si elles refusent, le repli prend le relais et les parcours restent valides.
