"""Les banques tunisiennes cotées, sur leurs états financiers publiés (EXT-171, ADR-095 D4).

Chaque chiffre vient des états financiers 2024 publiés au Conseil du Marché Financier, avec sa
page. Ce que la banque ne publie pas est estimé avec une méthode dite, à partir des ratios du
secteur (BCT) : jamais présenté comme publié (F-ST-30).
"""

from collections.abc import Mapping
from dataclasses import dataclass
from enum import StrEnum

from app.domain.bank_panel import BankProfile, BankType, deposits_of

PERCENT = 100.0


class FigureOrigin(StrEnum):
    """D'où vient un chiffre d'une banque cotée : lu, calculé sur des lignes lues, ou estimé."""

    REPORTED = "REPORTED"
    COMPUTED = "COMPUTED"
    ESTIMATED = "ESTIMATED"


@dataclass(frozen=True)
class StatementFigure:
    """Une ligne des états financiers : en millions de dinars, ou en % pour un ratio."""

    code: str
    value: float
    unit: str
    page: int
    origin: FigureOrigin
    note: str
    # EF : les états financiers ; RA : le rapport annuel, où la banque publie sa solvabilité
    document: str = "EF"


@dataclass(frozen=True)
class ListedBankSource:
    code: str
    name: str
    short_name: str
    bank_type: BankType
    document: str
    url: str
    # Le rapport annuel 2024, au CMF : la solvabilité y est publiée
    report_url: str
    # La date de l'assemblée qui approuve les comptes quand l'avis la donne, sinon l'année
    published: str


@dataclass(frozen=True)
class ProfileFigure:
    """Une ligne du profil de stress, avec son origine et les pages qui la portent."""

    label: str
    value: float
    unit: str
    origin: FigureOrigin
    pages: tuple[int, ...]
    method: str


@dataclass(frozen=True)
class SectorRatios:
    """Les ratios du secteur conventionnel (BCT 2024) qui servent aux estimations."""

    npl_ratio: float
    npl_coverage: float
    rwa_density: float
    exposures_to_loans: float


CMF_FOLDER = "https://www.cmf.tn/sites/default/files/pdfs/emetteurs/informations/rapports-societes"
DOCUMENT = "États financiers au 31 décembre 2024 (avis des sociétés, CMF)"
# Le jour où les états financiers ont été téléchargés et relevés
RETRIEVED = "2026-11-18"
# Le rapport annuel, l'autre document d'une banque cotée
ANNUAL_REPORT = "RA"


def _source(code: str, name: str, short_name: str, file: str, published: str) -> ListedBankSource:
    return ListedBankSource(
        code=code,
        name=name,
        short_name=short_name,
        bank_type=BankType.CONVENTIONAL,
        document=DOCUMENT,
        url=f"{CMF_FOLDER}/{file}_efd311224.pdf",
        report_url=f"{CMF_FOLDER}/rapport_{file}_2024.pdf",
        published=published,
    )


LISTED_BANKS = (
    _source("TN-BIAT", "Banque Internationale Arabe de Tunisie", "BIAT", "biat", "2025-04-25"),
    _source("TN-BNA", "Banque Nationale Agricole", "BNA", "bna", "2025-04-30"),
    _source("TN-STB", "Société Tunisienne de Banque", "STB", "stb", "2025"),
    _source("TN-BT", "Banque de Tunisie", "BT", "bt", "2025"),
    _source("TN-UIB", "Union Internationale de Banques", "UIB", "uib", "2025"),
    _source("TN-ATB", "Arab Tunisian Bank", "ATB", "atb", "2025"),
    _source("TN-UBCI", "Union Bancaire pour le Commerce et l'Industrie", "UBCI", "ubci", "2025"),
)


def _share(percent: float) -> float:
    return percent / PERCENT


def _number(value: float, digits: int = 1) -> str:
    return f"{value:.{digits}f}".replace(".", ",")


class _Builder:
    """Les lignes d'un profil, chacune avec son origine : la plus faible de ses entrées."""

    def __init__(self, figures: Mapping[str, StatementFigure]) -> None:
        self.figures = figures
        self.lines: list[ProfileFigure] = []

    def read(self, *codes: str) -> tuple[float, FigureOrigin, tuple[int, ...]]:
        """La somme de lignes lues ; calculée dès qu'il y en a deux, ou qu'une l'est déjà."""
        items = [self.figures[code] for code in codes]
        origin = (
            FigureOrigin.COMPUTED
            if len(items) > 1 or any(item.origin is FigureOrigin.COMPUTED for item in items)
            else FigureOrigin.REPORTED
        )
        pages = tuple(sorted({item.page for item in items}))
        return sum(item.value for item in items), origin, pages

    def add(
        self,
        label: str,
        value: float,
        origin: FigureOrigin,
        pages: tuple[int, ...],
        method: str,
    ) -> float:
        self.lines.append(ProfileFigure(label, value, "MDT", origin, pages, method))
        return value

    def line(self, label: str, method: str, *codes: str) -> float:
        value, origin, pages = self.read(*codes)
        return self.add(label, value, origin, pages, method)


