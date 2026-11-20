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
from app.domain.listed_banks import RETRIEVED, FigureOrigin, ListedBankSource, ProfileFigure
from app.domain.stress_assumptions import TEAM_VALUE_NOTE, AssumptionUnit, StressAssumption
from app.services.bank_catalogue import (
    SOURCE_LICENCE,
    SOURCE_NAME,
    SOURCE_URL,
    BankCatalogue,
    ListedBank,
    ReportedFigure,
    UntestedListedBank,
)
from app.services.islamic_comparables import IslamicComparable

# ADR-095 D4 : le site du CMF n'affiche pas de conditions ; les états financiers sont une
# publication légale ; des chiffres repris avec leur page, le document reste sur le poste
LISTED_LICENCE = (
    "Publication légale des sociétés cotées ; chiffres repris avec leur page, document non "
    "redistribué"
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
    total_assets: float = Field(description="Millions, dans la devise de la banque")
    base_year: int = Field(description="L'année des bilans de départ, en fin d'année (EXT-70)")
    indicators: list[IndicatorResponse]
    is_listed: bool = Field(
        default=False,
        description="Banque cotée, sur ses états financiers publiés au CMF (EXT-171)",
    )
    country: str = Field(default="TN", description="Code ISO 3166 à deux lettres")
    currency: str = Field(default="TND", description="Devise des montants : TND ou EUR")
    authority: str = Field(
        default="BCT",
        description="Qui publie les chiffres : CMF (banque cotée), BCT (groupe), EBA, ou FICTIF",
    )
    source_url: str = Field(default="", description="Le document d'où viennent les chiffres")
    solvency_origin: str = Field(
        default="REPORTED",
        description="Le ratio de solvabilité de départ : REPORTED (publié), COMPUTED (calculé "
        "sur des chiffres publiés), ESTIMATED (non publié, estimé) ou SYNTHETIC (EXT-182)",
    )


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
    published: str | None = Field(default=None, description="Date ou année de publication")
    retrieved: str | None = Field(default=None, description="Date du relevé, AAAA-MM-JJ")
    report_url: str | None = Field(
        default=None, description="Banque cotée : son rapport annuel, où paraît sa solvabilité"
    )


class ProfileFigureResponse(CamelModel):
    label: str
    value: float
    unit: str
    origin: FigureOrigin = Field(
        description="REPORTED : lu dans les états financiers ; COMPUTED : calculé sur des "
        "lignes lues ; ESTIMATED : non publié, estimé avec la méthode dite"
    )
    pages: list[int] = Field(description="Les pages du document ; vide pour une estimation")
    method: str


class BankDetailResponse(BankSummaryResponse):
    full_name: str
    balance: list[BalanceLineResponse]
    assumptions: list[str]
    reported: list[ReportedFigureResponse]
    figures: list[ProfileFigureResponse] = Field(
        default_factory=list,
        description="Banque cotée : chaque ligne du profil, avec son origine (EXT-171)",
    )
    source: BankSourceResponse


class UntestedBankResponse(CamelModel):
    """Une banque cotée que le simulateur ne stresse pas, avec sa raison (ADR-095 D6)."""

    code: str
    name: str
    full_name: str
    reason: str
    figures: list[ProfileFigureResponse] = Field(
        description="Les chiffres qui fondent la raison, chacun avec sa page"
    )
    source: BankSourceResponse


# Les lignes lues qui disent pourquoi une banque cotée n'est pas stressée
STATEMENT_LABELS = {
    "TOTAL_ASSETS": "Total des actifs",
    "EQUITY": "Capitaux propres",
    "NET_INCOME": "Résultat net",
    "TIER1_CAPITAL": "Fonds propres nets de base",
    "SOLVENCY_RATIO": "Ratio de solvabilité",
}


def to_untested_bank(bank: UntestedListedBank) -> UntestedBankResponse:
    return UntestedBankResponse(
        code=bank.source.code,
        name=bank.source.short_name,
        full_name=bank.source.name,
        reason=bank.source.untested_reason or "",
        figures=[
            ProfileFigureResponse(
                label=STATEMENT_LABELS.get(item.code, item.code),
                value=item.value,
                unit=item.unit,
                origin=item.origin,
                pages=[item.page],
                method=item.note,
            )
            for item in bank.statements
        ],
        source=_listed_source(bank.source),
    )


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


RWA_LABEL = "Actifs pondérés par les risques"


def _provenance(bank: Bank, catalogue: BankCatalogue) -> tuple[str, str, str]:
    """Qui publie, où, et si la solvabilité de départ est publiée ou estimée (EXT-182)."""
    listed = catalogue.listed.get(bank.code)
    if listed is not None:
        weights = next((item for item in listed.figures if item.label == RWA_LABEL), None)
        is_estimated = weights is not None and weights.origin is FigureOrigin.ESTIMATED
        return "CMF", listed.source.url, "ESTIMATED" if is_estimated else "REPORTED"
    if bank.currency == "EUR":
        return "EBA", EBA_SOURCE.url, "REPORTED"
    if bank.origin is DataOrigin.SYNTHETIC:
        return "FICTIF", "", "SYNTHETIC"
    return "BCT", SOURCE_URL, bank.origin.value


def to_bank_summary(bank: Bank, catalogue: BankCatalogue) -> BankSummaryResponse:
    authority, source_url, solvency_origin = _provenance(bank, catalogue)
    return BankSummaryResponse(
        code=bank.code,
        name=bank.name,
        bank_type=bank.bank_type,
        origin=bank.origin,
        total_assets=bank.profile.total_assets,
        base_year=BASE_YEAR,
        indicators=_indicators(bank),
        is_listed=bank.code in catalogue.listed and catalogue.listed[bank.code].source.is_quoted,
        country=bank.country,
        currency=bank.currency,
        authority=authority,
        source_url=source_url,
        solvency_origin=solvency_origin,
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


def _figures(figures: list[ProfileFigure]) -> list[ProfileFigureResponse]:
    return [
        ProfileFigureResponse(
            label=item.label,
            value=item.value,
            unit=item.unit,
            origin=item.origin,
            pages=list(item.pages),
            method=item.method,
        )
        for item in figures
    ]


def _listed_source(source: ListedBankSource) -> BankSourceResponse:
    return BankSourceResponse(
        name=f"{source.short_name}, {source.document}",
        url=source.url,
        licence=LISTED_LICENCE,
        published=source.published,
        retrieved=RETRIEVED,
        report_url=source.report_url,
    )


EBA_SOURCE = BankSourceResponse(
    name="Autorité bancaire européenne, exercice de transparence 2025 (fin 2024)",
    url="https://www.eba.europa.eu/assets/TE2025/Full_database/883401/tr_oth.csv",
    licence="Reproduction autorisée avec mention de la source (conditions du site de l'EBA)",
    published="2025",
    retrieved="2026-10-31",
)


def _source(bank: Bank, listed: ListedBank | None) -> BankSourceResponse:
    if listed is not None:
        return _listed_source(listed.source)
    if bank.currency == "EUR":
        return EBA_SOURCE
    return BankSourceResponse(name=SOURCE_NAME, url=SOURCE_URL, licence=SOURCE_LICENCE)


def to_bank_detail(bank: Bank, catalogue: BankCatalogue) -> BankDetailResponse:
    listed = catalogue.listed.get(bank.code)
    return BankDetailResponse(
        **to_bank_summary(bank, catalogue).model_dump(),
        full_name=bank.name if listed is None else listed.source.name,
        balance=_balance(bank),
        assumptions=list(bank.assumptions),
        reported=_reported(catalogue.reported_of(bank)),
        figures=[] if listed is None else _figures(listed.figures),
        source=_source(bank, listed),
    )


COMPARABLE_LABELS = {
    "TOTAL_ASSETS": "Total des actifs",
    "FINANCING": "Financements nets",
    "DEPOSITS": "Dépôts de la clientèle",
    "EQUITY": "Capitaux propres",
    "NET_INCOME": "Résultat net",
    "SOLVENCY_RATIO": "Ratio de solvabilité",
    "CET1_RATIO": "Ratio CET1",
}


class ComparableFigureResponse(CamelModel):
    code: str
    label: str
    value: float
    unit: str = Field(examples=["MDT", "M AED", "%"])
    page: int | None = Field(description="La page du document ; rien si elle n'est pas connue")
    origin: str = Field(
        description="REPORTED : lu tel quel ; COMPUTED : calculé sur des lignes lues"
    )
    note: str


class IslamicComparableResponse(CamelModel):
    """Une banque islamique comparable au profil non conventionnel (EXT-185)."""

    code: str
    name: str
    country: str
    currency: str
    authority: str
    source_name: str
    source_url: str
    is_stressed: bool = Field(description="Vrai si le simulateur peut la stresser")
    return_on_equity: float | None = Field(description="Calculé : résultat net ÷ capitaux propres")
    financing_share: float | None = Field(description="Calculé : financements ÷ total des actifs")
    figures: list[ComparableFigureResponse]


def to_islamic_comparable(comparable: IslamicComparable) -> IslamicComparableResponse:
    return IslamicComparableResponse(
        code=comparable.code,
        name=comparable.name,
        country=comparable.country,
        currency=comparable.currency,
        authority=comparable.authority,
        source_name=comparable.source_name,
        source_url=comparable.source_url,
        is_stressed=comparable.is_stressed,
        return_on_equity=comparable.return_on_equity,
        financing_share=comparable.financing_share,
        figures=[
            ComparableFigureResponse(
                code=item.code,
                label=COMPARABLE_LABELS.get(item.code, item.code),
                value=item.value,
                unit=item.unit,
                page=item.page,
                origin=item.origin,
                note=item.note,
            )
            for item in comparable.figures
        ],
    )
