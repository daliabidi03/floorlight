"""L'histoire de démonstration : ses réponses de quiz et ses règles, sans plateforme (NFR-07)."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from seed_story import (
    COMPETITOR_EMAILS,
    COMPETITOR_ORDERS,
    DEFICIT_PRODUCT,
    corrected_answers,
    first_guess,
)


class SeedStoryTest(unittest.TestCase):
    def test_a_beginner_ticks_the_first_choice_of_every_question(self) -> None:
        self.assertEqual(first_guess(3), [0, 0, 0])

    def test_the_second_try_uses_the_corrections_of_the_first(self) -> None:
        graded = [{"answerIndex": 2, "isCorrect": False}, {"answerIndex": 0, "isCorrect": True}]
        self.assertEqual(corrected_answers(graded), [2, 0])

    def test_each_competitor_has_a_different_bet(self) -> None:
        self.assertEqual(len(COMPETITOR_EMAILS), len(COMPETITOR_ORDERS))
        self.assertEqual(len({line[0] for line in COMPETITOR_ORDERS}), len(COMPETITOR_ORDERS))

    def test_the_deficit_product_has_no_loading_to_absorb_a_gap(self) -> None:
        self.assertEqual(DEFICIT_PRODUCT["expenseLoading"], "0.0000")
        self.assertEqual(DEFICIT_PRODUCT["profitLoading"], "0.0000")


if __name__ == "__main__":
    unittest.main()
