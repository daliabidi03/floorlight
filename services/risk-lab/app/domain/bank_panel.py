"""Le panel de banques du stress testing (ST-BNK-01, ADR-037).

Deux profils viennent des chiffres publiés par la BCT : les banques islamiques, et les banques
conventionnelles (le secteur moins les islamiques). Six banques synthétiques en sont tirées, pour
comparer des profils contrastés sans juger une banque réelle (ADR-003 §5).

Un stress test est une projection : les montants sont en `float`, comme les rendements et la VaR
(CLAUDE.md §9). Ils ne sont jamais comptabilisés.
"""

from collections.abc import Mapping
from dataclasses import dataclass, replace
from enum import StrEnum

PERCENT = 100.0
# Les bilans de départ : fin 2024, la dernière année publiée par la BCT (rapport de 2024)
BASE_YEAR = 2024


def projection_years(horizon: int, base_year: int = BASE_YEAR) -> list[int]:
    """Les vraies années d'un scénario (EXT-70) : celle qui suit les bilans de départ, puis les
    suivantes ; l'année n du calcul est `base_year + n`."""
    return [base_year + offset for offset in range(1, horizon + 1)]


class BankType(StrEnum):
    CONVENTIONAL = "CONVENTIONAL"
    ISLAMIC = "ISLAMIC"


class DataOrigin(StrEnum):
    """D'où viennent les chiffres d'une banque du panel (règle d'or 6)."""

    REPORTED = "REPORTED"
    COMPUTED = "COMPUTED"
    SYNTHETIC = "SYNTHETIC"


class IndicatorCode(StrEnum):
    """Le même code pour les deux types de banque ; le libellé change à l'écran (ADR-003 §4)."""

    SOLVENCY_RATIO = "SOLVENCY_RATIO"
    NPL_RATIO = "NPL_RATIO"
    COST_OF_RISK = "COST_OF_RISK"
    ROA = "ROA"
    ROE = "ROE"
    NET_MARGIN = "NET_MARGIN"
    LIQUIDITY_RATIO = "LIQUIDITY_RATIO"


INDICATOR_LABELS = {
    IndicatorCode.SOLVENCY_RATIO: "Ratio de solvabilité",
    IndicatorCode.COST_OF_RISK: "Coût du risque",
    IndicatorCode.ROA: "ROA",
    IndicatorCode.ROE: "ROE",
    IndicatorCode.LIQUIDITY_RATIO: "Actifs liquides sur dépôts",
}
# Le même code, un mot différent : une banque islamique ne prête pas à intérêt (ADR-003 §4)
TYPED_LABELS = {
    IndicatorCode.NPL_RATIO: {
        BankType.CONVENTIONAL: "Créances classées",
        BankType.ISLAMIC: "Financements non performants",
    },
    IndicatorCode.NET_MARGIN: {
        BankType.CONVENTIONAL: "Marge nette d'intérêt",
        BankType.ISLAMIC: "Marge nette de financement",
    },
}


def indicator_label(code: IndicatorCode, bank_type: BankType) -> str:
    typed = TYPED_LABELS.get(code)
    return INDICATOR_LABELS[code] if typed is None else typed[bank_type]


@dataclass(frozen=True)
class BankProfile:
    """Bilan et compte de résultat d'une année, en millions de dinars."""

    total_assets: float
    financing: float
    securities: float
    liquid_assets: float
    demand_deposits: float
    term_deposits: float
    participatory_deposits: float
    equity: float
    risk_weighted_assets: float
    net_margin: float
    fees: float
    other_income: float
    operating_expenses: float
    provisions: float
    net_income: float
    npl_amount: float
    npl_reserves: float
    # Engagements bruts, le dénominateur de la part des créances classées
    exposures: float
    # Islamique seulement : biens loués, et financements traités comme des actions (M2)
    ijara: float = 0.0
    equity_like_financing: float = 0.0


