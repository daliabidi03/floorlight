"""Choisit les jobs de la CI d'après les fichiers modifiés (ADR-032 D3).

Lit la liste des fichiers modifiés sur l'entrée standard, un par ligne, et écrit trois sorties au
format de `$GITHUB_OUTPUT` : `web`, `python` et `java`. Dans le doute, tout est relancé : un fichier
qu'aucune règle ne connaît vaut mieux qu'une vérification oubliée.
"""

import json
import sys
from dataclasses import dataclass

WEB_FOLDER = "apps/web/"

JAVA_SERVICES = ("gateway", "core-api")

PYTHON_SERVICES = ("services/market-engine", "services/ai-service", "services/risk-lab")

PYTHON_LIBRARIES = (
    "libs/observability",
    "libs/auth",
    "libs/execution-model",
    "libs/datasets",
    "libs/jobs",
    "libs/audit",
)

# Outils Python à part, testés comme une bibliothèque : le faux fournisseur OIDC (ADR-051 D5)
PYTHON_TOOLS = ("infra/oidc-fake",)

# Qui dépend de qui : relevé dans les `pyproject.toml`, avec les dépendances indirectes
LIBRARY_USERS = {
    "libs/auth": ("libs/audit", *PYTHON_SERVICES),
    "libs/audit": ("services/ai-service", "services/risk-lab"),
    "libs/execution-model": ("services/market-engine", "services/ai-service"),
    "libs/jobs": PYTHON_SERVICES,
    "libs/observability": PYTHON_SERVICES,
    "libs/datasets": (),
}

# Aucun test ne lit ces fichiers : ils ne déclenchent aucun job
UNTESTED_PREFIXES = ("docs/", "notebooks/")
UNTESTED_ROOT_SUFFIX = ".md"


@dataclass(frozen=True)
class JobSelection:
    """Les jobs à lancer pour un ensemble de fichiers modifiés."""

    has_web: bool
    python_projects: tuple[str, ...]
    java_services: tuple[str, ...]


EVERY_JOB = JobSelection(
    has_web=True,
    python_projects=(*PYTHON_LIBRARIES, *PYTHON_SERVICES, *PYTHON_TOOLS),
    java_services=JAVA_SERVICES,
)


def _is_untested(path: str) -> bool:
    is_root_note = "/" not in path and path.endswith(UNTESTED_ROOT_SUFFIX)
    return is_root_note or path.startswith(UNTESTED_PREFIXES)


def _python_projects_of(path: str) -> tuple[str, ...] | None:
    for library in PYTHON_LIBRARIES:
        if path.startswith(f"{library}/"):
            return (library, *LIBRARY_USERS[library])
    for project in (*PYTHON_SERVICES, *PYTHON_TOOLS):
        if path.startswith(f"{project}/"):
            return (project,)
    return None


def _java_service_of(path: str) -> str | None:
    for service in JAVA_SERVICES:
        if path.startswith(f"services/{service}/"):
            return service
    return None


def select_jobs(paths: list[str]) -> JobSelection:
    """Retourne les jobs utiles ; un fichier inconnu relance tout."""
    has_web = False
    python_projects: set[str] = set()
    java_services: set[str] = set()
    for path in paths:
        if _is_untested(path):
            continue
        if path.startswith(WEB_FOLDER):
            has_web = True
            continue
        projects = _python_projects_of(path)
        if projects is not None:
            python_projects.update(projects)
            continue
        service = _java_service_of(path)
        if service is not None:
            java_services.add(service)
            continue
        return EVERY_JOB
    return JobSelection(
        has_web=has_web,
        python_projects=tuple(p for p in EVERY_JOB.python_projects if p in python_projects),
        java_services=tuple(s for s in EVERY_JOB.java_services if s in java_services),
    )


def as_github_output(selection: JobSelection) -> str:
    """Écrit la sélection au format attendu par `$GITHUB_OUTPUT`."""
    return (
        f"web={json.dumps(selection.has_web)}\n"
        f"python={json.dumps(list(selection.python_projects))}\n"
        f"java={json.dumps(list(selection.java_services))}\n"
    )


def main() -> None:
    selection = EVERY_JOB if "--all" in sys.argv else select_jobs(sys.stdin.read().splitlines())
    sys.stdout.write(as_github_output(selection))


if __name__ == "__main__":
    main()
