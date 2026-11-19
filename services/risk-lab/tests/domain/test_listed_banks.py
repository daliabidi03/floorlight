"""Les banques cotées sur leurs états financiers (EXT-171, F-ST-30) : le profil à la main, chaque
ligne avec son origine, les estimations dites, et les contrôles du relevé."""

import csv
from pathlib import Path

import pytest

from app.domain.listed_banks import (
    LISTED_BANKS,
    FigureOrigin,
    ListedBankSource,
    SectorRatios,
    StatementFigure,
    is_balanced,
    listed_profile,
)
from app.services.bank_catalogue import LISTED_FILE, load_catalogue

SECTOR = SectorRatios(npl_ratio=0.15, npl_coverage=0.80, rwa_density=0.60, exposures_to_loans=1.2)
# La BTE n'a pas de profil de stress : seules ses lignes qui fondent la raison sont relevées
TESTED = [source for source in LISTED_BANKS if source.is_tested]


def figure(code: str, value: float, page: int = 2, unit: str = "MDT") -> StatementFigure:
    return StatementFigure(code, value, unit, page, FigureOrigin.REPORTED, "")


STATEMENTS = {
    item.code: item
    for item in [
        figure("TOTAL_ASSETS", 1000),
        figure("CASH_BCT", 30),
        figure("INTERBANK", 70),
        figure("LOANS", 600),
        figure("TRADING_BOOK", 20),
        figure("INVESTMENT_BOOK", 180),
        figure("DEPOSITS", 800),
        figure("DEMAND_DEPOSITS", 300, page=21),
        figure("EQUITY", 100),
        figure("INTEREST_INCOME", 80, page=4),
        figure("INTEREST_EXPENSE", 45, page=4),
        figure("FEES_IN", 12, page=4),
        figure("FEES_OUT", 2, page=4),
        figure("TRADING_GAINS", 5, page=4),
        figure("INVESTMENT_INCOME", 15, page=4),
        figure("NET_BANKING_INCOME", 65, page=4),
        figure("PROV_LOANS", 9, page=4),
        figure("PROV_INVESTMENTS", -1, page=4),
        figure("STAFF", 20, page=4),
        figure("GENERAL_EXPENSES", 10, page=4),
        figure("DEPRECIATION", 3, page=4),
        figure("NET_INCOME", 14, page=4),
    ]
}


class TestProfileByHand:
    def test_the_published_lines_and_their_sums(self) -> None:
        profile, lines = listed_profile(STATEMENTS, SECTOR)

        assert profile.securities == 200  # 20 + 180
        assert profile.liquid_assets == 100  # 30 + 70
        assert profile.term_deposits == 500  # 800 - 300
        assert profile.net_margin == 35  # 80 - 45
        assert profile.fees == 10  # 12 - 2
        assert profile.other_income == 20  # 5 + 15
        assert profile.operating_expenses == 33  # 20 + 10 + 3
        assert profile.provisions == 8  # 9 - 1 (une reprise nette)
        origins = {line.label: line.origin for line in lines}
        assert origins["Total des actifs"] is FigureOrigin.REPORTED
        assert origins["Titres"] is FigureOrigin.COMPUTED

    def test_what_is_not_published_is_estimated_with_its_method(self) -> None:
        profile, lines = listed_profile(STATEMENTS, SECTOR)

        # Engagements 600 * 1,2 = 720 ; classées 15 % = 108 ; couverture 80 % = 86,4 ;
        # actifs pondérés 1 000 * 0,6 = 600
        assert profile.exposures == pytest.approx(720)
        assert profile.npl_amount == pytest.approx(108)
        assert profile.npl_reserves == pytest.approx(86.4)
        assert profile.risk_weighted_assets == pytest.approx(600)
        estimated = [line for line in lines if line.origin is FigureOrigin.ESTIMATED]
        assert {line.label for line in estimated} == {
            "Actifs pondérés par les risques",
            "Engagements bruts",
            "Créances classées",
            "Provisions et agios réservés",
        }
        assert all(line.method and line.pages == () for line in estimated)

    def test_a_published_ratio_replaces_the_estimate(self) -> None:
        statements = {
            **STATEMENTS,
            "NPL_AMOUNT": figure("NPL_AMOUNT", 90, page=19),
            "NPL_RATIO": figure("NPL_RATIO", 12.5, page=19, unit="%"),
            "NPL_COVERAGE": figure("NPL_COVERAGE", 70, page=35, unit="%"),
            "SOLVENCY_RATIO": figure("SOLVENCY_RATIO", 20, page=18, unit="%"),
        }

        profile, lines = listed_profile(statements, SECTOR)

        # Engagements 90 / 12,5 % = 720 ; réserves 90 * 70 % = 63 ; actifs pondérés 100 / 20 %
        assert profile.exposures == pytest.approx(720)
        assert profile.npl_reserves == pytest.approx(63)
        assert profile.risk_weighted_assets == pytest.approx(500)
        assert all(line.origin is not FigureOrigin.ESTIMATED for line in lines)


