-- Lot E (EXT-73) : chaque valeur de Marchés s'explique en un clic. Un terme du glossaire peut dire
-- comment on obtient la valeur, sur quelles données, d'où elles viennent et selon quelle norme.
-- Facultatifs : un mot du vocabulaire (« action », « séance ») n'a pas de méthode.
ALTER TABLE glossary_terms
    ADD COLUMN method    TEXT CHECK (char_length(method) BETWEEN 10 AND 600),
    ADD COLUMN data_used TEXT CHECK (char_length(data_used) BETWEEN 10 AND 600),
    ADD COLUMN source    TEXT CHECK (char_length(source) BETWEEN 5 AND 600),
    ADD COLUMN standard  TEXT CHECK (char_length(standard) BETWEEN 5 AND 600);
