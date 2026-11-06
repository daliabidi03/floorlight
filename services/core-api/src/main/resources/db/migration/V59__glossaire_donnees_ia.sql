-- Glossaire de « Données IA » (ADM-04, EXT-08, ADR-028 D14) ; la récompense de l'agent a changé
-- après V58 (ADR-028 D13, F-AI-17).
INSERT INTO glossary_terms (code, category, term, definition, example) VALUES
('data-fingerprint', 'DATA', $$Empreinte d'un fichier$$,
 $$Une suite de caractères calculée à partir du contenu d'un fichier. Si un seul caractère change, l'empreinte change : elle prouve que le fichier utilisé est bien celui qui est cité.$$,
 $$Deux fichiers avec la même empreinte de 64 caractères ont le même contenu.$$);

UPDATE glossary_terms
SET definition = $$Un programme apprend par essais et erreurs : il agit, reçoit une récompense, et retient ce qui a bien marché. Ici, la récompense est le gain du jour, moins une pénalité quand le portefeuille atteint une nouvelle baisse record.$$,
    example = $$Après 40 000 décisions rejouées, l'agent sait qu'acheter juste avant une baisse lui coûte plus que rester en liquidités.$$
WHERE code = 'reinforcement-learning';
