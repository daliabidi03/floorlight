"""La matrice de traçabilité ne cite que des tests qui existent (règle d'or 1, Phase 12).

Une citation fausse fait croire qu'une exigence est prouvée. Le contrôle lit la matrice à chaque
passage : renommer un test sans la corriger fait échouer la vérification.
"""

import re
import subprocess
import unittest
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
MATRIX = REPOSITORY_ROOT / "docs" / "matrice-tracabilite.md"
REQUIREMENT_ROW = re.compile(r"\| \*\*([A-Z][A-Z0-9-]*)\*\* \|")
CITATION = re.compile(r"`([^`]+)`")
TEST_FILE = re.compile(r"\.(spec\.ts|test\.tsx?|py|java)$")
JAVA_TEST_CLASS = re.compile(r"[A-Z][A-Za-z]+(Test|Tests)")


def tracked_names() -> set[str]:
    listed = subprocess.run(
        ["git", "ls-files"], capture_output=True, text=True, cwd=REPOSITORY_ROOT, check=True
    )
    paths = [Path(line) for line in listed.stdout.splitlines()]
    return {path.name for path in paths} | {path.stem for path in paths}


def cited_files(row: str) -> list[str]:
    cited = []
    for citation in CITATION.findall(row):
        name = Path(citation.split("::")[0].split("#")[0].split(" ")[0]).name
        if TEST_FILE.search(name) or JAVA_TEST_CLASS.fullmatch(name):
            cited.append(name)
    return cited


class TraceabilityTest(unittest.TestCase):
    def test_every_cited_test_exists(self) -> None:
        known = tracked_names()
        missing = {}
        for row in MATRIX.read_text(encoding="utf-8").splitlines():
            requirement = REQUIREMENT_ROW.match(row)
            if requirement is None:
                continue
            absent = [name for name in cited_files(row) if name not in known]
            if absent:
                missing[requirement.group(1)] = absent
        self.assertEqual(missing, {})


if __name__ == "__main__":
    unittest.main()
