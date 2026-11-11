-- Lot F (EXT-74, EXT-75) : chaque champ du Trader dit comment on l'obtient, sur quelles
-- données, d'où et selon quelle norme ; termes du carnet d'ordres simulé et du ticket.

UPDATE glossary_terms
SET method = $$Un capital virtuel de départ dans une devise de référence ; chaque exécution débite ou crédite ses liquidités et met à jour sa position dans la même transaction.$$,
    data_used = $$Le capital initial, les ordres exécutés et les cotations du moment.$$,
    source = $$core-api (module portefeuille) ; prix du fil de Floorlight.$$,
    standard = $$Argent virtuel (ADR-012) ; liquidités et position écrites ensemble (ADR-002 D6).$$,
    updated_at = now()
WHERE code = 'portfolio';

UPDATE glossary_terms
SET method = $$Capital initial, moins les achats et leurs frais, plus les ventes moins leurs frais, chaque montant converti au taux du moment.$$,
    data_used = $$Les exécutions du portefeuille, leurs frais et les taux de change utilisés.$$,
    source = $$core-api, journal des transactions du portefeuille.$$,
    standard = $$Montants en décimal exact, arrondis aux décimales de la devise (F-TRD-03).$$,
    updated_at = now()
WHERE code = 'available-cash';

UPDATE glossary_terms
SET method = $$La quantité d'un ordre est un multiple de cette taille ; l'exécution et le carnet comptent en lots entiers.$$,
    data_used = $$La fiche de l'instrument dans le catalogue.$$,
    source = $$Catalogue de market-engine, d'après les règles de chaque place.$$,
    standard = $$F-TRD-07 : quantités exécutées en lots entiers.$$,
    updated_at = now()
WHERE code = 'lot-size';

UPDATE glossary_terms
SET method = $$Exécuté tout de suite : à l'ask pour un achat, au bid pour une vente, plus le glissement de sa taille, arrondi au pas de cotation contre vous.$$,
    data_used = $$Le dernier prix, la fourchette, la volatilité et le volume quotidien moyen de l'instrument.$$,
    source = $$Le modèle d'exécution unique (libs/execution-model), appelé par core-api pour chaque ordre.$$,
    standard = $$F-TRD-04, F-TRD-05 et F-TRD-07.$$,
    updated_at = now()
WHERE code = 'market-order';

UPDATE glossary_terms
SET method = $$Attend tant que l'exécution dépasserait votre limite ; dès que le cours la permet, il s'exécute, jamais au-delà de la limite.$$,
    data_used = $$Votre limite, le dernier prix et les coûts du modèle d'exécution.$$,
    source = $$core-api compare chaque prix reçu à la limite ; market-engine calcule l'exécution.$$,
    standard = $$F-TRD-07.$$,
    updated_at = now()
WHERE code = 'limit-order';

UPDATE glossary_terms
SET method = $$Dort jusqu'à ce que le cours atteigne le seuil, puis devient un ordre au marché.$$,
    data_used = $$Votre seuil et les prix reçus.$$,
    source = $$core-api (ordres en attente) ; modèle d'exécution de market-engine.$$,
    standard = $$F-TRD-07.$$,
    updated_at = now()
WHERE code = 'stop-order';

UPDATE glossary_terms
SET method = $$Au seuil, il devient un ordre à cours limité : il ne s'exécute jamais au-delà de sa limite.$$,
    data_used = $$Votre seuil, votre limite et les prix reçus.$$,
    source = $$core-api (ordres en attente) ; modèle d'exécution de market-engine.$$,
    standard = $$F-TRD-07.$$,
    updated_at = now()
WHERE code = 'stop-limit-order';

UPDATE glossary_terms
SET method = $$Annulé automatiquement à la clôture de la séance de sa place, s'il n'a pas été exécuté.$$,
    data_used = $$Les horaires et les jours fériés de la place.$$,
    source = $$Calendriers des places (exchange_calendars), lus par market-engine.$$,
    standard = $$ADR-012 D4 : un ordre « jour » expire à la clôture de sa place.$$,
    updated_at = now()
WHERE code = 'day-order';

UPDATE glossary_terms
SET method = $$Reste en attente d'une séance à l'autre, jusqu'à son exécution ou votre annulation.$$,
    data_used = $$L'ordre et les prix reçus.$$,
    source = $$core-api (ordres en attente).$$,
    standard = $$ADR-012 D4.$$,
    updated_at = now()
WHERE code = 'good-till-cancelled';

UPDATE glossary_terms
SET method = $$bid = dernier prix × (1 − fourchette ÷ 2) ; ask = dernier prix × (1 + fourchette ÷ 2) ; un achat paie l'ask, une vente reçoit le bid.$$,
    data_used = $$Le dernier prix et la fourchette de la classe d'actif : par défaut 5 pb (actions, matières premières), 4 pb (obligations), 2 pb (devises).$$,
    source = $$Paramètres du modèle d'exécution par classe d'actif, réglables par l'administrateur (market-engine).$$,
    standard = $$F-TRD-04 ; ordres de grandeur pédagogiques.$$,
    updated_at = now()
