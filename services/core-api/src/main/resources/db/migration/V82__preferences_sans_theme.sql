-- Plus de choix du thème (EXT-88, ADR-064 D3) : chaque espace de l'interface a le sien, clair pour
-- la partie publique, sombre pour l'application. La colonne et les choix déjà faits sont retirés,
-- avec l'accord de l'utilisateur du 12/11/2026, après une sauvegarde de la base (task db:backup).
ALTER TABLE core.user_preferences DROP COLUMN theme;
