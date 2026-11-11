-- Lot E (EXT-73) : chaque valeur de Marchés s'explique en un clic. Pour chaque terme, comment
-- on l'obtient, sur quelles données, d'où elles viennent et selon quelle norme. Rédigé d'après
-- docs/formules.md, les ADR et le code ; un terme absent de la base n'est pas créé ici.

UPDATE glossary_terms
SET method = $$La dernière cotation reçue du fil des prix, arrondie au pas de cotation de l'instrument.$$,
    data_used = $$Les cotations de l'instrument, une à une ; pour une obligation, la courbe des taux officielle du jour.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran ; obligations : prix calculé d'après la courbe officielle (Trésor américain, BCE, Bundesbank).$$,
    standard = $$Une valeur est officielle, différée, calculée ou simulée, et le dit (ADR-034) ; un prix simulé ne remplace jamais un vrai cours (ADR-053).$$,
    updated_at = now()
WHERE code = 'last-price';

UPDATE glossary_terms
SET method = $$(dernier cours − clôture de la séance précédente) ÷ clôture de la séance précédente, en pourcentage.$$,
    data_used = $$Le dernier cours et la clôture de la séance précédente de la même place.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Rendement simple, avec son signe et sa flèche (F-MKT-10) ; jamais la couleur seule.$$,
    updated_at = now()
WHERE code = 'price-change';

UPDATE glossary_terms
SET method = $$Le dernier cours de la séance précédente de la place, gardé comme référence de la journée.$$,
    data_used = $$Les cotations de la séance d'avant, à la clôture.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Journée de bourse de la place, dans son fuseau horaire (F-MKT-11).$$,
    updated_at = now()
WHERE code = 'previous-close';

UPDATE glossary_terms
SET method = $$Le premier cours de la séance du jour, sorti de la pré-ouverture.$$,
    data_used = $$Les cotations de la séance, à l'ouverture.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Bougie de la journée de bourse : ouverture, plus haut, plus bas, clôture (F-MKT-11).$$,
    updated_at = now()
WHERE code = 'open-price';

UPDATE glossary_terms
SET method = $$Le plus haut cours relevé depuis l'ouverture de la séance.$$,
    data_used = $$Toutes les cotations de la séance du jour.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Plus haut de la bougie du jour (F-MKT-11).$$,
    updated_at = now()
WHERE code = 'day-high';

UPDATE glossary_terms
SET method = $$Le plus bas cours relevé depuis l'ouverture de la séance.$$,
    data_used = $$Toutes les cotations de la séance du jour.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Plus bas de la bougie du jour (F-MKT-11).$$,
    updated_at = now()
WHERE code = 'day-low';

UPDATE glossary_terms
SET method = $$La somme des quantités échangées sur la période de la bougie ou de la séance.$$,
    data_used = $$Les échanges publiés par la place ; une paire de devises n'a pas de volume publié.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Volume de la bougie (F-MKT-08, F-MKT-11).$$,
    updated_at = now()
WHERE code = 'volume';

UPDATE glossary_terms
SET method = $$L'écart type des rendements logarithmiques quotidiens de la période, multiplié par √252 pour le ramener à un an.$$,
    data_used = $$Les clôtures quotidiennes de la période choisie.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Volatilité historique annualisée, 252 séances par an (F-MKT-21 ; Hull, Options, Futures, and Other Derivatives).$$,
    updated_at = now()
WHERE code = 'volatility';

