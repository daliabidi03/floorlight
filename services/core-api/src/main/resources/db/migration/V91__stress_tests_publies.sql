-- Les stress tests publiés, en lecture seule (EXT-138, ADR-089).
--
-- Un analyste publie un de ses stress tests ; tout compte connecté le lit, sans les réglages ni le
-- lancement : l'apprenant voit comment des banques tiennent une crise, le formateur s'en sert en
-- classe. Lancer un stress test reste `stress_test:run` (analyste, administration).
INSERT INTO permissions (code, description)
VALUES ('stress_results:read', 'Lire les stress tests publiés');

INSERT INTO role_permissions (role_code, permission_code)
VALUES ('TRADER', 'stress_results:read'),
       ('INSTRUCTOR', 'stress_results:read'),
       ('ANALYST', 'stress_results:read'),
       ('ADMIN', 'stress_results:read');
