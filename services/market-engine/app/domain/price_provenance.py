"""D'où vient la valeur affichée de chaque instrument (règle d'or 19, ADR-034, EXT-58).

Quatre natures, toujours dites à l'écran :
- **officielle** : publiée par l'institution elle-même (cours de la Banque centrale de Tunisie) ;
- **différée** : cotation d'un fournisseur public nommé (Yahoo Finance), avec son heure ;
- **calculée** : prix d'une obligation calculé sur une courbe de taux officielle ;
- **simulée** : aucune source gratuite et autorisée, ou plateforme en mode Simulé ou Rejeu.

Un instrument sans fournisseur garde une raison précise, lue dans la bulle ⓘ et dans l'audit.
"""

from collections.abc import Mapping, Sequence
from enum import StrEnum

from app.domain.instrument import Instrument
from app.domain.quote import DataSource
from app.domain.quote_route import QuoteProvider


class PriceNature(StrEnum):
    OFFICIAL = "OFFICIAL"
    DELAYED = "DELAYED"
    COMPUTED = "COMPUTED"
    SIMULATED = "SIMULATED"


NATURE_LABELS = {
    PriceNature.OFFICIAL: "Officielle",
    PriceNature.DELAYED: "Différée",
    PriceNature.COMPUTED: "Calculée",
    PriceNature.SIMULATED: "Simulée",
}

# Raison de chaque place sans source gratuite et autorisée (ADR-010, ADR-014), vérifiées
BOURSE_DE_TUNIS = "BVMT"
TUNISIAN_TREASURY_BONDS = "BONDS_TND"
NO_SOURCE_REASONS = {
    BOURSE_DE_TUNIS: (
        "La Bourse de Tunis vend ses données de marché sous contrat et réserve celles de son site "
        "à un usage personnel : aucune source gratuite et autorisée (ADR-010)."
    ),
    TUNISIAN_TREASURY_BONDS: (
        "Aucune cotation gratuite des BTA en séance, et aucune courbe de taux officielle "
        "quotidienne publiée en données ouvertes pour le Trésor tunisien (ADR-014)."
    ),
}
DEFAULT_NO_SOURCE_REASON = "Aucune source gratuite et autorisée ne publie ses cours."


def simulated_reason(instrument: Instrument) -> str | None:
    """Pourquoi cet instrument n'a jamais de vrai cours ; None s'il a un fournisseur."""
    if instrument.quote_route is not None:
        return None
    return NO_SOURCE_REASONS.get(instrument.market_code, DEFAULT_NO_SOURCE_REASON)


def natures_of(
    instruments: Sequence[Instrument], sources: Mapping[str, DataSource]
) -> dict[str, PriceNature]:
    """La nature de chaque instrument qui a une cotation publiée (source par symbole)."""
    return {
        instrument.symbol: nature_of(
            sources[instrument.symbol],
            None if instrument.quote_route is None else instrument.quote_route.provider,
        )
        for instrument in instruments
        if instrument.symbol in sources
    }


def nature_of(source: DataSource, provider: QuoteProvider | None) -> PriceNature:
    """La nature d'une cotation publiée, selon sa source et le fournisseur de l'instrument."""
    match source:
        case DataSource.COMPUTED_FROM_CURVE:
            return PriceNature.COMPUTED
        case DataSource.REAL_DELAYED:
            return PriceNature.OFFICIAL if provider is QuoteProvider.BCT else PriceNature.DELAYED
        case DataSource.SIMULATED | DataSource.HISTORICAL_REPLAY:
            return PriceNature.SIMULATED
