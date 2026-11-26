-- Un seul nom par rôle (EXT-242, R-12) : l'interface disait « Trader », « Apprenant » et « Client »
-- pour le même rôle, « Analyste » et « Analyste de risque » pour un autre. Le rôle TRADER s'appelle
-- « Apprenant », comme au tableau de bord et dans la demande du 16/11/2026 (ADR-087) : « Trader »
-- reste le nom de la page des ordres, « Client » le type de compte.
UPDATE roles SET label = 'Apprenant' WHERE code = 'TRADER';

-- Les comptes de démonstration portent le nom de leur rôle : « Analyse (démo) » et
-- « Formation (démo) » deviennent « Analyste (démo) » et « Formateur (démo) ». Seuls les comptes
-- d'essai de `task seed` sont visés (un compte réel peut choisir n'importe quel pseudonyme).
UPDATE users SET display_name = 'Analyste (démo)'
WHERE display_name = 'Analyse (démo)' AND is_test_account AND NOT is_demo;
UPDATE users SET display_name = 'Formateur (démo)'
WHERE display_name = 'Formation (démo)' AND is_test_account AND NOT is_demo;
