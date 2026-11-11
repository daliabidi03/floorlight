-- Lot G (EXT-77, EXT-78) : les termes de Stratégies et de l'Agent IA disent comment, sur
-- quelles données, d'où et selon quelle norme.

UPDATE glossary_terms
SET method = $$La stratégie rejoue l'historique jour par jour : décision à la clôture avec les seuls cours connus, exécution à l'ouverture suivante par le modèle d'exécution, valeur à chaque clôture.$$,
    data_used = $$Les bougies d'un jour de l'instrument (réelles importées, ou synthétiques signalées), le capital et les règles de la stratégie.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-STR-03 ; même modèle d'exécution que les ordres (ADR-002 D7).$$,
    updated_at = now()
WHERE code = 'backtest';

UPDATE glossary_terms
SET method = $$Valeur finale ÷ valeur de départ − 1, coûts compris.$$,
    data_used = $$La courbe de valeur, une valeur par séance.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$Rendement simple (CLAUDE.md §9) ; F-STR-03.$$,
    updated_at = now()
WHERE code = 'period-return';

UPDATE glossary_terms
SET method = $$(1 + rendement total)^(252 ÷ nombre de séances) − 1.$$,
    data_used = $$Le rendement total et le nombre de séances de la période.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-STR-02 ; 252 séances par an (CLAUDE.md §9).$$,
    updated_at = now()
WHERE code = 'annualized-return';

UPDATE glossary_terms
SET method = $$(Rendement moyen annualisé − taux sans risque) ÷ volatilité annualisée ; taux sans risque de 0 dans le backtest.$$,
    data_used = $$Les rendements quotidiens de la courbe de valeur.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-RSK-05 ; W. Sharpe, 1966 et 1994.$$,
    updated_at = now()
WHERE code = 'sharpe-ratio';

UPDATE glossary_terms
SET method = $$La plus forte chute de la valeur depuis son plus haut précédent, en pourcentage.$$,
    data_used = $$La courbe de valeur, une valeur par séance.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-RSK-06 ; un nombre positif est une baisse.$$,
    updated_at = now()
WHERE code = 'max-drawdown';

UPDATE glossary_terms
SET method = $$Le moteur ne donne à la stratégie que les cours déjà connus à la clôture ; sa décision s'exécute le lendemain. Un test vérifie qu'un cours futur changé ne change aucune décision passée.$$,
    data_used = $$Les bougies d'un jour, lues jusqu'à la séance en cours seulement.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-STR-03 ; test test_look_ahead.py.$$,
    updated_at = now()
WHERE code = 'look-ahead-bias';

UPDATE glossary_terms
SET method = $$L'écran avertit si le Sharpe des séances gardées vaut moins de la moitié de celui des séances vues pour régler, ou si le Sharpe dégonflé reste sous 95 %.$$,
    data_used = $$Les rendements des séances vues et des séances gardées, et les essais du réglage.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-EXT-02 ; Bailey et López de Prado, 2014.$$,
    updated_at = now()
WHERE code = 'overfitting';

UPDATE glossary_terms
SET method = $$La probabilité que le meilleur Sharpe des essais dépasse ce que le hasard donnerait parmi autant d'essais, compte tenu de l'asymétrie et des queues des rendements.$$,
    data_used = $$Le Sharpe de chaque essai, le nombre de séances, l'asymétrie et le kurtosis des rendements.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-EXT-01 ; Bailey et López de Prado, The Deflated Sharpe Ratio, 2014.$$,
    updated_at = now()
WHERE code = 'deflated-sharpe';

UPDATE glossary_terms
SET method = $$Des blocs de 20 séances consécutives sont tirés au hasard, avec remise, jusqu'à couvrir la période, pour fabriquer d'autres histoires plausibles.$$,
    data_used = $$Les écarts d'ouverture et de séance de l'historique de l'instrument.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-EXT-03 ; Künsch, 1989 (bootstrap par blocs).$$,
    updated_at = now()
WHERE code = 'block-bootstrap';

UPDATE glossary_terms
SET method = $$Le montant virtuel donné au départ ; le backtest achète tout ce qu'il permet, en lots entiers.$$,
    data_used = $$Le capital choisi dans le formulaire.$$,
    source = $$Votre réglage, gardé avec le résultat.$$,
    standard = $$Argent virtuel (ADR-012) ; F-STR-03.$$,
    updated_at = now()
WHERE code = 'initial-capital';

UPDATE glossary_terms
SET method = $$Liquidités + quantité détenue × dernier cours, à chaque clôture.$$,
    data_used = $$Les liquidités, la position et les cours de clôture.$$,
    source = $$market-engine, moteur de backtest (domain/backtest), sur l'historique de l'instrument.$$,
    standard = $$F-STR-03.$$,
    updated_at = now()
WHERE code = 'total-value';

UPDATE glossary_terms
SET method = $$Signalé quand au moins 10 positions sont fermées en 7 jours glissants, ou quand les frais dépassent 30 % des gains avant frais.$$,
    data_used = $$Les positions fermées, leurs frais et leurs gains.$$,
    source = $$core-api (habitudes de trading) ; le backtest compte ses transactions.$$,
    standard = $$F-EXT-05.$$,
    updated_at = now()
WHERE code = 'overtrading';
