"""Le nettoyage des données de test ne perce aucune protection (EXT-18, ADR-041 D1)."""

import re
import unittest
from pathlib import Path

SCRIPT = (Path(__file__).resolve().parents[1] / "scripts" / "clean_test_data.sql").read_text(
    encoding="utf-8"
)
SQL = "\n".join(line for line in SCRIPT.splitlines() if not line.startswith("--"))
CLOSE_SESSIONS = (Path(__file__).resolve().parents[1] / "scripts" / "close_demo_sessions.sql").read_text(
    encoding="utf-8"
)
APPEND_ONLY_TABLES = ("audit_logs", "executions", "portfolio_transactions", "risk_snapshots")


class CleanTestDataTest(unittest.TestCase):
    def test_no_append_only_table_is_written(self) -> None:
        for table in APPEND_ONLY_TABLES:
            self.assertNotRegex(SQL, rf"(DELETE FROM|UPDATE|TRUNCATE)\s+core\.{table}\b")

    def test_no_trigger_is_turned_off(self) -> None:
        self.assertNotIn("session_replication_role", SQL)
        self.assertNotRegex(SQL, r"DISABLE\s+TRIGGER")

    def test_demonstration_clients_are_left_out(self) -> None:
        accounts = re.findall(r"SELECT id FROM core\.users WHERE (.+);", SQL)
        self.assertEqual(len(accounts), 2)
        for condition in accounts:
            self.assertIn("NOT is_demo", condition)

    def test_game_runs_leave_before_the_scenario_runs_they_point_to(self) -> None:
        game_runs = SQL.index("DELETE FROM market.game_runs")
        self.assertLess(game_runs, SQL.index("DELETE FROM market.scenario_runs"))

    def test_demonstration_data_made_before_the_series_is_kept(self) -> None:
        # AUD-10 (EXT-240, ADR-107 D15) : sur un compte de `task seed`, seul ce qui est né depuis le
        # début de la série part ; chaque suppression qui atteint ces comptes est bornée par `since`
        self.assertIn("\\set since '-infinity'", SCRIPT)
        statements = [part for part in SQL.split(";") if "DELETE FROM" in part]
        reaching_seed = [
            part
            for part in statements
            if "seed_accounts" in part and "type = " not in part and "seed_scenario_runs" not in part
        ]
        self.assertGreater(len(reaching_seed), 10)
        for statement in reaching_seed:
            self.assertIn(":'since'", statement, statement.strip().splitlines()[0])

    def test_what_the_seed_creates_is_kept(self) -> None:
        self.assertIn("name <> 'Tarif par arbres de décision'", SQL)
        self.assertIn("name <> 'Auto sans chargement'", SQL)
        # Le stress test de l'histoire de démonstration : le premier « Hausse des taux » de chaque
        # compte de `task seed` (EXT-242 ; la règle « scenario <> 'RATE_SHOCK' » gardait aussi les
        # 149 que la démo guidée des parcours laissait sur l'administrateur)
        self.assertIn("CREATE TEMP TABLE seed_stress_runs", SQL)
        self.assertIn("id NOT IN (SELECT id FROM seed_stress_runs)", SQL)

    def test_finished_job_notifications_of_seed_accounts_leave_but_security_stays(self) -> None:
        # EXT-132 : 84 notifications « calcul terminé » non lues sur 87 chez l'administrateur de
        # démonstration le 17/11/2026, toutes laissées par les parcours de nuit
        self.assertRegex(
            SQL,
            r"DELETE FROM core\.notifications\s+WHERE type = 'JOB_FINISHED' "
            r"AND user_id IN \(SELECT id FROM seed_accounts\);",
        )
        self.assertNotRegex(SQL, r"DELETE FROM core\.notifications[^;]*'SECURITY'")

    def test_structuring_left_by_journeys_leaves_before_its_accounts(self) -> None:
        # EXT-145 : un modèle ou une politique tient son auteur par une clé étrangère
        models = SQL.index("DELETE FROM core.model_portfolios")
        policies = SQL.index("DELETE FROM core.diversification_policies")
        users = SQL.index("DELETE FROM core.users")
        self.assertLess(models, users)
        self.assertLess(policies, users)

    def test_the_example_pages_of_the_seed_are_kept(self) -> None:
        # Les pages d'exemple de `task seed` (EXT-28) : trouvé après les parcours réels du
        # 08/11/2026, « Mes analyses » d'un compte de démonstration n'avait plus que ce qu'un
        # parcours avait laissé
        self.assertEqual(SQL.count("NOT LIKE 'Exemple — %'"), 2)
        self.assertIn("id NOT IN (SELECT id FROM seed_scenario_runs)", SQL)
        self.assertIn("id NOT IN (SELECT id FROM seed_agent_runs)", SQL)
        # Le calcul d'un backtest gardé reste avec lui (clé étrangère backtests.job_id)
        kept_jobs = "id NOT IN (SELECT job_id FROM market.backtests WHERE job_id IS NOT NULL)"
        self.assertIn(kept_jobs, SQL)

    def test_a_kept_account_is_anonymized_like_a_deletion(self) -> None:
        # ADR-044 D1 : mêmes effacements que UserAccount.anonymize et AccountErasure
        erased = re.search(r"UPDATE core\.users\s+SET (.+?)\s+WHERE (.+?);", SQL, re.DOTALL)
        assert erased is not None
        for assignment in (
            "status = 'DELETED'",
            "email_lookup = NULL",
            "email_encrypted = NULL",
            "display_name = 'Compte supprimé'",
            "password_hash = NULL",
            "totp_secret_encrypted = NULL",
            "pending_email_lookup = NULL",
        ):
            self.assertIn(assignment, erased.group(1))
        self.assertIn("retired_accounts", erased.group(2))
        for table in (
            "saved_views",
            "watchlist_items",
            "user_preferences",
            "user_roles",
            "verification_tokens",
            # La connexion sociale (EXT-50) : comme AccountErasure
            "external_identities",
            "known_devices",
            # Les notifications (EXT-53, EXT-54) : comme NotificationErasure
            "notifications",
            "notification_preferences",
            "price_alerts",
        ):
            self.assertIn(
                f"DELETE FROM core.{table} WHERE user_id IN (SELECT id FROM retired_accounts)", SQL
            )

    def test_a_removed_account_leaves_after_what_points_to_it(self) -> None:
        # Les tables de la connexion sociale citent core.users (clé étrangère)
        removed = SQL.index("DELETE FROM core.users WHERE id IN (SELECT id FROM removed_accounts)")
        for table in (
            "external_identities",
            "known_devices",
            "oidc_requests",
            "notifications",
            "notification_preferences",
            "price_alerts",
        ):
            deleted = f"DELETE FROM core.{table} WHERE user_id IN (SELECT id FROM removed_accounts)"
            self.assertLess(SQL.index(deleted), removed)

    def test_everything_runs_in_one_transaction(self) -> None:
        self.assertLess(SQL.index("BEGIN;"), SQL.index("DELETE"))
        self.assertLess(SQL.rindex("DELETE"), SQL.index("COMMIT;"))


    def test_published_stress_tests_are_never_removed(self) -> None:
        # EXT-242 : deux stress tests publiés par l'analyste pour la démonstration (AUD-10)
        stress = SQL[SQL.index("DELETE FROM risklab.stress_test_runs") :]
        stress = stress[: stress.index(";")]
        self.assertIn("id NOT IN (SELECT run_id FROM risklab.published_stress_tests)", stress)

    def test_sessions_opened_by_a_series_on_seed_accounts_are_closed(self) -> None:
        # EXT-242, V-30 : 978 sessions ouvertes sur l'administrateur de démonstration, laissées par
        # les parcours ; elles sont fermées comme une déconnexion, jamais supprimées
        self.assertRegex(
            CLOSE_SESSIONS,
            r"UPDATE core\.refresh_tokens SET revoked_at = now\(\)\s+WHERE revoked_at IS NULL\s+"
            r"AND user_id IN \(SELECT id FROM core\.users "
            r"WHERE NOT is_demo AND display_name LIKE '% \(démo\)'\)\s+"
            r"AND family_id IN \(SELECT family_id FROM core\.refresh_tokens\s+"
            r"GROUP BY family_id HAVING min\(created_at\) >= :'since'\);",
        )
        self.assertNotIn("DELETE", CLOSE_SESSIONS)
        # le nettoyage d'après série lance bien ce script
        taskfile = (Path(__file__).resolve().parents[2] / "Taskfile.yml").read_text(encoding="utf-8")
        cleanup = taskfile[taskfile.index("\n  db:clean-test:run:") :]
        cleanup = cleanup[: cleanup.index("\n  db:close-demo-sessions:run:")]
        self.assertIn("task: db:close-demo-sessions:run", cleanup)

    def test_a_threshold_set_during_a_series_goes_back_to_the_rule(self) -> None:
        # EXT-242 : « réglé le 26/11/2026 12:09 » par un parcours ; sans ligne, le seuil est celui
        # de la règle (BCT : rouge 10 %, orange 12 %, risk-lab migration 0005)
        self.assertRegex(
            SQL,
            r"DELETE FROM risklab\.stress_thresholds\s+WHERE updated_at >= :'since'\s+"
            r"AND \(updated_by IN \(SELECT id FROM seed_accounts\)\s+"
            r"OR updated_by IN \(SELECT id FROM test_accounts\)\);",
        )

if __name__ == "__main__":
    unittest.main()
