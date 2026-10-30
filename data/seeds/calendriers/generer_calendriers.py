"""Jours fermés et séances écourtées des places ajoutées par l'étape D (ADR-016 D5).

Même méthode que `services/market-engine/alembic/data/calendriers_des_places_2026_2027.json` :
jours ouvrés (lundi-vendredi) moins les séances de la bibliothèque = jours fermés ; clôtures
anticipées en heure locale de la place.

Usage (hors des projets du dépôt, la bibliothèque n'est utilisée qu'ici) :
    uvx --from exchange_calendars==4.13.2 python generer_calendriers.py sortie.json
"""

import json
import sys

import exchange_calendars as xcals
import pandas as pd

START, END = "2026-01-01", "2027-12-31"
# Place Floorlight → calendrier de la bibliothèque ; Cboe BZX suit le calendrier des actions
# américaines, les marchés d'ICE Futures U.S. celui d'ICE (déjà utilisé pour le café et le sucre)
PLACES = {
    "LSE": "XLON",
    "BORSA_ITALIANA": "XMIL",
    "BME": "XMAD",
    "EURONEXT_BRUSSELS": "XBRU",
    "NASDAQ_HELSINKI": "XHEL",
    "CBOE_BZX": "XNYS",
    "ICE_US_COCOA": "IEPA",
    "ICE_US_COTTON": "IEPA",
    "ICE_US_OJ": "IEPA",
}


def calendar_of(name: str) -> dict[str, object]:
    calendar = xcals.get_calendar(name, start="2025-12-01", end="2028-01-31")
    sessions = calendar.sessions_in_range(START, END)
    closed = [day.date().isoformat() for day in pd.bdate_range(START, END) if day not in sessions]
    early = {
        session.date().isoformat(): calendar.session_close(session)
        .tz_convert(calendar.tz)
        .strftime("%H:%M")
        for session in calendar.early_closes
        if START <= session.strftime("%Y-%m-%d") <= END
    }
    return {
        "source": f"exchange_calendars {xcals.__version__} (licence Apache-2.0), calendrier {name}",
        "until": END,
        "closedDates": sorted(closed),
        "earlyCloses": dict(sorted(early.items())),
    }


def main() -> None:
    markets = {code: calendar_of(name) for code, name in PLACES.items()}
    document = {
        "description": (
            "Jours fermés et séances écourtées des places ajoutées par l'étape D (jours ouvrés "
            "seulement), relevés le 30/10/2026 pour 2026 et 2027."
        ),
        "markets": markets,
    }
    with open(sys.argv[1], "w", encoding="utf-8") as output:
        output.write(json.dumps(document, ensure_ascii=False, indent=1) + "\n")


if __name__ == "__main__":
    main()
