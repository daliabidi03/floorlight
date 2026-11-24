-- Le nouveau mot de passe des 200 clients synthétiques (EXT-240, ADR-107 D8, AUD-02). Ils partagent un
-- seul hachage Argon2id (DemoClientsService : un hachage pour tous) ; le premier vient de changer le sien
-- par l'API (change_demo_passwords.py, qui rend son identifiant). Son hachage, sel compris, est recopié
-- sur les clients synthétiques qui ont encore l'ancien hachage commun. Rien d'autre n'est touché.
--
-- Variables : first_client_id, old_hash. Rejouable : relancé, il ne trouve plus personne.

\set ON_ERROR_STOP on

UPDATE core.users
SET password_hash = (SELECT password_hash FROM core.users WHERE id = :'first_client_id' AND is_demo)
WHERE is_demo
  AND status <> 'DELETED'
  AND password_hash = :'old_hash'
  AND id <> :'first_client_id';
