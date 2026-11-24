-- Fiches complètes du glossaire (EXT-240, ADR-107 D10, AUD-09) : méthode, données, source et norme
-- des 129 termes qui n'avaient pas ces quatre champs, d'abord les 75 que l'interface affiche en bulle.
-- Chaque norme est une publication, un texte réglementaire ou une fiche de docs/formules.md.
-- La définition de la prime d'une option nomme ses deux sortes (call ou put) : Dali la retrouve (AUD-08).

UPDATE glossary_terms SET method = 'Compte des comptes clients distincts qui ont fait eux-mêmes au moins une action inscrite au journal d''audit (connexion, ordre, leçon…), aujourd''hui, sur 7 jours et sur 30 jours (jours UTC) ; ce que la plateforme fait en leur nom ne compte pas.', data_used = 'Le journal d''audit (acteur, rôles, instant) et le type de compte de chaque acteur, lus dans la base de core-api.',
    source = 'core-api, statistiques de l''administration (JdbcStatisticsReadings.java).', standard = 'Définition interne de Floorlight (ADM-09) ; population choisie à l''écran (clients réels ou démonstration).', updated_at = now()
WHERE code = 'active-clients';
UPDATE glossary_terms SET method = 'Avec PPO, probabilité que la politique donne à l''action retenue ; avec DQN, softmax des valeurs Q (température 0,01) ; les trois probabilités (acheter, vendre, conserver) font 1.', data_used = 'L''état du marché vu par l''agent ce jour-là (rendements récents, volatilité, position détenue).',
    source = 'ai-service, agent de trading (trading_agent.py, Stable-Baselines3).', standard = 'F-AI-19 ; J. Schulman et al., « Proximal Policy Optimization Algorithms », arXiv:1707.06347, 2017 ; V. Mnih et al., Nature 518, 2015 (DQN).', updated_at = now()
WHERE code = 'agent-confidence';
UPDATE glossary_terms SET method = 'HMAC-SHA-256 de la ligne du journal (action, acteur, cible, détails, date) concaténée à l''empreinte de la ligne précédente : une chaîne, que la vérification recalcule de bout en bout.', data_used = 'Les lignes du journal d''audit, dans leur ordre d''écriture, et la clé de chaîne propre au poste (AUDIT_CHAIN_KEY).',
    source = 'core-api, module audit (journal en ajout seul, SEC-07).', standard = 'NIST FIPS 180-4 (SHA-256) et RFC 2104 (HMAC) ; principe de la chaîne : S. Haber et W. S. Stornetta, « How to Time-Stamp a Digital Document », Journal of Cryptology, 1991.', updated_at = now()
WHERE code = 'audit-fingerprint';
UPDATE glossary_terms SET method = '1 point de base = 0,01 % = 0,0001 ; un écart de taux ou de prix en points de base est la différence × 10 000.', data_used = 'Les taux, écarts de crédit et sensibilités affichés (DV01, écart de crédit d''une obligation).',
    source = 'market-engine, bond_pricing.py (BASIS_POINT = 0,0001).', standard = 'F-RSK-10 ; F. J. Fabozzi, Bond Markets, Analysis, and Strategies, 10e éd., Pearson, 2021.', updated_at = now()
WHERE code = 'basis-point';
UPDATE glossary_terms SET method = 'Choix par la devise de référence du portefeuille : S&P 500 (USD), Euro Stoxx 50 (EUR), TUNINDEX (TND) ; pour une autre devise, l''indice le plus proche, signalé à l''écran.', data_used = 'Les clôtures journalières réelles de l''indice (historique Yahoo Finance, puis fil Réel différé).',
    source = 'market-engine, risk_service.py (BENCHMARK_OF_CURRENCY).', standard = 'F-PRF-03 et F-RSK-07 ; CFA Institute, Global Investment Performance Standards (GIPS) 2020, comparaison à un indice de référence.', updated_at = now()
WHERE code = 'benchmark-index';
UPDATE glossary_terms SET method = 'Covariance des rendements journaliers du portefeuille et de l''indice de référence, divisée par la variance des rendements de l''indice (estimateurs n − 1).', data_used = 'Les rendements journaliers simples du portefeuille d''aujourd''hui (simulation historique, F-RSK-01) et de son indice de référence sur 252 séances.',
    source = 'market-engine, risk_metrics.py::beta.', standard = 'F-RSK-07 ; W. F. Sharpe, « A Simplified Model for Portfolio Analysis », Management Science 9(2), 1963.', updated_at = now()
WHERE code = 'beta';
UPDATE glossary_terms SET method = 'C = S·N(d1) − K·e^(−rT)·N(d2) pour un call, P = K·e^(−rT)·N(−d2) − S·N(−d1) pour un put, avec d1 = (ln(S/K) + (r + σ²/2)T)/(σ√T) et d2 = d1 − σ√T.', data_used = 'Le dernier cours de l''actif, le prix d''exercice, l''échéance en années, la volatilité historique annualisée et le taux continu de la devise (F-OPT-03).',
    source = 'market-engine, options/black_scholes.py (Option Lab).', standard = 'F-OPT-01 ; F. Black et M. Scholes, Journal of Political Economy 81(3), 1973 ; R. C. Merton, Bell Journal of Economics 4(1), 1973.', updated_at = now()
WHERE code = 'black-scholes';
UPDATE glossary_terms SET method = 'Prix = somme des coupons et du remboursement actualisés ; en mode Réel différé, actualisés aux taux de la courbe officielle plus l''écart de crédit de l''émetteur.', data_used = 'Le coupon, l''échéance, la valeur de remboursement et l''écart de crédit de chaque obligation du catalogue ; la courbe officielle du jour.',
    source = 'market-engine, bond_pricing.py et official_curve_provider.py.', standard = 'F-MKT-06 et F-ANA-11 ; F. J. Fabozzi, Bond Markets, Analysis, and Strategies, 10e éd., 2021.', updated_at = now()
WHERE code = 'bond';
UPDATE glossary_terms SET method = 'Provision d''une année = charge a priori × (1 − 1 / rapport total restant de Chain-Ladder).', data_used = 'Les triangles livrés avec le paquet chainladder (RAA, GenIns, UK Motor) ou le triangle synthétique signalé. Charge a priori : primes × ratio de sinistres attendu.',
    source = 'risk-lab, provisionnement (domain/reserving.py, paquet chainladder).', standard = 'F-ACT-12 ; R. L. Bornhuetter et R. E. Ferguson, « The Actuary and IBNR », Proceedings of the Casualty Actuarial Society 59, 1972.', updated_at = now()
WHERE code = 'bornhuetter-ferguson';
UPDATE glossary_terms SET method = 'Cours de l''actif à l''échéance où le gain de la stratégie, primes payées et reçues comprises, vaut zéro ; lu sur la courbe de gain à l''échéance de la stratégie.', data_used = 'Les jambes de la stratégie (sens, type, prix d''exercice, quantité) et les primes calculées par Black et Scholes.',
    source = 'market-engine, options/strategies.py (Option Lab).', standard = 'F-OPT-04 et F-EDU-20 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 12.', updated_at = now()
WHERE code = 'breakeven-price';
UPDATE glossary_terms SET method = 'Achat de la quantité que permet le capital à la première séance de la période (frais du modèle d''exécution compris), puis conservation jusqu''à la dernière.', data_used = 'Les clôtures journalières de l''instrument sur la période du backtest et le modèle d''exécution unique (fourchette, impact, frais).',
    source = 'market-engine, moteur de backtest (domain/backtest) ; ai-service pour l''agent.', standard = 'F-STR-03 ; E. F. Fama, « Efficient Capital Markets », Journal of Finance 25(2), 1970 (la référence passive à battre).', updated_at = now()
WHERE code = 'buy-and-hold';
UPDATE glossary_terms SET method = 'Les contrats de test sont rangés en groupes par probabilité annoncée ; pour chaque groupe, la probabilité moyenne annoncée est comparée à la part observée de contrats sinistrés.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Contrats de test mis de côté.',
    source = 'risk-lab, domain/calibration.py.', standard = 'F-ACT-09 ; A. Niculescu-Mizil et R. Caruana, « Predicting Good Probabilities with Supervised Learning », ICML, 2005.', updated_at = now()
WHERE code = 'calibration-curve';
UPDATE glossary_terms SET method = 'À l''échéance, le call vaut max(S − K, 0) ; avant, son prix est celui de Black et Scholes ; le gain net retire la prime payée.', data_used = 'Le cours de l''actif, le prix d''exercice choisi, l''échéance, la volatilité historique et le taux de la devise.',
    source = 'market-engine, Option Lab (options/black_scholes.py, options/strategies.py).', standard = 'F-OPT-01 et F-EDU-19 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 10.', updated_at = now()
WHERE code = 'call-option';
UPDATE glossary_terms SET method = 'Le taux directeur et sa date sont repris tels que publiés par la banque centrale ; l''écart avec le chiffre précédent est donné en points de pourcentage.', data_used = 'Les publications de la Réserve fédérale (NY Fed), de la BCE et de la Banque centrale de Tunisie.',
    source = 'market-engine, official-data (collecte des indicateurs officiels).', standard = 'F-MAC-01 ; règle d''or 19 (catégorie « officielle »).', updated_at = now()
