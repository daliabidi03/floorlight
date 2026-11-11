-- Lot E (EXT-73) : les valeurs de Marchés qui n'avaient pas de terme, et les cinq modèles de la
-- tendance prévue par l'IA. Chacun avec sa définition, un exemple chiffré et ses quatre réponses.

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('arima-model', 'ARTIFICIAL_INTELLIGENCE', $$Modèle ARIMA(1,0,0)$$,
        $$Modèle statistique des séries temporelles : le rendement de demain ressemble à celui d'aujourd'hui, ramené vers sa moyenne. Simple, il s'explique entièrement.$$,
        $$Moyenne 0,04 %, persistance 0,1, rendement du jour 1,04 % : prévision des 5 séances +0,31 %.$$,
        $$Construit avec statsmodels sur les rendements quotidiens : prévision = 5 × moyenne + (rendement du jour − moyenne) × (φ + φ² + … + φ⁵). Entraîné en walk-forward ; utilisé s'il a la plus petite erreur des modèles appris.$$,
        $$Les rendements logarithmiques quotidiens de l'instrument.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$Box et Jenkins (1970) ; F-AI-04. Validation walk-forward : 252 séances d'apprentissage, blocs de 63 séances, purge de 5 (F-AI-02), graine fixée.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('xgboost-model', 'ARTIFICIAL_INTELLIGENCE', $$Modèle XGBoost$$,
        $$Une forêt d'arbres de décision construits l'un après l'autre, chacun corrigeant les erreurs des précédents. Il capte des effets qu'une droite ne voit pas.$$,
        $$150 arbres de profondeur 3, appris sur 252 séances, puis réappris toutes les 63 séances.$$,
        $$Construit avec la bibliothèque XGBoost : 150 arbres de profondeur 3, sur les variables du jour. Entraîné en walk-forward ; expliqué par SHAP (TreeExplainer) ; utilisé s'il a la plus petite erreur des modèles appris.$$,
        $$Rendements sur 1, 5 et 20 séances, volatilité, RSI, écarts aux moyennes de 20 et 50 séances, volume relatif.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$Chen et Guestrin, XGBoost, 2016 ; F-AI-04. Validation walk-forward : 252 séances d'apprentissage, blocs de 63 séances, purge de 5 (F-AI-02), graine fixée.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('xgboost-sentiment-model', 'ARTIFICIAL_INTELLIGENCE', $$Modèle XGBoost avec sentiment$$,
        $$Le même XGBoost, avec deux variables de plus : le ton des actualités de l'actif et du marché sur les 7 jours d'avant. Il dit si les actualités améliorent la prévision.$$,
        $$Sentiment de l'actif sur 7 jours : 2 titres à +0,6 et 1 à −0,3 donnent (1,2 − 0,3) / 3 = +0,3.$$,
        $$Construit comme XGBoost, plus le sentiment connu avant la séance (le jour même est exclu pour ne pas lire l'avenir). Entraîné en walk-forward ; comparé au XGBoost sans sentiment sur les mêmes séances.$$,
        $$Les variables du XGBoost et le score des titres d'actualité des 7 jours précédents.$$,
        $$Calculé par ai-service ; titres lus par FinBERT (anglais) ou une régression logistique TF-IDF (français), cotations Yahoo Finance.$$,
        $$F-AI-13 ; FinBERT (Araci, 2020). Validation walk-forward : 252 séances d'apprentissage, blocs de 63 séances, purge de 5 (F-AI-02), graine fixée.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('lstm-model', 'ARTIFICIAL_INTELLIGENCE', $$Modèle LSTM$$,
        $$Un réseau de neurones à mémoire : il lit les 20 dernières séances dans l'ordre et en tire la tendance des 5 séances à venir.$$,
        $$Une couche de 16 unités, des séquences de 20 séances, 20 passages sur les données d'apprentissage.$$,
        $$Construit avec PyTorch : une couche LSTM de 16 unités, séquences de 20 séances, 20 époques, graine fixée. Entraîné en walk-forward ; expliqué par SHAP (KernelExplainer) ; utilisé s'il a la plus petite erreur des modèles appris.$$,
        $$Les variables du jour sur les 20 dernières séances.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$Hochreiter et Schmidhuber, Long Short-Term Memory, 1997 ; F-AI-04. Validation walk-forward : 252 séances d'apprentissage, blocs de 63 séances, purge de 5 (F-AI-02), graine fixée.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('expected-price', 'ARTIFICIAL_INTELLIGENCE', $$Prix attendu$$,
        $$Le dernier cours prolongé par la variation que prévoit le modèle retenu sur les 5 prochaines séances. Une estimation, avec son intervalle, jamais une promesse.$$,
        $$Cours 70,85 USD, variation prévue +0,31 % : prix attendu 71,07 USD.$$,
        $$Dernière clôture × e^(rendement logarithmique prévu), soit la clôture × (1 + variation prévue).$$,
        $$La dernière clôture et la prévision du modèle retenu.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$F-AI-04 ; rendements logarithmiques pour calculer, simples pour afficher (CLAUDE.md §9).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('model-features', 'ARTIFICIAL_INTELLIGENCE', $$Variables du modèle$$,
        $$Ce que le modèle regarde chaque jour pour prévoir : rendements récents, volatilité, RSI, écarts aux moyennes, volume relatif. Toutes viennent des séances déjà connues.$$,
        $$Rendement des 5 dernières séances : ln(105 / 100) = 4,9 %.$$,
        $$Calculées chaque jour sur les seules séances passées : rendements sur 1, 5 et 20 séances, écart type des 20 derniers rendements, RSI sur 14 séances, cours ÷ moyenne de 20 et de 50 séances − 1, volume ÷ moyenne des 20 derniers.$$,
        $$Les clôtures et les volumes de l'instrument.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$F-AI-01 ; un test vérifie que changer une clôture future ne change aucune variable du jour.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('unusual-session', 'ARTIFICIAL_INTELLIGENCE', $$Séance inhabituelle$$,
        $$Une séance qui sort de l'ordinaire : un écart au-delà de 3 écarts types, ou une séance qu'Isolation Forest isole trop vite. Le tableau dit qui l'a repérée.$$,
        $$Rendement de +5 % quand les 60 séances d'avant variaient de ±1 % : z-score de 4,96, séance signalée.$$,
        $$Deux détecteurs sur les mêmes séances : le z-score du rendement (au-delà de 3) et Isolation Forest (1 % des séances). La séance est expliquée par SHAP.$$,
        $$Les rendements, la volatilité, le RSI, les écarts aux moyennes et le volume relatif de chaque séance.$$,
        $$Calculé par ai-service sur les cotations de l'instrument (Yahoo Finance) ; chaque version est enregistrée dans MLflow.$$,
        $$F-AI-07 (z-score sur 60 séances, seuil 3) et F-AI-08 (Isolation Forest de 100 arbres, réentraînée chaque trimestre ; Liu, Ting et Zhou, ICDM 2008).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('economic-calendar', 'MACROECONOMICS', $$Calendrier économique$$,
        $$Les prochaines publications officielles qui font bouger les marchés : croissance, inflation, emploi, décisions de taux. L'heure est donnée dans votre fuseau, quand la source la publie.$$,
        $$Une publication annoncée à 13:30 UTC s'affiche à 14:30 à Paris en hiver (UTC+1).$$,
        $$Les calendriers officiels sont lus dans leurs fichiers publics (iCalendar ou page web), puis triés par date ; une heure n'est affichée que si la source la publie, et le compte à rebours la suit.$$,
        $$Les dates et heures annoncées par chaque institution.$$,
        $$Réserve fédérale (FOMC), BCE, Eurostat, Bureau of Economic Analysis, Banque nationale suisse et INS ; BLS, Banque d'Angleterre, Banque du Japon et BCT sont seulement cités, avec leur lien.$$,
        $$Format iCalendar (RFC 5545) quand la source le publie ; heures stockées en UTC, affichées dans votre fuseau.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('price-alert', 'TRADING', $$Alerte de prix$$,
        $$Un seuil que vous fixez, au-dessus ou au-dessous du cours : quand une cotation le franchit, une notification vous prévient, une seule fois.$$,
        $$Alerte à 100 USD au-dessus d'une action à 98 USD : la notification part quand une cotation atteint 100 USD.$$,
        $$Chaque cotation reçue est comparée aux seuils actifs de l'instrument ; au premier franchissement, la notification part et l'alerte s'éteint. 20 alertes actives au plus ; un seuil déjà franchi est refusé.$$,
        $$Les cotations en direct de l'instrument.$$,
        $$Le fil des prix de Floorlight (Yahoo Finance en différé, ou le moteur en mode Simulé), vérifié par core-api.$$,
        $$Notifications de Floorlight (ADR-052 D4) ; un prix différé garde son retard.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('nelson-siegel-curve', 'BONDS', $$Courbe de Nelson-Siegel$$,
        $$Une formule à quatre réglages qui dessine toute la courbe des taux : niveau, pente, courbure et forme. Le laboratoire montre le prix de l'obligation sur votre courbe.$$,
        $$Niveau 4 %, pente −1 %, courbure 0, forme τ de 1,5 an : taux à 10 ans de 4 % − 1 % × 0,15 = 3,85 %.$$,
        $$taux(m) = β0 + β1 × (1 − e^(−m/τ)) / (m/τ) + β2 × [(1 − e^(−m/τ)) / (m/τ) − e^(−m/τ)] ; le prix actualise chaque flux de l'obligation à ce taux plus l'écart de crédit.$$,
        $$Vos réglages et les flux de l'obligation ; au départ, la dernière courbe officielle de l'émetteur.$$,
        $$Courbes officielles : Trésor américain, Bundesbank (taux zéro des titres fédéraux) et BCE (courbe AAA de la zone euro).$$,
        $$Nelson et Siegel, 1987 (F-MKT-04) ; prix d'une obligation à taux fixe (F-MKT-06).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('vasicek-model', 'BONDS', $$Modèle de Vasicek$$,
        $$Une autre façon de dessiner la courbe : partir du taux court d'aujourd'hui et de la vitesse à laquelle il revient vers sa moyenne de long terme.$$,
        $$Taux court 3 %, taux long 5 %, vitesse 1, sans volatilité : taux à 1 an de 5 % − 2 % × 0,632 = 3,74 %.$$,
        $$B(t) = (1 − e^(−a t)) / a ; R∞ = b − σ² / (2 a²) ; taux(t) = R∞ + (r − R∞) × B(t) / t + σ² / (4 a) × B(t)² / t.$$,
        $$Vos réglages : taux court r, taux long b, vitesse a et volatilité σ.$$,
        $$Calculé par le moteur de marché ; les prix du laboratoire sont vos hypothèses, jamais des cours.$$,
        $$Vasicek, Journal of Financial Economics, 1977 (F-EXT-11).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('clean-price', 'BONDS', $$Prix pied de coupon$$,
        $$Le prix d'une obligation sans le coupon couru, pour 100 de nominal : c'est le prix que l'on cote. Il baisse quand les taux montent.$$,
        $$Coupon de 4 %, deux ans, taux de 4 % : 4 × e^(−0,04) + 104 × e^(−0,08) = 99,85.$$,
        $$Somme des flux actualisés au taux de la courbe plus l'écart de crédit, moins le coupon couru depuis le dernier paiement.$$,
        $$Le coupon, l'échéance et les dates de paiement de l'obligation, et la courbe des taux.$$,
        $$Calculé par le moteur de marché sur la courbe choisie (votre courbe ou la courbe officielle de départ).$$,
        $$F-MKT-06 ; coupon couru en ACT/ACT (ICMA, règle 251).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('price-history', 'DATA', $$Historique des cours$$,
        $$Les séances passées de l'instrument : réelles quand une source les publie, calculées pour une obligation, synthétiques sinon, et toujours signalées.$$,
        $$Une année de bourse compte environ 252 séances : 5 ans d'historique, près de 1 260.$$,
        $$Importé depuis la source nommée ; « Séances » compte les jours enregistrés, « Mise à jour » date la dernière écriture. Une obligation est calculée sur les courbes officielles ; sans historique réel, une série est tirée à rebours depuis le dernier vrai cours.$$,
        $$Les ouvertures, plus hauts, plus bas, clôtures et volumes quotidiens.$$,
        $$Yahoo Finance pour les cotations, Trésor américain, BCE et Bundesbank pour les courbes ; le moteur de marché pour l'historique synthétique.$$,
        $$Bougies OHLCV (F-MKT-11) ; historique synthétique à rebours (F-MKT-12), étiqueté (ADR-034, ADR-035 D6).$$);

-- Relecture : la tendance compte quatre modèles appris, pas trois ; une parenthèse en trop.
UPDATE glossary_terms SET method = $$Quatre modèles appris (ARIMA, XGBoost, XGBoost avec sentiment, LSTM) prédisent le rendement des 5 séances suivantes et sont comparés à la référence naïve ; celui qui a la plus petite erreur moyenne en validation est affiché, avec son intervalle.$$,
    data_used = $$Les clôtures et volumes de l'instrument : rendements sur 1, 5 et 20 séances, volatilité, RSI, écarts aux moyennes de 20 et 50 séances, volume relatif ; pour le XGBoost avec sentiment, le ton des actualités des 7 jours d'avant.$$,
    updated_at = now()
WHERE code = 'trend-prediction';

UPDATE glossary_terms SET source = $$Les clôtures de l'instrument (Yahoo Finance, cotation différée ; retard affiché pour chaque place), calculé par ai-service.$$,
    updated_at = now()
WHERE code = 'z-score';

-- « Sur un an » des chiffres clés : le terme existe déjà, il reçoit ses quatre réponses.
UPDATE glossary_terms SET method = $$Chiffre de l'exercice ÷ chiffre de l'exercice précédent − 1, dans la même devise ; rien si l'exercice précédent est une perte ou nul.$$,
    data_used = $$Les deux derniers rapports annuels de la société (chiffre d'affaires, résultat, bénéfice par action, dividende).$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF).$$,
    standard = $$Rendement simple (F-ANA-10) ; normes US GAAP ou IFRS, selon le rapport.$$,
    updated_at = now()
WHERE code = 'annual-growth';
