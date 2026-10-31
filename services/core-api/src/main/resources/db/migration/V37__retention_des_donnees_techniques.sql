-- Rétention des données techniques (ADR-018 D7, décision de l'utilisateur du 31/10/2026) :
-- les jetons de rafraîchissement expirés depuis plus de 30 jours sont effacés chaque nuit.
-- Un jeton remplacé désigne son successeur (successor_id) : sans cet index, chaque suppression
-- relirait toute la table pour vérifier qu'aucun jeton ne la désigne encore.
CREATE INDEX refresh_tokens_successor_idx ON refresh_tokens (successor_id) WHERE successor_id IS NOT NULL;
