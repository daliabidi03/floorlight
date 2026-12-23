"""Prêt pour la démonstration ? (EXT-241, partie F) — `task demo:check`.

Vérifie tout ce qui peut l'être sans personne : charge et disque de la machine, services en bonne
santé, site et API qui répondent, mode du moteur et horaires de séance appliqués (aucune série de
tests en cours), connexion des comptes de démonstration, données de démonstration présentes compte
par compte, garde de provenance du jour, vidéo et présentation de secours.

Ne montre jamais un secret : le mot de passe des comptes est lu dans .env et seulement envoyé à la
connexion. Écrit « prêt » ou la liste de ce qui manque ; code de sortie 0 si prêt, 1 sinon.
Bibliothèque standard seulement (python3 du système).
"""

from __future__ import annotations

import json
import os
import shutil
import ssl
import subprocess
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from http.cookiejar import CookieJar
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[2]
BASE = os.environ.get("BASE", "https://localhost:5443")
MAX_LOAD_ONE_MINUTE = 6.0
MIN_FREE_DISK_GB = 10
BYTES_PER_GB = 1024**3
HTTP_OK = 200
HTTP_NO_CONTENT = 204
REQUEST_TIMEOUT_S = 15
EXPECTED_MODE = "REAL_DELAYED"
DEMO_ACCOUNTS = {
    "Trader (démo)": "trader@floorlight.test",
    "Analyste (démo)": "analyste@floorlight.test",
    "Formateur (démo)": "instructeur@floorlight.test",
    "Admin (démo)": "admin@floorlight.test",
    "Débutant (démo)": "debutant@floorlight.test",
}
# Ce que le scénario de démonstration montre, compte par compte (docs/soutenance/scenario-demo.md)
REQUIRED_DEMO_DATA = {
    "Trader (démo)": {"portefeuilles": 1, "ordres": 1, "backtests": 1, "agent": 1, "concours": 1},
    "Analyste (démo)": {"stress tests": 1, "backtests": 1},
    "Formateur (démo)": {"parties de scénario": 1},
    "Admin (démo)": {},
    "Débutant (démo)": {"portefeuilles": 1},
}
DEMO_DATA_SQL = """
with demo as (select id, display_name from core.users where display_name in ({names}))
select json_object_agg(d.display_name, json_build_object(
  'portefeuilles', (select count(*) from core.portfolios p where p.owner_id = d.id),
  'ordres', (select count(*) from core.orders o where o.owner_id = d.id),
  'backtests', (select count(*) from market.backtests b where b.owner_id = d.id),
  'parties de scénario', (select count(*) from market.scenario_runs s where s.owner_id = d.id),
  'agent', (select count(*) from ai.agent_runs a where a.owner_id = d.id),
  'stress tests', (select count(*) from risklab.stress_test_runs r where r.owner_id = d.id),
  'concours', (select count(*) from core.competition_entries c where c.user_id = d.id)
)) from demo d
"""
SHARED_DATA_SQL = """
select json_build_object(
  'concours', (select count(*) from core.competitions),
  'mode', (select mode from market.engine_settings where id = 1),
  'horaires appliqués',
    (select is_session_schedule_enforced from market.engine_settings where id = 1)
)
"""
# Garde de provenance (ADR-107 D5) sur les dernières 24 heures : aucune exécution à un prix d'un
# autre mode que son ordre
PROVENANCE_GUARD_SQL = """
select count(*) from core.executions e join core.orders o on o.id = e.order_id
where e.executed_at >= now() - interval '1 day' and e.price_source is not null
  and case e.price_source when 'COMPUTED_FROM_CURVE' then 'REAL_DELAYED' else e.price_source end
      <> coalesce(o.price_mode, 'REAL_DELAYED')
"""
# Dernière séance de chaque historique réel (Yahoo Finance, obligations calculées) : EXT-242
# Seuls les instruments qui cotent encore : le fil des prix réels a une séance terminée plus récente
# (un titre retiré de la cote n'a plus de séance à ajouter)
REAL_HISTORY_SQL = """
select json_build_object(
  'total', count(*),
  'suivis', coalesce(json_agg(h.last_day) filter (where exists (
    select 1 from market.candles c
    where c.symbol = h.symbol and c.timeframe = 'D1' and c.series = 'REAL'
      and c.open_time::date > h.last_day and c.open_time < date_trunc('day', now()))), '[]'))
from market.history_ranges h
where h.source in ('YAHOO_FINANCE', 'COMPUTED_FROM_CURVE')
"""
MAX_LATE_BUSINESS_DAYS = 2
# Le concours montré : en cours, publié, avec des inscrits (EXT-242) ; le titre, la fin, les inscrits
RUNNING_COMPETITION_SQL = """
select coalesce(json_agg(json_build_object(
  'titre', c.title, 'fin', c.ends_at,
  'inscrits', (select count(*) from core.competition_entries e where e.competition_id = c.id))
  order by c.ends_at desc), '[]')
from core.competitions c
where c.published_at is not null and c.starts_at <= now() and c.ends_at > now()
"""
MIN_COMPETITION_ENTRANTS = 2
# Sessions ouvertes par compte de démonstration (V-30 : 978 sur l'administrateur) ; au-delà, la liste
# du profil est trop longue pour être montrée
DEMO_SESSIONS_SQL = """
select coalesce(json_object_agg(u.display_name, sessions.open), '{{}}')
from core.users u
join (select user_id, count(distinct family_id) as open from core.refresh_tokens
      where revoked_at is null and expires_at > now() group by user_id) sessions
  on sessions.user_id = u.id
where u.display_name in ({names})
"""
MAX_DEMO_SESSIONS = 10
SATURDAY = 5
BACKUP_FILES = ["docs/rapport/demo.webm", "docs/rapport/presentation.pptx"]