@dataclass(frozen=True)
class Bank:
    code: str
    name: str
    bank_type: BankType
    origin: DataOrigin
    profile: BankProfile
    # Ce qui n'est pas publié et a été supposé : dit à l'écran
    assumptions: tuple[str, ...]
    # La devise des montants : dinars, ou euros pour une banque de l'EBA (EXT-172)
    currency: str = "TND"
    # Le pays, code ISO 3166 à deux lettres
    country: str = "TN"


def deposits_of(profile: BankProfile) -> float:
    return profile.demand_deposits + profile.term_deposits + profile.participatory_deposits


def indicators_of(profile: BankProfile) -> dict[IndicatorCode, float]:
    """Les sept indicateurs de ST-MDL-01, calculés sur le bilan de fin d'année (F-ST-01)."""
    return {
        IndicatorCode.SOLVENCY_RATIO: profile.equity / profile.risk_weighted_assets,
        IndicatorCode.NPL_RATIO: profile.npl_amount / profile.exposures,
        IndicatorCode.COST_OF_RISK: profile.provisions / profile.financing,
        IndicatorCode.ROA: profile.net_income / profile.total_assets,
        IndicatorCode.ROE: profile.net_income / profile.equity,
        IndicatorCode.NET_MARGIN: profile.net_margin / profile.total_assets,
        IndicatorCode.LIQUIDITY_RATIO: profile.liquid_assets / deposits_of(profile),
    }


def _share(value: float) -> float:
    return value / PERCENT


def islamic_profile(islamic: Mapping[str, float], sector: Mapping[str, float]) -> BankProfile:
    """Les 3 banques islamiques (F-ST-02). La BCT publie leur part du secteur, pas leur bilan."""
    net_income = islamic["NET_INCOME"]
    equity = net_income / _share(islamic["ROE"])
    financing = sum(
        islamic[code]
        for code in ("MURABAHA", "IJARA", "ACCRUED_RECEIVABLES", "ARREARS", "OTHER_FINANCING")
    )
    total_assets = sector["TOTAL_ASSETS"] * _share(islamic["TOTAL_ASSETS_SHARE"])
    deposits = (
        islamic["DEMAND_DEPOSITS"] + islamic["SAVINGS_DEPOSITS"] + islamic["PARTICIPATORY_DEPOSITS"]
    )
    return BankProfile(
        total_assets=total_assets,
        financing=financing,
        securities=islamic["SECURITIES"],
        liquid_assets=deposits * _share(sector["LIQUID_ASSETS_SHARE"]),
        demand_deposits=islamic["DEMAND_DEPOSITS"],
        term_deposits=islamic["SAVINGS_DEPOSITS"],
        participatory_deposits=islamic["PARTICIPATORY_DEPOSITS"],
        equity=equity,
        risk_weighted_assets=equity / _share(islamic["SOLVENCY_RATIO"]),
        net_margin=islamic["PROFIT_MARGIN"],
        fees=islamic["NET_FEES"],
        other_income=islamic["NET_BANKING_INCOME"] - islamic["PROFIT_MARGIN"] - islamic["NET_FEES"],
        operating_expenses=islamic["OPERATING_EXPENSES"],
        provisions=islamic["NET_PROVISIONS"],
        net_income=net_income,
        npl_amount=islamic["NPL_AMOUNT"],
        npl_reserves=islamic["NPL_AMOUNT"] * _share(islamic["NPL_COVERAGE"]),
        exposures=islamic["NPL_AMOUNT"] / _share(islamic["NPL_RATIO"]),
        ijara=islamic["IJARA"],
        equity_like_financing=islamic["OTHER_FINANCING"],
    )


