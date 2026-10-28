-- Glossaire (EXT-08, étape B1 du 28/10/2026) : termes du catalogue élargi — indices de référence,
-- calendriers des places (jours fériés, séances écourtées, pause de midi) et prix de départ.

INSERT INTO glossary_terms (code, category, term, definition, example)
VALUES
('stock-index', 'MARKETS', $$Indice boursier$$,
 $$Valeur moyenne d'un panier d'actions, pondérée par leur taille en bourse : il résume l'humeur d'un marché. Il se suit mais ne s'achète pas directement ; il sert de point de comparaison pour un portefeuille.$$,
 $$Le S&P 500 passe de 7 700 à 7 777 points : les 500 grandes entreprises américaines ont gagné 1 % en moyenne.$$),
('market-holiday', 'MARKETS', $$Jour férié de bourse$$,
 $$Jour de semaine où une place reste fermée (fête nationale ou religieuse) : aucun échange, les ordres attendent la séance suivante. Chaque place a son calendrier.$$,
 $$Le jeudi 26/11/2026 (Thanksgiving), New York est fermé alors que Paris est ouvert.$$),
('early-close', 'MARKETS', $$Séance écourtée$$,
 $$Séance qui se termine plus tôt que d'habitude, souvent la veille ou le lendemain d'un jour férié.$$,
 $$Le vendredi 27/11/2026, New York ferme à 13:00 au lieu de 16:00 : 3 h 30 de séance au lieu de 6 h 30.$$),
('lunch-break', 'MARKETS', $$Pause de midi$$,
 $$Interruption de la séance à la mi-journée, sur certaines places d'Asie : le marché ferme entre la séance du matin et celle de l'après-midi.$$,
 $$Tokyo : séance de 09:00 à 11:30, pause, puis de 12:30 à 15:30, soit 5 h 30 d'échanges.$$),
('reference-price', 'DATA', $$Prix de départ$$,
 $$Dernier cours réel relevé, d'où la simulation repart quand aucun historique n'a été importé. Sa date et sa source sont affichées sur la fiche.$$,
 $$Coca-Cola démarre à 91,18 USD, son dernier cours du 27/10/2026 relevé sur Yahoo Finance.$$);