UPDATE glossary_terms
SET method = $$ln(prix d'arrivée ÷ prix de départ).$$,
    data_used = $$Deux prix du même instrument, en général deux clôtures successives.$$,
    source = $$Les cotations de l'instrument (Yahoo Finance (cotation différée, retard affiché pour chaque place), ou le moteur en mode Simulé).$$,
    standard = $$Convention des modèles de Floorlight : rendements logarithmiques pour calculer, simples pour afficher (CLAUDE.md §9).$$,
    updated_at = now()
WHERE code = 'log-return';

UPDATE glossary_terms
SET method = $$Les cotations d'une période regroupées en quatre prix : ouverture, plus haut, plus bas, clôture, avec le volume.$$,
    data_used = $$Toutes les cotations de la période de la bougie.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Agrégation OHLCV, journée de bourse de la place (F-MKT-11).$$,
    updated_at = now()
WHERE code = 'candlestick';

UPDATE glossary_terms
SET method = $$La durée choisie découpe l'historique en bougies : 1 minute à 1 mois.$$,
    data_used = $$L'historique des cotations de l'instrument.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Agrégation OHLCV (F-MKT-11) ; au-delà d'un jour, les bougies suivent les séances de la place.$$,
    updated_at = now()
WHERE code = 'timeframe';

UPDATE glossary_terms
SET method = $$Le plus petit écart de prix accepté ; chaque prix affiché ou saisi y est arrondi.$$,
    data_used = $$Le pas de cotation de l'instrument, au catalogue.$$,
    source = $$Le catalogue de Floorlight, d'après les règles de la place (ADR-016).$$,
    standard = $$Arrondi au pas de cotation (F-MKT-09).$$,
    updated_at = now()
WHERE code = 'tick-size';

UPDATE glossary_terms
SET method = $$Le dernier vrai cours relevé, d'où le moteur repart quand aucun historique n'a été importé.$$,
    data_used = $$Une cotation réelle datée, gardée avec sa source.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place)$$,
    standard = $$Données de départ d'un instrument du catalogue élargi (F-MKT-18).$$,
    updated_at = now()
WHERE code = 'reference-price';