WHERE code = 'bid-ask-spread';

UPDATE glossary_terms
SET method = $$Impact = k × σ du jour × √(quantité ÷ volume quotidien moyen), plafonné à 5 % ; le prix glisse d'autant, puis s'arrondit au pas contre vous.$$,
    data_used = $$La quantité, la volatilité annuelle et le volume quotidien moyen de l'instrument (ceux de sa classe s'il n'a pas les siens).$$,
    source = $$Le modèle d'exécution unique (libs/execution-model), appelé par core-api pour chaque ordre.$$,
    standard = $$F-TRD-05 ; loi en racine carrée (Almgren et al., Risk, 2005).$$,
    updated_at = now()
WHERE code = 'slippage';

UPDATE glossary_terms
SET method = $$Frais = montant échangé × taux de la classe d'actif : par défaut 10 pb (actions), 5 pb (obligations, matières premières), 0 (devises).$$,
    data_used = $$Le montant de l'exécution.$$,
    source = $$Paramètres du modèle d'exécution par classe d'actif, réglables par l'administrateur (market-engine).$$,
    standard = $$F-TRD-06.$$,
    updated_at = now()
WHERE code = 'brokerage-fee';

UPDATE glossary_terms
SET method = $$Paire directe, inverse ou croisée par le dollar, au taux du moment ; la conversion est enregistrée avec l'exécution.$$,
    data_used = $$Les cotations des paires de devises.$$,
    source = $$Yahoo Finance en différé, la Banque centrale de Tunisie pour le dinar ; le moteur en mode Simulé.$$,
    standard = $$F-TRD-01 ; chaque conversion est tracée (CLAUDE.md §9).$$,
    updated_at = now()
WHERE code = 'exchange-rate';