def _exposures(builder: _Builder, loans: float, sector: SectorRatios) -> float:
    figures = builder.figures
    if "EXPOSURES" in figures:
        return builder.line("Engagements bruts", figures["EXPOSURES"].note, "EXPOSURES")
    if "NPL_AMOUNT" in figures and "NPL_RATIO" in figures:
        amount, ratio = figures["NPL_AMOUNT"], figures["NPL_RATIO"]
        return builder.add(
            "Engagements bruts",
            amount.value / _share(ratio.value),
            FigureOrigin.COMPUTED,
            tuple(sorted({amount.page, ratio.page})),
            "créances classées ÷ taux publié",
        )
    return builder.add(
        "Engagements bruts",
        loans * sector.exposures_to_loans,
        FigureOrigin.ESTIMATED,
        (),
        "non publiés : créances nettes multipliées par "
        f"{_number(sector.exposures_to_loans, 2)}, rapport des engagements aux créances du "
        "secteur conventionnel (BCT 2024)",
    )


def _npl(
    builder: _Builder, exposures: float, is_exposure_estimated: bool, sector: SectorRatios
) -> float:
    figures = builder.figures
    if "NPL_AMOUNT" in figures:
        return builder.line("Créances classées", figures["NPL_AMOUNT"].note, "NPL_AMOUNT")
    if "NPL_RATIO" in figures:
        ratio = figures["NPL_RATIO"]
        return builder.add(
            "Créances classées",
            exposures * _share(ratio.value),
            FigureOrigin.ESTIMATED if is_exposure_estimated else FigureOrigin.COMPUTED,
            (ratio.page,),
            f"taux publié ({_number(ratio.value)} %) appliqué aux engagements"
            + (" estimés" if is_exposure_estimated else ""),
        )
    return builder.add(
        "Créances classées",
        exposures * sector.npl_ratio,
        FigureOrigin.ESTIMATED,
        (),
        f"non publiées : taux du secteur conventionnel ({_number(PERCENT * sector.npl_ratio)} "
        "%, BCT 2024) appliqué aux engagements",
    )


def _npl_reserves(
    builder: _Builder, npl: float, is_npl_estimated: bool, sector: SectorRatios
) -> float:
    figures = builder.figures
    if "NPL_RESERVES" in figures:
        return builder.line(
            "Provisions et agios réservés", figures["NPL_RESERVES"].note, "NPL_RESERVES"
        )
    if "NPL_COVERAGE" in figures:
        coverage = figures["NPL_COVERAGE"]
        return builder.add(
            "Provisions et agios réservés",
            npl * _share(coverage.value),
            FigureOrigin.ESTIMATED if is_npl_estimated else FigureOrigin.COMPUTED,
            (coverage.page,),
            f"taux de couverture publié ({_number(coverage.value)} %) appliqué aux créances "
            "classées",
        )
    return builder.add(
        "Provisions et agios réservés",
        npl * sector.npl_coverage,
        FigureOrigin.ESTIMATED,
        (),
        f"non publiés : couverture du secteur ({_number(PERCENT * sector.npl_coverage)} %, "
        "BCT 2024) appliquée aux créances classées",
    )


def _risk_weighted_assets(
    builder: _Builder, equity: float, total_assets: float, sector: SectorRatios
) -> float:
    figures = builder.figures
    if "SOLVENCY_RATIO" in figures:
        ratio = figures["SOLVENCY_RATIO"]
        is_in_report = ratio.document == ANNUAL_REPORT
        where = f"rapport annuel 2024, p. {ratio.page}" if is_in_report else f"p. {ratio.page}"
        pages = (figures["EQUITY"].page,) if is_in_report else (figures["EQUITY"].page, ratio.page)
        return builder.add(
            "Actifs pondérés par les risques",
            equity / _share(ratio.value),
            FigureOrigin.COMPUTED,
            tuple(sorted(set(pages))),
            f"capitaux propres ÷ ratio de solvabilité publié ({_number(ratio.value, 2)} %, "
            f"{where}), comme pour le secteur (F-ST-02)",
        )
    return builder.add(
        "Actifs pondérés par les risques",
        total_assets * sector.rwa_density,
        FigureOrigin.ESTIMATED,
        (),
        "ratio de solvabilité non publié dans les états financiers : total des actifs "
        f"multiplié par {_number(sector.rwa_density, 2)}, densité des risques du secteur "
        "(BCT 2024)",
    )


