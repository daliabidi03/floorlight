"""Lecture des tableaux de Wikipédia : cellules en ligne ou sur plusieurs lignes, liens, modèles."""

import pytest

from app.services.catalogue_build.wikitext import (
    Template,
    first_link,
    plain_text,
    rows,
    split_outside_brackets,
    table_with,
    templates,
)

INLINE_TABLE = """{| class="wikitable sortable" id="constituents"
! Symbol !! Security !! GICS Sector
|-
| {{NyseSymbol|MMM}} || [[3M]] || Industrials
|-
| {{NasdaqSymbol|AAPL}} || [[Apple Inc.|Apple]]<ref>note | avec barre</ref> || Technology
|}"""

ONE_CELL_PER_LINE = """{| class="wikitable sortable" id="constituents"
!Ticker
!Name
|-
|{{SEHK|5}}
|[[HSBC Holdings plc]]
|-
| style="text-align:left" | {{SEHK|700}}
|[[Tencent]]
suite du nom
|}"""


def test_inline_cells_keep_links_and_templates_whole() -> None:
    table = table_with(f"Texte\n{INLINE_TABLE}\nFin", 'id="constituents"')

    assert rows(table) == [
        ["{{NyseSymbol|MMM}}", "[[3M]]", "Industrials"],
        [
            "{{NasdaqSymbol|AAPL}}",
            "[[Apple Inc.|Apple]]<ref>note | avec barre</ref>",
            "Technology",
        ],
    ]


def test_one_cell_per_line_attributes_are_dropped_and_lines_continue_the_cell() -> None:
    assert rows(ONE_CELL_PER_LINE) == [
        ["{{SEHK|5}}", "[[HSBC Holdings plc]]"],
        ["{{SEHK|700}}", "[[Tencent]]\nsuite du nom"],
    ]


def test_a_line_may_start_with_a_double_bar() -> None:
    table = '{| class="wikitable"\n|-\n|| {{NyseSymbol|MMM}}\n|| [[3M]]\n|| Industrials\n|}'

    assert rows(table) == [["{{NyseSymbol|MMM}}", "[[3M]]", "Industrials"]]


def test_a_missing_table_is_an_error() -> None:
    with pytest.raises(ValueError, match="constituents"):
        table_with("aucun tableau", 'id="constituents"')


def test_separators_inside_links_and_templates_do_not_split() -> None:
    assert split_outside_brackets("a || [[b|c]] || {{d|e}}", "||") == [
        "a ",
        " [[b|c]] ",
        " {{d|e}}",
    ]


def test_templates_give_their_name_and_positional_arguments() -> None:
    cell = "{{Flagicon|France}} {{EuronextParis|AI|FR0000120073|XPAR}}"

    assert templates(cell) == [
        Template("Flagicon", ("France",)),
        Template("EuronextParis", ("AI", "FR0000120073", "XPAR")),
    ]
    assert templates("{{ISIN|sl=n|GB00B1YW4409}}") == [Template("ISIN", ("GB00B1YW4409",))]


def test_first_link_and_plain_text() -> None:
    cell = "[[Apple Inc.|Apple]]<ref>[[Source]]</ref> ''Inc.''"

    assert first_link(cell) == ("Apple Inc.", "Apple")
    assert first_link("sans lien") is None
    assert plain_text(cell) == "Apple Inc."
    assert plain_text("[[Industrie agroalimentaire en Tunisie|Agroalimentaire]] et boissons") == (
        "Agroalimentaire et boissons"
    )
