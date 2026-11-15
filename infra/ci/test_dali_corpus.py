"""Le corpus de Dali (EXT-84, ADR-062) : à jour, sourcé, et fermé à qui n'a pas les droits."""

import json
import re
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from build_dali_corpus import CORPUS, EVERYONE, MAX_SITE_TEXT, MAX_TEXT, PAGE_CONTENTS, build


class DaliCorpusTest(unittest.TestCase):
    def setUp(self) -> None:
        self.entries = json.loads(build())["entries"]

    def test_the_committed_corpus_is_up_to_date(self) -> None:
        self.assertEqual(
            CORPUS.read_text(encoding="utf-8"),
            build(),
            "python infra/scripts/build_dali_corpus.py",
        )

    def test_every_passage_says_where_it_comes_from(self) -> None:
        kinds = {entry["kind"] for entry in self.entries}
        self.assertEqual(kinds, {"PAGE", "GUIDE", "METHOD", "FORMULA", "DECISION", "DATASET"})
        for entry in self.entries:
            self.assertTrue(entry["source"], entry["id"])
            self.assertTrue(entry["text"], entry["id"])
            is_site_page = entry["id"].removeprefix("page:") in PAGE_CONTENTS
            limit = MAX_SITE_TEXT if is_site_page else MAX_TEXT
            self.assertLessEqual(len(entry["text"]), limit + 2, entry["id"])

    def test_the_pages_that_present_the_whole_site_say_what_one_does_there(self) -> None:
        """« c'est quoi ce site ? » trouve sa réponse dans Découvrir et À propos (14/11/2026)."""
        pages = {entry["id"]: entry["text"] for entry in self.entries}
        self.assertIn("Passer des ordres : Au marché", pages["page:/discover"])
        self.assertIn("Éprouver une banque : Stress tests de banques", pages["page:/discover"])
        self.assertIn("Tarifer une assurance", pages["page:/discover"])
        self.assertIn("Une salle de marché simulée", pages["page:/about"])
        self.assertIn("option Fintech d'ESPRIT", pages["page:/about"])

    def test_no_administration_page_is_open_to_everyone(self) -> None:
        admin = [entry for entry in self.entries if entry["id"].startswith("page:/admin")]
        self.assertGreater(len(admin), 5)
        for entry in admin:
            self.assertNotEqual(entry["audience"], EVERYONE, entry["id"])

    def test_formula_sheets_keep_their_equations_in_plain_text(self) -> None:
        """Les équations LaTeX sont écrites en clair, pas supprimées (« score . », ADR-076)."""
        formulas = {
            entry["id"]: entry["text"] for entry in self.entries if entry["kind"] == "FORMULA"
        }
        self.assertIn("score = R − 1/2 DD max", formulas["formula:F-ARN-01"])
        self.assertIn("Sharpe = (252 r̄ − rf)/(σ an)", formulas["formula:F-RSK-05"])
        leftovers = {key: text for key, text in formulas.items() if re.search(r"\\[A-Za-z]+", text)}
        self.assertEqual(leftovers, {})

    def test_a_formula_and_a_decision_are_found_by_their_identifier(self) -> None:
        ids = {entry["id"] for entry in self.entries}
        self.assertIn("formula:F-SCN-05", ids)
        self.assertIn("decision:ADR-061", ids)
        self.assertNotIn("formula:F-XXX-00", ids)


if __name__ == "__main__":
    unittest.main()
