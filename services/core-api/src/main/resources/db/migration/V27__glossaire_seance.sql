-- Séance du tableau de bord (étape C de la feuille de route) : la différence entre une bourse
-- ouverte et un instrument que l'on peut négocier maintenant.

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('tradable-now', 'MARKETS', $$Bourse ouverte, instrument négociable$$,
 $$Une bourse (place de cotation) est un lieu de marché avec ses horaires ; un instrument est ce que l'on achète ou vend (une action, une obligation, une paire de devises). Un instrument se négocie quand sa place est en séance ; un indice se suit sans se négocier.$$,
 $$À 15:00 heure de Tunis, New York et Paris sont ouvertes, Tokyo est fermée : les actions de Coca-Cola et d'Airbus se négocient, celles de Toyota attendent l'ouverture de Tokyo.$$);