def sector_profile(sector: Mapping[str, float]) -> BankProfile:
    """Les 22 banques résidentes (F-ST-02). Montants publiés ; fonds propres déduits du ROE."""
    net_income = sector["NET_INCOME"]
    equity = net_income / _share(sector["ROE"])
    total_assets = sector["TOTAL_ASSETS"]
    deposits = sector["DEPOSITS"]
    return BankProfile(
        total_assets=total_assets,
        financing=sector["LOANS"],
        securities=total_assets
        * _share(sector["TREASURY_BILLS_SHARE"] + sector["OTHER_SECURITIES_SHARE"]),
        liquid_assets=deposits * _share(sector["LIQUID_ASSETS_SHARE"]),
        demand_deposits=sector["DEMAND_DEPOSITS"],
        term_deposits=deposits - sector["DEMAND_DEPOSITS"],
        participatory_deposits=0.0,
        equity=equity,
        risk_weighted_assets=equity / _share(sector["SOLVENCY_RATIO"]),
        net_margin=sector["INTEREST_MARGIN"],
        fees=sector["NET_FEES"],
        other_income=sector["TRADING_GAINS"] + sector["INVESTMENT_INCOME"],
        operating_expenses=sector["NET_BANKING_INCOME"] * _share(sector["COST_INCOME_RATIO"]),
        provisions=sector["LOANS"] * _share(sector["COST_OF_RISK"]),
        net_income=net_income,
        npl_amount=sector["NPL_AMOUNT"],
        npl_reserves=sector["NPL_AMOUNT"] * _share(sector["NPL_COVERAGE"]),
        exposures=sector["NPL_AMOUNT"] / _share(sector["NPL_RATIO"]),
    )


def without(sector: BankProfile, islamic: BankProfile) -> BankProfile:
    """Les banques conventionnelles : le secteur moins les banques islamiques."""
    return BankProfile(
        total_assets=sector.total_assets - islamic.total_assets,
        financing=sector.financing - islamic.financing,
        securities=sector.securities - islamic.securities,
        liquid_assets=sector.liquid_assets - islamic.liquid_assets,
        demand_deposits=sector.demand_deposits - islamic.demand_deposits,
        term_deposits=sector.term_deposits - islamic.term_deposits - islamic.participatory_deposits,
        participatory_deposits=0.0,
        equity=sector.equity - islamic.equity,
        risk_weighted_assets=sector.risk_weighted_assets - islamic.risk_weighted_assets,
        net_margin=sector.net_margin - islamic.net_margin,
        fees=sector.fees - islamic.fees,
        other_income=sector.other_income - islamic.other_income,
        operating_expenses=sector.operating_expenses - islamic.operating_expenses,
        provisions=sector.provisions - islamic.provisions,
        net_income=sector.net_income - islamic.net_income,
        npl_amount=sector.npl_amount - islamic.npl_amount,
        npl_reserves=sector.npl_reserves - islamic.npl_reserves,
        exposures=sector.exposures - islamic.exposures,
    )


@dataclass(frozen=True)
class SyntheticTraits:
    """Ce qui distingue une banque synthétique du profil moyen de son type."""

    letter: str
    size: float
    capital: float
    credit_quality: float
    margin: float


# Écarts choisis pour contraster les profils, jamais tirés d'une banque réelle
CONVENTIONAL_TRAITS = (
    SyntheticTraits("A", size=0.30, capital=1.20, credit_quality=0.70, margin=1.10),
    SyntheticTraits("B", size=0.20, capital=0.95, credit_quality=1.10, margin=1.00),
    SyntheticTraits("C", size=0.08, capital=0.80, credit_quality=1.60, margin=0.85),
)
ISLAMIC_TRAITS = (
    SyntheticTraits("A", size=0.50, capital=1.15, credit_quality=0.80, margin=1.10),
    SyntheticTraits("B", size=0.30, capital=1.00, credit_quality=1.10, margin=1.00),
    SyntheticTraits("C", size=0.20, capital=0.80, credit_quality=1.50, margin=0.90),
)


