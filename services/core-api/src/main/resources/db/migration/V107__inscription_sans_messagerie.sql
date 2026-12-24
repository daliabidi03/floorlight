-- Compte activé sans confirmation de l'adresse, faute de serveur de messagerie (SEC-01, EXT-52) :
-- l'adresse reste marquée non confirmée, pour qu'aucune liaison automatique ne s'y fie.
ALTER TABLE core.users ADD COLUMN is_email_unconfirmed boolean NOT NULL DEFAULT false;
