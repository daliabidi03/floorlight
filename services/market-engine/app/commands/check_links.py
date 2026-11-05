"""`task links:check` : vérifie tous les liens officiels des instruments (ADR-014 D7).

Usage : `python -m app.commands.check_links`. Aucune base n'est nécessaire : la liste vient de
`official_links.py`, et les sites officiels des sociétés du fichier du catalogue élargi
(`alembic/data/catalogue_elargi.json`, ADR-016). Code de sortie 1 s'il reste un lien mort (404,
410, domaine disparu alors que le réseau répond) ; 2 si le réseau est indisponible. Un site qui
refuse les robots est signalé sans faire échouer la commande.
"""

import json
import sys
from datetime import UTC, datetime
from pathlib import Path

from app.services.history_download import http_client
from app.services.link_checker import LinkChecker, LinkOutcome, NetworkUnavailableError
from app.services.official_links import (
    COMPANY_WEBSITE,
    LinkKind,
    OfficialLink,
    all_links,
    secure_website,
)

# Code de sortie distinct d'un lien mort : la CI sait que rien n'a été vérifié
NETWORK_UNAVAILABLE_EXIT = 2

OUTCOME_LABELS = {
    LinkOutcome.REACHABLE: "vérifié",
    LinkOutcome.BOT_PROTECTED: "refuse les robots",
    LinkOutcome.DEAD: "MORT",
    LinkOutcome.UNREACHABLE: "injoignable",
}


CATALOGUE_FILE = Path(__file__).resolve().parents[2] / "alembic" / "data" / "catalogue_elargi.json"


def catalogue_websites() -> list[OfficialLink]:
    """Sites officiels des sociétés du catalogue élargi (Wikidata), sans base."""
    document = json.loads(CATALOGUE_FILE.read_text(encoding="utf-8"))
    return [
        OfficialLink(LinkKind.ISSUER, COMPANY_WEBSITE, secure_website(row["officialWebsite"]))
        for row in (*document["instruments"], *document["updates"])
        if row.get("officialWebsite")
    ]


def main() -> None:
    links = {link.url: link for link in (*all_links(), *catalogue_websites())}.values()
    with http_client() as client:
        try:
            checks = LinkChecker(client, lambda: datetime.now(UTC)).check_all(
                link.url for link in links
            )
        except NetworkUnavailableError as error:
            sys.stdout.write(f"Réseau indisponible, vérification impossible : {error}\n")
            sys.exit(NETWORK_UNAVAILABLE_EXIT)
    for check in checks:
        sys.stdout.write(f"{OUTCOME_LABELS[check.outcome]:18} {check.url}  ({check.detail})\n")
    counts = {outcome: sum(c.outcome is outcome for c in checks) for outcome in LinkOutcome}
    sys.stdout.write(
        f"{len(checks)} liens : "
        + ", ".join(f"{count} {OUTCOME_LABELS[outcome]}" for outcome, count in counts.items())
        + "\n"
    )
    if counts[LinkOutcome.DEAD]:
        sys.exit(1)


if __name__ == "__main__":
    main()
