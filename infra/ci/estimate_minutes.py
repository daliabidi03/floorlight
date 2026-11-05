"""Estime les minutes de GitHub Actions d'un mois, en rejouant les vraies exécutions (ADR-032 D5).

Pour chaque exécution de la CI déjà passée, ce script relit les fichiers modifiés et la durée réelle
de chaque job, puis compte ce que la nouvelle organisation aurait lancé. GitHub arrondit chaque job
à la minute supérieure : le calcul fait de même.

Utilisation (depuis la racine du dépôt) :
    GH_TOKEN=... python3 infra/ci/estimate_minutes.py --since 2026-10-28 --until 2026-11-05
"""

import argparse
import json
import math
import statistics
import subprocess
from dataclasses import dataclass
from datetime import UTC, date, datetime

from select_jobs import JobSelection, select_jobs

REPOSITORY = "daliabidi03/floorlight"
BILLED_DAYS_IN_MONTH = 30
SELECTION_JOB_MINUTES = 1
FRESHNESS_JOB_MINUTES = 1
STACK_JOB_NAME = "Plateforme réelle — images et parcours"
LINKS_RUNS_PER_MONTH = 4
LINKS_JOB_MINUTES = 2
COMPLETE_STACK_MINUTES = 30
RECENT_STACK_RUNS = 5
MONTHLY_BUDGET_MINUTES = 3000
PULL_REQUEST_RUNS_SCENARIOS = (20, 30, 40)


@dataclass(frozen=True)
class PastRun:
    """Une exécution passée : ce qu'elle a coûté et ce qu'elle aurait coûté."""

    created_at: datetime
    head_sha: str
    event: str
    minutes_by_job: dict[str, int]
    changed_files: list[str] | None


