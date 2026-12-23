-- Ferme les sessions qu'un outil automatique a ouvertes sur un compte de `task seed` (EXT-242 V-30 :
-- 978 sessions ouvertes sur l'administrateur de démonstration ; EXT-243 D.3 : captures, mesures
-- Lighthouse, relevés de requêtes et audit du site en ouvraient aussi, hors des séries).
--
-- Fermées comme une déconnexion, jamais supprimées. Seules les familles nées depuis `since` (le
-- début de la tâche qui les a ouvertes) : une session ouverte avant par une personne a aussi des
-- jetons récents (rotation), et la fermer ferait écrire une fausse réutilisation au journal d'audit
-- quand son navigateur reviendrait. Sans `since` (`task db:clean-test` à la main), toutes partent.
-- En développement seulement, rejouable sans erreur.

\set ON_ERROR_STOP on
\if :{?since}
\else
\set since '-infinity'
\endif

UPDATE core.refresh_tokens SET revoked_at = now()
WHERE revoked_at IS NULL
  AND user_id IN (SELECT id FROM core.users WHERE NOT is_demo AND display_name LIKE '% (démo)')
  AND family_id IN (SELECT family_id FROM core.refresh_tokens
                    GROUP BY family_id HAVING min(created_at) >= :'since');
