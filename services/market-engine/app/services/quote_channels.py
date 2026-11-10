"""Canaux et clés Redis des cotations, partagés avec core-api (ADR-002 D5 et D9)."""

TICKS_CHANNEL_PREFIX = "market.ticks."
LATEST_QUOTE_KEY_PREFIX = "quote:latest:"
# Le dernier vrai cours de chaque instrument (cotation différée ou prix calculé sur une courbe
# officielle) : relu au redémarrage, il remplace un prix simulé laissé dans `quote:latest:*`
LAST_REAL_QUOTE_KEY_PREFIX = "quote:real:"
STATUS_CHANNEL = "market.status"
STATUS_KEY = "market:status"
# Instruments regardés (fiche ouverte, position, ordre en attente), écrits par core-api : ensemble
# trié, membre = symbole, score = heure d'expiration (secondes depuis 1970). Le fil interroge
# Yahoo en priorité pour eux (ADR-016 D10).
WATCHED_SYMBOLS_KEY = "market:watched-symbols"
# Au-delà, le fil est considéré comme arrêté (il publie son état toutes les 5 secondes).
HEARTBEAT_TIMEOUT_SECONDS = 30


def ticks_channel(symbol: str) -> str:
    return f"{TICKS_CHANNEL_PREFIX}{symbol}"


def latest_quote_key(symbol: str) -> str:
    return f"{LATEST_QUOTE_KEY_PREFIX}{symbol}"


def last_real_quote_key(symbol: str) -> str:
    return f"{LAST_REAL_QUOTE_KEY_PREFIX}{symbol}"
