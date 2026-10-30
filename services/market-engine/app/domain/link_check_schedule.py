"""Quels liens officiels vérifier maintenant (ADR-014 D7, ADR-016 D12) : règle pure.

Un lien est à vérifier s'il ne l'a jamais été (un instrument ajouté) ou si son dernier relevé a
une semaine. Avec plus de 1 000 liens (catalogue d'ADR-016), une vérification complète dure une
demi-heure : chaque collecte en vérifie un lot, les jamais vérifiés d'abord, puis les plus anciens,
pour que la collecte des données officielles ne soit jamais bloquée longtemps.
"""

from collections.abc import Mapping, Sequence
from datetime import datetime, timedelta


def urls_to_check(
    urls: Sequence[str],
    checked_at: Mapping[str, datetime],
    now: datetime,
    interval: timedelta,
    limit: int,
) -> list[str]:
    """Au plus `limit` adresses dues : jamais vérifiées (dans l'ordre reçu), puis du relevé le
    plus ancien au plus récent."""
    never_checked = [url for url in urls if url not in checked_at]
    stale = sorted(
        (url for url in urls if url in checked_at and now - checked_at[url] >= interval),
        key=lambda url: checked_at[url],
    )
    return [*never_checked, *stale][:limit]