def synthetic_profile(average: BankProfile, traits: SyntheticTraits) -> BankProfile:
    """Le profil moyen, à une autre taille, avec plus ou moins de fonds propres et d'impayés."""
    scaled = BankProfile(
        **{name: float(value) * traits.size for name, value in vars(average).items()}
    )
    npl_amount = scaled.npl_amount * traits.credit_quality
    net_margin = scaled.net_margin * traits.margin
    return replace(
        scaled,
        equity=scaled.equity * traits.capital,
        npl_amount=npl_amount,
        npl_reserves=scaled.npl_reserves * traits.credit_quality,
        provisions=scaled.provisions * traits.credit_quality,
        net_margin=net_margin,
        net_income=scaled.net_income
        + (net_margin - scaled.net_margin)
        - (scaled.provisions * traits.credit_quality - scaled.provisions),
    )


ISLAMIC_ASSUMPTIONS = (
    "Fonds propres déduits du résultat net et du ROE publiés.",
    "Actifs pondérés déduits du ratio de solvabilité publié.",
    "Actifs liquides : la BCT ne les publie pas pour ces banques ; part du secteur appliquée.",
    "« Autres financements » traités comme Moucharaka et Moudaraba : la BCT ne les détaille pas.",
)
CONVENTIONAL_ASSUMPTIONS = (
    "Calculé : le secteur des 22 banques résidentes, moins les 3 banques islamiques.",
    "Fonds propres déduits du résultat net et du ROE publiés.",
    "Actifs pondérés déduits du ratio de solvabilité publié.",
)
SYNTHETIC_ASSUMPTIONS = (
    "Banque fictive, calibrée sur le profil moyen de son type : aucune banque réelle.",
)


# L'histoire de démonstration garde la banque fictive C (ADR-095 D4, ADR-097 D1) : aucune vraie
# banque n'y est montrée fragile sur un chiffre estimé. Les autres banques fictives sont d'anciens
# profils pédagogiques : lisibles dans l'historique, plus jamais lancés (EXT-181).
DEMO_BANK_CODE = "CONVENTIONAL-C"
DEMO_NOTE = "Banque fictive — démonstration"
LEGACY_NOTE = "Profil pédagogique (ancien)"


def profile_note(code: str, origin: str) -> str | None:
    """L'étiquette d'une banque fictive, partout où elle paraît ; rien pour une vraie banque."""
    if origin != DataOrigin.SYNTHETIC.value:
        return None
    return DEMO_NOTE if code == DEMO_BANK_CODE else LEGACY_NOTE


def _synthetic(
    average: BankProfile, bank_type: BankType, traits: SyntheticTraits, label: str
) -> Bank:
    return Bank(
        code=f"{bank_type.value}-{traits.letter}",
        name=f"Banque {label} {traits.letter}",
        bank_type=bank_type,
        origin=DataOrigin.SYNTHETIC,
        profile=synthetic_profile(average, traits),
        assumptions=SYNTHETIC_ASSUMPTIONS,
    )


def build_panel(sector: Mapping[str, float], islamic: Mapping[str, float]) -> list[Bank]:
    islamic_average = islamic_profile(islamic, sector)
    conventional_average = without(sector_profile(sector), islamic_average)
    return [
        Bank(
            "CONVENTIONAL-SECTOR",
            "Banques conventionnelles tunisiennes (19)",
            BankType.CONVENTIONAL,
            DataOrigin.COMPUTED,
            conventional_average,
            CONVENTIONAL_ASSUMPTIONS,
        ),
        Bank(
            "ISLAMIC-SECTOR",
            "Banques islamiques tunisiennes (3)",
            BankType.ISLAMIC,
            DataOrigin.REPORTED,
            islamic_average,
            ISLAMIC_ASSUMPTIONS,
        ),
        *(
            _synthetic(conventional_average, BankType.CONVENTIONAL, traits, "conventionnelle")
            for traits in CONVENTIONAL_TRAITS
        ),
        *(
            _synthetic(islamic_average, BankType.ISLAMIC, traits, "islamique")
            for traits in ISLAMIC_TRAITS
        ),
    ]
