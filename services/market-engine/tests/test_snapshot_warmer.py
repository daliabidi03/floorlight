"""Le préparateur des réponses de l'accueil (EXT-92, ADR-068) : prêtes avant chaque visite."""

from datetime import UTC, datetime

from sqlalchemy import create_engine

from app.api.home_snapshots import (
    HOME_CALENDAR_DAYS,
    HOME_MOVERS_LIMIT,
    HOME_PERIOD,
    MACRO_KEY,
    calendar_key,
    home_snapshots,
    movers_key,
    summary_key,
)
from app.services.public_response_cache import PublicResponseCache
from app.services.snapshot_warmer import Snapshot, SnapshotWarmer

MAX_AGE_SECONDS = 15.0


def test_every_snapshot_is_prepared_and_one_failure_does_not_stop_the_others() -> None:
    cache = PublicResponseCache()

    def failing() -> object:
        raise TimeoutError("base occupée")

    warmer = SnapshotWarmer(
        cache,
        [
            Snapshot("résumé", MAX_AGE_SECONDS, lambda: "résumé prêt"),
            Snapshot("classements", MAX_AGE_SECONDS, failing),
            Snapshot("économie", MAX_AGE_SECONDS, lambda: "économie prête"),
        ],
    )

    assert warmer.warm_once() == 2
    # Une lecture trouve l'instantané : son calcul n'est pas refait
    assert cache.get_or_compute("résumé", MAX_AGE_SECONDS, lambda: "recalculé") == "résumé prêt"
    economy = cache.get_or_compute("économie", MAX_AGE_SECONDS, lambda: "recalculé")
    assert economy == "économie prête"


def test_the_home_snapshots_use_the_keys_of_the_routes() -> None:
    # Aucune connexion n'est ouverte : les services ne lisent la base qu'au calcul
    engine = create_engine("postgresql+psycopg://lecteur:secret@localhost:1/floorlight")
    keys = {snapshot.key for snapshot in home_snapshots(engine, lambda: datetime.now(UTC))}

    assert keys == {
        MACRO_KEY,
        calendar_key(HOME_CALENDAR_DAYS),
        summary_key(HOME_PERIOD, is_public=True),
        summary_key(HOME_PERIOD, is_public=False),
        movers_key(HOME_PERIOD, None, None, HOME_MOVERS_LIMIT, is_public=True),
        movers_key(HOME_PERIOD, None, None, HOME_MOVERS_LIMIT, is_public=False),
    }
    # Le connecté et le visiteur ne partagent jamais une réponse : leurs cours diffèrent
    assert summary_key(HOME_PERIOD, is_public=True) != summary_key(HOME_PERIOD, is_public=False)