WHERE code = 'central-bank';
UPDATE glossary_terms SET method = 'Rapport d''un âge au suivant f = Σ C(i, k+1) / Σ C(i, k) ; charge finale = dernier montant connu × produit des rapports restants ; provision = charge finale − dernier montant connu.', data_used = 'Les triangles livrés avec le paquet chainladder (RAA, GenIns, UK Motor) ou le triangle synthétique signalé.',
    source = 'risk-lab, provisionnement (domain/reserving.py, paquet chainladder).', standard = 'F-ACT-10 ; M. V. Wüthrich et M. Merz, Stochastic Claims Reserving Methods in Insurance, Wiley, 2008, chap. 2.', updated_at = now()
WHERE code = 'chain-ladder';
UPDATE glossary_terms SET method = 'Fréquence = nombre de sinistres / années d''exposition, sur le portefeuille ou par groupe de contrats ; prévue contrat par contrat par un modèle de Poisson.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-01 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019.', updated_at = now()
WHERE code = 'claim-frequency';
UPDATE glossary_terms SET method = 'Probabilité d''au moins un sinistre dans l''année, estimée par un modèle de classification (régression logistique, arbres de décision) sur les contrats du portefeuille d''apprentissage.', data_used = 'Les contrats du jeu actuariel (caractéristiques de l''assuré et du bien, exposition) et leurs sinistres de l''année.',
    source = 'risk-lab, tarification actuarielle (ml/pricing).', standard = 'S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019 (fréquence et probabilité de sinistre).', updated_at = now()
WHERE code = 'claim-probability';
UPDATE glossary_terms SET method = 'Prime commerciale = prime pure / (1 − part des frais − part du bénéfice).', data_used = 'La prime pure du contrat et les chargements réglés à l''écran (frais, bénéfice).',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-04 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019.', updated_at = now()
WHERE code = 'commercial-premium';
UPDATE glossary_terms SET method = 'En mode Simulé, prix suivant un processus d''Ornstein-Uhlenbeck (retour vers un prix de long terme) ; en mode Réel différé, cours du contrat à terme le plus proche.', data_used = 'Les paramètres réglés par l''administrateur ; les cotations différées de Yahoo Finance (contrats à terme du CME, de l''ICE).',
    source = 'market-engine, price_models.py et real_delayed_feed.py.', standard = 'F-MKT-03 ; E. S. Schwartz, « The Stochastic Behavior of Commodity Prices », Journal of Finance 52(3), 1997.', updated_at = now()
WHERE code = 'commodity';
UPDATE glossary_terms SET method = 'Score = rendement − ½ × drawdown maximal, mesurés sur les valeurs du portefeuille de concours relevées chaque heure depuis l''inscription ; classement par score décroissant.', data_used = 'Les valeurs relevées du portefeuille de concours (capital, puis chaque heure, puis la valeur finale).',
    source = 'core-api, module challenges (classement de l''Arène).', standard = 'F-ARN-01 ; ADR-026 D2 ; drawdown : F-RSK-06.', updated_at = now()
WHERE code = 'competition-score';
UPDATE glossary_terms SET method = 'Prix d''une obligation : ses flux (coupons, remboursement) actualisés aux taux zéro de la courbe officielle du jour, plus l''écart de crédit de l''émetteur ; daté de midi UTC du jour de la courbe.', data_used = 'La dernière courbe officielle publiée (Trésor américain, BCE, Bundesbank), ajustée par Nelson-Siegel, et les caractéristiques de l''obligation.',
    source = 'market-engine, official_curve_provider.py (mode Réel différé).', standard = 'F-MKT-04 et F-MKT-06 ; C. R. Nelson et A. F. Siegel, Journal of Business 60(4), 1987 ; règle d''or 19 (ADR-034).', updated_at = now()
WHERE code = 'computed-price';
UPDATE glossary_terms SET method = 'Indice de Herfindahl-Hirschman : somme des carrés des parts de chaque position dans la valeur investie ; 1/n pour n positions égales, 1 pour une seule.', data_used = 'Les valeurs des positions ouvertes au dernier cours, converties dans la devise de référence.',
    source = 'market-engine, risk_metrics.py::herfindahl_index.', standard = 'F-RSK-08 ; U.S. Department of Justice et FTC, Merger Guidelines, 2023 (usage de l''indice HHI).', updated_at = now()
WHERE code = 'concentration-index';
UPDATE glossary_terms SET method = 'Niveau α de la VaR et de l''ES : la queue compte ⌈n × (1 − α)⌉ séances ; Floorlight affiche 95 % à 1 jour.', data_used = 'Les rendements journaliers du portefeuille d''aujourd''hui sur 252 séances.',
    source = 'market-engine, value_at_risk.py::tail_size.', standard = 'F-RSK-02 ; P. Jorion, Value at Risk, 3e éd., McGraw-Hill, 2007 ; CLAUDE.md § 9 (niveau et horizon toujours affichés).', updated_at = now()
WHERE code = 'confidence-level';
UPDATE glossary_terms SET method = 'Coefficient de Pearson des rendements journaliers simples de deux instruments, sur les séances communes de la fenêtre.', data_used = 'Les rendements journaliers des positions du portefeuille sur 252 séances (simulation historique).',
    source = 'market-engine, risk_metrics.py::correlation_matrix.', standard = 'F-RSK-09 ; ISO 3534-1:2006, Statistique — Vocabulaire et symboles (coefficient de corrélation).', updated_at = now()
WHERE code = 'correlation';
UPDATE glossary_terms SET method = 'Somme des montants payés et des frais d''achat de la quantité détenue ; une vente libère une part proportionnelle de la base (coût moyen pondéré).', data_used = 'Les exécutions de la position (montant, frais, taux de change du moment).',
    source = 'core-api, Position.java.', standard = 'F-TRD-09 ; méthode du coût moyen pondéré.', updated_at = now()
WHERE code = 'cost-basis';
UPDATE glossary_terms SET method = 'Dotations nettes aux provisions pour pertes de crédit de l''exercice, divisées par l''encours moyen des crédits.', data_used = 'Les comptes publiés de la banque (dotations, encours) ou, sous scénario, les pertes de crédit projetées (F-ST-04).',
    source = 'risk-lab, stress testing bancaire (stress_chain.py).', standard = 'F-ST-01 et F-ST-04 ; IFRS 9, Instruments financiers (dépréciation au titre des pertes de crédit attendues), IASB, 2014.', updated_at = now()
WHERE code = 'cost-of-risk';
UPDATE glossary_terms SET method = 'Le coût pris en charge est min(sinistre, plafond) − franchise s''il est positif ; la part couverte est la moyenne de ce coût sur les sinistres observés, rapportée à leur coût moyen.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Plafond et franchise réglés à l''écran.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-03 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019, chap. 8.', updated_at = now()
WHERE code = 'coverage-limit';
UPDATE glossary_terms SET method = 'Gain à l''échéance = (S − S0) + prime reçue − max(S − K, 0) : la baisse est amortie de la prime, le gain plafonné à K − S0 + prime.', data_used = 'Le cours de l''action, le prix d''exercice, l''échéance, la volatilité historique et le taux de la devise (prime de Black et Scholes).',
    source = 'market-engine, Option Lab (options/strategies.py).', standard = 'F-OPT-04 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 12.', updated_at = now()
WHERE code = 'covered-call';
UPDATE glossary_terms SET method = 'Taux A/B = taux A/USD × taux USD/B, quand ni A/B ni B/A n''est dans le catalogue ; la conversion est tracée.', data_used = 'Les taux de change du fil (Yahoo Finance, BCT pour le dinar).',
    source = 'core-api, CurrencyCrossing.java.', standard = 'F-TRD-01 ; ISO 4217 (codes des devises).', updated_at = now()
WHERE code = 'cross-rate';
UPDATE glossary_terms SET method = 'Écart-type annualisé des variations journalières du facteur de courbure β2 de la courbe de Nelson-Siegel.', data_used = 'Les facteurs de Nelson-Siegel ajustés chaque jour sur les courbes officielles enregistrées.',
    source = 'market-engine, paramètres des modèles de prix (simulation des taux).', standard = 'F-MKT-04 ; F. X. Diebold et C. Li, « Forecasting the Term Structure of Government Bond Yields », Journal of Econometrics 130(2), 2006.', updated_at = now()
WHERE code = 'curvature-volatility';
UPDATE glossary_terms SET method = 'Compte des ordres créés depuis minuit UTC, répartis entre exécutés, en attente et refusés par le contrôle du risque.', data_used = 'Les ordres de tous les clients de la population choisie, lus dans la base de core-api.',
    source = 'core-api, statistiques de l''administration (module admin).', standard = 'Définition interne de Floorlight (ADM-09) ; statuts d''ordre de CLAUDE.md § 8.', updated_at = now()
WHERE code = 'daily-orders';
UPDATE glossary_terms SET method = 'Sélection, dans l''ordre : alertes de risque ouvertes, changements depuis la dernière visite, position au plus fort mouvement du jour, prochaine échéance, proposition disponible ; une ligne par fait.', data_used = 'Les alertes, la visite précédente enregistrée, les positions et leurs cours, les échéances et propositions du compte.',
    source = 'core-api et interface (tableau de bord).', standard = 'Règle d''écran de Floorlight (docs/02-design-et-ux.md, tableau de bord) ; chaque chiffre vient de l''API (règle d''or 15).', updated_at = now()
