-- Clients de démonstration (étape E, ADR-017) : le terme de leur étiquette « Démonstration ».
INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('demo-data', 'DATA', $$Démonstration$$,
 $$Compte ou donnée de démonstration : un client fictif, créé pour montrer la plateforme en marche. Ses ordres ont été rejoués aux vrais cours passés, par le même modèle d'exécution qu'un vrai client ; ce n'est jamais un vrai client.$$,
 $$200 clients de démonstration, 6 mois d'ordres rejoués : les statistiques de l'administration les séparent des vrais clients.$$);