def _api(path: str) -> dict:
    output = subprocess.run(
        ["gh", "api", f"repos/{REPOSITORY}/{path}"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout
    return json.loads(output)


def _billed_minutes(started_at: str, completed_at: str) -> int:
    started = datetime.fromisoformat(started_at)
    completed = datetime.fromisoformat(completed_at)
    return max(1, math.ceil((completed - started).total_seconds() / 60))


def _changed_files(base: str, head: str) -> list[str] | None:
    try:
        comparison = _api(f"compare/{base}...{head}?per_page=100")
    except subprocess.CalledProcessError:
        return None
    if comparison["total_commits"] and len(comparison["files"]) >= 300:
        return None
    return [changed["filename"] for changed in comparison["files"]]


def _runs_between(since: str, until: str) -> list[dict]:
    runs: list[dict] = []
    page = 1
    while True:
        batch = _api(
            f"actions/workflows/ci.yml/runs?per_page=100&page={page}&created={since}..{until}"
        )["workflow_runs"]
        runs.extend(batch)
        if len(batch) < 100:
            return runs
        page += 1


def _read_past_runs(since: str, until: str) -> list[PastRun]:
    past_runs: list[PastRun] = []
    previous_main_sha: str | None = None
    for run in sorted(_runs_between(since, until), key=lambda found: found["created_at"]):
        jobs = _api(f"actions/runs/{run['id']}/jobs?per_page=100")["jobs"]
        finished = [job for job in jobs if job["started_at"] and job["completed_at"]]
        minutes = {
            job["name"]: _billed_minutes(job["started_at"], job["completed_at"]) for job in finished
        }
        base: str | None = None
        if run["event"] == "pull_request" and run["pull_requests"]:
            base = run["pull_requests"][0]["base"]["sha"]
        elif run["event"] == "push":
            base = previous_main_sha
            previous_main_sha = run["head_sha"]
        changed = None if base is None else _changed_files(base, run["head_sha"])
        past_runs.append(
            PastRun(
                created_at=datetime.fromisoformat(run["created_at"]).astimezone(UTC),
                head_sha=run["head_sha"],
                event=run["event"],
                minutes_by_job=minutes,
                changed_files=changed,
            )
        )
    return past_runs


def _is_selected(job_name: str, selection: JobSelection) -> bool:
    if job_name == "Interface web":
        return selection.has_web
    if job_name.startswith("Python — "):
        return job_name.removeprefix("Python — ") in selection.python_projects
    if job_name.startswith("Java — "):
        return job_name.removeprefix("Java — ") in selection.java_services
    return False


def _new_cost(run: PastRun) -> int:
    if run.changed_files is None:
        selection = select_jobs(["inconnu"])
    else:
        selection = select_jobs(run.changed_files)
    selected = sum(
        minutes
        for job_name, minutes in run.minutes_by_job.items()
        if _is_selected(job_name, selection)
    )
    return SELECTION_JOB_MINUTES + selected


def _stack_minutes(runs: list[PastRun]) -> int:
    """Durée récente : le job s'allonge à chaque phase, sa médiane sur tout l'historique ment."""
    durations = [
        run.minutes_by_job[STACK_JOB_NAME]
        for run in runs
        if run.minutes_by_job.get(STACK_JOB_NAME, 0) >= COMPLETE_STACK_MINUTES
    ]
    return round(statistics.median(durations[-RECENT_STACK_RUNS:]))


def _days_with_main_push(runs: list[PastRun]) -> set[date]:
    return {run.created_at.date() for run in runs if run.event == "push"}


def _per_month(minutes: float, observed_days: int) -> int:
    return round(minutes * BILLED_DAYS_IN_MONTH / observed_days)


def _print_estimate(runs: list[PastRun], observed_days: int) -> None:
    old_cost = sum(sum(run.minutes_by_job.values()) for run in runs)
    pull_request_runs = [run for run in runs if run.event == "pull_request"]
    average_pull_request_run = statistics.mean(_new_cost(run) for run in pull_request_runs)
    main_pushes = sum(run.event == "push" for run in runs)
    stack_minutes = _stack_minutes(runs)
    active_days = len(_days_with_main_push(runs))
    stack_per_month = _per_month(active_days * stack_minutes, observed_days)
    # Une fusion déjà vérifiée en PR ne repasse que par le job de sélection (ADR-032 D3)
    main_per_month = _per_month(main_pushes * SELECTION_JOB_MINUTES, observed_days)
    fixed = BILLED_DAYS_IN_MONTH * FRESHNESS_JOB_MINUTES + LINKS_RUNS_PER_MONTH * LINKS_JOB_MINUTES
    print(f"Exécutions rejouées : {len(runs)} sur {observed_days} jours")
    print(f"Ancienne organisation : {_per_month(old_cost, observed_days)} minutes par mois")
    print(f"Job plateforme récent : {stack_minutes} min, main modifiée {active_days} jours")
    print(f"Plateforme réelle quotidienne : {stack_per_month}")
    print(f"Sélection sur main : {main_per_month}")
    print(f"Contrôle quotidien et liens officiels : {fixed}")
    print(f"Coût moyen d'un passage de PR : {average_pull_request_run:.0f} min")
    for runs_per_month in PULL_REQUEST_RUNS_SCENARIOS:
        pull_requests = round(runs_per_month * average_pull_request_run)
        total = stack_per_month + main_per_month + fixed + pull_requests
        print(f"{runs_per_month} passages de PR par mois : {total} minutes")
    room = MONTHLY_BUDGET_MINUTES - stack_per_month - main_per_month - fixed
    print(f"Passages de PR possibles dans le budget : {room / average_pull_request_run:.0f}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--since", required=True, help="Premier jour, AAAA-MM-JJ")
    parser.add_argument("--until", required=True, help="Dernier jour, AAAA-MM-JJ")
    arguments = parser.parse_args()
    first_day = date.fromisoformat(arguments.since)
    last_day = date.fromisoformat(arguments.until)
    observed_days = (last_day - first_day).days + 1
    _print_estimate(_read_past_runs(arguments.since, arguments.until), observed_days)


if __name__ == "__main__":
    main()
