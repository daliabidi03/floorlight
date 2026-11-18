"""Le catalogue des crises rejouées et leurs fiches (EXT-163, EXT-164, ADR-095 D2)."""

from pydantic import Field

from app.domain.crisis_stories import CitedFigure, Reference, TimelineEvent
from app.domain.stress_scenarios import SHOCK_LABELS, SHOCK_UNITS
from app.schemas.banks import CamelModel
from app.services.crisis_catalogue import CrisisSheet, DataFigure


class CrisisSummaryResponse(CamelModel):
    code: str = Field(description="Le code du scénario rejoué, à choisir dans un test")
    name: str
    country: str = Field(description="Le pays dont les séries sont rejouées")
    period: str = Field(description="Les dates de la crise, en clair")
    summary: str
    first_year: int = Field(description="La première année rejouée")
    last_year: int


class ReferenceResponse(CamelModel):
    title: str
    publisher: str
    url: str = Field(description="Le lien officiel")
    published: str = Field(description="Année ou mois de publication (AAAA ou AAAA-MM)")


class CitedFigureResponse(CamelModel):
    label: str
    value: str = Field(description="Tel qu'écrit dans la référence")
    reference: int = Field(description="Indice de la référence dans `references`")
    page: str | None = Field(description="La page de la référence, s'il y en a une")


class DataFigureResponse(CamelModel):
    label: str
    value: float
    unit: str = Field(examples=["%"])
    year: int
    source: str = Field(description="La série publiée d'où vient le chiffre")


class TimelineEventResponse(CamelModel):
    when: str = Field(description="AAAA, AAAA-MM ou AAAA-MM-JJ")
    text: str
    reference: int


class CrisisShockResponse(CamelModel):
    variable: str
    label: str
    unit: str
    values: list[float] = Field(description="Le choc rejoué, année par année")


class CrisisSheetResponse(CrisisSummaryResponse):
    causes: list[str]
    bank_effects: list[str]
    cited_figures: list[CitedFigureResponse]
    data_figures: list[DataFigureResponse]
    timeline: list[TimelineEventResponse]
    references: list[ReferenceResponse]
    shocks: list[CrisisShockResponse]
    rate_source: str | None = Field(
        description="D'où vient le choc de taux ; null : aucun taux publié pour ce pays"
    )


def to_crisis_summary(sheet: CrisisSheet) -> CrisisSummaryResponse:
    return CrisisSummaryResponse(
        code=sheet.scenario.code,
        name=sheet.scenario.name,
        country=sheet.story.country,
        period=sheet.story.period,
        summary=sheet.story.summary,
        first_year=sheet.first_year,
        last_year=sheet.first_year + sheet.scenario.horizon - 1,
    )


def _reference(item: Reference) -> ReferenceResponse:
    return ReferenceResponse(
        title=item.title, publisher=item.publisher, url=item.url, published=item.published
    )


def _cited(item: CitedFigure) -> CitedFigureResponse:
    return CitedFigureResponse(
        label=item.label, value=item.value, reference=item.reference, page=item.page
    )


def _data(item: DataFigure) -> DataFigureResponse:
    return DataFigureResponse(
        label=item.label, value=item.value, unit=item.unit, year=item.year, source=item.source
    )


def _event(item: TimelineEvent) -> TimelineEventResponse:
    return TimelineEventResponse(when=item.when, text=item.text, reference=item.reference)


def to_crisis_sheet(sheet: CrisisSheet) -> CrisisSheetResponse:
    return CrisisSheetResponse(
        **to_crisis_summary(sheet).model_dump(),
        causes=list(sheet.story.causes),
        bank_effects=list(sheet.story.bank_effects),
        cited_figures=[_cited(item) for item in sheet.story.figures],
        data_figures=[_data(item) for item in sheet.data_figures],
        timeline=[_event(item) for item in sheet.story.timeline],
        references=[_reference(item) for item in sheet.story.references],
        shocks=[
            CrisisShockResponse(
                variable=variable.value,
                label=SHOCK_LABELS[variable],
                unit=SHOCK_UNITS[variable],
                values=list(path),
            )
            for variable, path in sheet.scenario.shocks.items()
        ],
        rate_source=sheet.rate_source,
    )
