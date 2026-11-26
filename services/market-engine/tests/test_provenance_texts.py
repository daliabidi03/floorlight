"""Les raisons montrées à l'écran ne citent aucune référence interne (EXT-241, V-35)."""

import re

from app.domain.price_provenance import DEFAULT_NO_SOURCE_REASON, NATURE_LABELS, NO_SOURCE_REASONS

INTERNAL_REFERENCE = re.compile(r"\b(ADR|EXT|AUD|F-[A-Z]+)-\d+")


def test_no_reason_shown_to_a_user_names_a_decision_record() -> None:
    texts = [*NO_SOURCE_REASONS.values(), DEFAULT_NO_SOURCE_REASON, *NATURE_LABELS.values()]

    assert [text for text in texts if INTERNAL_REFERENCE.search(text)] == []
