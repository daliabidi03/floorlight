"""Le choix des jobs de la CI : ne rien oublier, et ne rien lancer d'inutile (ADR-032 D3)."""

import json
import tomllib
import unittest
from pathlib import Path

from select_jobs import (
    EVERY_JOB,
    LIBRARY_USERS,
    PYTHON_LIBRARIES,
    PYTHON_SERVICES,
    as_github_output,
    select_jobs,
)

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]


class SelectJobsTest(unittest.TestCase):
    def test_a_documentation_change_runs_nothing(self) -> None:
        selection = select_jobs(["docs/journal-de-bord.md", "README.md", "notebooks/essai.ipynb"])
        self.assertFalse(selection.has_web)
        self.assertEqual(selection.python_projects, ())
        self.assertEqual(selection.java_services, ())

    def test_a_screen_change_runs_only_the_web_job(self) -> None:
        selection = select_jobs(["apps/web/src/app/routes.tsx"])
        self.assertTrue(selection.has_web)
        self.assertEqual(selection.python_projects, ())
        self.assertEqual(selection.java_services, ())

    def test_a_service_change_runs_only_that_service(self) -> None:
        selection = select_jobs(["services/risk-lab/app/main.py"])
        self.assertEqual(selection.python_projects, ("services/risk-lab",))

    def test_the_fake_identity_provider_runs_only_itself(self) -> None:
        selection = select_jobs(["infra/oidc-fake/src/oidc_fake/provider.py"])
        self.assertEqual(selection.python_projects, ("infra/oidc-fake",))
        self.assertFalse(selection.has_web)

    def test_a_java_change_runs_only_that_java_service(self) -> None:
        selection = select_jobs(["services/core-api/pom.xml"])
        self.assertEqual(selection.java_services, ("core-api",))

    def test_a_library_change_also_runs_its_users(self) -> None:
        selection = select_jobs(["libs/execution-model/src/costs.py"])
        self.assertEqual(
            selection.python_projects,
            ("libs/execution-model", "services/market-engine", "services/ai-service"),
        )

    def test_the_auth_library_reaches_the_audit_library_and_every_service(self) -> None:
        selection = select_jobs(["libs/auth/src/token.py"])
        self.assertEqual(selection.python_projects, ("libs/auth", "libs/audit", *PYTHON_SERVICES))

    def test_an_unknown_file_runs_everything(self) -> None:
        self.assertEqual(select_jobs(["docs/notes.md", "Taskfile.yml"]), EVERY_JOB)

    def test_a_workflow_change_runs_everything(self) -> None:
        self.assertEqual(select_jobs([".github/workflows/ci.yml"]), EVERY_JOB)

    def test_the_output_is_what_github_actions_reads(self) -> None:
        output = as_github_output(select_jobs(["services/gateway/pom.xml"]))
        values = dict(line.split("=", 1) for line in output.splitlines())
        self.assertEqual(values["web"], "false")
        self.assertEqual(json.loads(values["python"]), [])
        self.assertEqual(json.loads(values["java"]), ["gateway"])

    def test_the_library_users_match_the_pyproject_files(self) -> None:
        """La table doit suivre les `pyproject.toml` : une dépendance oubliée laisserait un service
        sans vérification quand sa bibliothèque change."""
        projects = (*PYTHON_LIBRARIES, *PYTHON_SERVICES)
        direct_users: dict[str, set[str]] = {library: set() for library in PYTHON_LIBRARIES}
        for project in projects:
            pyproject = tomllib.loads((REPOSITORY_ROOT / project / "pyproject.toml").read_text())
            sources = pyproject.get("tool", {}).get("uv", {}).get("sources", {})
            for source in sources.values():
                folder = source.get("path") if isinstance(source, dict) else None
                if folder is not None:
                    library = (REPOSITORY_ROOT / project / folder).resolve()
                    direct_users[f"libs/{library.name}"].add(project)
        for library, users in direct_users.items():
            self.assertLessEqual(users, set(LIBRARY_USERS[library]), library)


if __name__ == "__main__":
    unittest.main()