WHERE code = 'dashboard-briefing';
UPDATE glossary_terms SET method = 'Empreinte SHA-256 du contenu du fichier, écrite en hexadécimal ; recalculée et comparée avant chaque usage.', data_used = 'Le contenu exact du fichier de données (jeu d''apprentissage, historique téléchargé).',
    source = 'ai-service, risk-lab et market-engine (manifestes des jeux de données, MLflow).', standard = 'NIST FIPS 180-4, Secure Hash Standard (SHA-256), 2015.', updated_at = now()
WHERE code = 'data-fingerprint';
UPDATE glossary_terms SET method = 'À jour si la dernière collecte réussie date de moins que la cadence annoncée de la source ; en retard au-delà ; jamais relevée sans collecte. Import ponctuel et calcul interne : sans retard.', data_used = 'La date de la dernière collecte réussie de chaque source et sa cadence déclarée.',
    source = 'market-engine, registre des sources (data_sources).', standard = 'Règle d''or 19 (ADR-034) ; W3C, PROV-O: The PROV Ontology, recommandation, 2013 (provenance d''une donnée).', updated_at = now()
WHERE code = 'data-source-state';
UPDATE glossary_terms SET method = 'Vente (ou achat) de delta × quantité d''actif pour annuler la sensibilité de la position au premier ordre ; le delta change avec le cours et le temps, la couverture se refait.', data_used = 'Le delta de Black et Scholes de chaque jambe et la quantité de la stratégie.',
    source = 'market-engine, Option Lab (options/strategies.py).', standard = 'F-OPT-02 et F-OPT-04 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 19.', updated_at = now()
WHERE code = 'delta-hedging';
UPDATE glossary_terms SET method = 'Clients synthétiques créés par le rejeu de démonstration : leurs ordres sont passés aux vrais cours passés, par le même modèle d''exécution qu''un client ; ils portent le badge « Démonstration ».', data_used = 'L''historique réel importé (six mois) et un plan d''ordres tiré avec une graine fixe.',
    source = 'core-api, profil demo-replay (task seed:demo).', standard = 'ADR-017 ; règle d''or 6 (badge des données simulées ou synthétiques).', updated_at = now()
WHERE code = 'demo-data';
UPDATE glossary_terms SET method = 'Les montants cumulés C(i, k) sont rangés par année de survenance i (lignes) et par âge de développement k (colonnes) ; les cases futures sont celles que Chain-Ladder complète.', data_used = 'Les triangles livrés avec le paquet chainladder (RAA, GenIns, UK Motor) ou le triangle synthétique signalé.',
    source = 'risk-lab, provisionnement (domain/reserving.py, paquet chainladder).', standard = 'F-ACT-10 ; M. V. Wüthrich et M. Merz, Stochastic Claims Reserving Methods in Insurance, Wiley, 2008.', updated_at = now()
WHERE code = 'development-triangle';
UPDATE glossary_terms SET method = 'Durée moyenne de détention, en heures, des positions refermées en gain et de celles refermées en perte ; l''effet est signalé quand les pertes sont gardées nettement plus longtemps.', data_used = 'Les positions refermées du compte, leurs dates d''ouverture et de fermeture et leur résultat réalisé.',
    source = 'core-api, habitudes de trading (TradingHabits.java).', standard = 'H. Shefrin et M. Statman, Journal of Finance 40(3), 1985 ; T. Odean, « Are Investors Reluctant to Realize Their Losses? », Journal of Finance 53(5), 1998.', updated_at = now()
WHERE code = 'disposition-effect';
UPDATE glossary_terms SET method = 'Paramètre μ du mouvement brownien géométrique : le rendement logarithmique moyen annuel du prix, hors bruit.', data_used = 'Réglé par l''administrateur dans les paramètres des modèles de prix ; sinon la valeur par défaut de l''instrument.',
    source = 'market-engine, modèles de prix du mode Simulé (price_models.py).', standard = 'F-MKT-01 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 15.', updated_at = now()
WHERE code = 'drift';
UPDATE glossary_terms SET method = 'Duration de Macaulay : moyenne des dates des flux pondérée par leur valeur actuelle ; duration modifiée = Macaulay / (1 + rendement actuariel).', data_used = 'Les flux de l''obligation (coupons, remboursement) et son rendement actuariel au prix du jour.',
    source = 'market-engine, bond_pricing.py.', standard = 'F-RSK-10 ; F. R. Macaulay, Some Theoretical Problems Suggested by the Movements of Interest Rates…, NBER, 1938.', updated_at = now()
WHERE code = 'duration';
UPDATE glossary_terms SET method = 'Texte rédigé par l''équipe ou un formateur et relu, publié dans l''Académie ; jamais calculé à partir des prix.', data_used = 'Les leçons, quiz et guides de la base de core-api.',
    source = 'core-api, module learning (Académie).', standard = 'Règle d''or 6 (nature de chaque donnée affichée) ; ADR-007 (étiquette « Contenu pédagogique »).', updated_at = now()
WHERE code = 'educational-content';
UPDATE glossary_terms SET method = 'EMA(t) = α × clôture(t) + (1 − α) × EMA(t − 1), avec α = 2 / (n + 1), amorcée par la moyenne simple des n premières clôtures.', data_used = 'Les clôtures des bougies de l''instrument, à l''intervalle affiché.',
    source = 'market-engine, indicateurs techniques ; interface, graphique des cours.', standard = 'F-ANA-01 ; J. J. Murphy, Technical Analysis of the Financial Markets, NYIF, 1999, chap. 9.', updated_at = now()
WHERE code = 'ema';
UPDATE glossary_terms SET method = 'En mode Simulé, prix suivant un mouvement brownien géométrique (avec sauts de Merton en krach) ; en mode Réel différé, cours de la place de cotation.', data_used = 'Les paramètres réglés par l''administrateur ; les cotations différées de Yahoo Finance, avec le lien de la place.',
    source = 'market-engine, price_models.py et real_delayed_feed.py.', standard = 'F-MKT-01 et F-MKT-02 ; règle d''or 19 (cotation différée ou simulée, toujours dite).', updated_at = now()
WHERE code = 'equity';
UPDATE glossary_terms SET method = 'Valeur à la clôture de chaque séance = liquidités + quantités détenues × clôture du jour ; l''ordre décidé la veille s''exécute à l''ouverture, coûts compris.', data_used = 'Les clôtures journalières de la période et les ordres de la stratégie, exécutés par le modèle d''exécution unique.',
    source = 'market-engine, moteur de backtest (domain/backtest/engine.py).', standard = 'F-STR-03 et F-STR-04 ; M. López de Prado, Advances in Financial Machine Learning, Wiley, 2018, chap. 11.', updated_at = now()
WHERE code = 'equity-curve';
UPDATE glossary_terms SET method = 'Réponses 5xx divisées par toutes les réponses du service sur les 5 dernières minutes (débits Prometheus), hors santé et collecte des métriques.', data_used = 'Les compteurs de requêtes HTTP de chaque service (http_server_requests_seconds_count).',
    source = 'Prometheus et core-api (PrometheusPlatformMetrics.java).', standard = 'Google, Site Reliability Engineering, O''Reilly, 2016, chap. 6 (les quatre signaux : erreurs).', updated_at = now()
WHERE code = 'error-ratio';
UPDATE glossary_terms SET method = 'Portefeuille, backtest ou analyse créés par task seed au nom du compte, avec les mêmes règles que vos ordres (argent virtuel, modèle d''exécution unique) ; étiquetés « Exemple ».', data_used = 'Les cours du fil au moment de la création et le modèle d''exécution unique.',
    source = 'core-api et market-engine (task seed, seed_story.py).', standard = 'ADR-045 ; ADR-107 D4 (un exemple exécuté hors du mode réel est retiré et remplacé).', updated_at = now()
WHERE code = 'example-data';
UPDATE glossary_terms SET method = 'Moyenne des pertes des journées au-delà de la VaR au même niveau de confiance ; à 95 % sur 252 rendements, moyenne des 13 pires pertes. Un nombre positif est une perte.', data_used = 'Les rendements journaliers du portefeuille d''aujourd''hui sur 252 séances (simulation historique).',
    source = 'market-engine, value_at_risk.py.', standard = 'F-RSK-02 ; P. Artzner et al., « Coherent Measures of Risk », Mathematical Finance 9(3), 1999 ; Comité de Bâle, Minimum capital requirements for market risk (BCBS d457), 2019.', updated_at = now()
WHERE code = 'expected-shortfall';
UPDATE glossary_terms SET method = 'Moyenne, sur toutes les prévisions de la période de test, de la valeur absolue de la contribution SHAP de chaque variable.', data_used = 'Les contributions SHAP calculées sur chaque prévision hors échantillon du modèle retenu.',
    source = 'ai-service, trend_explanations.py.', standard = 'F-AI-05 ; S. M. Lundberg et S.-I. Lee, « A Unified Approach to Interpreting Model Predictions », NeurIPS 30, 2017.', updated_at = now()
