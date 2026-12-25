-- Leçon VaR : le calcul de l'Expected Shortfall écrit en entier, avec sa formule et son horizon.
UPDATE lessons
SET content = replace(content::text,
        $$Expected Shortfall 95 % (loi normale) : 100 000 × 0,015 × 0,1031 / 0,05 = 3 093 TND en moyenne, les jours où la VaR est dépassée.$$,
        $$Expected Shortfall 95 % à 1 jour (loi normale, moyenne nulle) = valeur × volatilité × φ(1,645) / 0,05 = 100 000 × 0,015 × 0,1031 / 0,05 = 3 093 TND, la perte moyenne les jours où la VaR 95 % est dépassée ; φ(1,645) = 0,1031 est la densité de la loi normale en z.$$)::jsonb,
    version = version + 1,
    updated_at = now()
WHERE slug = 'value-at-risk';
