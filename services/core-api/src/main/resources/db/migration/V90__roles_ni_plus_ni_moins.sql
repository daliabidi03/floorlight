-- Chaque rôle, ni plus ni moins (EXT-121 à EXT-123, ADR-086).
--
-- 1. Jouer les niveaux de la Salle des jeux devient une permission à part. Jusqu'ici, jouer demandait
--    `academy:learn`, comme l'Académie : le formateur et l'analyste, qui apprennent, jouaient aussi.
--    Le jeu est pour l'apprenant ; l'administration le garde pour essayer ses niveaux.
INSERT INTO permissions (code, description)
VALUES ('game_room:play', 'Jouer les niveaux de la Salle des jeux');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('TRADER', 'game_room:play'),
       ('ADMIN', 'game_room:play');

-- 2. Concourir (défis, badges, inscription aux concours) reste à l'apprenant. Le formateur gère les
--    concours et en lit les classements par `competition:manage` ; l'analyste n'a pas d'Arène.
DELETE
FROM role_permissions
WHERE permission_code = 'arena:compete'
  AND role_code IN ('INSTRUCTOR', 'ANALYST');