def _statements() -> dict[str, dict[str, float]]:
    banks: dict[str, dict[str, float]] = {}
    with LISTED_FILE.open(encoding="utf-8") as file:
        for row in csv.DictReader(file):
            banks.setdefault(row["bank"], {})[row["code"]] = float(row["value"])
    return banks


class TestStatementsAsTranscribed:
    """Des contrôles de relevé : une faute de frappe dans un chiffre se voit."""

    @pytest.mark.parametrize("source", TESTED, ids=lambda item: item.code)
    def test_the_net_banking_income_adds_up_as_published(self, source: ListedBankSource) -> None:
        bank = _statements()[source.code]
        rebuilt = (
            bank["INTEREST_INCOME"]
            - bank["INTEREST_EXPENSE"]
            + bank["FEES_IN"]
            - bank["FEES_OUT"]
            + bank["TRADING_GAINS"]
            + bank["INVESTMENT_INCOME"]
        )
        assert rebuilt == pytest.approx(bank["NET_BANKING_INCOME"], abs=0.002)

    def test_every_bank_fits_in_its_balance_sheet_and_cites_its_pages(self) -> None:
        catalogue = load_catalogue()
        for source in TESTED:
            bank = catalogue.find(source.code)
            assert bank is not None
            assert is_balanced(bank.profile)
            assert source.url.endswith(".pdf")
            lines = catalogue.listed[source.code].figures
            assert all(line.pages for line in lines if line.origin is not FigureOrigin.ESTIMATED)

    def test_the_listed_banks_replace_the_synthetic_conventional_banks(self) -> None:
        catalogue = load_catalogue()
        codes = [bank.code for bank in catalogue.banks]

        assert "TN-BIAT" in codes
        assert "CONVENTIONAL-A" not in codes
        # Un test passé sur une banque retirée se relit toujours
        assert catalogue.find("CONVENTIONAL-A") is not None
        assert Path(LISTED_FILE).name == "listed-banks.csv"


def test_a_ratio_published_in_the_annual_report_names_its_document_and_page() -> None:
    # BIAT : ratio global de 15,38 % au 31/12/2024, rapport annuel 2024, p. 29
    catalogue = load_catalogue()
    bank = catalogue.find("TN-BIAT")
    assert bank is not None
    lines = {line.label: line for line in catalogue.listed["TN-BIAT"].figures}

    weighted = lines["Actifs pondérés par les risques"]
    assert weighted.origin is FigureOrigin.COMPUTED
    assert "rapport annuel 2024, p. 29" in weighted.method
    assert bank.profile.equity / bank.profile.risk_weighted_assets == pytest.approx(0.1538)
    # L'ATB, la BT et Amen Bank ne publient pas leur ratio : leurs actifs pondérés restent estimés
    estimated = {
        code
        for code, listed in catalogue.listed.items()
        if any(
            line.label == "Actifs pondérés par les risques"
            and line.origin is FigureOrigin.ESTIMATED
            for line in listed.figures
        )
    }
    assert estimated == {"TN-AMEN", "TN-ATB", "TN-BT"}


def test_an_islamic_listed_bank_keeps_its_participatory_deposits_apart() -> None:
    # Wifak Bank, états financiers 2024 : dépôts 1 160,702 MDT, dont 304,551 à vue (p. 26) et
    # 413,533 d'Istithmar (p. 26) ; épargne et terme = 1 160,702 - 304,551 - 413,533 = 442,618
    catalogue = load_catalogue()
    bank = catalogue.find("TN-WIFAK")
    assert bank is not None
    assert bank.bank_type.value == "ISLAMIC"
    assert bank.profile.participatory_deposits == pytest.approx(413.533)
    assert bank.profile.term_deposits == pytest.approx(442.618)
    # Ratio global publié dans le rapport annuel 2024 (p. 43) : 11,77 %
    assert bank.profile.equity / bank.profile.risk_weighted_assets == pytest.approx(0.1177)


def test_a_listed_bank_already_below_the_minimum_is_shown_but_not_stressed() -> None:
    # BTE : ratio de solvabilité de -0,29 % et fonds propres nets de base de -3,020 MDT (p. 43)
    catalogue = load_catalogue()
    assert catalogue.find("TN-BTE") is None
    untested = {bank.source.code: bank for bank in catalogue.untested}
    bte = untested["TN-BTE"]
    ratio = next(item for item in bte.statements if item.code == "SOLVENCY_RATIO")
    assert (ratio.value, ratio.page) == (-0.29, 43)
    assert "continuité d'exploitation" in (bte.source.untested_reason or "")


def test_an_estimate_names_the_group_it_borrows_from() -> None:
    islamic = SectorRatios(0.1, 0.6, 0.7, 1.1, group="groupe islamique")
    lines_without_ratio = {code: item for code, item in STATEMENTS.items()}
    lines_without_ratio.pop("SOLVENCY_RATIO", None)
    _, lines = listed_profile(lines_without_ratio, islamic)
    weighted = next(line for line in lines if line.label == "Actifs pondérés par les risques")
    assert weighted.origin is FigureOrigin.ESTIMATED
    assert "groupe islamique" in weighted.method
