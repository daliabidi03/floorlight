"""Mesure Dali sur de vraies conversations à plusieurs tours (ADR-078), sur la plateforme démarrée.

Chaque conversation est rejouée tour après tour, avec la page ouverte et l'historique (les messages
précédents et la source de chaque réponse précédente), comme le fait l'interface. Une réponse est
« juste et utile » si :
- sa nature fait partie des natures attendues (réponse, données du compte, salutation, refus…) ;
- pour une réponse tirée du site (ANSWER), la source principale citée fait partie des sources
  attendues ;
- elle est dans la langue du message : la langue annoncée, et, pour une réponse rédigée (ANSWER,
  GENERAL), le texte lui-même (mots outils). Règle de l'utilisateur du 14/11/2026 : à un message en
  derja, Dali répond en derja simple si elle reste naturelle, sinon en français simple ; les deux
  comptent, et le rapport dit combien de réponses à la derja sont écrites en derja.

Le même script sert avant et après la refonte. Rien de secret n'est affiché : le mot de passe des
comptes de démonstration est lu dans .env.

    uv run --no-project --python 3.14 python -I infra/scripts/measure_dali_conversations.py \
        .env services/core-api/src/test/resources/dali/conversations.json rapport.md
"""

import http.client
import json
import math
import os
import sys
import time
from pathlib import Path
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parent))

from measure_dali_live import (
    ACCOUNTS,
    BASE,
    CONTEXT,
    ROUTE,
    call,
    environment,
    is_faithful,
    language_of,
)

# Le nombre de messages précédents que l'interface envoie (DaliController.MAX_HISTORY)
MAX_HISTORY = 6
# La langue écrite acceptée pour chaque langue de message (règle du 14/11/2026 pour la derja)
ACCEPTED_WRITTEN = {"fr": {"fr"}, "en": {"en"}, "derja": {"derja", "fr"}}
UNAUTHORIZED = 401
# Les natures dont le texte est rédigé pour ce message : leur langue se lit dans le texte
WRITTEN_KINDS = {"ANSWER", "GENERAL"}
# Une pause entre deux messages : le quota du fournisseur se compte par minute. Avant la refonte, un
# appel au modèle par message (1 s) ; après (ADR-078 D7), deux appels, 4 000 jetons environ en tout,
# 8 000 jetons par minute et par modèle : DALI_PAUSE_SECONDS=35 (12 s saturaient le quota, essai 1)
PAUSE_SECONDS = float(os.environ.get("DALI_PAUSE_SECONDS", "1.0"))
# La réponse au fur et à mesure (EXT-117, ADR-084) : DALI_STREAM=1 mesure aussi, pour chaque tour,
# le temps jusqu'à ce que Dali dise ce qu'il lit, et jusqu'à la réponse vérifiée
IS_STREAM = os.environ.get("DALI_STREAM", "") == "1"
# La mesure finale (EXT-120) : chaque tour, son résultat et ce que Dali a rendu, pour le test qui la
# rejoue sans fournisseur (DaliReplayIntegrationTest) ; vide : rien n'est écrit
TURNS_FILE = os.environ.get("DALI_RECORD_TURNS", "")
STREAM_ROUTE = ROUTE + "/stream"
PERCENTILE = 95
STREAM_TIMEOUT_SECONDS = 60


def call_stream(body: dict, token: str) -> tuple[int, dict, float | None, float]:
    """La question par le flux : statut, réponse, secondes jusqu'aux passages lus, puis à la fin."""
    address = urlsplit(BASE)
    connection = http.client.HTTPSConnection(
        address.hostname or "localhost",
        address.port,
        context=CONTEXT,
        timeout=STREAM_TIMEOUT_SECONDS,
    )
    headers = {
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "Authorization": "Bearer " + token,
    }
    start = time.monotonic()
    reading_at: float | None = None
    reply: dict = {}
    connection.request("POST", STREAM_ROUTE, body=json.dumps(body), headers=headers)
    response = connection.getresponse()
    if response.status != 200:
        connection.close()
        return response.status, {}, None, time.monotonic() - start
    name = ""
    for raw in response:
        line = raw.decode("utf-8").rstrip("\r\n")
        if line.startswith("event:"):
            name = line[len("event:") :].strip()
        elif line.startswith("data:"):
            data = json.loads(line[len("data:") :])
            if name == "progress" and data.get("stage") == "READING" and reading_at is None:
                reading_at = time.monotonic() - start
            elif name == "answer":
                reply = data
            elif name == "problem":
                connection.close()
                return 500, {}, reading_at, time.monotonic() - start
    connection.close()
    return 200, reply, reading_at, time.monotonic() - start