WHERE code = 'feature-importance';
UPDATE glossary_terms SET method = 'Entreprises, pays et chiffres inventés pour isoler un mécanisme ; aucune valeur n''est un cours ni une statistique réels.', data_used = 'Les paramètres écrits du scénario ou du niveau (phases, chocs, bruit centré).',
    source = 'market-engine, scénarios et Salle des jeux.', standard = 'ADR-049 D3 (étiquette « Fictif ») ; règle d''or 19 (catégorie « simulée »).', updated_at = now()
WHERE code = 'fictional-world';
UPDATE glossary_terms SET method = 'Les chiffres de l''exercice sont repris du dépôt de l''entreprise, avec la date de clôture de l''exercice déclarée.', data_used = 'Les comptes annuels déposés (SEC EDGAR 10-K, rapports ESEF).',
    source = 'market-engine, fondamentaux des entreprises.', standard = 'SEC, Form 10-K (exercice fiscal déclaré) ; IAS 1, Présentation des états financiers, § 36 (période de 12 mois).', updated_at = now()
WHERE code = 'fiscal-year';
UPDATE glossary_terms SET method = 'Les premières séances de la période réservées à l''estimation (moyenne et écart de la paire, ratio de couverture) ; la stratégie n''agit qu''ensuite, sur des séances que le modèle n''a pas vues.', data_used = 'Les clôtures journalières des deux instruments sur la période de formation.',
    source = 'market-engine, pairs/model.py et hedging.py.', standard = 'F-STR-07 et F-STR-06 ; E. Gatev, W. N. Goetzmann et K. G. Rouwenhorst, « Pairs Trading », Review of Financial Studies 19(3), 2006.', updated_at = now()
WHERE code = 'formation-period';
UPDATE glossary_terms SET method = 'Gini = 1 − 2 × aire sous la courbe de Lorenz du tarif ; 0 pour un tarif qui ne classe rien.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Contrats de test, classés selon la prime prédite.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-05 ; E. W. Frees, G. Meyers et A. D. Cummings, « Summarizing Insurance Scores Using a Gini Index », JASA 106(495), 2011.', updated_at = now()
WHERE code = 'gini-index';
UPDATE glossary_terms SET method = 'h* = covariance(rendements de la position, rendements de la couverture) / variance(rendements de la couverture), estimé sur la période de formation.', data_used = 'Les rendements journaliers simples de la position et de l''instrument de couverture sur la période de formation.',
    source = 'market-engine, hedging.py::estimate_hedge.', standard = 'F-STR-05 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 3 (ratio de couverture de variance minimale).', updated_at = now()
WHERE code = 'hedge-ratio';
UPDATE glossary_terms SET method = 'Position B vendue en quantité h* × valeur de A / cours de B, avec h* le ratio de variance minimale ; l''efficacité est vérifiée hors échantillon.', data_used = 'Les rendements journaliers de la position et de l''instrument de couverture.',
    source = 'market-engine, hedging.py (Académie › Couverture).', standard = 'F-STR-05 et F-STR-06 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 3.', updated_at = now()
WHERE code = 'hedging';
UPDATE glossary_terms SET method = 'Clôtures et volumes journaliers téléchargés chez la source citée, contrôlés (erreurs des devises corrigées, F-MKT-14), puis importés tels quels.', data_used = 'Les fichiers de task data:download (Yahoo Finance, Trésor américain, BCE, Bundesbank), avec leur manifeste et leur date de récupération.',
    source = 'market-engine, history_import.py.', standard = 'ADR-007 D9 ; règle d''or 19 (source, date, licence) ; data/raw/README.md.', updated_at = now()
WHERE code = 'historical-data';
UPDATE glossary_terms SET method = 'Horloge virtuelle partant d''une date passée, avancée à la vitesse réglée ; dans la journée, le prix suit un chemin contraint par l''ouverture, les extrêmes et la clôture réels.', data_used = 'Les bougies journalières réelles de l''historique importé.',
    source = 'market-engine, replay.py et replay_feed.py (mode Rejeu historique).', standard = 'F-MKT-15 et F-MKT-16 ; ADR-107 D2 (un ordre posé dans un autre mode n''y est jamais exécuté).', updated_at = now()
WHERE code = 'historical-replay';
UPDATE glossary_terms SET method = 'Valeur du portefeuille d''aujourd''hui (mêmes quantités) recalculée à chaque séance passée, convertie au taux du jour ; ses rendements journaliers servent à la VaR, l''ES et la volatilité.', data_used = 'Les clôtures des 252 dernières séances de chaque position et les taux de change du jour.',
    source = 'market-engine, portfolio_history.py.', standard = 'F-RSK-01 ; P. Jorion, Value at Risk, 3e éd., McGraw-Hill, 2007, chap. 10.', updated_at = now()
WHERE code = 'historical-simulation';
UPDATE glossary_terms SET method = 'Rangement des 252 rendements journaliers du pire au meilleur ; la VaR à 95 % est la perte du 13e pire (⌈5 % × 252⌉) ; un nombre positif est une perte.', data_used = 'Les rendements journaliers du portefeuille d''aujourd''hui sur 252 séances (simulation historique).',
    source = 'market-engine, value_at_risk.py::historical_loss.', standard = 'F-RSK-02 ; P. Jorion, Value at Risk, 3e éd., 2007 ; Comité de Bâle, Amendment to the Capital Accord to Incorporate Market Risks, 1996.', updated_at = now()
WHERE code = 'historical-var';
UPDATE glossary_terms SET method = 'Provision IBNR = charge finale estimée (Chain-Ladder ou Bornhuetter-Ferguson) − montants déjà connus, par année de survenance.', data_used = 'Les triangles livrés avec le paquet chainladder (RAA, GenIns, UK Motor) ou le triangle synthétique signalé.',
    source = 'risk-lab, provisionnement (domain/reserving.py, paquet chainladder).', standard = 'F-ACT-10 et F-ACT-12 ; M. V. Wüthrich et M. Merz, Stochastic Claims Reserving Methods in Insurance, Wiley, 2008.', updated_at = now()
WHERE code = 'ibnr-reserve';
UPDATE glossary_terms SET method = 'Le portefeuille Ijara est repris du bilan publié de la banque islamique et compté parmi ses financements (avec Mourabaha et les autres financements).', data_used = 'Les comptes publiés des banques islamiques (rapports annuels, poste « Ijara »).',
    source = 'risk-lab, bank_panel.py.', standard = 'AAOIFI, Shari''ah Standard No. 9, Ijarah and Ijarah Muntahia Bittamleek ; F-ST-01.', updated_at = now()
WHERE code = 'ijara';
UPDATE glossary_terms SET method = 'Le coût pris en charge est min(sinistre, plafond) − franchise s''il est positif ; un sinistre sous la franchise ne coûte rien à l''assureur.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Franchise réglée à l''écran.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-03 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019, chap. 8.', updated_at = now()
WHERE code = 'insurance-deductible';
UPDATE glossary_terms SET method = 'Somme des durées de couverture des contrats, en années (un contrat suivi six mois compte 0,5) ; elle divise les sinistres pour donner la fréquence.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-01 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019.', updated_at = now()
WHERE code = 'insurance-exposure';
UPDATE glossary_terms SET method = 'Somme, pour chaque position ouverte, de quantité × dernier cours × taux de change vers la devise de référence ; base de coût si un cours ou un taux manque (valeur dite estimée).', data_used = 'Les positions ouvertes, les derniers cours reçus et les taux de change du moment.',
    source = 'core-api, PortfolioValuation.java.', standard = 'F-TRD-02 ; F-TRD-01 (conversion).', updated_at = now()
WHERE code = 'invested-value';
UPDATE glossary_terms SET method = 'Longueur moyenne du chemin qui isole la séance dans 100 arbres d''isolement construits par coupes aléatoires (graine 42) ; plus elle est courte, plus la séance est inhabituelle.', data_used = 'Les variables journalières de l''instrument (celles de F-AI-01), sur au moins 252 séances passées ; forêt réentraînée chaque trimestre.',
    source = 'ai-service, anomaly_detection.py (scikit-learn IsolationForest).', standard = 'F-AI-08 ; F. T. Liu, K. M. Ting et Z.-H. Zhou, « Isolation Forest », IEEE ICDM, 2008.', updated_at = now()
WHERE code = 'isolation-depth';
UPDATE glossary_terms SET method = 'Paramètre λ du processus de Poisson des sauts du modèle de Merton : nombre moyen de sauts par an.', data_used = 'Réglé par l''administrateur ; valeurs par défaut documentées dans les paramètres des modèles de prix.',
    source = 'market-engine, price_models.py::merton_step (mode Simulé).', standard = 'F-MKT-02 ; R. C. Merton, « Option Pricing When Underlying Stock Returns Are Discontinuous », Journal of Financial Economics 3(1-2), 1976.', updated_at = now()
WHERE code = 'jump-intensity';
UPDATE glossary_terms SET method = 'Moyenne de la taille logarithmique d''un saut du modèle de Merton (loi normale des sauts).', data_used = 'Réglé par l''administrateur ; valeur par défaut documentée.',
    source = 'market-engine, price_models.py::merton_step.', standard = 'F-MKT-02 ; R. C. Merton, Journal of Financial Economics 3(1-2), 1976.', updated_at = now()