UPDATE glossary_terms
SET method = $$Le mode du moteur de marché, réglé par l'administrateur : Simulé, Rejeu historique ou Réel différé.$$,
    data_used = $$Le réglage en vigueur et la santé de chaque fournisseur de cotations.$$,
    source = $$Le moteur de marché de Floorlight (écran Supervision pour l'état de chaque source).$$,
    standard = $$Quatre catégories de valeurs : officielle, différée, calculée, simulée, toujours signalées (ADR-034).$$,
    updated_at = now()
WHERE code = 'data-mode';

UPDATE glossary_terms
SET method = $$La devise dans laquelle la place publie le prix.$$,
    data_used = $$La fiche de l'instrument au catalogue.$$,
    source = $$Le catalogue de Floorlight (ADR-016), d'après la place de cotation.$$,
    standard = $$Codes de devises ISO 4217.$$,
    updated_at = now()
WHERE code = 'quote-currency';

UPDATE glossary_terms
SET method = $$Le prix d'une unité de la devise de base, exprimé dans la devise de cotation ; une paire croisée passe par le dollar.$$,
    data_used = $$Les cotations de la paire, ou des deux paires contre le dollar.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; taux de référence de la BCE et de la BCT pour les devises qu'ils publient.$$,
    standard = $$Paire directe, inverse ou croisée par le dollar (F-TRD-01) ; codes ISO 4217.$$,
    updated_at = now()
WHERE code = 'currency-pair';

UPDATE glossary_terms
SET method = $$L'unité du contrat à terme de référence : le baril, l'once troy, la tonne, le boisseau.$$,
    data_used = $$La fiche de la matière première au catalogue.$$,
    source = $$Le catalogue de Floorlight, d'après la bourse de la matière première (CME, ICE, LME).$$,
    standard = $$Unité du contrat de référence de la bourse qui le cote.$$,
    updated_at = now()
WHERE code = 'commodity-unit';

UPDATE glossary_terms
SET method = $$Le prix monte quand l'offre (production, stocks) baisse face à la demande (consommation), et inversement.$$,
    data_used = $$Les cours de la matière première ; les rapports d'offre et de demande des agences.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) pour le cours ; Agence américaine de l'énergie (EIA) pour les séries officielles.$$,
    standard = $$Principe de l'offre et de la demande, enseigné dans l'Académie.$$,
    updated_at = now()
WHERE code = 'supply-demand';

UPDATE glossary_terms
SET method = $$Chaque instrument est relié à sa place de cotation, avec son fuseau et ses horaires.$$,
    data_used = $$La liste officielle des places et leurs calendriers.$$,
    source = $$La liste ISO 10383 des codes MIC et les membres de la Fédération mondiale des bourses (WFE) ; horaires de la bibliothèque exchange_calendars (ADR-043).$$,
    standard = $$Codes MIC de la norme ISO 10383.$$,
    updated_at = now()
WHERE code = 'exchange';

UPDATE glossary_terms
SET method = $$L'heure locale de la place comparée à ses horaires et à son calendrier de jours fériés, à la minute.$$,
    data_used = $$Les horaires de séance et les jours fériés de la place.$$,
    source = $$La bibliothèque exchange_calendars, qui reprend les calendriers publiés par les places (ADR-043).$$,
    standard = $$Fuseau horaire de la place (base IANA) ; aucune place sans horaires connus n'est dite « fermée ».$$,
    updated_at = now()
WHERE code = 'trading-session';

UPDATE glossary_terms
SET method = $$La phase qui précède l'ouverture, d'après le calendrier de la place : les ordres attendent, le premier cours en sort.$$,
    data_used = $$Les horaires de pré-ouverture de la place.$$,
    source = $$La bibliothèque exchange_calendars et le site officiel de la place (ADR-043).$$,
    standard = $$Fixing d'ouverture des places à carnet d'ordres.$$,
    updated_at = now()
WHERE code = 'pre-open';

UPDATE glossary_terms
SET method = $$La pause de la mi-journée, lue dans le calendrier de la place ; aucun prix n'est fixé pendant ce temps.$$,
    data_used = $$Les horaires de séance de la place.$$,
    source = $$La bibliothèque exchange_calendars (ADR-043).$$,
    standard = $$Horaires publiés par la place (Tokyo, Hong Kong, Shanghai…).$$,
    updated_at = now()
WHERE code = 'lunch-break';

UPDATE glossary_terms
SET method = $$La fermeture avancée, lue dans le calendrier de la place pour ce jour-là.$$,
    data_used = $$Le calendrier des séances écourtées de la place.$$,
    source = $$La bibliothèque exchange_calendars (ADR-043).$$,
    standard = $$Calendrier officiel de la place.$$,
    updated_at = now()
WHERE code = 'early-close';

UPDATE glossary_terms
SET method = $$Le jour férié de la place, lu dans son calendrier : aucune séance, les ordres attendent.$$,
    data_used = $$Le calendrier des jours fériés de la place.$$,
    source = $$La bibliothèque exchange_calendars (ADR-043).$$,
    standard = $$Calendrier officiel de la place.$$,
    updated_at = now()
WHERE code = 'market-holiday';

UPDATE glossary_terms
SET method = $$Un instrument est négociable maintenant si sa place est en séance à cette minute.$$,
    data_used = $$L'état de chaque place (séance, pré-ouverture, fermée) et le catalogue.$$,
    source = $$Les horaires de la bibliothèque exchange_calendars et le catalogue de Floorlight (ADR-043).$$,
    standard = $$Même règle que l'état des places affiché partout (F-MKT-07).$$,
    updated_at = now()
WHERE code = 'tradable-now';

UPDATE glossary_terms
SET method = $$Chaque instrument du catalogue est rangé dans une classe : action, obligation, matière première, devise, ou indice suivi.$$,
    data_used = $$La fiche de l'instrument au catalogue.$$,
    source = $$Le catalogue de Floorlight (ADR-009, ADR-016).$$,
    standard = $$Classes d'actifs usuelles des salles de marché ; un indice se suit mais ne se négocie pas.$$,
    updated_at = now()
WHERE code = 'asset-class';

UPDATE glossary_terms
SET method = $$Un instrument entre au catalogue avec son symbole, sa place, sa devise et sa source de cotation.$$,
    data_used = $$Le catalogue des instruments.$$,
    source = $$Le catalogue de Floorlight, construit d'après les listes officielles et les constituants publiés (ADR-016).$$,
    standard = $$Identifiants ISIN (ISO 6166) et LEI (ISO 17442) quand ils existent.$$,
    updated_at = now()
WHERE code = 'instrument';

UPDATE glossary_terms
SET method = $$Le code de l'instrument, relevé tel quel à la construction du catalogue.$$,
    data_used = $$La fiche de la société sur Wikidata (propriété P946).$$,
    source = $$Wikidata (CC0), cité sur la fiche de l'instrument (ADR-016).$$,
    standard = $$Norme ISO 6166.$$,
    updated_at = now()
WHERE code = 'isin';

UPDATE glossary_terms
SET method = $$Le code de la société, relevé tel quel à la construction du catalogue.$$,
    data_used = $$La fiche de la société sur Wikidata (propriété P1278).$$,
    source = $$Wikidata (CC0), qui reprend le registre de la GLEIF.$$,
    standard = $$Norme ISO 17442.$$,
    updated_at = now()
WHERE code = 'lei';

UPDATE glossary_terms
SET method = $$Chaque action du catalogue reçoit un secteur d'activité à la construction du catalogue.$$,
    data_used = $$Les listes de constituants citées et la fiche de la société.$$,
    source = $$Le catalogue de Floorlight, d'après les listes citées (ADR-016).$$,
    standard = $$Grands secteurs du type GICS, nommés en français.$$,
    updated_at = now()
WHERE code = 'sector';

UPDATE glossary_terms
SET method = $$Le fournisseur de l'indice le calcule à partir des cours de ses constituants, pondérés par leur taille en bourse ; Floorlight relève la valeur publiée.$$,
    data_used = $$La valeur publiée de l'indice, cotation par cotation.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; la liste des constituants vient des pages citées (ADR-016).$$,
    standard = $$Méthodologie publiée par le fournisseur de l'indice (S&P Dow Jones, STOXX, Euronext, BVMT…).$$,
    updated_at = now()
WHERE code = 'stock-index';

UPDATE glossary_terms
SET method = $$La liste des sociétés de l'indice est relevée puis reliée au catalogue.$$,
    data_used = $$Les listes de constituants publiées.$$,
    source = $$Les pages des constituants citées (ADR-016 D1) et le fournisseur de l'indice.$$,
    standard = $$Règles de sélection publiées par le fournisseur de l'indice.$$,
    updated_at = now()
WHERE code = 'index-constituent';

UPDATE glossary_terms
SET method = $$Somme des clôtures des N dernières bougies, divisée par N ; rien n'est affiché avant N bougies.$$,
    data_used = $$Les clôtures des bougies affichées.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Moyenne mobile simple (F-ANA-01 ; J. Murphy, Technical Analysis of the Financial Markets, 1999).$$,
    updated_at = now()
WHERE code = 'sma';

UPDATE glossary_terms
SET method = $$Moyenne des hausses et moyenne des baisses sur N bougies (moyennes de Wilder) ; RSI = 100 − 100 ÷ (1 + hausses ÷ baisses).$$,
    data_used = $$Les variations entre clôtures successives.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$RSI de Wilder (F-ANA-02 ; J. W. Wilder, New Concepts in Technical Trading Systems, 1978) ; réglage usuel 14.$$,
    updated_at = now()
WHERE code = 'rsi';

UPDATE glossary_terms
SET method = $$Moyenne exponentielle rapide moins lente ; signal = moyenne exponentielle du MACD ; histogramme = MACD − signal.$$,
    data_used = $$Les clôtures des bougies affichées.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$MACD de Gerald Appel (F-ANA-03) ; réglage usuel 12, 26, 9.$$,
    updated_at = now()
WHERE code = 'macd';

UPDATE glossary_terms
SET method = $$Moyenne mobile des N dernières clôtures, plus ou moins k écarts types de ces clôtures.$$,
    data_used = $$Les clôtures des bougies affichées.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$Bandes de John Bollinger, écart type de la population (F-ANA-04) ; réglage usuel 20, 2.$$,
    updated_at = now()
WHERE code = 'bollinger-bands';

UPDATE glossary_terms
SET method = $$Étendue vraie de chaque bougie (le plus grand de : haut − bas, |haut − clôture d'avant|, |bas − clôture d'avant|), lissée par une moyenne de Wilder.$$,
    data_used = $$Les plus hauts, plus bas et clôtures des bougies.$$,
    source = $$Yahoo Finance (cotation différée, retard affiché pour chaque place) ; à défaut, le moteur de marché de Floorlight, en mode Simulé ou Rejeu, signalé à l'écran$$,
    standard = $$ATR de Wilder (F-ANA-05 ; J. W. Wilder, 1978) ; réglage usuel 14.$$,
    updated_at = now()
WHERE code = 'atr';

UPDATE glossary_terms
SET method = $$(rendement du jour − moyenne des 60 rendements précédents) ÷ leur écart type ; le jour testé n'entre pas dans sa fenêtre. Séance signalée au-delà de 3.$$,
    data_used = $$Les rendements logarithmiques quotidiens des 60 séances précédentes.$$,
    source = $$Les clôtures de l'instrument (Yahoo Finance (cotation différée, retard affiché pour chaque place)), calculé par ai-service.$$,
    standard = $$Score centré réduit (F-AI-07) ; seuil de 3 écarts types, règle classique de détection des valeurs extrêmes.$$,
    updated_at = now()
WHERE code = 'z-score';

UPDATE glossary_terms
SET method = $$Cours ÷ bénéfice par action dilué, dans la même devise ; pas de PER sans bénéfice.$$,
    data_used = $$Le dernier cours et le bénéfice par action du dernier exercice publié.$$,
    source = $$Cours : Yahoo Finance (cotation différée, retard affiché pour chaque place) ; bénéfice : SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF).$$,
    standard = $$PER sur bénéfice dilué (F-ANA-06) ; normes comptables US GAAP ou IFRS du rapport.$$,
    updated_at = now()