def percentile(values: list[float], rank: int = PERCENTILE) -> float:
    """Le centile par la méthode du rang le plus proche : la valeur sous laquelle tombent rank %."""
    ordered = sorted(values)
    return ordered[max(0, math.ceil(rank / 100 * len(ordered)) - 1)]


def evaluate(turn: dict, reply: dict) -> dict:
    expect = turn["expect"]
    kind = reply.get("kind", "")
    cited = (reply.get("answer") or {}).get("id", "")
    is_kind_right = kind in expect["kinds"]
    is_source_right = kind != "ANSWER" or "sources" not in expect or cited in expect["sources"]
    is_language_announced = reply.get("language") == expect["language"]
    is_written = kind in WRITTEN_KINDS
    written_language = language_of(reply.get("message", ""))
    is_text_in_language = not is_written or written_language in ACCEPTED_WRITTEN[expect["language"]]
    return {
        "success": all(
            (is_kind_right, is_source_right, is_language_announced, is_text_in_language)
        ),
        "kind": kind,
        "cited": cited,
        "engine": reply.get("engine", ""),
        "is_written": is_written,
        "in_language": is_text_in_language,
        "is_derja_written": is_written and expect["language"] == "derja",
        "in_derja": is_written and written_language == "derja",
        "faithful": is_faithful(reply) if kind == "ANSWER" else True,
        "why": ", ".join(
            reason
            for reason, is_wrong in (
                (f"nature {kind}, attendue {'/'.join(expect['kinds'])}", not is_kind_right),
                (f"source {cited or 'aucune'}", not is_source_right),
                (f"langue annoncée {reply.get('language')}", not is_language_announced),
                ("texte dans une autre langue", not is_text_in_language),
            )
            if is_wrong
        ),
    }


def login(env: dict[str, str]) -> dict[str, str]:
    tokens = {}
    for persona, email in ACCOUNTS.items():
        status, answer = call(
            "/api/v1/auth/login", {"email": email, "password": env["DEMO_ACCOUNTS_PASSWORD"]}
        )
        if status != 200:
            raise SystemExit(f"connexion {persona} refusée : {status}")
        tokens[persona] = answer["accessToken"]
    return tokens


def ask(body: dict, token: str) -> tuple[int, dict, dict]:
    """Une question, par la route classique ou par le flux ; avec ses temps dans le second cas."""
    if not IS_STREAM:
        status, reply = call(ROUTE, body, token)
        return status, reply, {}
    status, reply, reading, total = call_stream(body, token)
    return status, reply, {"reading_seconds": reading, "answer_seconds": total}


def replay(conversation: dict, env: dict[str, str], tokens: dict[str, str]) -> list[dict]:
    history: list[dict] = []
    outcomes = []
    persona = conversation["persona"]
    for index, turn in enumerate(conversation["turns"], start=1):
        body = {
            "question": turn["message"],
            "page": conversation["page"],
            "history": history[-MAX_HISTORY:],
        }
        status, reply, timing = ask(body, tokens[persona])
        if status == UNAUTHORIZED:
            # Le jeton d'accès dure 15 minutes ; une mesure espacée dure plus (essai 1, 14/11/2026)
            tokens.update(login(env))
            status, reply, timing = ask(body, tokens[persona])
        outcome = (
            evaluate(turn, reply)
            if status == 200
            else {
                "success": False,
                "kind": f"HTTP {status}",
                "cited": "",
                "engine": "",
                "is_written": False,
                "in_language": False,
                "faithful": True,
                "why": f"HTTP {status}",
            }
        )
        outcome |= {
            "id": f"{conversation['id']}.{index}",
            "conversation": conversation["id"],
            "persona": persona,
            "page": conversation["page"],
            "message": turn["message"],
            "language": reply.get("language", "") if status == 200 else "",
        } | timing
        outcomes.append(outcome)
        history.append({"question": turn["message"], "answerSource": outcome["cited"] or None})
        time.sleep(PAUSE_SECONDS)
    return outcomes


