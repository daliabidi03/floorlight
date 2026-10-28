"""Indicateurs macroéconomiques affichés (UI-06) : dernier chiffre, tendance et sources citées."""

from dataclasses import dataclass

from app.domain.macro import MacroReading, latest_readings
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.macro_repository import MacroRepository

# Le dernier chiffre et le précédent : assez pour lire la tendance.
FIGURES_PER_INDICATOR = 2


@dataclass(frozen=True, slots=True)
class MacroOverview:
    readings: list[MacroReading]
    sources: list[DataSource]


class MacroService:
    def __init__(self, macro: MacroRepository, sources: DataSourceRepository) -> None:
        self.macro = macro
        self.sources = sources

    def overview(self) -> MacroOverview:
        readings = latest_readings(self.macro.latest(FIGURES_PER_INDICATOR))
        cited = {reading.latest.source for reading in readings}
        return MacroOverview(readings, self.sources.find_all(cited))