@dataclass
class Check:
    name: str
    is_ok: bool
    detail: str
    is_blocking: bool = True


def run(command: list[str], stdin: str | None = None) -> tuple[int, str]:
    completed = subprocess.run(  # noqa: S603 — commandes fixes, aucune saisie extérieure
        command, cwd=ROOT, input=stdin, capture_output=True, text=True, check=False
    )
    return completed.returncode, completed.stdout.strip()


def sql(query: str) -> str:
    code, output = run(
        [
            "docker",
            "compose",
            "exec",
            "-T",
            "postgres",
            "sh",
            "-c",
            'psql -X -q -t -A -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
        ],
        stdin=query,
    )
    if code != 0:
        raise RuntimeError("PostgreSQL ne répond pas")
    return output


def demo_password() -> str:
    env_file = ROOT / ".env"
    if not env_file.is_file():
        return ""
    for line in env_file.read_text(encoding="utf-8").splitlines():
        if line.startswith("DEMO_ACCOUNTS_PASSWORD="):
            return line.split("=", 1)[1].strip()
    return ""


def http_opener() -> urllib.request.OpenerDirector:
    # Certificat autosigné du poste de développement : la démonstration locale le connaît
    context = ssl.create_default_context()
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE
    return urllib.request.build_opener(
        urllib.request.HTTPSHandler(context=context),
        urllib.request.HTTPCookieProcessor(CookieJar()),
    )


def http(
    method: str,
    path: str,
    body: dict | None = None,
    *,
    opener: urllib.request.OpenerDirector | None = None,
) -> int:
    client = http_opener() if opener is None else opener
    request = urllib.request.Request(  # noqa: S310 — adresse locale fixe
        f"{BASE}{path}",
        method=method,
        data=None if body is None else json.dumps(body).encode(),
        headers={"Content-Type": "application/json"},
    )
    try:
        with client.open(request, timeout=REQUEST_TIMEOUT_S) as response:
            return response.status
    except urllib.error.HTTPError as error:
        return error.code
    except (urllib.error.URLError, TimeoutError):
        return 0


def machine_checks() -> list[Check]:
    one_minute = os.getloadavg()[0]
    free_gb = shutil.disk_usage("/").free / BYTES_PER_GB
    code, playwright = run(["pgrep", "-f", "playwright test"])
    return [
        Check(
            "Charge de la machine",
            one_minute < MAX_LOAD_ONE_MINUTE,
            f"{one_minute:.1f} sur 1 minute (moins de {MAX_LOAD_ONE_MINUTE:.0f} attendu) ; "
            "fermer les autres projets si elle reste haute",
            is_blocking=False,
        ),
        Check(
            "Disque",
            free_gb >= MIN_FREE_DISK_GB,
            f"{free_gb:.1f} Go libres ({MIN_FREE_DISK_GB} Go au moins)",
        ),
        Check(
            "Aucune série de tests en cours",
            code != 0 or playwright == "",
            "une série de parcours change le mode du moteur et les horaires : l'arrêter avant",
        ),
    ]


