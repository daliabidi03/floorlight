"""Le score de la mesure de Dali sur la plateforme (measure_dali_live.py), cas faits à la main."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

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


if __name__ == "__main__":
    unittest.main()
