-- Les comptes du parcours de sécurité d'avant V100 (EXT-242, jury) : le 27/11/2026, les
-- statistiques comptaient « 34 clients réels actifs sur 7 jours, 79 sur 30 jours » et « 0 ordre ».
-- Les 79 sont des comptes « Compte supprimé » inscrits du 15 au 24/11 par le parcours qui rejoue
-- un jeton de rafraîchissement : inscription, connexion, REFRESH_TOKEN_REUSED, puis suppression
-- par l'administrateur de démonstration. V100 et V102 gardent comptés les comptes supprimés par un
-- administrateur ; ceux-là n'ont jamais été des clients. Depuis V100 (25/11), le domaine .test les
-- marque dès l'inscription.
--
-- La règle (ADR-109 D20) : un client supprimé, pas encore marqué, qui a lui-même rejoué un jeton
-- de rafraîchissement, et qu'un compte de démonstration ou d'essai a supprimé. Les deux traces
-- ensemble sont la signature du parcours ; un client réel supprimé par un vrai administrateur reste
-- compté.
CREATE FUNCTION core.mark_security_journey_accounts() RETURNS INTEGER
    LANGUAGE sql AS
$$
WITH marked AS (
    UPDATE core.users account SET is_test_account = true
    WHERE account.account_type = 'CLIENT' AND account.status = 'DELETED'
      AND NOT account.is_demo AND NOT account.is_test_account
      AND EXISTS (
          SELECT 1 FROM core.audit_logs reuse
          WHERE reuse.action = 'REFRESH_TOKEN_REUSED' AND reuse.actor_id = account.id)
      AND EXISTS (
          SELECT 1 FROM core.audit_logs deletion
          JOIN core.users admin ON admin.id = deletion.actor_id
          WHERE deletion.action = 'USER_DELETED_BY_ADMIN'
            AND deletion.target_id = account.id::text
            AND (admin.is_demo OR admin.is_test_account))
    RETURNING 1
)
SELECT count(*)::INTEGER FROM marked
$$;

SELECT core.mark_security_journey_accounts();

-- Les jours clos des statistiques gardent la population de chaque compte au moment du calcul :
-- recalculés avec la nouvelle marque, jusqu'au début du jour UTC (même règle que V102).
REFRESH MATERIALIZED VIEW core.daily_client_activity;
REFRESH MATERIALIZED VIEW core.daily_order_activity;
REFRESH MATERIALIZED VIEW core.daily_trading_volume;
REFRESH MATERIALIZED VIEW core.daily_risk_alerts;
REFRESH MATERIALIZED VIEW core.daily_audited_actions;
UPDATE core.statistics_refreshes SET closed_until = date_trunc('day', now(), 'UTC'), refreshed_at = now()
WHERE id = 1;
