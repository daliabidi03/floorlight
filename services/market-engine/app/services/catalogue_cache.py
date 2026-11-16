"""Le catalogue actif, gardé en mémoire tant qu'il ne change pas (ADR-016 D11).

Plus de 1 000 instruments : relire leurs lignes et refaire leurs objets à chaque appel prenait
l'essentiel du temps des routes du catalogue, et créait des milliers d'objets que le
ramasse-miettes devait ensuite libérer (pauses visibles au 95e centile). La version du catalogue
change à chaque ajout, modification ou archivage d'un instrument
(`CatalogueRepository.catalogue_version`) ; la lire ne coûte qu'une requête d'une ligne.
"""

from collections.abc import Callable
from dataclasses import dataclass
from threading import Lock

from app.domain.instrument import Instrument

# Nombre d'instruments et somme de leurs numéros de version : toute écriture de l'application
# en change au moins un (une création ajoute une ligne, une modification incrémente `version`)
CatalogueVersion = tuple[int, int]


@dataclass(frozen=True, slots=True)
class ActiveCatalogue:
    """Les instruments actifs dans l'ordre d'affichage."""

    instruments: list[Instrument]


class _LatestVersion[T]:
    """La valeur de la dernière version vue ; deux requêtes simultanées après un changement ne la
    construisent qu'une fois."""

    def __init__(self) -> None:
        self._cached: tuple[CatalogueVersion, T] | None = None
        self._lock = Lock()

    def get(self, version: CatalogueVersion, build: Callable[[], T]) -> T:
        cached = self._cached
        if cached is not None and cached[0] == version:
            return cached[1]
        with self._lock:
            cached = self._cached
            if cached is None or cached[0] != version:
                cached = (version, build())
                self._cached = cached
            return cached[1]


class CatalogueCache:
    """Partagé par les requêtes d'un processus : le catalogue actif, sa réponse JSON entière et
    celle du catalogue d'origine."""

    def __init__(self) -> None:
        self._active = _LatestVersion[ActiveCatalogue]()
        self._whole_json = _LatestVersion[bytes]()
        self._featured_json = _LatestVersion[bytes]()

    def active(
        self, version: CatalogueVersion, load: Callable[[], ActiveCatalogue]
    ) -> ActiveCatalogue:
        return self._active.get(version, load)

    def whole_json(self, version: CatalogueVersion, build: Callable[[], bytes]) -> bytes:
        return self._whole_json.get(version, build)

    def featured_json(self, version: CatalogueVersion, build: Callable[[], bytes]) -> bytes:
        """Le catalogue d'origine seul (bandeau des cotations), gardé de la même façon."""
        return self._featured_json.get(version, build)
