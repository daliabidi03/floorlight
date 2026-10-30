"""Partitions mensuelles des bougies (ADR-018 D2) : jusqu'à quel mois les préparer d'avance."""

from datetime import date, datetime

# Trois mois de marge si l'entretien cessait de tourner
PARTITION_MONTHS_AHEAD = 3
MONTHS_PER_YEAR = 12


def last_month_to_prepare(now: datetime) -> date:
    """Premier jour du mois situé `PARTITION_MONTHS_AHEAD` mois après celui de `now` (UTC)."""
    month_index = now.year * MONTHS_PER_YEAR + (now.month - 1) + PARTITION_MONTHS_AHEAD
    return date(month_index // MONTHS_PER_YEAR, month_index % MONTHS_PER_YEAR + 1, 1)
