-- La Salle des jeux administrée (EXT-47 à EXT-49, ADR-050) : l'administrateur teste chaque niveau
-- hors classement, suit les joueurs, règle les niveaux et l'accès de chaque joueur. Une permission
-- nouvelle, donnée au seul rôle ADMIN (vérifiée par market-engine et par core-api).
INSERT INTO permissions (code, description)
VALUES ('game_room:manage', 'Administrer la Salle des jeux : niveaux, accès et suivi des joueurs');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('ADMIN', 'game_room:manage');