WHERE code = 'price-earnings';

UPDATE glossary_terms
SET method = $$Dividende par action de l'exercice ÷ dernier cours.$$,
    data_used = $$Le dividende par action publié et le dernier cours.$$,
    source = $$Cours : Yahoo Finance (cotation différée, retard affiché pour chaque place) ; dividende : SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF).$$,
    standard = $$Rendement du dividende (F-ANA-07).$$,
    updated_at = now()
WHERE code = 'dividend-yield';

UPDATE glossary_terms
SET method = $$Le bénéfice par action dilué publié dans le rapport annuel, relevé tel quel.$$,
    data_used = $$Le rapport annuel de la société.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$BPA dilué selon US GAAP (ASC 260) ou IFRS (IAS 33).$$,
    updated_at = now()
WHERE code = 'earnings-per-share';

UPDATE glossary_terms
SET method = $$Le dividende par action déclaré pour l'exercice, relevé dans le rapport annuel.$$,
    data_used = $$Le rapport annuel de la société.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$Concepts XBRL standard des dividendes déclarés.$$,
    updated_at = now()
WHERE code = 'dividend-per-share';

UPDATE glossary_terms
SET method = $$Le résultat net part du groupe, relevé dans le rapport annuel.$$,
    data_used = $$Le compte de résultat du dernier exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$US GAAP ou IFRS, selon le rapport.$$,
    updated_at = now()
