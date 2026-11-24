"""Fournisseur des obligations en mode Réel différé (étape 3) : leur prix est calculé sur la
dernière courbe de taux officielle publiée (Trésor américain, BCE, Bundesbank), pas coté.

Une courbe vaut pour sa journée : le prix est daté de ce jour-là, et la courbe de la veille donne
la clôture précédente. Sans courbe enregistrée, le fournisseur ne répond pas : l'obligation reste
simulée et l'écran le dit (repli, ADR-010 D3).
"""

from collections.abc import Callable
from datetime import UTC, datetime, time
from decimal import Decimal

from app.domain.bond_pricing import FixedRateBond
from app.domain.instrument import Instrument
from app.domain.official_curve import bond_clean_price
from app.services.market_data_provider import ProviderQuote, ProviderUnavailableError
from app.services.official_curve_repository import OfficialCurveRepository

# Prix calculés à 6 décimales : arrondis ensuite au pas de l'obligation par le fil
PRICE_DECIMALS = 6
# L'heure d'un prix calculé sur une courbe : midi UTC tombe le même jour civil sur les places des
# obligations calculées (New York, Paris) et sur toute place de UTC-11 à UTC+11. À minuit UTC, la
# courbe du lundi tombait le dimanche soir à New York, et sa bougie journalière était datée du
# dimanche (AUD-05, EXT-240)
CURVE_PRICE_TIME = time(12, 0)


class OfficialCurveProvider:
    def __init__(
        self,
        curves: OfficialCurveRepository,
        find_instrument: Callable[[str], Instrument | None],
    ) -> None:
        self.curves = curves
        self.find_instrument = find_instrument

    def latest_quote(self, ticker: str) -> ProviderQuote:
        instrument = self.find_instrument(ticker)
        if instrument is None or "officialCurve" not in instrument.attributes:
            raise ProviderUnavailableError(f"{ticker} : aucune courbe officielle associée")
        curve_code = str(instrument.attributes["officialCurve"])
        latest = self.curves.latest(curve_code)
        if not latest:
            raise ProviderUnavailableError(f"{ticker} : aucune courbe {curve_code} enregistrée")
        bond = FixedRateBond.from_attributes(instrument.attributes)
        spread = float(str(instrument.attributes.get("creditSpreadBps", 0)))
        price = _decimal(bond_clean_price(latest[0], bond, spread))
        previous = (
            _decimal(bond_clean_price(latest[-1], bond, spread)) if len(latest) > 1 else price
        )
        return ProviderQuote(
            price=price,
            previous_close=previous,
            open=price,
            high=price,
            low=price,
            volume=0,
            # Une courbe vaut pour sa journée : le prix est daté de ce jour-là, sur chaque place
            quoted_at=datetime.combine(latest[0].day, CURVE_PRICE_TIME, tzinfo=UTC),
        )


def _decimal(value: float) -> Decimal:
    return Decimal(str(round(value, PRICE_DECIMALS)))
