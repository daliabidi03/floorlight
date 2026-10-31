import zipfile
from datetime import date
from pathlib import Path

from floorlight_datasets.sources import financial_phrasebank
from tests.checks import check_named

TODAY = date(2026, 10, 31)
PROFIT_UP = "Operating profit rose to EUR 31.1 mn ."
MARGIN_DOWN = "The operating margin came down to 2.4 % ."
SHARES = "The shares are quoted on Nasdaq Helsinki ."
CONTESTED = "Sales were flat ."


def write_archive(folder: Path) -> None:
    """Fichiers emboîtés, comme la source : le plus large contient les trois autres."""
    files = {
        1.0: [f"{PROFIT_UP}@positive"],
        0.75: [f"{PROFIT_UP}@positive", f"{MARGIN_DOWN}@negative"],
        0.66: [f"{PROFIT_UP}@positive", f"{MARGIN_DOWN}@negative", f"{CONTESTED}@neutral"],
        0.5: [
            f"{PROFIT_UP}@positive",
            f"{MARGIN_DOWN}@negative",
            f"{SHARES}@neutral",
            f"{SHARES}@neutral",
            f"{CONTESTED}@neutral",
            f"{CONTESTED}@negative",
        ],
    }
    with zipfile.ZipFile(folder / financial_phrasebank.RAW_FILE, "w") as archive:
        for agreement, lines in files.items():
            member = financial_phrasebank.AGREEMENT_FILES[agreement]
            archive.writestr(member, "\n".join(lines).encode(financial_phrasebank.ENCODING))


def test_each_sentence_once_with_its_strongest_agreement(tmp_path: Path) -> None:
    write_archive(tmp_path)

    [table] = financial_phrasebank.prepare(tmp_path, TODAY)

    assert table.frame.values.tolist() == [
        [PROFIT_UP, "positive", 1.0],
        [MARGIN_DOWN, "negative", 0.75],
        [SHARES, "neutral", 0.5],
    ]


def test_source_defects_are_reported_and_kept_out(tmp_path: Path) -> None:
    write_archive(tmp_path)

    [table] = financial_phrasebank.prepare(tmp_path, TODAY)

    # La phrase répétée et la phrase aux deux étiquettes sont signalées, sans bloquer
    assert not check_named(table.report, "phrases répétées dans la source").is_passed
    assert not check_named(table.report, "une seule étiquette par phrase").is_passed
    assert not table.report.has_blocking_failure
    assert CONTESTED not in set(table.frame["sentence"])
