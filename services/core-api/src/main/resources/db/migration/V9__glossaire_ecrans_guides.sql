-- Glossaire (EXT-08, étape A3 du 28/10/2026) : termes des écrans actuels qui n'avaient pas encore
-- de définition — mode des données, devise de référence et nature des données affichées.

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('data-mode', 'DATA', $$Mode des données$$,
 $$D'où viennent les prix affichés : Simulé (calculés par le moteur), Rejeu historique (vrais prix du passé rejoués) ou Réel différé (vrais cours, avec un retard). Le mode est toujours affiché en haut de l'écran.$$,
 $$En Réel différé, Coca-Cola affiche son vrai cours de 21:00, reçu 15 minutes plus tard.$$),
('reference-currency', 'MARKETS', $$Devise de référence$$,
 $$Monnaie dans laquelle vos montants sont additionnés et comparés : un portefeuille en USD affiche sa valeur totale en dollars, même s'il contient des actions cotées en euros.$$,
 $$10 actions Airbus à 190 EUR, avec 1 EUR = 1,08 USD : 2 052 USD dans un portefeuille en USD.$$),
('historical-data', 'DATA', $$Historique réel$$,
 $$Cours réels du passé, importés d'une source citée avec sa licence et sa date de récupération.$$,
 $$Clôtures journalières de Coca-Cola depuis le 03/01/2007, récupérées sur Yahoo Finance le 27/10/2026.$$),
('computed-price', 'DATA', $$Prix calculé$$,
 $$Prix obtenu par une formule à partir de données réelles, quand aucun cours n'est publié : par exemple le prix d'une obligation, calculé sur la courbe des taux réelle du jour.$$,
 $$Une obligation à 4 % sur 10 ans, actualisée au taux de 4,5 % de la courbe : prix d'environ 96,0.$$),
('educational-content', 'DATA', $$Contenu pédagogique$$,
 $$Texte rédigé pour expliquer, et non donnée de marché : il ne change pas avec les prix.$$,
 $$Les 4 facteurs qui font bouger le prix du pétrole, avec la publication à suivre pour chacun.$$);
