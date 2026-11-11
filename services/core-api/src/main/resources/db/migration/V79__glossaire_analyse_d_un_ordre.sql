-- Lot F (EXT-76) : les termes de l'analyse d'un ordre, avec leurs quatre réponses.

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('order-reason', 'TRADING', $$Raison de l'ordre$$,
        $$Pourquoi l'ordre a été passé, en une phrase. L'écrire aide à juger ensuite la décision sur ses raisons, pas seulement sur son résultat.$$,
        $$« Acheter avant les résultats du 28/10 : objectif +5 % en un mois. »$$,
        $$Écrite par l'auteur dans le ticket, facultative ; un ordre automatique (stop-loss, take-profit, stop suiveur, stratégie) dit la règle qui l'a passé.$$,
        $$Le texte de l'auteur, 280 caractères au plus.$$,
        $$core-api, enregistrée avec l'ordre.$$,
        $$Journal de trading : une décision se relit à ses raisons (ADR-059).$$);

INSERT INTO glossary_terms (code, category, term, definition, example, method, data_used, source, standard)
VALUES ('order-result', 'TRADING', $$Résultat d'un ordre$$,
        $$Ce que l'ordre a rapporté ou coûté : réalisé pour une vente, latent au dernier prix pour un achat, avant puis après ses frais.$$,
        $$10 achetés à 100 et 10 à 120, 5 vendus à 130 : (130 − 110) × 5 = 100, moins 0,65 de frais.$$,
        $$Les exécutions de la position sont rejouées au prix moyen pondéré : vente, (prix de vente − prix moyen du moment) × quantité ; achat, (dernier prix − prix d'achat) × quantité.$$,
        $$Les exécutions de l'instrument dans le portefeuille depuis sa réinitialisation, et le dernier prix.$$,
        $$core-api (module trading), prix du fil de Floorlight.$$,
        $$F-TRD-15 ; prix moyen pondéré (F-TRD-08), en devise de cotation, sans l'effet de change.$$);