def timing_lines(outcomes: list[dict]) -> list[str]:
    """Les temps du flux (EXT-117) : objectifs 2 s pour les passages lus, 6 s pour la réponse."""
    answers = [o["answer_seconds"] for o in outcomes if o.get("answer_seconds") is not None]
    readings = [o["reading_seconds"] for o in outcomes if o.get("reading_seconds") is not None]
    if not answers:
        return []
    lines = [
        f"- Réponse complète, {PERCENTILE}e centile : {percentile(answers):.2f} s "
        f"(objectif 6 s ; {len(answers)} tours)"
    ]
    if readings:
        lines.append(
            f"- Premiers passages lus, {PERCENTILE}e centile : {percentile(readings):.2f} s "
            f"(objectif 2 s ; {len(readings)} tours cherchés dans le site)"
        )
    return lines


def report(outcomes: list[dict], conversations: int) -> list[str]:
    total = len(outcomes)
    written = [outcome for outcome in outcomes if outcome["is_written"]]
    answers = [outcome for outcome in outcomes if outcome["kind"] == "ANSWER"]
    derja = [outcome for outcome in outcomes if outcome.get("is_derja_written")]
    lines = [
        f"- Conversations : {conversations} ; réponses attendues : {total}",
        f"- **Justes et utiles : {sum(o['success'] for o in outcomes)} sur {total}, "
        f"soit {100 * sum(o['success'] for o in outcomes) / total:.1f} %**",
        f"- Rédigées par le modèle : {sum(o['engine'] == 'MODEL' for o in outcomes)} sur {total}",
        f"- Texte rédigé dans la langue du message : "
        f"{sum(o['in_language'] for o in written)} sur {len(written)}",
        f"- Réponses à la derja écrites en derja : "
        f"{sum(o['in_derja'] for o in derja)} sur {len(derja)} (les autres en français simple)",
        f"- Fidèles (aucun nombre absent des passages cités) : "
        f"{sum(o['faithful'] for o in answers)} sur {len(answers)}",
        *timing_lines(outcomes),
        "",
        "| Tour | Message | Juste et utile | Nature | Source | Moteur | Pourquoi |",
        "|---|---|---|---|---|---|---|",
    ]
    lines += [
        f"| {o['id']} | {o['message'].replace('|', '/')} | "
        f"{'oui' if o['success'] else 'non'} | {o['kind']} | "
        f"{o['cited'] or '—'} | {o['engine'] or '—'} | {o['why'] or '—'} |"
        for o in outcomes
    ]
    return lines


def main() -> int:
    env = environment(Path(sys.argv[1]))
    conversations = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))["conversations"]
    tokens = login(env)
    outcomes = [
        outcome for conversation in conversations for outcome in replay(conversation, env, tokens)
    ]
    lines = report(outcomes, len(conversations))
    if TURNS_FILE:
        kept = ("id", "conversation", "persona", "page", "message", "success", "kind", "cited")
        turns = [
            {key: outcome[key] for key in kept} | {"language": outcome["language"]}
            for outcome in outcomes
        ]
        Path(TURNS_FILE).write_text(
            json.dumps(turns, ensure_ascii=False, indent=1) + "\n", encoding="utf-8"
        )
    Path(sys.argv[3]).write_text("\n".join(lines) + "\n", encoding="utf-8")
    sys.stdout.write("\n".join(lines[:5]) + "\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
