"""`task links:check` : vérifie tous les liens officiels des instruments (ADR-014 D7).

Usage : `python -m app.commands.check_links`. Aucune base n'est nécessaire : la liste vient de
`official_links.py`. Code de sortie 1 s'il reste un lien mort (404, 410, domaine disparu alors que
le réseau répond) ; 2 si le réseau est indisponible. Un site qui refuse les robots est signalé
sans faire échouer la commande.
"""

import sys
from datetime import UTC, datetime

from app.services.history_download import http_client
from app.services.link_checker import LinkChecker, LinkOutcome, NetworkUnavailableError
from app.services.official_links import all_links

# Code de sortie distinct d'un lien mort : la CI sait que rien n'a été vérifié
NETWORK_UNAVAILABLE_EXIT = 2

OUTCOME_LABELS = {
    LinkOutcome.REACHABLE: "vérifié",
    LinkOutcome.BOT_PROTECTED: "refuse les robots",
    LinkOutcome.DEAD: "MORT",
    LinkOutcome.UNREACHABLE: "injoignable",
}


def main() -> None:
    links = all_links()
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