WHERE code = 'net-income';

UPDATE glossary_terms
SET method = $$Le chiffre d'affaires de l'exercice, relevé dans le rapport annuel.$$,
    data_used = $$Le compte de résultat du dernier exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$US GAAP (ASC 606) ou IFRS (IFRS 15).$$,
    updated_at = now()
WHERE code = 'revenue';

UPDATE glossary_terms
SET method = $$Le total de l'actif au bilan, relevé dans le rapport annuel.$$,
    data_used = $$Le bilan de fin d'exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$US GAAP ou IFRS, selon le rapport.$$,
    updated_at = now()
WHERE code = 'total-assets';

UPDATE glossary_terms
SET method = $$Les capitaux propres part du groupe au bilan, relevés dans le rapport annuel.$$,
    data_used = $$Le bilan de fin d'exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$US GAAP ou IFRS, selon le rapport.$$,
    updated_at = now()
WHERE code = 'shareholders-equity';

UPDATE glossary_terms
SET method = $$La somme des emprunts à court et long terme publiés ; non affichée si la société ne les balise pas en concept standard.$$,
    data_used = $$Le bilan de fin d'exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$Concepts XBRL standard de dette financière ; rien n'est approché.$$,
    updated_at = now()
WHERE code = 'financial-debt';

UPDATE glossary_terms
SET method = $$La trésorerie et ses équivalents au bilan, relevés dans le rapport annuel.$$,
    data_used = $$Le bilan de fin d'exercice.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$US GAAP ou IFRS, selon le rapport.$$,
    updated_at = now()
WHERE code = 'cash';

UPDATE glossary_terms
SET method = $$(dette financière − trésorerie) ÷ capitaux propres part du groupe ; pas de ratio sans capitaux propres positifs.$$,
    data_used = $$La dette, la trésorerie et les capitaux propres du dernier bilan.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$Endettement net (F-ANA-08).$$,
    updated_at = now()
WHERE code = 'gearing';

UPDATE glossary_terms
SET method = $$Total de l'actif ÷ capitaux propres.$$,
    data_used = $$Le dernier bilan de la banque.$$,
    source = $$SEC EDGAR (companyfacts, rapports 10-K et 20-F) et filings.xbrl.org (rapports européens ESEF)$$,
    standard = $$Levier d'une banque (F-ANA-09) ; la dette nette n'a pas de sens pour une banque.$$,
    updated_at = now()
WHERE code = 'bank-leverage';

