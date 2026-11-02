"""Exports CSV de l'administration (ADR-022 D11) : pour Excel en français, sans formule."""

from app.domain.csv_document import csv_document, escape_cell


def test_a_document_starts_with_the_bom_and_separates_with_semicolons_and_crlf() -> None:
    text = csv_document(["Symbole", "Nom"], [["KO", "Coca-Cola"], ["AIR", None]])

    assert text == "﻿Symbole;Nom\r\nKO;Coca-Cola\r\nAIR;"


def test_a_cell_with_a_separator_a_quote_or_a_line_break_is_quoted() -> None:
    assert escape_cell("a;b") == '"a;b"'
    assert escape_cell('le "vrai" nom') == '"le ""vrai"" nom"'
    assert escape_cell("deux\nlignes") == '"deux\nlignes"'


def test_a_formula_is_neutralized_but_a_negative_number_stays_a_number() -> None:
    assert escape_cell("=HYPERLINK(1)") == "'=HYPERLINK(1)"
    assert escape_cell("@SUM(A1)") == "'@SUM(A1)"
    assert escape_cell("-cmd") == "'-cmd"
    assert escape_cell("-1,5") == "-1,5"
    assert escape_cell("-12") == "-12"
