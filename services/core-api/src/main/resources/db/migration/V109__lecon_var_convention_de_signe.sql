-- Leçon VaR : convention de signe du centile et hypothèse de moyenne nulle. Le fichier chargé par
-- V40 ne change pas (sa somme de contrôle est vérifiée) ; la correction se fait ici.
UPDATE lessons
SET content = replace(replace(content::text,
        $$suppose des rendements de loi normale ; VaR$$,
        $$suppose des rendements de loi normale et de moyenne nulle sur une séance ; VaR$$),
        $$prend la perte au 5e centile des séances passées, sans supposer de loi.$$,
        $$prend le 5e centile des rendements des séances passées (une perte, écrite en nombre positif), sans supposer de loi.$$)::jsonb,
    version = version + 1,
    updated_at = now()
WHERE slug = 'value-at-risk';
