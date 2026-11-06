"""Une action d'audit d'un service Python doit être sur la liste de core-api (ADR-007 D12).

Sinon core-api la refuse (400), et l'action n'arrive jamais au journal : le service la réessaie
sans fin, sans que rien ne le montre à l'écran.
"""

import re
import unittest
from pathlib import Path

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]
PYTHON_SERVICES = ("market-engine", "ai-service", "risk-lab")
ACCEPTED_ACTIONS_FILE = (
    REPOSITORY_ROOT
    / "services/core-api/src/main/java/tn/esprit/floorlight/audit/application"
    / "ExternalAuditService.java"
)
# Une constante de module (`AUDIT_ACTION = "…"`), hors type de cible, ou une action écrite en clair
ACTION_CONSTANT = re.compile(r'^(?!\w*TARGET)[A-Z_]+ = "([A-Z]+(?:_[A-Z]+)+)"$', re.MULTILINE)
INLINE_ACTION = re.compile(r'record_action\(\s*connection,\s*author,\s*"([A-Z_]+)"')


def actions_sent_by_services() -> dict[str, str]:
    """Chaque action envoyée, avec le fichier qui l'envoie."""
    actions: dict[str, str] = {}
    for service in PYTHON_SERVICES:
        for path in (REPOSITORY_ROOT / "services" / service / "app").rglob("*.py"):
            source = path.read_text(encoding="utf-8")
            if "record_action(" in source and "def record_action" not in source:
                found = ACTION_CONSTANT.findall(source) + INLINE_ACTION.findall(source)
                actions.update(dict.fromkeys(found, path.name))
    return actions


class AuditActionsTest(unittest.TestCase):
    def test_every_action_of_a_python_service_is_accepted_by_core_api(self) -> None:
        accepted = set(re.findall(r"AuditAction\.([A-Z_]+)", ACCEPTED_ACTIONS_FILE.read_text()))
        sent = actions_sent_by_services()

        self.assertTrue(sent, "aucune action trouvée : le relevé ne lit plus rien")
        self.assertEqual({a: f for a, f in sent.items() if a not in accepted}, {})


if __name__ == "__main__":
    unittest.main()