WHERE code = 'jump-mean';
UPDATE glossary_terms SET method = 'Écart-type de la taille logarithmique d''un saut du modèle de Merton.', data_used = 'Réglé par l''administrateur ; valeur par défaut documentée.',
    source = 'market-engine, price_models.py::merton_step.', standard = 'F-MKT-02 ; R. C. Merton, Journal of Financial Economics 3(1-2), 1976.', updated_at = now()
WHERE code = 'jump-volatility';
UPDATE glossary_terms SET method = 'Écart-type annualisé des variations journalières du facteur de niveau β0 de la courbe de Nelson-Siegel.', data_used = 'Les facteurs de Nelson-Siegel ajustés chaque jour sur les courbes officielles enregistrées.',
    source = 'market-engine, paramètres des modèles de prix (simulation des taux).', standard = 'F-MKT-04 ; F. X. Diebold et C. Li, Journal of Econometrics 130(2), 2006.', updated_at = now()
WHERE code = 'level-volatility';
UPDATE glossary_terms SET method = 'Autour d''une prévision, des exemples voisins sont tirés, le modèle les prédit, et une régression linéaire pondérée par la proximité les imite ; ses coefficients sont les poids de LIME.', data_used = 'La prévision expliquée, ses variables et un échantillon de voisins tirés avec une graine fixe.',
    source = 'ai-service, trend_explanations.py et explication des décisions de l''agent (bibliothèque lime).', standard = 'F-AI-05 ; M. T. Ribeiro, S. Singh et C. Guestrin, « "Why Should I Trust You?" Explaining the Predictions of Any Classifier », ACM KDD, 2016.', updated_at = now()
WHERE code = 'lime';
UPDATE glossary_terms SET method = 'Niveau θ vers lequel le processus d''Ornstein-Uhlenbeck ramène le prix (ou son logarithme) d''une matière première.', data_used = 'Réglé par l''administrateur ; par défaut le prix de référence de l''instrument.',
    source = 'market-engine, price_models.py::ornstein_uhlenbeck_step.', standard = 'F-MKT-03 ; E. S. Schwartz, « The Stochastic Behavior of Commodity Prices », Journal of Finance 52(3), 1997.', updated_at = now()
WHERE code = 'long-term-price';
UPDATE glossary_terms SET method = 'Contrats classés du moins au plus risqué selon le tarif ; la courbe porte, pour chaque part de l''exposition, la part de la charge observée.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Contrats de test.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-05 ; E. W. Frees, G. Meyers et A. D. Cummings, JASA 106(495), 2011.', updated_at = now()
WHERE code = 'lorenz-curve';
UPDATE glossary_terms SET method = 'Ratio = sinistres / primes collectées, sur le portefeuille ou un groupe de contrats.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Primes du tarif retenu.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-08 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019.', updated_at = now()
WHERE code = 'loss-ratio';
UPDATE glossary_terms SET method = 'Écart-type de la provision Chain-Ladder, tiré de la dispersion des rapports de développement autour de leur moyenne, sans supposer de loi ; calculé par le paquet chainladder.', data_used = 'Les triangles livrés avec le paquet chainladder (RAA, GenIns, UK Motor) ou le triangle synthétique signalé.',
    source = 'risk-lab, provisionnement (domain/reserving.py, paquet chainladder).', standard = 'F-ACT-11 ; T. Mack, « Distribution-free Calculation of the Standard Error of Chain Ladder Reserve Estimates », ASTIN Bulletin 23(2), 1993.', updated_at = now()
WHERE code = 'mack-standard-error';
UPDATE glossary_terms SET method = 'Selon le calendrier de chaque place (heures de séance, jours fériés, fuseau), l''instrument est dit fermé hors séance ; le dernier cours reste celui de la clôture.', data_used = 'Les calendriers des places (data/seeds/calendriers) et l''heure du moment.',
    source = 'market-engine, calendriers des places ; core-api, ordres mis en attente.', standard = 'ADR-009 (catalogue élargi et calendriers) ; horaires publiés par chaque place.', updated_at = now()
WHERE code = 'market-closed';
UPDATE glossary_terms SET method = 'Paramètre κ des processus d''Ornstein-Uhlenbeck et de Vasicek : l''écart à l''équilibre se réduit de moitié en ln(2)/κ années.', data_used = 'Réglé par l''administrateur ; par défaut estimé ou documenté par instrument.',
    source = 'market-engine, price_models.py::ornstein_uhlenbeck_step.', standard = 'F-MKT-03 ; O. Vasicek, « An Equilibrium Characterization of the Term Structure », Journal of Financial Economics 5(2), 1977.', updated_at = now()
WHERE code = 'mean-reversion';
UPDATE glossary_terms SET method = 'Achat quand la clôture passe sous la bande basse de Bollinger (moyenne − k écarts-types), vente quand elle repasse au-dessus de sa moyenne mobile simple.', data_used = 'Les clôtures journalières de l''instrument ; période et largeur des bandes réglées.',
    source = 'market-engine, bibliothèque de stratégies (backtest/library.py).', standard = 'F-ANA-04 et F-STR-03 ; J. Bollinger, Bollinger on Bollinger Bands, McGraw-Hill, 2001.', updated_at = now()
WHERE code = 'mean-reversion-strategy';
UPDATE glossary_terms SET method = 'Parts w qui maximisent μ·w − (λ/2) wᵀΣw, avec Σw = 1, 0 ≤ w ≤ plafond, λ = 4 ; résolu par SLSQP.', data_used = 'Les rendements attendus du score des actifs et la covariance annuelle (Ledoit-Wolf sur 252 séances).',
    source = 'ai-service, portfolio_optimisation.py.', standard = 'F-AI-15 ; H. Markowitz, « Portfolio Selection », Journal of Finance 7(1), 1952.', updated_at = now()
WHERE code = 'mean-variance';
UPDATE glossary_terms SET method = 'Déviance de Poisson pour le nombre de sinistres, déviance gamma pour le coût, déviance de Tweedie pour la prime, calculées sur les contrats mis de côté.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Contrats de test.',
    source = 'risk-lab, pricing_models.py (scikit-learn).', standard = 'P. McCullagh et J. A. Nelder, Generalized Linear Models, 2e éd., Chapman & Hall, 1989.', updated_at = now()
WHERE code = 'model-deviance';
UPDATE glossary_terms SET method = 'Momentum(t) = clôture(t) / clôture(t − n) − 1 ; la stratégie reste investie tant qu''il est positif.', data_used = 'Les clôtures journalières de l''instrument.',
    source = 'market-engine, backtest/rules.py::momentum.', standard = 'F-STR-01 ; N. Jegadeesh et S. Titman, « Returns to Buying Winners and Selling Losers », Journal of Finance 48(1), 1993.', updated_at = now()
WHERE code = 'momentum';
UPDATE glossary_terms SET method = '10 000 journées tirées d''une loi normale multivariée (volatilités et corrélations estimées, décomposition de Cholesky, graine fixe) ; la VaR est le quantile de perte du portefeuille.', data_used = 'Les rendements journaliers des positions sur 252 séances (volatilités, corrélations) et les valeurs du jour.',
    source = 'market-engine, value_at_risk.py::monte_carlo_loss.', standard = 'F-RSK-04 ; P. Glasserman, Monte Carlo Methods in Financial Engineering, Springer, 2003, chap. 9.', updated_at = now()
WHERE code = 'monte-carlo-var';
UPDATE glossary_terms SET method = 'Achat quand la moyenne mobile simple courte passe au-dessus de la longue, vente quand elle repasse en dessous ; l''ordre s''exécute à l''ouverture de la séance suivante.', data_used = 'Les clôtures journalières de l''instrument ; périodes courte et longue réglées.',
    source = 'market-engine, bibliothèque de stratégies (backtest/library.py).', standard = 'F-ANA-01 et F-STR-03 ; J. J. Murphy, Technical Analysis of the Financial Markets, NYIF, 1999, chap. 9.', updated_at = now()
WHERE code = 'moving-average-crossover';
UPDATE glossary_terms SET method = 'Le portefeuille Mourabaha est repris du bilan publié ; sous un choc de taux, sa marge, fixée au contrat, ne bouge pas.', data_used = 'Les comptes publiés des banques islamiques (poste « Mourabaha »).',
    source = 'risk-lab, bank_panel.py et stress_chain.py (_margin_change).', standard = 'F-ST-06 ; AAOIFI, Shari''ah Standard No. 8, Murabahah.', updated_at = now()
WHERE code = 'murabaha';
UPDATE glossary_terms SET method = 'Marge nette = marge d''intérêt (ou de financement) / total actif, sur le bilan de fin d''année ; sous scénario, recalculée après le choc de taux.', data_used = 'Les comptes publiés de la banque (BCT, EBA, rapports annuels).',
    source = 'risk-lab, bank_panel.py et stress_chain.py.', standard = 'F-ST-01 et F-ST-06 ; FMI, Financial Soundness Indicators Compilation Guide, 2019.', updated_at = now()
