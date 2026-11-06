"""« Pourquoi ce prix bouge ? » (EXT-10, ADR-040 D1) : ce qui s'est dit autour d'un mouvement.

Une séance inhabituelle est désignée par les détecteurs d'IA-PRD-03, jamais à la main. Ce module ne
cherche pas la cause : il rapproche ce qui est arrivé dans la même fenêtre de temps. Un voisinage
dans le temps n'est pas une preuve.
"""

from datetime import date, datetime, timedelta

WINDOW_DAYS = 1
NO_CAUSE_WARNING = (
    "Ces éléments sont proches dans le temps : cela ne prouve pas qu'ils ont fait bouger le prix."
)


def window_of(day: date) -> tuple[date, date]:
    """La veille, le jour même et le lendemain : un article suit souvent le mouvement."""
    return day - timedelta(days=WINDOW_DAYS), day + timedelta(days=WINDOW_DAYS)


def day_distance(moment: datetime | date, day: date) -> int:
    """-1 : la veille ; 0 : le jour même ; 1 : le lendemain."""
    other = moment.date() if isinstance(moment, datetime) else moment
    return (other - day).days


def _count(count: int, one: str, many: str) -> str:
    return f"{count} {one if count == 1 else many}"


def context_sentence(articles: int, events: int, oldest_article: datetime | None, day: date) -> str:
    """Ce que la recherche a trouvé, sans jamais inventer de cause."""
    if articles == 0 and events == 0:
        if oldest_article is None or day < oldest_article.date():
            return (
                "Aucune explication trouvée : les actualités gardées ne remontent pas jusqu'à "
                "cette séance."
            )
        return "Aucune explication trouvée dans les actualités et le calendrier de cette fenêtre."
    found = [
        _count(articles, "actualité", "actualités") if articles else None,
        _count(events, "événement du calendrier", "événements du calendrier") if events else None,
    ]
    return f"Autour de cette séance : {' et '.join(item for item in found if item)}."
