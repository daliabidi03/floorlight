"""L'image d'un instrument suit les classements de l'accueil (EXT-65, ADR-055)."""

from app.domain.instrument import AssetClass
from app.schemas.market_overview import to_item_response
from app.services.market_overview_service import ItemKind, OverviewItem


def overview_item(symbol: str, *, has_logo: bool) -> OverviewItem:
    return OverviewItem(
        symbol=symbol,
        name=symbol,
        kind=ItemKind.INSTRUMENT,
        asset_class=AssetClass.EQUITY,
        market_code="XNYS",
        unit="USD",
        is_restricted=False,
        provider=None,
        has_logo=has_logo,
    )


def test_an_item_with_an_image_points_to_the_shared_logo_cache() -> None:
    response = to_item_response(overview_item("KO", has_logo=True))

    # Hors de /api : Nginx sert les logos depuis un cache partagé (AUD-11, EXT-241)
    assert response.logo_url == "/logos/KO"


def test_an_item_without_an_image_has_no_address_and_the_screen_draws_a_monogram() -> None:
    response = to_item_response(overview_item("SFBT", has_logo=False))

    assert response.logo_url is None