UPDATE glossary_terms
SET method = $$Le taux annuel qui, appliqué à tous les flux restants (coupons et remboursement), redonne le prix plein payé.$$,
    data_used = $$Le prix coté, le coupon couru, les dates des coupons et l'échéance.$$,
    source = $$Prix calculé d'après la courbe officielle du pays émetteur (Trésor américain, BCE, Bundesbank).$$,
    standard = $$Rendement actuariel (F-ANA-11), jours comptés sur 365 ; prix d'une obligation à taux fixe (F-MKT-06).$$,
    updated_at = now()
WHERE code = 'yield-to-maturity';

UPDATE glossary_terms
SET method = $$Le taux de coupon de l'émission au catalogue : une émission type, choisie pour l'apprentissage, proche des emprunts réels du pays.$$,
    data_used = $$La fiche de l'obligation au catalogue.$$,
    source = $$Le catalogue de Floorlight ; le prix, lui, est calculé d'après la courbe officielle du pays émetteur.$$,
    standard = $$Coupon fixe en pourcentage du nominal.$$,
    updated_at = now()
WHERE code = 'coupon';

UPDATE glossary_terms
SET method = $$Le nombre de coupons par an de l'émission type, d'après l'usage de l'État émetteur.$$,
    data_used = $$La fiche de l'obligation au catalogue.$$,
    source = $$Le catalogue de Floorlight (émission type).$$,
    standard = $$Convention des emprunts d'État : deux coupons par an aux États-Unis, un en zone euro.$$,
    updated_at = now()
WHERE code = 'coupon-frequency';

UPDATE glossary_terms
SET method = $$La date de remboursement de l'émission type au catalogue.$$,
    data_used = $$La fiche de l'obligation au catalogue.$$,
    source = $$Le catalogue de Floorlight (émission type).$$,
    standard = $$Date d'échéance ; le temps restant compte en jours sur 365 dans le prix (F-MKT-06).$$,
    updated_at = now()
WHERE code = 'maturity';

UPDATE glossary_terms
SET method = $$Le prix s'écrit en pourcentage du nominal : 100 vaut le montant prêté.$$,
    data_used = $$Le prix calculé et le nominal de l'obligation.$$,
    source = $$Prix calculé d'après la courbe officielle du pays émetteur.$$,
    standard = $$Cotation des obligations en pourcentage du pair (F-MKT-06).$$,
    updated_at = now()
WHERE code = 'par-value';

UPDATE glossary_terms
SET method = $$L'émetteur est relevé dans la fiche de l'obligation, avec le site de son agence de la dette.$$,
    data_used = $$La fiche de l'obligation au catalogue.$$,
    source = $$L'agence de la dette du pays émetteur.$$,
    standard = $$Identification de l'émetteur souverain.$$,
    updated_at = now()
WHERE code = 'issuer';

UPDATE glossary_terms
SET method = $$La dernière note de chaque grande agence pour le pays émetteur, avec sa date de décision.$$,
    data_used = $$Les décisions publiées par les agences.$$,
    source = $$Les communiqués de S&P Global, Moody's et Fitch, cités avec leur lien et leur date.$$,
    standard = $$Échelles de notation des agences (AAA / Aaa le meilleur).$$,
    updated_at = now()
WHERE code = 'credit-rating';

UPDATE glossary_terms
SET method = $$La perspective publiée avec la note par l'agence.$$,
    data_used = $$Les décisions publiées par les agences.$$,
    source = $$Les communiqués de S&P Global, Moody's et Fitch, cités avec leur lien et leur date.$$,
    standard = $$Perspectives positive, stable ou négative, sur 12 à 24 mois.$$,
    updated_at = now()
WHERE code = 'rating-outlook';

UPDATE glossary_terms
SET method = $$La variation publiée du produit intérieur brut en volume, sur un an ; l'écart avec le chiffre précédent est calculé.$$,
    data_used = $$La série officielle du pays, à sa date de publication.$$,
    source = $$Banque mondiale (NY.GDP.MKTP.KD.ZG), INS pour la Tunisie, OCDE.$$,
    standard = $$Comptabilité nationale (SCN 2008) ; F-MAC-01.$$,
    updated_at = now()
WHERE code = 'gdp-growth';

UPDATE glossary_terms
SET method = $$Le glissement annuel publié de l'indice des prix à la consommation.$$,
    data_used = $$La série officielle de l'indice des prix du pays.$$,
    source = $$INS (ligne « Ensemble ») pour la Tunisie, BRI (WS_LONG_CPI), BCE, OCDE.$$,
    standard = $$Indice des prix à la consommation, glissement sur 12 mois (F-MAC-01).$$,
    updated_at = now()
