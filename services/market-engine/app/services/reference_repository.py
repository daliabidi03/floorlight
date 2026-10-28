"""Notations des émetteurs et facteurs des matières premières (tables `issuer_ratings`,
`commodity_factors`) : des contenus de référence, relevés et cités, que le moteur ne calcule pas."""

from sqlalchemy import Engine, text

from app.domain.fundamentals import (
    CommodityFactor,
    FactorSide,
    IssuerRating,
    RatingAgency,
    RatingOutlook,
)

AGENCY_ORDER = list(RatingAgency)


class ReferenceRepository:
    def __init__(self, engine: Engine) -> None:
        self.engine = engine

    def ratings_of(self, issuer_country: str) -> list[IssuerRating]:
        """Notes de l'État, dans l'ordre S&P, Moody's, Fitch."""
        query = text(
            """
            SELECT issuer_country, agency, rating, outlook, decided_on, source_name, source_url
            FROM issuer_ratings
            WHERE issuer_country = :country
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"country": issuer_country}).mappings().all()
        ratings = [
            IssuerRating(
                issuer_country=row["issuer_country"],
                agency=RatingAgency(row["agency"]),
                rating=row["rating"],
                outlook=RatingOutlook(row["outlook"]),
                decided_on=row["decided_on"],
                source_name=row["source_name"],
                source_url=row["source_url"],
            )
            for row in rows
        ]
        return sorted(ratings, key=lambda rating: AGENCY_ORDER.index(rating.agency))

    def factors_of(self, symbol: str) -> list[CommodityFactor]:
        query = text(
            """
            SELECT symbol, position, side, title, explanation, price_effect, reference_name,
                   reference_url
            FROM commodity_factors
            WHERE symbol = :symbol
            ORDER BY position
            """
        )
        with self.engine.connect() as connection:
            rows = connection.execute(query, {"symbol": symbol}).mappings().all()
        return [
            CommodityFactor(
                symbol=row["symbol"],
                position=row["position"],
                side=FactorSide(row["side"]),
                title=row["title"],
                explanation=row["explanation"],
                price_effect=row["price_effect"],
                reference_name=row["reference_name"],
                reference_url=row["reference_url"],
            )
            for row in rows
        ]