WHERE code = 'net-margin';
UPDATE glossary_terms SET method = 'Encours des créances classées (impayés de plus de 90 jours ou douteux) divisé par l''encours brut des crédits ; sous scénario, projeté par le modèle satellite.', data_used = 'Les comptes publiés de la banque (BCT, EBA, Banque d''Angleterre) et, sous scénario, les variables macroéconomiques choquées.',
    source = 'risk-lab, bank_panel.py et stress_chain.py.', standard = 'F-ST-01 et F-ST-03 ; Banque centrale de Tunisie, circulaire 91-24 (classification des créances) ; FMI, Financial Soundness Indicators Compilation Guide, 2019.', updated_at = now()
WHERE code = 'npl-ratio';
UPDATE glossary_terms SET method = 'Valeur reprise telle que publiée par l''organisme, avec sa période, sa date de publication et le lien de sa source ; rien n''est estimé.', data_used = 'Les séries des organismes publics (BCT, NY Fed, BCE, OCDE, Banque mondiale, BEA, BLS).',
    source = 'market-engine, official-data (collecte des indicateurs).', standard = 'Règle d''or 19 (ADR-034, catégorie « officielle ») ; F-MAC-01.', updated_at = now()
WHERE code = 'official-statistic';
UPDATE glossary_terms SET method = 'Dérivées du prix de Black et Scholes : delta = ∂V/∂S, gamma = ∂²V/∂S², vega = ∂V/∂σ, theta = ∂V/∂t, rho = ∂V/∂r.', data_used = 'Les mêmes entrées que le prix : cours, prix d''exercice, échéance, volatilité historique, taux continu.',
    source = 'market-engine, black_scholes.py::option_greeks.', standard = 'F-OPT-02 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 19.', updated_at = now()
WHERE code = 'option-greeks';
UPDATE glossary_terms SET method = 'Prix de l''option au moment de l''achat, donné par Black et Scholes pour un call ou un put européen ; multiplié par la quantité, il est la perte maximale de l''acheteur.', data_used = 'Le cours de l''actif, le prix d''exercice, l''échéance, la volatilité historique et le taux de la devise.',
    source = 'market-engine, Option Lab (options/black_scholes.py).', standard = 'F-OPT-01 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., 2021, chap. 10 et 15.', updated_at = now()
WHERE code = 'option-premium';
UPDATE glossary_terms SET method = 'Séparation dans le temps : réglage sur les premières séances, jugement sur les suivantes seulement (walk-forward, avec purge de l''horizon de prévision).', data_used = 'Les séances de l''historique, découpées en fenêtres successives d''apprentissage et de test.',
    source = 'ai-service (walk_forward.py) et market-engine (couverture, paires).', standard = 'F-AI-02 ; M. López de Prado, Advances in Financial Machine Learning, Wiley, 2018, chap. 7.', updated_at = now()
WHERE code = 'out-of-sample';
UPDATE glossary_terms SET method = 'Un instrument traité de gré à gré n''a pas de place de cotation : il n''est pas placé sur la carte des places, et ses horaires sont ceux de son calendrier dans le catalogue.', data_used = 'Le catalogue des instruments (devises, emprunts d''État) et leur calendrier.',
    source = 'market-engine, catalogue et calendriers.', standard = 'ADR-009 ; Banque des règlements internationaux, Triennial Central Bank Survey (marché des changes de gré à gré).', updated_at = now()
WHERE code = 'over-the-counter';
UPDATE glossary_terms SET method = 'Écart réduit z = (écart du jour − moyenne) / écart-type, estimés sur la formation ; entrée au-delà du seuil, sortie au retour vers 0, frais du modèle d''exécution compris.', data_used = 'Les clôtures journalières des deux instruments (formation puis période de trading).',
    source = 'market-engine, pairs/model.py et pairs/engine.py.', standard = 'F-STR-07 et F-STR-08 ; E. Gatev, W. N. Goetzmann et K. G. Rouwenhorst, Review of Financial Studies 19(3), 2006.', updated_at = now()
WHERE code = 'pairs-trading';
UPDATE glossary_terms SET method = 'VaR = −(μ + z·σ) × valeur, avec μ et σ la moyenne et l''écart-type des rendements journaliers et z le quantile de la loi normale (−1,645 à 95 %).', data_used = 'Les rendements journaliers du portefeuille d''aujourd''hui sur 252 séances.',
    source = 'market-engine, value_at_risk.py::parametric_loss.', standard = 'F-RSK-03 ; J.P. Morgan/Reuters, RiskMetrics — Technical Document, 4e éd., 1996.', updated_at = now()
WHERE code = 'parametric-var';
UPDATE glossary_terms SET method = 'Part financée = dépôts participatifs / financements ; ces dépôts absorbent perte × part financée × (1 − α), le reste va à la banque.', data_used = 'Les comptes publiés des banques islamiques (comptes d''investissement).',
    source = 'risk-lab, stress_chain.py (shared_loss).', standard = 'F-ST-07 ; IFSB-15, Revised Capital Adequacy Standard, 2013 (comptes d''investissement à partage des profits).', updated_at = now()
WHERE code = 'participatory-deposits';
UPDATE glossary_terms SET method = 'Un ordre accepté reste en attente tant que la place est fermée ou que sa limite ou son seuil n''est pas atteint ; chaque nouveau cours le réexamine.', data_used = 'Les ordres du compte, les derniers cours et les calendriers des places.',
    source = 'core-api, module trading (OrderExecution).', standard = 'F-TRD-07 ; ADR-012 ; ADR-107 D2 (un ordre posé dans un autre mode est suspendu).', updated_at = now()
WHERE code = 'pending-order';
UPDATE glossary_terms SET method = 'Écart = taux(t) − taux(t − 1), affiché × 100 en points ; à distinguer de la variation relative (écart / ancien taux).', data_used = 'Les taux et pourcentages publiés (taux directeurs, inflation, chômage).',
    source = 'market-engine, official-data ; interface, formatage.', standard = 'F-MAC-01.', updated_at = now()
WHERE code = 'percentage-point';
UPDATE glossary_terms SET method = 'Valeur totale au dernier cours moins valeur totale à la clôture de la veille, en montant et en part de la valeur de la veille.', data_used = 'Les positions, les derniers cours, les clôtures de la veille et les taux de change.',
    source = 'core-api, PortfolioValuation.java et interface (tableau de bord).', standard = 'F-TRD-02 ; F-MKT-10 (variation depuis la clôture).', updated_at = now()
WHERE code = 'portfolio-day-change';
UPDATE glossary_terms SET method = 'Les ordres en attente sont annulés, les positions retirées sans être vendues et les liquidités remises au capital initial ; le journal garde tout.', data_used = 'Le portefeuille, ses ordres et ses positions.',
    source = 'core-api, module portfolio (PortfolioReset).', standard = 'ADR-012 D7.', updated_at = now()
WHERE code = 'portfolio-reset';
UPDATE glossary_terms SET method = 'Avant chaque ordre, le serveur recalcule les parts après l''ordre, les compare aux limites et donne un score de 0 à 100 ; l''aperçu de l''écran n''autorise rien.', data_used = 'La composition du portefeuille, l''ordre envisagé, les limites en vigueur et la VaR.',
    source = 'core-api, module risk (PreTradeEvaluation.java).', standard = 'F-RSK-11 ; RSK-01.', updated_at = now()
WHERE code = 'pre-trade-check';
UPDATE glossary_terms SET method = 'Chargement = prime commerciale − prime pure, soit prime commerciale × (frais + bénéfice).', data_used = 'La prime pure et les chargements réglés à l''écran.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-04 ; S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019.', updated_at = now()
WHERE code = 'premium-loading';
UPDATE glossary_terms SET method = 'Marge = primes collectées − sinistres attendus, sur le portefeuille de contrats.', data_used = 'Les contrats d''assurance automobile freMTPL2 (CASdatasets, échantillon de 100 000 contrats) : exposition, caractéristiques, sinistres. Primes du tarif retenu.',
    source = 'risk-lab, tarification actuarielle (pricing_models.py, domain/pricing.py).', standard = 'F-ACT-08.', updated_at = now()
WHERE code = 'premium-margin';
UPDATE glossary_terms SET method = 'Valeur totale (liquidités + valeur investie) moins capital initial ; repart de zéro à une réinitialisation.', data_used = 'Les liquidités, les positions au dernier cours et le capital initial du portefeuille.',
    source = 'core-api, PortfolioSummary.java.', standard = 'F-TRD-02.', updated_at = now()
WHERE code = 'profit-since-start';
UPDATE glossary_terms SET method = 'Chiffres recopiés du document déposé (rapport annuel, 10-K, ESEF), avec l''exercice, la page ou la balise XBRL et le lien.', data_used = 'Les dépôts officiels : SEC EDGAR (10-K), ESEF, rapports annuels des banques.',
    source = 'market-engine (fondamentaux) et risk-lab (banques).', standard = 'Règle d''or 19 (catégorie « officielle ») ; Règlement délégué (UE) 2019/815 (format ESEF) ; SEC, Form 10-K.', updated_at = now()
