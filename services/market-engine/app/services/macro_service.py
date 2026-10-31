"""Indicateurs macroéconomiques affichés (UI-06) : dernier chiffre, tendance et sources citées."""

from dataclasses import dataclass

from app.domain.macro import MacroReading, latest_readings
from app.services.data_source_repository import DataSource, DataSourceRepository
from app.services.macro_repository import MacroRepository

# Le dernier chiffre et le précédent : assez pour lire la tendance.
FIGURES_PER_INDICATOR = 2
# Sources dont les conditions ne permettent pas l'affichage à un visiteur (ADR-010 D2)
RESTRICTED_SOURCES = frozenset({"BCT_INDICATORS", "BCT_RATES"})


@dataclass(frozen=True, slots=True)
class MacroOverview:
    readings: list[MacroReading]
    sources: list[DataSource]


class MacroService:
    def __init__(self, macro: MacroRepository, sources: DataSourceRepository) -> None:
        self.macro = macro
        self.sources = sources

    def public_overview(self) -> MacroOverview:
        """Pour un visiteur : sans les chiffres de la BCT, dont les conditions réservent l'usage à
        la personne qui consulte son site (ADR-010 D2, ADR-022 D1)."""
        whole = self.overview()
        readings = [
            reading
            for reading in whole.readings
            if reading.latest.source not in RESTRICTED_SOURCES
            and (reading.previous is None or reading.previous.source not in RESTRICTED_SOURCES)
        ]
        cited = {reading.latest.source for reading in readings} | {
            reading.previous.source for reading in readings if reading.previous is not None
        }
        return MacroOverview(readings, [s for s in whole.sources if s.code in cited])

    def overview(self) -> MacroOverview:
        readings = latest_readings(self.macro.latest(FIGURES_PER_INDICATOR))
        # Le chiffre précédent peut venir d'une autre source (mois clos de la BRI, mois en cours
        # de la Fed de New York) : les deux sont citées
        cited = {reading.latest.source for reading in readings} | {
            reading.previous.source for reading in readings if reading.previous is not None
        }
        return MacroOverview(readings, self.sources.find_all(cited))
