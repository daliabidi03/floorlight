"""État publié par le processus `news-feed` dans Redis : partagé avec sa vérification de santé,
qui n'importe ainsi ni le client HTTP, ni la base, ni le lecteur XML (elle tourne toutes les
15 secondes)."""

from datetime import timedelta

NEWS_STATUS_KEY = "news:status"
# Une collecte (une vingtaine de flux) peut durer une minute sans battement.
HEARTBEAT_TIMEOUT = timedelta(minutes=2)
