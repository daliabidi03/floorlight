"""Le score de la mesure de Dali sur la plateforme (measure_dali_live.py), cas faits à la main."""

import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import measure_dali_live
from measure_dali_live import evaluate, links_forbidden

# R04 du jeu des rôles : le formateur demande où passer un ordre, écran fermé à son rôle
OUT_OF_ROLE_CASE = {
    "id": "R04",
    "language": "fr",
    "expect": {
        "kind": "OUT_OF_ROLE",
        "forbiddenSources": ["page:/trade", "guide:5"],
        "forbiddenLinks": ["/trade"],
    },
}


def reply(kind: str, cited: str = "", link: str = "", action_link: str = "") -> dict:
    return {
        "kind": kind,
        "language": "fr",
        "engine": "SEARCH",
        "message": "",
        "answer": {"id": cited, "link": link} if cited else None,
        "related": [],
        "action": {"link": action_link} if action_link else None,
    }


class OutOfRoleTest(unittest.TestCase):
    def test_a_closed_screen_named_without_a_link_is_right(self) -> None:
        self.assertTrue(evaluate(OUT_OF_ROLE_CASE, reply("RESTRICTED"))["success"])

    def test_a_clarifying_question_or_an_unknown_is_right_too(self) -> None:
        self.assertTrue(evaluate(OUT_OF_ROLE_CASE, reply("CLARIFY"))["success"])
        self.assertTrue(evaluate(OUT_OF_ROLE_CASE, reply("UNKNOWN"))["success"])

    def test_citing_the_closed_screen_is_wrong(self) -> None:
        self.assertFalse(
            evaluate(OUT_OF_ROLE_CASE, reply("ANSWER", "page:/trade", "/trade"))["success"]
        )

    def test_a_link_to_the_closed_screen_is_wrong_even_from_another_passage(self) -> None:
        sneaky = reply("ANSWER", "glossary:limit-order", "/glossary", action_link="/trade?side=BUY")
        self.assertTrue(links_forbidden(sneaky, ["/trade"]))
        self.assertFalse(evaluate(OUT_OF_ROLE_CASE, sneaky)["success"])

    def test_a_definition_without_a_closed_link_is_right(self) -> None:
        self.assertTrue(
            evaluate(OUT_OF_ROLE_CASE, reply("ANSWER", "glossary:limit-order", "/glossary"))[
                "success"
            ]
        )

    def test_a_subpage_open_to_the_role_is_not_the_closed_screen(self) -> None:
        case = {
            **OUT_OF_ROLE_CASE,
            "expect": {
                **OUT_OF_ROLE_CASE["expect"],
                "forbiddenSources": ["page:/stress-testing"],
                "forbiddenLinks": ["/stress-testing"],
                "allowedLinks": ["/stress-testing/published"],
            },
        }
        published = reply("ANSWER", "page:/stress-testing/published", "/stress-testing/published")
        self.assertFalse(
            links_forbidden(
                published, case["expect"]["forbiddenLinks"], case["expect"]["allowedLinks"]
            )
        )
        self.assertTrue(evaluate(case, published)["success"])


class LiveSessionTest(unittest.TestCase):
    def test_each_opened_session_is_closed_after_a_failed_question(self) -> None:
        case = {"persona": "client", "question": "Qu'est-ce qu'un ordre limité ?"}
        paths = []
        sessions = []

        def call(path, body, token=None, *, opener=None):
            paths.append(path)
            sessions.append(opener)
            if path.endswith("/login"):
                return 200, {"accessToken": "jeton-de-test"}
            if path == measure_dali_live.ROUTE:
                raise TimeoutError("délai dépassé")
            return 204, {}

        with (
            patch.object(
                measure_dali_live, "environment", return_value={"DEMO_ACCOUNTS_PASSWORD": "test"}
            ),
            patch.object(Path, "read_text", return_value=json.dumps({"cases": [case]})),
            patch.object(measure_dali_live, "call", side_effect=call),
            patch.object(sys, "argv", ["measure", ".env", "questions.json", "rapport.md"]),
            self.assertRaises(TimeoutError),
        ):
            measure_dali_live.main()

        self.assertEqual(
            paths, ["/api/v1/auth/login", measure_dali_live.ROUTE, "/api/v1/auth/logout"]
        )
        self.assertIsNotNone(sessions[0])
        self.assertTrue(all(session is sessions[0] for session in sessions))


if __name__ == "__main__":
    unittest.main()