def listed_profile(
    figures: Mapping[str, StatementFigure], sector: SectorRatios
) -> tuple[BankProfile, list[ProfileFigure]]:
    """F-ST-30 : le profil de stress d'une banque cotée, et l'origine de chacune de ses lignes."""
    build = _Builder(figures)
    total_assets = build.line("Total des actifs", "", "TOTAL_ASSETS")
    loans = build.line("Créances sur la clientèle (nettes)", "", "LOANS")
    securities = build.line(
        "Titres", "portefeuille commercial et d'investissement", "TRADING_BOOK", "INVESTMENT_BOOK"
    )
    liquid_assets = build.line(
        "Actifs liquides",
        "caisse et avoirs à la BCT, créances sur les banques ; les bons du Trésor du "
        "portefeuille d'investissement n'y sont pas comptés",
        "CASH_BCT",
        "INTERBANK",
    )
    demand = build.line("Dépôts à vue", "", "DEMAND_DEPOSITS")
    deposits, _, deposit_pages = build.read("DEPOSITS")
    term = build.add(
        "Dépôts d'épargne et à terme",
        deposits - demand,
        FigureOrigin.COMPUTED,
        tuple(sorted({*deposit_pages, figures["DEMAND_DEPOSITS"].page})),
        "dépôts de la clientèle moins les dépôts à vue",
    )
    equity = build.line("Capitaux propres", "", "EQUITY")
    risk_weighted = _risk_weighted_assets(build, equity, total_assets, sector)
    interest_income, _, pages = build.read("INTEREST_INCOME")
    net_margin = build.add(
        "Marge d'intérêts",
        interest_income - figures["INTEREST_EXPENSE"].value,
        FigureOrigin.COMPUTED,
        pages,
        "intérêts perçus moins intérêts encourus",
    )
    fees = build.add(
        "Commissions nettes",
        figures["FEES_IN"].value - figures["FEES_OUT"].value,
        FigureOrigin.COMPUTED,
        (figures["FEES_IN"].page,),
        "commissions perçues moins encourues",
    )
    other_income = build.line(
        "Autres revenus",
        "gains sur titres commerciaux, revenus du portefeuille d'investissement",
        "TRADING_GAINS",
        "INVESTMENT_INCOME",
    )
    expenses = build.line(
        "Charges d'exploitation",
        "frais de personnel, charges générales, amortissements",
        "STAFF",
        "GENERAL_EXPENSES",
        "DEPRECIATION",
    )
    provisions = build.line(
        "Coût du risque",
        "dotations nettes sur créances et sur portefeuille d'investissement",
        "PROV_LOANS",
        "PROV_INVESTMENTS",
    )
    net_income = build.line("Résultat net", "", "NET_INCOME")
    exposures = _exposures(build, loans, sector)
    is_exposure_estimated = build.lines[-1].origin is FigureOrigin.ESTIMATED
    npl = _npl(build, exposures, is_exposure_estimated, sector)
    is_npl_estimated = build.lines[-1].origin is FigureOrigin.ESTIMATED
    reserves = _npl_reserves(build, npl, is_npl_estimated, sector)
    profile = BankProfile(
        total_assets=total_assets,
        financing=loans,
        securities=securities,
        liquid_assets=liquid_assets,
        demand_deposits=demand,
        term_deposits=term,
        participatory_deposits=0.0,
        equity=equity,
        risk_weighted_assets=risk_weighted,
        net_margin=net_margin,
        fees=fees,
        other_income=other_income,
        operating_expenses=expenses,
        provisions=provisions,
        net_income=net_income,
        npl_amount=npl,
        npl_reserves=reserves,
        exposures=exposures,
    )
    return profile, build.lines


def sector_ratios(sector: BankProfile) -> SectorRatios:
    """Les ratios d'estimation, tirés du profil du secteur conventionnel (F-ST-02)."""
    return SectorRatios(
        npl_ratio=sector.npl_amount / sector.exposures,
        npl_coverage=sector.npl_reserves / sector.npl_amount,
        rwa_density=sector.risk_weighted_assets / sector.total_assets,
        exposures_to_loans=sector.exposures / sector.financing,
    )


def is_balanced(profile: BankProfile) -> bool:
    """Un contrôle de relevé : les dépôts tiennent dans le bilan, les fonds propres aussi."""
    return deposits_of(profile) + profile.equity <= profile.total_assets