WHERE code = 'inflation';

UPDATE glossary_terms
SET method = $$Le taux de chômage publié, corrigé des variations saisonnières quand la source le fait.$$,
    data_used = $$La série officielle du pays.$$,
    source = $$Banque mondiale (SL.UEM.TOTL.ZS), INS pour la Tunisie, OCDE.$$,
    standard = $$Définition du chômage du Bureau international du travail (F-MAC-01).$$,
    updated_at = now()
WHERE code = 'unemployment';

UPDATE glossary_terms
SET method = $$Le taux directeur en vigueur, relevé à sa date de décision.$$,
    data_used = $$Les décisions de politique monétaire publiées.$$,
    source = $$BCT, BCE, Fed de New York (EFFR et fourchette cible), BRI (WS_CBPOL).$$,
    standard = $$Série des taux directeurs de la BRI (F-MAC-01).$$,
    updated_at = now()
WHERE code = 'policy-rate';

UPDATE glossary_terms
SET method = $$Taux directeur de la zone de la devise de base moins celui de la zone de la devise de cotation, en points.$$,
    data_used = $$Les deux derniers taux directeurs publiés.$$,
    source = $$Les banques centrales des deux zones (BCT, BCE, Fed, BRI).$$,
    standard = $$Écart de taux entre deux zones (F-MAC-02).$$,
    updated_at = now()
WHERE code = 'rate-differential';

UPDATE glossary_terms
SET method = $$Trois modèles appris (ARIMA, XGBoost, LSTM) prédisent le rendement des 5 séances suivantes ; celui qui a la plus petite erreur en validation est affiché, avec son intervalle.$$,
    data_used = $$Les clôtures et volumes de l'instrument : rendements sur 1, 5 et 20 séances, volatilité, RSI, écarts aux moyennes de 20 et 50 séances, volume relatif.$$,
    source = $$Les cotations de l'instrument (Yahoo Finance), calculé par ai-service ; versions dans MLflow.$$,
    standard = $$Validation walk-forward avec purge, jamais de mélange (F-AI-01 à F-AI-04).$$,
    updated_at = now()
WHERE code = 'trend-prediction';

UPDATE glossary_terms
SET method = $$Prévision plus les 10e et 90e centiles des erreurs passées du modèle, mesurées hors échantillon.$$,
    data_used = $$Les erreurs du modèle pendant la validation walk-forward.$$,
    source = $$Calculé par ai-service sur les cotations de l'instrument.$$,
    standard = $$Intervalle empirique à 80 %, sans loi supposée (F-AI-03).$$,
    updated_at = now()
WHERE code = 'prediction-interval';

UPDATE glossary_terms
SET method = $$Part des prévisions dont le sens (hausse ou baisse) est le bon, parmi les mouvements non nuls.$$,
    data_used = $$Les prévisions faites en validation et ce qui est vraiment arrivé.$$,
    source = $$Calculé par ai-service.$$,
    standard = $$Mesure hors échantillon, validation walk-forward (F-AI-03) ; une pièce de monnaie fait 50 %.$$,
    updated_at = now()
WHERE code = 'direction-accuracy';

UPDATE glossary_terms
SET method = $$Moyenne des écarts absolus entre prévision et réalité.$$,
    data_used = $$Les prévisions faites en validation et ce qui est vraiment arrivé.$$,
    source = $$Calculé par ai-service.$$,
    standard = $$Erreur absolue moyenne, hors échantillon (F-AI-03).$$,
    updated_at = now()
WHERE code = 'mean-absolute-error';

UPDATE glossary_terms
SET method = $$La moyenne des rendements des séances d'apprentissage, reprise comme prévision.$$,
    data_used = $$Les cibles d'apprentissage du modèle.$$,
    source = $$Calculé par ai-service.$$,
    standard = $$Référence d'abord : un modèle ne vaut que s'il la bat (CLAUDE.md §10, F-AI-04).$$,
    updated_at = now()
WHERE code = 'naive-baseline';

UPDATE glossary_terms
SET method = $$Le modèle apprend sur le passé, prédit les 63 séances suivantes, puis on avance ; les séances dont la cible n'est pas encore connue sont retirées (purge).$$,
    data_used = $$L'historique de l'instrument, dans l'ordre du temps.$$,
    source = $$Calculé par ai-service.$$,
    standard = $$Validation des séries temporelles sans fuite d'information (F-AI-02).$$,
    updated_at = now()