def service_checks() -> list[Check]:
    code, output = run(["docker", "compose", "ps", "--format", "json"])
    if code != 0:
        return [
            Check(
                "Services Docker",
                False,
                "Docker ne répond pas : lancer Docker Desktop, puis task up",
            )
        ]
    rows = [json.loads(line) for line in output.splitlines() if line.strip()]
    unhealthy = [row["Service"] for row in rows if row.get("Health") not in ("healthy", "")]
    stopped = [row["Service"] for row in rows if row.get("State") != "running"]
    return [
        Check(
            "Services démarrés",
            len(rows) > 0 and not stopped,
            f"{len(rows)} services ; arrêtés : {', '.join(stopped) or 'aucun'}",
        ),
        Check(
            "Services en bonne santé",
            not unhealthy,
            f"en difficulté : {', '.join(unhealthy) or 'aucun'}",
        ),
        Check("Site en HTTPS", http("GET", "/healthz") == HTTP_OK, f"{BASE}/healthz"),
        Check("API par le gateway", http("GET", "/api/v1/health") == HTTP_OK, "/api/v1/health"),
        Check(
            "Page publique des marchés",
            http("GET", "/api/v1/market/public/figures") == HTTP_OK,
            "/api/v1/market/public/figures",
        ),
    ]


def account_checks() -> list[Check]:
    password = demo_password()
    if password == "":
        return [Check("Mot de passe des comptes", False, ".env absent ou sans DEMO_ACCOUNTS_PASSWORD")]
    checks = []
    for name, email in DEMO_ACCOUNTS.items():
        opener = http_opener()
        status = http(
            "POST", "/api/v1/auth/login", {"email": email, "password": password}, opener=opener
        )
        if status != HTTP_OK:
            checks.append(Check(f"Connexion « {name} »", False, f"{email} : réponse {status}"))
            continue
        logout = http("POST", "/api/v1/auth/logout", opener=opener)
        checks.append(
            Check(
                f"Connexion « {name} »",
                logout == HTTP_NO_CONTENT,
                f"{email} : connexion {status}, déconnexion {logout}",
            )
        )
    return checks


def last_completed_weekday(today: date) -> date:
    """La dernière journée de semaine terminée avant `today` (un lundi : le vendredi)."""
    day = today - timedelta(days=1)
    while day.weekday() >= SATURDAY:
        day -= timedelta(days=1)
    return day


def business_days_after(earlier: date, later: date) -> int:
    days = 0
    day = earlier + timedelta(days=1)
    while day <= later:
        days += day.weekday() < SATURDAY
        day += timedelta(days=1)
    return days


def history_check(last_days: list[date], today: date, total: int | None = None) -> Check:
    """L'historique réel est-il à jour ? En retard : dernière séance à plus de 2 jours ouvrés de
    la dernière journée de semaine terminée (même règle que la supervision, EXT-242).
    `last_days` : les instruments qui cotent encore ; `total` : tous ceux qui ont un historique."""
    count = len(last_days) if total is None else total
    reference = last_completed_weekday(today)
    late = [day for day in last_days if business_days_after(day, reference) > MAX_LATE_BUSINESS_DAYS]
    if not late:
        return Check(
            "Historique réel à jour",
            count > 0,
            f"{count} instruments, dernière séance attendue le {reference:%d/%m/%Y}"
            if count > 0
            else "aucun historique réel : task data:download puis task data:import",
        )
    noun = "instruments" if len(late) > 1 else "instrument"
    return Check(
        "Historique réel à jour",
        False,
        f"{len(late)} {noun} sur {count} en retard de plus de 2 jours ouvrés "
        f"(le plus ancien au {min(late):%d/%m/%Y}) : regarder official-data "
        "(docker compose logs official-data)",
    )


def competition_check(running: list[dict[str, Any]]) -> Check:
    """Un concours en cours, avec au moins 2 inscrits, à montrer dans l'Arène (EXT-242)."""
    shown = [item for item in running if int(item["inscrits"]) >= MIN_COMPETITION_ENTRANTS]
    if not shown:
        return Check(
            "Concours en cours avec des inscrits",
            False,
            "aucun : task seed en ouvre un, d'un mois, et y inscrit les comptes de démonstration",
        )
    best = shown[0]
    ends = datetime.fromisoformat(str(best["fin"]))
    return Check(
        "Concours en cours avec des inscrits",
        True,
        f"« {best['titre']} », {best['inscrits']} inscrits, jusqu'au {ends:%d/%m/%Y à %H:%M} (UTC)",
    )