UPDATE glossary_terms
SET method = $$Pour chaque limite (instrument, classe d'actif, devise, VaR), la part avant et après l'ordre donne un score de 0 à 100 : vert sous 60, orange de 60 à 99, rouge à 100 ou si l'ordre est bloqué.$$,
    data_used = $$La composition du portefeuille, l'ordre envisagé et ses limites de risque.$$,
    source = $$core-api (risque avant l'ordre) ; VaR calculée par market-engine.$$,
    standard = $$F-RSK-11 ; par défaut, avertissement au-delà de 40 % et blocage au-delà de 60 % par instrument.$$,
    updated_at = now()
WHERE code = 'risk-light';

UPDATE glossary_terms
SET method = $$VaR historique : la perte dépassée les 5 % de jours les pires, sur les rendements passés du portefeuille d'aujourd'hui, à 1 jour.$$,
    data_used = $$Les rendements quotidiens historiques des positions.$$,
    source = $$market-engine, sur l'historique réel ou synthétique (signalé).$$,
    standard = $$F-RSK-01 et F-RSK-02 ; un nombre positif est une perte (CLAUDE.md §9).$$,
    updated_at = now()
WHERE code = 'value-at-risk';

UPDATE glossary_terms
SET method = $$Exposition brute = somme des valeurs absolues des positions ÷ valeur totale ; nette = somme des valeurs ÷ valeur totale.$$,
    data_used = $$Les positions au dernier prix et les liquidités.$$,
    source = $$market-engine (mesures du risque) ; positions de core-api.$$,
    standard = $$F-RSK-08.$$,
    updated_at = now()
WHERE code = 'market-exposure';

UPDATE glossary_terms
SET method = $$Sur 100 : 50 points pour le nombre effectif de positions (1 ÷ HHI, jusqu'à 10), 25 pour les classes d'actifs détenues, 25 pour des corrélations faibles.$$,
    data_used = $$Les parts des positions, leurs classes d'actifs et les corrélations de leurs rendements.$$,
    source = $$market-engine (domain/diversification.py).$$,
    standard = $$F-RSK-12 ; indice de Herfindahl-Hirschman (F-RSK-08).$$,
    updated_at = now()
WHERE code = 'diversification-score';

UPDATE glossary_terms
SET method = $$Une vente automatique quand le cours touche le seuil fixé sous le prix ; elle part comme un ordre au marché.$$,
    data_used = $$Votre seuil et les prix reçus.$$,
    source = $$core-api (protections) ; modèle d'exécution de market-engine.$$,
    standard = $$F-TRD-12.$$,
    updated_at = now()
WHERE code = 'stop-loss';

UPDATE glossary_terms
SET method = $$Une vente automatique quand le cours touche le seuil fixé au-dessus du prix ; elle part comme un ordre au marché.$$,
    data_used = $$Votre seuil et les prix reçus.$$,
    source = $$core-api (protections) ; modèle d'exécution de market-engine.$$,
    standard = $$F-TRD-12.$$,
    updated_at = now()
WHERE code = 'take-profit';

UPDATE glossary_terms
SET method = $$Le seuil suit le plus haut atteint, à la distance choisie en pourcentage, et ne redescend jamais ; touché, il vend au marché.$$,
    data_used = $$Votre distance et les prix reçus.$$,
    source = $$core-api (protections) ; modèle d'exécution de market-engine.$$,
    standard = $$F-TRD-12.$$,
    updated_at = now()
WHERE code = 'trailing-stop';

UPDATE glossary_terms
SET method = $$Moyenne des prix d'achat pondérée par les quantités, sans les frais ; une vente ne la change pas.$$,
    data_used = $$Les exécutions de la position.$$,
    source = $$core-api (module portefeuille).$$,
    standard = $$F-TRD-08.$$,
    updated_at = now()
WHERE code = 'average-price';

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('order-book', 'TRADING', $$Carnet d'ordres$$,
        $$La liste des prix auxquels on peut acheter et vendre, avec la quantité disponible à chacun. Ici il est simulé : les vrais carnets sont payants.$$,
        $$Cours 100, 1 000 000 titres échangés par jour, volatilité de 25,2 % : jusqu'à 100,05, le modèle achèterait 991 actions.$$,
        $$La fourchette du modèle, puis dix prix de chaque côté ; jusqu'à un prix p, la quantité est celle que le modèle exécuterait : V × ((p ÷ ask − 1) ÷ (k × σ du jour))².$$,
        $$Le dernier prix, la fourchette, la volatilité et le volume quotidien moyen de l'instrument.$$,
        $$market-engine, avec le modèle qui exécute vos ordres ; le dernier prix vient du fil (différé ou simulé).$$,
        $$F-TRD-14 ; carnet simulé, étiqueté « Simulé ».$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('market-depth', 'TRADING', $$Profondeur du marché$$,
        $$La quantité cumulée qu'on peut échanger en s'éloignant du dernier prix : plus elle monte vite, moins un gros ordre fait bouger le prix.$$,
        $$De 100,03 à 100,09, la profondeur passe de 39 à 6 702 actions.$$,
        $$Somme des quantités du carnet, niveau après niveau, de chaque côté de la fourchette.$$,
        $$Les niveaux du carnet simulé.$$,
        $$market-engine (carnet implicite du modèle d'exécution).$$,
        $$F-TRD-14.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('order-side', 'TRADING', $$Sens de l'ordre$$,
        $$Acheter (vous payez l'ask) ou vendre (vous recevez le bid). Ici, on ne vend que ce qu'on détient : pas de vente à découvert.$$,
        $$Vendre à 100 avec une fourchette de 5 pb : 99,975 par titre, avant frais.$$,
        $$Le sens choisit le côté de la fourchette et le sens de l'arrondi au pas de cotation, toujours contre vous.$$,
        $$Votre choix et vos positions.$$,
        $$core-api refuse une vente au-delà de la quantité détenue ; market-engine calcule le prix.$$,
        $$F-TRD-04 ; pas de vente à découvert (ADR-012 D1).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('estimated-price', 'TRADING', $$Prix estimé$$,
        $$Le prix auquel l'ordre s'exécuterait maintenant, fourchette, glissement et arrondi au pas compris.$$,
        $$Achat de 400 Apple, ask 250,0625 : prix estimé 250,07 USD.$$,
        $$Le modèle d'exécution est appelé avec votre ordre et le dernier prix, sans rien enregistrer.$$,
        $$Votre ordre, le dernier prix et les paramètres de la classe d'actif.$$,
        $$market-engine (simulation d'une exécution), appelé par core-api.$$,
        $$F-TRD-04 à F-TRD-07 : le même calcul que l'ordre lui-même.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('order-amount', 'TRADING', $$Montant de l'ordre$$,
        $$La quantité exécutable maintenant multipliée par le prix estimé, en devise de cotation, avant frais.$$,
        $$400 × 250,07 USD = 100 028 USD.$$,
        $$Quantité exécutable × prix estimé ; les frais s'y appliquent ensuite.$$,
        $$Votre ordre et le prix estimé.$$,
        $$market-engine (simulation d'une exécution).$$,
        $$F-TRD-06 (base des frais) et F-TRD-07 (quantité exécutable).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('position-weight', 'RISK', $$Part d'une position$$,
        $$La valeur d'une position rapportée à la valeur totale du portefeuille, avant et après l'ordre.$$,
        $$Coca-Cola 3 000 USD sur 10 000 : 30 % ; après un achat de 1 500 USD : 45 %.$$,
        $$Valeur de la position ÷ valeur totale, liquidités comprises, au dernier prix et au taux du moment.$$,
        $$Les positions, les liquidités et l'ordre envisagé.$$,
        $$core-api (risque avant l'ordre).$$,
        $$F-RSK-11.$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('quote-minute', 'DATA', $$Dernières minutes de cotation$$,
        $$Le dernier prix de chaque minute et son volume : les transactions une à une sont payantes, la minute est ce que le fil publie.$$,
        $$15:42 : 70,12 USD, +0,03 depuis la minute d'avant, 12 400 titres.$$,
        $$Bougies d'une minute du fil des prix : clôture, écart avec la minute précédente, volume.$$,
        $$Les bougies d'une minute de l'instrument.$$,
        $$Fil des prix de Floorlight : Yahoo Finance en différé, ou le moteur en mode Simulé, selon la source affichée.$$,
        $$Bougies OHLCV (F-MKT-11).$$);
