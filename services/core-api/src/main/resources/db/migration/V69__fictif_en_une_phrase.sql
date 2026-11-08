-- Lot 9 (ADR-049 D3) : « Fictif » porte maintenant une bulle ⓘ, comme « Simulé » ; sa définition
-- tient en une phrase simple.
UPDATE glossary_terms
SET definition = $$Un monde inventé pour comprendre un phénomène : les entreprises, les pays et les chiffres sont fictifs, seul le mécanisme est vrai.$$
WHERE code = 'fictional-world';