def sessions_check(open_sessions: dict[str, int]) -> Check:
    """Les sessions ouvertes de chaque compte de démonstration : la liste du profil reste courte."""
    long_lists = {name: count for name, count in open_sessions.items() if count > MAX_DEMO_SESSIONS}
    if not long_lists:
        return Check(
            "Sessions des comptes de démonstration",
            True,
            f"au plus {MAX_DEMO_SESSIONS} par compte",
            is_blocking=False,
        )
    listed = ", ".join(f"{name} {count}" for name, count in sorted(long_lists.items()))
    return Check(
        "Sessions des comptes de démonstration",
        False,
        f"listes trop longues ({listed}) : vérifier les appareils dans Profil › Sessions actives",
        is_blocking=False,
    )


def session_hours_check(*, is_enforced: bool) -> Check:
    """Les horaires de séance : ce qui a été vu, et quoi faire seulement s'il le faut."""
    if is_enforced:
        return Check(
            "Horaires de séance appliqués",
            True,
            "appliqués : un ordre au marché part sur une place ouverte",
            is_blocking=False,
        )
    return Check(
        "Horaires de séance appliqués",
        False,
        "ignorés, « Ouverts maintenant » compterait tout le catalogue : les rétablir "
        "(task up sans MARKET_SESSION_HOURS) et trader sur une place ouverte",
        is_blocking=False,
    )


def data_checks() -> list[Check]:
    names = ", ".join(f"'{name}'" for name in DEMO_ACCOUNTS)
    counts = json.loads(sql(DEMO_DATA_SQL.format(names=names)) or "{}")
    shared = json.loads(sql(SHARED_DATA_SQL))
    guard = sql(PROVENANCE_GUARD_SQL)
    history = json.loads(sql(REAL_HISTORY_SQL) or '{"total": 0, "suivis": []}')
    checks = [
        Check(
            "Mode du moteur",
            shared["mode"] == EXPECTED_MODE,
            f"{shared['mode']} ({EXPECTED_MODE} attendu : prix réels différés)",
        ),
        session_hours_check(is_enforced=bool(shared["horaires appliqués"])),
        competition_check(json.loads(sql(RUNNING_COMPETITION_SQL) or "[]")),
        sessions_check(json.loads(sql(DEMO_SESSIONS_SQL.format(names=names)) or "{}")),
        history_check(
            [date.fromisoformat(day) for day in history["suivis"]],
            datetime.now(timezone.utc).date(),
            int(history["total"]),
        ),
        Check(
            "Garde de provenance (24 h)",
            guard == "0",
            f"{guard} exécution(s) à un prix d'un autre mode",
        ),
    ]
    for account, required in REQUIRED_DEMO_DATA.items():
        found = counts.get(account, {})
        missing = [
            f"{what} ({found.get(what, 0)} < {minimum})"
            for what, minimum in required.items()
            if found.get(what, 0) < minimum
        ]
        detail = (
            ", ".join(f"{what} {count}" for what, count in found.items() if count)
            or "aucune donnée"
        )
        checks.append(
            Check(
                f"Données de « {account} »",
                account in counts and not missing,
                f"manque : {', '.join(missing)}" if missing else detail,
            )
        )
    return checks


def backup_checks() -> list[Check]:
    return [
        Check(
            f"Plan B : {path}",
            (ROOT / path).is_file() and (ROOT / path).stat().st_size > 0,
            "git checkout -- " + path + " s'il manque",
        )
        for path in BACKUP_FILES
    ]


def main() -> int:
    checks = machine_checks() + service_checks() + account_checks()
    try:
        checks += data_checks()
    except RuntimeError as error:
        checks.append(Check("Base de données", False, str(error)))
    checks += backup_checks()
    for check in checks:
        mark = "ok " if check.is_ok else ("!! " if check.is_blocking else "~~ ")
        print(f"{mark} {check.name} — {check.detail}")
    blocking = [check for check in checks if not check.is_ok and check.is_blocking]
    warnings = [check for check in checks if not check.is_ok and not check.is_blocking]
    print()
    print("À faire à la main : VS Code ouvert, panneau Ports, port 5443 public (le tunnel).")
    if blocking:
        names = ", ".join(check.name for check in blocking)
        print(f"PAS PRÊT : {len(blocking)} point(s) bloquant(s) — {names}.")
        return 1
    print("prêt" + (f" (à surveiller : {', '.join(c.name for c in warnings)})" if warnings else ""))
    return 0


if __name__ == "__main__":
    sys.exit(main())
