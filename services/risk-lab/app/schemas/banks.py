"""Contrats du panel de banques (ST-BNK-01, ADR-037)."""

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from app.domain.bank_panel import (
    BASE_YEAR,
    Bank,
    BankType,
    DataOrigin,
    IndicatorCode,
    deposits_of,
    indicator_label,
    indicators_of,
)
from app.domain.stress_assumptions import TEAM_VALUE_NOTE, AssumptionUnit, StressAssumption
from app.services.bank_catalogue import (
    SOURCE_LICENCE,
    SOURCE_NAME,
    SOURCE_URL,
    BankCatalogue,
    ReportedFigure,
)

FIGURE_LABELS = {
    "TOTAL_ASSETS": "Total actif",
    "TOTAL_ASSETS_SHARE": "Part du total actif du secteur",
    "DEPOSITS": "Dépôts",
    "DEPOSITS_SHARE": "Part des dépôts du secteur",
    "LOANS": "Crédits",
    "LOANS_SHARE": "Part des crédits du secteur",
    "NET_BANKING_INCOME": "Produit net bancaire",
    "NET_INCOME": "Résultat net",
    "SOLVENCY_RATIO": "Ratio de solvabilité",
    "TIER1_RATIO": "Ratio Tier 1",
    "NPL_RATIO": "Part des créances classées",
    "NPL_COVERAGE": "Couverture par les provisions",
    "COST_OF_RISK": "Coût du risque",
    "ROA": "ROA",
    "ROE": "ROE",
    "MURABAHA": "Portefeuille Mourabaha",
    "IJARA": "Portefeuille Ijara",
    "PARTICIPATORY_DEPOSITS": "Dépôts participatifs",
    "LIQUID_ASSETS_SHARE": "Actifs liquides sur total actif (dinars)",
}


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class IndicatorResponse(CamelModel):
    code: IndicatorCode
    label: str
    value: float = Field(description="Ratio : 0,134 pour 13,4 %")


class BankSummaryResponse(CamelModel):
    code: str = Field(examples=["ISLAMIC-SECTOR"])
    name: str
    bank_type: BankType
    origin: DataOrigin = Field(
        description="REPORTED : publié ; COMPUTED : calculé d'après ce qui est publié ; "
        "SYNTHETIC : banque fictive"
    )
    total_assets: float = Field(description="Millions de dinars")
    base_year: int = Field(description="L'année des bilans de départ, en fin d'année (EXT-70)")
    indicators: list[IndicatorResponse]


class BalanceLineResponse(CamelModel):
    label: str
    amount: float = Field(description="Millions de dinars")


class ReportedFigureResponse(CamelModel):
    year: int
    label: str
    value: float
    unit: str = Field(examples=["MDT"])
    table: str
    page: int = Field(description="Numéro imprimé sur la page du rapport")


class BankSourceResponse(CamelModel):
    name: str
    url: str
    licence: str


class BankDetailResponse(BankSummaryResponse):
    balance: list[BalanceLineResponse]
    assumptions: list[str]
    reported: list[ReportedFigureResponse]
    source: BankSourceResponse


ASSUMPTION_MENTION = "Hypothèse à valider par l'encadrant"


class StressAssumptionResponse(CamelModel):
    code: str
    label: str
    value: float
    unit: AssumptionUnit
    source: str


class StressAssumptionsResponse(CamelModel):
    assumptions: list[StressAssumptionResponse]
    mention: str
    note: str


def to_stress_assumptions(assumptions: list[StressAssumption]) -> StressAssumptionsResponse:
    return StressAssumptionsResponse(
        assumptions=[
            StressAssumptionResponse(
                code=item.code,
                label=item.label,
                value=item.value,
                unit=item.unit,
                source=item.source,
            )
            for item in assumptions
        ],
        mention=ASSUMPTION_MENTION,
        note=TEAM_VALUE_NOTE,
    )


def _indicators(bank: Bank) -> list[IndicatorResponse]:
    return [
        IndicatorResponse(code=code, label=indicator_label(code, bank.bank_type), value=value)
        for code, value in indicators_of(bank.profile).items()
    ]


def to_bank_summary(bank: Bank) -> BankSummaryResponse:
    return BankSummaryResponse(
        code=bank.code,
        name=bank.name,
        bank_type=bank.bank_type,
        origin=bank.origin,
        total_assets=bank.profile.total_assets,
        base_year=BASE_YEAR,
        indicators=_indicators(bank),
    )


def _balance(bank: Bank) -> list[BalanceLineResponse]:
    profile = bank.profile
    is_islamic = bank.bank_type is BankType.ISLAMIC
    lines = [
        ("Financements" if is_islamic else "Crédits", profile.financing),
        ("Sukuk et titres" if is_islamic else "Titres", profile.securities),
        ("Actifs liquides", profile.liquid_assets),
        ("Dépôts à vue", profile.demand_deposits),
        (
            "Dépôts d'épargne" if is_islamic else "Dépôts d'épargne et à terme",
            profile.term_deposits,
        ),
        *([("Dépôts participatifs", profile.participatory_deposits)] if is_islamic else []),
        ("Total des dépôts", deposits_of(profile)),
        ("Fonds propres", profile.equity),
        ("Actifs pondérés par les risques", profile.risk_weighted_assets),
    ]
    return [BalanceLineResponse(label=label, amount=amount) for label, amount in lines]


def _reported(figures: list[ReportedFigure]) -> list[ReportedFigureResponse]:
    return [
        ReportedFigureResponse(
            year=item.year,
            label=FIGURE_LABELS[item.code],
            value=item.value,
            unit=item.unit,
            table=item.table,
            page=item.page,
        )
        for item in figures
        if item.code in FIGURE_LABELS
    ]


def to_bank_detail(bank: Bank, catalogue: BankCatalogue) -> BankDetailResponse:
    return BankDetailResponse(
        **to_bank_summary(bank).model_dump(),
        balance=_balance(bank),
        assumptions=list(bank.assumptions),
        reported=_reported(catalogue.reported_of(bank)),
        source=BankSourceResponse(name=SOURCE_NAME, url=SOURCE_URL, licence=SOURCE_LICENCE),
    )
