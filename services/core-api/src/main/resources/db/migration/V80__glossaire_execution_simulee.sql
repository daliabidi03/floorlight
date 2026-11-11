-- Lot F (reprise du lot C) : le badge du Trader dit ce qui est simulé, l'exécution, et non les prix.

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('simulated-execution', 'TRADING', $$Exécution simulée$$,
        $$Vos ordres ne partent sur aucune vraie place : ils s'exécutent au dernier prix, réel différé ou simulé, avec le modèle d'exécution de Floorlight, en argent virtuel.$$,
        $$Achat de 10 KO au dernier cours de 96,91 USD (réel différé) : exécuté à 96,94 USD, fourchette et frais compris, sur votre capital virtuel.$$,
        $$Le modèle d'exécution part du dernier prix reçu, y ajoute la fourchette et le glissement, arrondit au pas de cotation contre vous et retire les frais ; personne en face, aucun argent réel.$$,
        $$Le dernier prix de l'instrument, votre ordre et les paramètres du modèle d'exécution.$$,
        $$Le modèle d'exécution unique (libs/execution-model), appelé par core-api pour chaque ordre.$$,
        $$ADR-002 D7 (un seul modèle pour les ordres, les backtests et l'agent) ; F-TRD-04 à F-TRD-07.$$);

-- La colonne « Exécuté / total » de la liste des ordres porte la bulle de l'exécution partielle
UPDATE glossary_terms
SET method     = $$À chaque prix reçu, l'ordre exécute au plus une part du volume quotidien moyen, en lots entiers ; le reste attend le passage suivant.$$,
    data_used  = $$La quantité restante, le volume quotidien moyen de l'instrument et la part permise par passage.$$,
    source     = $$Le modèle d'exécution unique (libs/execution-model), appelé par core-api pour chaque ordre.$$,
    standard   = $$F-TRD-07 ; par défaut, 5 % du volume quotidien moyen par passage.$$,
    updated_at = now()
WHERE code = 'partial-fill';
