-- Catalogue élargi (étape D, ADR-016) : les identifiants d'une société et ses indices, montrés
-- sur la fiche de chaque action.

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('isin', 'MARKETS', $$Code ISIN$$,
 $$Identifiant international d'un titre (norme ISO 6166) : deux lettres du pays d'émission, neuf caractères propres au titre, un chiffre de contrôle. Il reste le même quel que soit la place où le titre se négocie.$$,
 $$L'action LVMH porte le code FR0000121014 : FR pour la France, puis son identifiant et son chiffre de contrôle.$$),
('lei', 'MARKETS', $$LEI (identifiant d'entité juridique)$$,
 $$Code de 20 caractères (norme ISO 17442) qui identifie une société elle-même, et non un de ses titres. Les régulateurs l'exigent pour suivre les opérations financières d'une entreprise.$$,
 $$Une banque qui a émis 1 action et 3 obligations a un seul LEI, mais 4 codes ISIN : un par titre.$$),
('index-constituent', 'MARKETS', $$Constituant d'un indice$$,
 $$Société retenue dans la liste qui sert à calculer un indice. Le fournisseur de l'indice revoit la liste à dates fixes ; une société peut faire partie de plusieurs indices.$$,
 $$Airbus fait partie du CAC 40, de l'Euro Stoxx 50 et du DAX : sa variation compte dans les trois.$$);