WHERE code = 'published-accounts';
UPDATE glossary_terms SET method = 'Prime pure = fréquence annuelle attendue × coût moyen attendu d''un sinistre, par contrat ; estimées par deux modèles séparés.', data_used = 'Les contrats du jeu actuariel, leurs sinistres (nombre et montant) et leur exposition.',
    source = 'risk-lab, tarification actuarielle.', standard = 'S. A. Klugman, H. H. Panjer et G. E. Willmot, Loss Models, 5e éd., Wiley, 2019 ; modèle fréquence-coût.', updated_at = now()
WHERE code = 'pure-premium';
UPDATE glossary_terms SET method = 'À l''échéance, le put vaut max(K − S, 0) ; avant, son prix est celui de Black et Scholes ; le gain net retire la prime payée.', data_used = 'Le cours de l''actif, le prix d''exercice choisi, l''échéance, la volatilité historique et le taux de la devise.',
    source = 'market-engine, Option Lab (options/black_scholes.py).', standard = 'F-OPT-01 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 10.', updated_at = now()
WHERE code = 'put-option';
UPDATE glossary_terms SET method = 'DV01 = duration modifiée × prix × 0,0001 × quantité : la perte pour une hausse de 1 point de base de tous les taux.', data_used = 'Les obligations détenues, leur prix, leur duration modifiée et leur quantité.',
    source = 'market-engine, risk_service.py::_bond_risk.', standard = 'F-RSK-10 ; F. J. Fabozzi, Bond Markets, Analysis, and Strategies, 10e éd., Pearson, 2021.', updated_at = now()
WHERE code = 'rate-sensitivity';
UPDATE glossary_terms SET method = 'Cours relevé chez le fournisseur par intervalles et publié avec l''heure du cours chez lui ; le délai propre de la place est affiché quand il est publié.', data_used = 'Les cotations de Yahoo Finance (actions, indices, devises, matières premières) et de la BCT (dinar).',
    source = 'market-engine, real_delayed_feed.py (mode Réel différé).', standard = 'ADR-010 et ADR-034 (catégorie « cotation différée ») ; règle d''or 19.', updated_at = now()
WHERE code = 'real-delayed';
UPDATE glossary_terms SET method = 'À chaque vente : part du flux de la vente (montant moins frais, en devise du portefeuille) moins la part de la base de coût libérée (coût moyen pondéré) ; comprend les frais et l''effet de change.', data_used = 'Les exécutions de vente, la base de coût de la position et les taux de change du moment.',
    source = 'core-api, Position.java et PortfolioLedgerService.', standard = 'F-TRD-09 ; méthode du coût moyen pondéré.', updated_at = now()
WHERE code = 'realized-pnl';
UPDATE glossary_terms SET method = 'Chaque montant d''une autre devise est converti au taux du moment (paire directe, inverse ou croisée par le dollar), et la conversion est tracée.', data_used = 'Les taux de change du fil (Yahoo Finance, BCT pour le dinar).',
    source = 'core-api, CurrencyCrossing.java et PortfolioValuation.java.', standard = 'F-TRD-01 ; ISO 4217 (codes des devises) ; CLAUDE.md § 9.', updated_at = now()
WHERE code = 'reference-currency';
UPDATE glossary_terms SET method = 'À chaque séance, l''agent choisit acheter, vendre ou conserver ; sa récompense est ln(V1/V0) moins une pénalité sur toute nouvelle baisse maximale ; il apprend une politique (PPO ou DQN).', data_used = 'L''historique de l''instrument (années d''entraînement, puis une année de test) et le modèle d''exécution unique.',
    source = 'ai-service, trading_environment.py et trading_agent.py (Gymnasium, Stable-Baselines3).', standard = 'F-AI-17 ; R. S. Sutton et A. G. Barto, Reinforcement Learning: An Introduction, 2e éd., MIT Press, 2018.', updated_at = now()
WHERE code = 'reinforcement-learning';
UPDATE glossary_terms SET method = 'Secondes rejouées par seconde réelle, de 1 à 1 000 ; une séance de New York (6 h 30) dure 23,4 s à ×1 000.', data_used = 'Le réglage de l''administrateur.',
    source = 'market-engine, ReplayClock (mode Rejeu historique).', standard = 'F-MKT-16 et F-ADM-04.', updated_at = now()
WHERE code = 'replay-speed';
UPDATE glossary_terms SET method = 'Dernier taux directeur publié de la banque centrale de la devise (taux effectif des fonds fédéraux pour le dollar), ramené à la période des rendements.', data_used = 'Les publications de la NY Fed (EFFR), de la BCE et de la BCT, avec leur date.',
    source = 'market-engine, collecte des indicateurs officiels.', standard = 'F-RSK-05 ; Federal Reserve Bank of New York, Effective Federal Funds Rate, méthodologie publiée.', updated_at = now()
WHERE code = 'risk-free-rate';
UPDATE glossary_terms SET method = 'Part du portefeuille après l''ordre comparée à deux seuils par limite : avertissement (feu orange, ordre possible) et blocage (ordre qui alourdit la part refusé).', data_used = 'Les limites en vigueur (plateforme et compte), la composition avant et après l''ordre, la VaR.',
    source = 'core-api, module risk (PreTradeEvaluation).', standard = 'F-RSK-11 ; Comité de Bâle, Principles for effective risk data aggregation and risk reporting (BCBS 239), 2013.', updated_at = now()
WHERE code = 'risk-limit';
UPDATE glossary_terms SET method = 'Parts telles que chaque ligne porte 1/n du risque total, trouvées par descente cyclique sur les coordonnées.', data_used = 'La covariance annuelle des lignes (Ledoit-Wolf sur 252 rendements logarithmiques).',
    source = 'ai-service, portfolio_optimisation.py.', standard = 'F-AI-14 ; S. Maillard, T. Roncalli et J. Teïletche, Journal of Portfolio Management 36(4), 2010.', updated_at = now()
WHERE code = 'risk-parity';
UPDATE glossary_terms SET method = 'Contribution de chaque ligne au risque du portefeuille : poids × (covariance × poids) de la ligne / variance du portefeuille ; les parts font 100 %.', data_used = 'Les poids des positions et la covariance annuelle (Ledoit-Wolf sur 252 rendements logarithmiques).',
    source = 'ai-service, portfolio_optimisation.py (parité de risque) et décomposition d''une proposition.', standard = 'F-AI-14 et F-AI-20 ; S. Maillard, T. Roncalli et J. Teïletche, « The Properties of Equally Weighted Risk Contribution Portfolios », Journal of Portfolio Management 36(4), 2010.', updated_at = now()
WHERE code = 'risk-share';
UPDATE glossary_terms SET method = 'Capital(t) = capital de départ + t × primes nettes − charge cumulée ; part des simulations où il touche zéro une fin d''année, avec son intervalle de Wilson.', data_used = 'Le nombre de contrats, la fréquence, la loi lognormale des coûts, la franchise, le plafond et le capital réglés.',
    source = 'risk-lab, domain/ruin.py (Monte Carlo, graine fixée).', standard = 'F-ACT-14 et F-ACT-15 ; S. Asmussen et H. Albrecher, Ruin Probabilities, 2e éd., World Scientific, 2010.', updated_at = now()
WHERE code = 'ruin-probability';
UPDATE glossary_terms SET method = 'Compte des services dont la dernière sonde Prometheus (up) répond, sur le nombre de services surveillés ; la disponibilité sur 24 h est la part des relevés où le service répondait.', data_used = 'Les relevés up de Prometheus pour chaque service.',
    source = 'Prometheus et core-api (PrometheusPlatformMetrics.java).', standard = 'Google, Site Reliability Engineering, O''Reilly, 2016, chap. 4 (objectifs de disponibilité).', updated_at = now()
WHERE code = 'service-availability';
UPDATE glossary_terms SET method = 'Valeur de Shapley de chaque variable dans la prévision : sa contribution moyenne sur toutes les coalitions de variables ; base + somme des contributions = prévision.', data_used = 'La prévision expliquée, ses variables et le jeu de référence du modèle (TreeExplainer pour les arbres, KernelExplainer sinon).',
    source = 'ai-service, trend_explanations.py et explication des décisions de l''agent (bibliothèque shap).', standard = 'F-AI-05 et F-AI-19 ; S. M. Lundberg et S.-I. Lee, NeurIPS 30, 2017 ; L. S. Shapley, « A Value for n-Person Games », 1953.', updated_at = now()
WHERE code = 'shap-value';
UPDATE glossary_terms SET method = 'Fermée : un ordre de vente ne peut pas dépasser la quantité détenue ; le domaine compte déjà en quantités signées.', data_used = 'La quantité détenue de la position au moment de l''ordre.',
    source = 'core-api, module trading (contrôle de l''ordre).', standard = 'ADR-012 D1 ; F-TRD-09 (quantités signées).', updated_at = now()
WHERE code = 'short-selling';
UPDATE glossary_terms SET method = 'Prix produit à chaque pas par le modèle de l''instrument : GBM, Merton à sauts, Ornstein-Uhlenbeck ou Nelson-Siegel pour les taux, chocs corrélés par Cholesky.', data_used = 'Les paramètres réglés par l''administrateur et le dernier prix ; aucune cotation.',
    source = 'market-engine, price_models.py (mode Simulé).', standard = 'F-MKT-01 à F-MKT-05 ; règle d''or 19 (catégorie « simulée », étiquette « Simulé »).', updated_at = now()
