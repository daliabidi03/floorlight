"""`task audit:prices` : relevé de la provenance des prix sur la plateforme (EXT-58).

Usage : `python -m app.commands.audit_prices`, dans le conteneur market-engine. Lit le catalogue,
la dernière cotation publiée de chaque instrument actif (`quote:latest:*`) et l'état du fil
(`market:status`), puis imprime le relevé en Markdown : nature de chaque valeur par classe
d'actif et par place, raison exacte de chaque instrument simulé, vrais cours anciens.
"""

import asyncio
import json
import sys
from datetime import UTC, datetime

from app.core.config import get_settings
from app.core.database import create_database_engine
from app.core.redis_client import create_async_redis
from app.domain.provider_health import FallbackReason
from app.domain.quote_route import QuoteProvider
from app.services.catalogue_repository import CatalogueRepository
from app.services.price_provenance_audit import ProviderState, build_audit, render_audit
from app.services.quote_channels import STATUS_KEY
from app.services.redis_quote_publisher import RedisQuotePublisher

MODE_LABELS = {
    "SIMULATED": "Simulé",
    "HISTORICAL_REPLAY": "Rejeu historique",
    "REAL_DELAYED": "Réel différé",
}


def provider_states(status: dict[str, object]) -> dict[QuoteProvider, ProviderState]:
    """Chaque fournisseur publié par le fil : repli éventuel, symboles inconnus."""
    real_delayed = status.get("realDelayed")
    providers = real_delayed.get("providers", []) if isinstance(real_delayed, dict) else []
    states = {}
    for provider in providers:
        reason = provider.get("fallbackReason")
        states[QuoteProvider(provider["provider"])] = ProviderState(
            fallback_reason=None if reason is None else FallbackReason(reason),
            not_found=frozenset(provider.get("notFound") or []),
        )
    return states


async def measure() -> str:
    settings = get_settings()
    catalogue = CatalogueRepository(create_database_engine(settings.database_url))
    instruments = catalogue.list_instruments()
    market_names = {market.code: market.name for market in catalogue.list_markets()}
    redis = create_async_redis(settings)
    try:
        quotes = await RedisQuotePublisher(redis).latest_quotes(i.symbol for i in instruments)
        published = await redis.get(STATUS_KEY)
    finally:
        await redis.aclose()
    status = json.loads(published) if published is not None else {}
    mode = MODE_LABELS.get(str(status.get("mode")), "inconnu (fil arrêté)")
    audit = build_audit(
        instruments, quotes, provider_states(status), market_names, mode, datetime.now(UTC)
    )
    return render_audit(audit)


def main() -> None:
    sys.stdout.write(asyncio.run(measure()))


if __name__ == "__main__":
    main()