WHERE code = 'walk-forward';

UPDATE glossary_terms
SET method = $$Part des vraies valeurs tombées dans l'intervalle annoncé, en validation.$$,
    data_used = $$Les intervalles annoncés en validation et ce qui est vraiment arrivé.$$,
    source = $$Calculé par ai-service.$$,
    standard = $$Couverture empirique (F-AI-03) ; proche de 80 %, l'intervalle est honnête.$$,
    updated_at = now()
WHERE code = 'interval-coverage';

UPDATE glossary_terms
SET method = $$Deux questions chaque jour : le cours est-il au-dessus de sa moyenne des 50 séances (hausse ou baisse) ; sa volatilité des 20 séances dépasse-t-elle 1,25 fois sa médiane de l'année (agitée ou calme).$$,
    data_used = $$Les clôtures des 252 dernières séances au plus, jamais l'avenir.$$,
    source = $$Les cotations de l'instrument (Yahoo Finance), calculé par ai-service.$$,
    standard = $$Règle de l'équipe, lisible : moyenne mobile et volatilité réalisée (F-AI-06 ; Hull).$$,
    updated_at = now()
WHERE code = 'market-regime';

UPDATE glossary_terms
SET method = $$100 arbres coupent les séances au hasard selon leurs mesures ; une séance isolée en peu de coupes est une anomalie. Part attendue : 1 %, réentraîné chaque trimestre.$$,
    data_used = $$Les mesures de chaque séance : rendements, volatilité, RSI, écarts aux moyennes, volume relatif.$$,
    source = $$Les cotations de l'instrument (Yahoo Finance), calculé par ai-service.$$,
    standard = $$Liu, Ting et Zhou, Isolation Forest, ICDM 2008 (F-AI-08) ; comparé au z-score.$$,
    updated_at = now()
WHERE code = 'isolation-forest';

UPDATE glossary_terms
SET method = $$Un modèle XGBoost prédit la volatilité des 20 prochaines séances ; la note est le rang de cette prédiction parmi celles du panier, de 0 à 100.$$,
    data_used = $$Les mesures de 23 actions, devises et matières premières, de 2024 à aujourd'hui.$$,
    source = $$Les cotations (Yahoo Finance), calculé par ai-service.$$,
    standard = $$Rang centile (F-AI-09, F-AI-10) ; XGBoost (Chen et Guestrin, 2016), comparé à la volatilité d'aujourd'hui.$$,
    updated_at = now()
WHERE code = 'asset-risk-score';

UPDATE glossary_terms
SET method = $$Un modèle XGBoost prédit le rendement des 20 prochaines séances ; la note est le rang de cette prédiction parmi celles du panier, de 0 à 100.$$,
    data_used = $$Les mesures de 23 actions, devises et matières premières, de 2024 à aujourd'hui.$$,
    source = $$Les cotations (Yahoo Finance), calculé par ai-service.$$,
    standard = $$Rang centile (F-AI-10) ; comparé à la référence « rendement nul », que le modèle ne bat pas, et l'écran le dit.$$,
    updated_at = now()
WHERE code = 'expected-performance';

UPDATE glossary_terms
SET method = $$Un modèle lit chaque titre : probabilité positive moins probabilité négative, de −1 à +1 ; un actif un jour : la moyenne de ses titres.$$,
    data_used = $$Les titres, la source et la date des actualités ; jamais le texte des articles.$$,
    source = $$Les flux d'actualités cités sur chaque titre ; FinBERT en anglais, un modèle appris en français, dans ai-service.$$,
    standard = $$FinBERT (Araci, 2020) ; F-AI-11 ; comparé à la classe majoritaire.$$,
    updated_at = now()
WHERE code = 'news-sentiment';

UPDATE glossary_terms
SET method = $$Pour chaque mot, (part des titres de la semaine qui le contiennent) ÷ (part des titres des 4 semaines d'avant), lissé ; 3 titres au moins.$$,
    data_used = $$Les titres des 35 derniers jours.$$,
    source = $$Les flux d'actualités cités, calculé par ai-service.$$,
    standard = $$Rapport de fréquences lissé (F-AI-12).$$,
    updated_at = now()
WHERE code = 'rising-theme';
