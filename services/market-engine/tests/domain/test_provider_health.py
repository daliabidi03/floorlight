"""Repli automatique sur le mode Simulé quand le fournisseur réel ne répond plus (ADR-007 D17)."""

from datetime import UTC, datetime, timedelta

from app.domain.provider_health import FallbackReason, ProviderHealth

NOW = datetime(2026, 10, 28, 14, 0, tzinfo=UTC)


def test_a_healthy_provider_is_asked_without_waiting() -> None:
    health = ProviderHealth()

    assert not health.is_falling_back
    assert health.can_ask(NOW)


def test_two_failures_in_a_row_are_tolerated_the_third_triggers_the_fallback() -> None:
    health = ProviderHealth()

    health.record_failure(FallbackReason.UNAVAILABLE, NOW)
    health.record_failure(FallbackReason.UNAVAILABLE, NOW + timedelta(seconds=4))
    assert not health.is_falling_back

    health.record_failure(FallbackReason.UNAVAILABLE, NOW + timedelta(seconds=8))
    assert health.fallback_reason is FallbackReason.UNAVAILABLE
    assert health.fallback_since == NOW + timedelta(seconds=8)
    # Nouvel essai dans 5 minutes, pas avant
    assert not health.can_ask(NOW + timedelta(minutes=4))
    assert health.can_ask(NOW + timedelta(seconds=8, minutes=5))


def test_one_success_between_failures_resets_the_count() -> None:
    # Un instrument inconnu du fournisseur échoue à chaque tour ; les autres réussissent
    health = ProviderHealth()

    for minute in range(10):
        health.record_failure(FallbackReason.UNAVAILABLE, NOW + timedelta(minutes=minute))
        health.record_success(NOW + timedelta(minutes=minute, seconds=4))

    assert not health.is_falling_back


def test_a_reached_quota_falls_back_at_once_for_15_minutes() -> None:
    health = ProviderHealth()

    health.record_failure(FallbackReason.QUOTA, NOW)

    assert health.fallback_reason is FallbackReason.QUOTA
    assert health.retry_at == NOW + timedelta(minutes=15)


def test_a_failed_retry_keeps_the_fallback_and_waits_again() -> None:
    health = ProviderHealth()
    for second in (0, 4, 8):
        health.record_failure(FallbackReason.UNAVAILABLE, NOW + timedelta(seconds=second))
    retry = NOW + timedelta(minutes=6)

    health.record_failure(FallbackReason.UNAVAILABLE, retry)

    assert health.is_falling_back
    # Le repli garde sa date de début ; le prochain essai repart de ce dernier échec
    assert health.fallback_since == NOW + timedelta(seconds=8)
    assert health.retry_at == retry + timedelta(minutes=5)


def test_the_first_success_ends_the_fallback() -> None:
    health = ProviderHealth()
    health.record_failure(FallbackReason.QUOTA, NOW)

    health.record_success(NOW + timedelta(minutes=15))

    assert not health.is_falling_back
    assert (health.fallback_since, health.retry_at) == (None, None)
    assert health.last_success_at == NOW + timedelta(minutes=15)
