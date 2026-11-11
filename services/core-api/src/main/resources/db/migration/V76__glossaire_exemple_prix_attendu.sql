-- Lot E (EXT-73) : l'exemple du prix attendu citait un cours qui pouvait passer pour celui d'une
-- vraie action (CLAUDE.md, règle 19). Un calcul sur un cours rond le remplace.
UPDATE glossary_terms
SET example    = $$Dernière clôture 100,00 USD, rendement prévu de 0,31 % : 100 × e^0,0031 = 100,31 USD.$$,
    updated_at = now()
WHERE code = 'expected-price';
