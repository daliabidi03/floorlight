"""Téléchargement tracé d'un jeu de données (étape 4, ADR-020).

Chaque fichier est écrit dans le dossier du jeu et inscrit au manifeste : source, licence,
adresse, taille, empreinte SHA-256, date. Relancer le téléchargement remplace les fichiers et le
manifeste. Une empreinte connue d'avance (révision figée d'un dépôt) est vérifiée.
"""

import hashlib
import json
import logging
import time
from collections.abc import Callable, Mapping
from dataclasses import asdict, dataclass
from datetime import UTC, datetime
from pathlib import Path

import httpx2

_logger = logging.getLogger(__name__)

# Le projet se présente, sans adresse personnelle : certains serveurs refusent un client anonyme
USER_AGENT = (
    "Floorlight/0.1 (projet pedagogique ESPRIT; +https://github.com/daliabidi03/floorlight)"
)
TIMEOUT_SECONDS = 120.0
MAX_ATTEMPTS = 4
PAUSE_SECONDS = 1.0
RETRY_STATUSES = {429, 500, 502, 503, 504}
MANIFEST = "manifest.json"


class ChecksumMismatchError(Exception):
    """Le fichier reçu n'est pas celui attendu : il n'est pas gardé."""


@dataclass(frozen=True, slots=True)
class DownloadedFile:
    """Une ligne du manifeste."""

    path: str
    url: str
    source: str
    licence: str
    bytes: int
    sha256: str
    retrieved_at: str


def http_client() -> httpx2.Client:
    return httpx2.Client(
        headers={"User-Agent": USER_AGENT}, timeout=TIMEOUT_SECONDS, follow_redirects=True
    )


class Downloader:
    """Télécharge dans `folder` ; `pause` et `now` sont remplacées dans les tests."""

    def __init__(
        self,
        client: httpx2.Client,
        folder: Path,
        pause: Callable[[float], None] = time.sleep,
        now: Callable[[], datetime] = lambda: datetime.now(UTC),
    ) -> None:
        self.client = client
        self.folder = folder
        self.pause = pause
        self.now = now
        self.files: list[DownloadedFile] = []

    def fetch(
        self,
        relative_path: str,
        url: str,
        *,
        source: str,
        licence: str,
        parameters: Mapping[str, str | int] | None = None,
        expected_sha256: str | None = None,
    ) -> bytes:
        """Télécharge un fichier, vérifie son empreinte si elle est connue, puis l'écrit."""
        response = self._get_with_retries(url, parameters or {})
        content = response.content
        digest = hashlib.sha256(content).hexdigest()
        if expected_sha256 is not None and digest != expected_sha256:
            raise ChecksumMismatchError(
                f"{relative_path} : empreinte {digest}, attendue {expected_sha256}"
            )
        target = self.folder / relative_path
        target.parent.mkdir(parents=True, exist_ok=True)
        # Écrit à côté puis renommé : un téléchargement interrompu ne laisse pas un fichier tronqué
        partial = target.with_name(target.name + ".part")
        partial.write_bytes(content)
        partial.replace(target)
        self.files.append(
            DownloadedFile(
                path=relative_path,
                url=_requested_url(response),
                source=source,
                licence=licence,
                bytes=len(content),
                sha256=digest,
                retrieved_at=_iso(self.now()),
            )
        )
        _logger.info("téléchargé : %s (%d octets)", relative_path, len(content))
        return content

    def read(self, url: str, parameters: Mapping[str, str | int] | None = None) -> bytes:
        """Lit une réponse sans l'écrire ni l'inscrire au manifeste (ex. un nombre de lignes)."""
        return self._get_with_retries(url, parameters or {}).content

    def write_manifest(self) -> Path:
        manifest = self.folder / MANIFEST
        content = {
            "retrievedAt": _iso(self.now()),
            "files": [_camel_case(asdict(file)) for file in self.files],
        }
        manifest.parent.mkdir(parents=True, exist_ok=True)
        manifest.write_text(json.dumps(content, indent=2, ensure_ascii=False) + "\n")
        return manifest

    def _get_with_retries(self, url: str, parameters: Mapping[str, str | int]) -> httpx2.Response:
        for attempt in range(1, MAX_ATTEMPTS + 1):
            response = self.client.get(url, params=dict(parameters))
            if response.status_code not in RETRY_STATUSES or attempt == MAX_ATTEMPTS:
                response.raise_for_status()
                return response
            _logger.warning("réponse %d, nouvel essai : %s", response.status_code, url)
            self.pause(PAUSE_SECONDS * 2**attempt)
        raise AssertionError("inatteignable : la boucle rend une réponse ou lève une erreur")


def _requested_url(response: httpx2.Response) -> str:
    """L'adresse demandée, pas celle d'une redirection (lien signé et provisoire d'un CDN)."""
    first = response.history[0] if response.history else response
    return str(first.request.url)


def _iso(instant: datetime) -> str:
    return instant.astimezone(UTC).isoformat().replace("+00:00", "Z")


def _camel_case(entry: dict[str, object]) -> dict[str, object]:
    """Manifeste en camelCase, comme les autres fichiers JSON du projet."""
    return {
        name.split("_")[0] + "".join(part.title() for part in name.split("_")[1:]): value
        for name, value in entry.items()
    }