WHERE code = 'simulated-price';
UPDATE glossary_terms SET method = 'Écart-type annualisé des variations journalières du facteur de pente β1 de la courbe de Nelson-Siegel.', data_used = 'Les facteurs de Nelson-Siegel ajustés chaque jour sur les courbes officielles enregistrées.',
    source = 'market-engine, paramètres des modèles de prix (simulation des taux).', standard = 'F-MKT-04 ; F. X. Diebold et C. Li, Journal of Econometrics 130(2), 2006.', updated_at = now()
WHERE code = 'slope-volatility';
UPDATE glossary_terms SET method = 'Fonds propres réglementaires divisés par les actifs pondérés par les risques (crédit, marché, opérationnel) ; seuil de 10 % en Tunisie.', data_used = 'Les comptes publiés de la banque et, sous scénario, les pertes et actifs pondérés projetés.',
    source = 'risk-lab, bank_panel.py et stress_chain.py.', standard = 'F-ST-01 ; Banque centrale de Tunisie, circulaire 2018-06 (normes d''adéquation des fonds propres) ; Comité de Bâle, Bâle III, 2010 (révisé 2011).', updated_at = now()
WHERE code = 'solvency-ratio';
UPDATE glossary_terms SET method = '(252 × rendement journalier moyen − taux sans risque) ÷ semi-écart à la baisse annualisé : racine de la moyenne des carrés des écarts négatifs au taux sans risque journalier, × √252.', data_used = 'Les rendements journaliers du portefeuille d''aujourd''hui sur 252 séances et le taux directeur de sa devise (0 sans taux suivi, dit à l''écran).',
    source = 'market-engine, risk_metrics.py::sortino_ratio.', standard = 'F-RSK-05 ; F. A. Sortino et L. N. Price, « Performance Measurement in a Downside Risk Framework », Journal of Investing 3(3), 1994.', updated_at = now()
WHERE code = 'sortino-ratio';
UPDATE glossary_terms SET method = 'Gain à l''échéance = |S − K| − primes du call et du put ; deux seuils de rentabilité : K ± somme des primes.', data_used = 'Le cours, le prix d''exercice, l''échéance, la volatilité historique et le taux (primes de Black et Scholes).',
    source = 'market-engine, Option Lab (options/strategies.py).', standard = 'F-OPT-04 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 12.', updated_at = now()
WHERE code = 'straddle';
UPDATE glossary_terms SET method = 'Choisi par l''utilisateur dans l''Option Lab ; il entre dans le prix (Black et Scholes) et dans le gain à l''échéance.', data_used = 'Le prix d''exercice saisi et le cours de l''actif.',
    source = 'market-engine, Option Lab (options/black_scholes.py).', standard = 'F-OPT-01 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 10.', updated_at = now()
WHERE code = 'strike-price';
UPDATE glossary_terms SET method = 'Chaque instrument du catalogue reçoit un code unique, repris du symbole de sa place quand il existe.', data_used = 'Le catalogue des instruments de Floorlight.',
    source = 'market-engine, catalogue (CatalogueRepository).', standard = 'ADR-009 (catalogue élargi) ; convention interne de Floorlight.', updated_at = now()
WHERE code = 'symbol';
UPDATE glossary_terms SET method = 'Clôtures reconstruites à rebours depuis le prix de référence par le modèle de l''instrument, avec une graine fixe ; volume nul ; étiquetées « Synthétique ».', data_used = 'Le prix de référence de l''instrument, sa volatilité et ses corrélations par défaut.',
    source = 'market-engine, synthetic_history.py.', standard = 'F-MKT-12 ; règle d''or 6 (étiquette « Synthétique »).', updated_at = now()
WHERE code = 'synthetic-history';
UPDATE glossary_terms SET method = 'Une ligne par mouvement de liquidités (capital, achat, vente, frais, réinitialisation), avec les liquidités après ; une base refuse toute modification ou suppression (déclencheur).', data_used = 'Les mouvements du portefeuille, dans leur ordre d''écriture.',
    source = 'core-api, PortfolioTransactions (table en ajout seul).', standard = 'SEC-04 ; ADR-012 D7 ; principe comptable du journal à entrées non effaçables.', updated_at = now()
WHERE code = 'transaction-journal';
UPDATE glossary_terms SET method = 'Valeur au dernier cours, convertie au taux du moment, moins la base de coût de la quantité ouverte (frais d''achat compris), en montant et en pourcentage de la base.', data_used = 'Les positions ouvertes, leurs bases de coût, les derniers cours et les taux de change.',
    source = 'core-api, PortfolioValuation.java (PositionView).', standard = 'F-TRD-11 ; F-TRD-09 (base de coût).', updated_at = now()
WHERE code = 'unrealized-pnl';
UPDATE glossary_terms SET method = 'Gain à l''échéance = gain de l''option achetée − gain de l''option vendue − prime nette ; gain et perte plafonnés par l''écart entre les deux prix d''exercice.', data_used = 'Les deux prix d''exercice, l''échéance, le cours, la volatilité historique et le taux (primes de Black et Scholes).',
    source = 'market-engine, Option Lab (options/strategies.py).', standard = 'F-OPT-04 ; J. C. Hull, Options, Futures, and Other Derivatives, 11e éd., Pearson, 2021, chap. 12.', updated_at = now()
WHERE code = 'vertical-spread';
UPDATE glossary_terms SET method = 'Taux zéro de chaque échéance ajustés par la forme de Nelson-Siegel (niveau, pente, courbure) sur les taux officiels publiés du jour.', data_used = 'Les courbes publiées par le Trésor américain, la BCE et la Bundesbank, avec leur date.',
    source = 'market-engine, official_curve_provider.py.', standard = 'F-MKT-04 ; C. R. Nelson et A. F. Siegel, « Parsimonious Modeling of Yield Curves », Journal of Business 60(4), 1987.', updated_at = now()
WHERE code = 'yield-curve';
UPDATE glossary_terms SET definition = 'Prix payé par l''acheteur d''une option, call ou put, à son vendeur ; c''est tout ce que l''acheteur peut perdre.', updated_at = now()
WHERE code = 'option-premium';

-- Chaque fiche visée existe et est maintenant complète
DO $$
BEGIN
    IF (SELECT count(*) FROM glossary_terms WHERE code IN ('active-clients', 'agent-confidence', 'audit-fingerprint', 'basis-point', 'benchmark-index', 'beta', 'black-scholes', 'bond', 'bornhuetter-ferguson', 'breakeven-price', 'buy-and-hold', 'calibration-curve', 'call-option', 'central-bank', 'chain-ladder', 'claim-frequency', 'claim-probability', 'commercial-premium', 'commodity', 'competition-score', 'computed-price', 'concentration-index', 'confidence-level', 'correlation', 'cost-basis', 'cost-of-risk', 'coverage-limit', 'covered-call', 'cross-rate', 'curvature-volatility', 'daily-orders', 'dashboard-briefing', 'data-fingerprint', 'data-source-state', 'delta-hedging', 'demo-data', 'development-triangle', 'disposition-effect', 'drift', 'duration', 'educational-content', 'ema', 'equity', 'equity-curve', 'error-ratio', 'example-data', 'expected-shortfall', 'feature-importance', 'fictional-world', 'fiscal-year', 'formation-period', 'gini-index', 'hedge-ratio', 'hedging', 'historical-data', 'historical-replay', 'historical-simulation', 'historical-var', 'ibnr-reserve', 'ijara', 'insurance-deductible', 'insurance-exposure', 'invested-value', 'isolation-depth', 'jump-intensity', 'jump-mean', 'jump-volatility', 'level-volatility', 'lime', 'long-term-price', 'lorenz-curve', 'loss-ratio', 'mack-standard-error', 'market-closed', 'mean-reversion', 'mean-reversion-strategy', 'mean-variance', 'model-deviance', 'momentum', 'monte-carlo-var', 'moving-average-crossover', 'murabaha', 'net-margin', 'npl-ratio', 'official-statistic', 'option-greeks', 'option-premium', 'out-of-sample', 'over-the-counter', 'pairs-trading', 'parametric-var', 'participatory-deposits', 'pending-order', 'percentage-point', 'portfolio-day-change', 'portfolio-reset', 'pre-trade-check', 'premium-loading', 'premium-margin', 'profit-since-start', 'published-accounts', 'pure-premium', 'put-option', 'rate-sensitivity', 'real-delayed', 'realized-pnl', 'reference-currency', 'reinforcement-learning', 'replay-speed', 'risk-free-rate', 'risk-limit', 'risk-parity', 'risk-share', 'ruin-probability', 'service-availability', 'shap-value', 'short-selling', 'simulated-price', 'slope-volatility', 'solvency-ratio', 'sortino-ratio', 'straddle', 'strike-price', 'symbol', 'synthetic-history', 'transaction-journal', 'unrealized-pnl', 'vertical-spread', 'yield-curve')
        AND method IS NOT NULL AND data_used IS NOT NULL AND source IS NOT NULL AND standard IS NOT NULL)
        <> 129 THEN
        RAISE EXCEPTION 'Fiches du glossaire incomplètes après V98';
    END IF;
END $$;
