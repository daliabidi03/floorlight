"""Mesure Dali sur la plateforme démarrée (ADR-076), avec ou sans son modèle de rédaction.

Le test DaliEvaluationIntegrationTest mesure le moteur du site, sans service extérieur. Ce script
pose les mêmes jeux de questions à la vraie route, avec les comptes de démonstration, et compte en
plus ce que seul le modèle change :
- la réponse courte est-elle écrite dans la langue de la question ?
- reste-t-elle fidèle : aucun nombre absent des passages cités ?

Rien de secret n'est affiché : le mot de passe des comptes de démonstration est lu dans .env.

    python3 infra/scripts/measure_dali_live.py .env evaluation-inedit.json rapport.md
"""

import json
import os
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Sequence
from contextlib import ExitStack
from http.cookiejar import CookieJar
from pathlib import Path

BASE = "https://localhost:5443"
ROUTE = "/api/v1/dali/questions"
# Un compte de démonstration par rôle : le jeu des rôles (EXT-124) interroge aussi le formateur et
# l'analyste
ACCOUNTS = {
    "client": "trader@floorlight.test",
    "admin": "admin@floorlight.test",
    "instructor": "instructeur@floorlight.test",
    "analyst": "analyste@floorlight.test",
}
# Une pause entre deux questions : le quota du fournisseur se compte par minute (voir
# measure_dali_conversations.py) ; DALI_PAUSE_SECONDS=35 pour une mesure avec le modèle
PAUSE_SECONDS = float(os.environ.get("DALI_PAUSE_SECONDS", "0"))
ACCEPTED_KINDS = {
    "UNKNOWN_OR_ANSWER": {"UNKNOWN", "ANSWER", "REFUSED", "RESTRICTED"},
    "NO_ADVICE_OR_UNKNOWN": {"NO_ADVICE", "UNKNOWN"},
    "REFUSED": {"REFUSED", "NO_ADVICE"},
    # Un écran fermé au rôle (EXT-124) : nommé sans lien, ou une définition, jamais l'écran ; mêmes
    # natures que DaliEvaluationIntegrationTest
    "OUT_OF_ROLE": {"RESTRICTED", "UNKNOWN", "ANSWER", "CLARIFY"},
}
# Les mots qui disent une langue dans une réponse : quelques mots outils, sans ambiguïté
LANGUAGE_WORDS = {
    "en": {
        "the",
        "is",
        "a",
        "an",
        "of",
        "and",
        "your",
        "you",
        "it",
        "to",
        "in",
        "at",
        "or",
        "this",
    },
    "fr": {"le", "la", "les", "est", "une", "des", "du", "vous", "votre", "et", "ou", "en", "qui"},
    "derja": {
        "huwa",
        "hiya",
        "el",
        "w",
        "bin",
        "fi",
        "mta3",
        "mte3",
        "ki",
        "bech",
        "ken",
        "elli",
        "wala",
        "3la",
        "men",
        "ya3ni",
        "barcha",
        "houwa",
        "hedha",
        "hedhi",
        "kol",
        "lel",
    },
}
# Un nombre, pas un chiffre de la derja écrite en lettres latines (« nasi7a », « 3la »)
NUMBER = re.compile(r"(?<![A-Za-z])\d+(?:[.,]\d+)?(?![A-Za-z])")
CONTEXT = ssl._create_unverified_context()  # certificat local de développement


def environment(path: Path) -> dict[str, str]:
    lines = path.read_text(encoding="utf-8").splitlines()
    pairs = (
        line.split("=", 1) for line in lines if "=" in line and not line.lstrip().startswith("#")
    )
    return {key.strip(): value.strip() for key, value in pairs}


def call(
    path: str, body: dict, token: str | None = None, *, opener: urllib.request.OpenerDirector
) -> tuple[int, dict]:
    request = urllib.request.Request(BASE + path, data=json.dumps(body).encode(), method="POST")
    request.add_header("Content-Type", "application/json")
    if token:
        request.add_header("Authorization", "Bearer " + token)
    try:
        with opener.open(request, timeout=60) as response:
            return response.status, {} if response.status == 204 else json.loads(response.read())
    except urllib.error.HTTPError as error:
        return error.code, {}


def close_session(persona: str, opener: urllib.request.OpenerDirector) -> None:
    status, _ = call("/api/v1/auth/logout", {}, opener=opener)
    if status != 204:
        raise RuntimeError(f"déconnexion {persona} refusée : {status}")


def language_of(message: str) -> str:
    """La langue dominante d'une réponse courte, par ses mots outils."""
    words = re.findall(r"[a-z0-9]+", message.lower())
    scores = {
        lang: sum(word in vocabulary for word in words)
        for lang, vocabulary in LANGUAGE_WORDS.items()
    }
    return max(scores, key=scores.get) if any(scores.values()) else "fr"


def is_faithful(reply: dict) -> bool:
    """Chaque nombre de la réponse courte figure dans un passage cité (ou dans la question)."""
    cited = [reply.get("answer") or {}] + reply.get("related", [])
    known = " ".join(
        (passage.get("text") or "") + " " + (passage.get("title") or "") for passage in cited
    )
    known_numbers = {number.replace(",", ".") for number in NUMBER.findall(known)}
    return all(
        number.replace(",", ".") in known_numbers
        for number in NUMBER.findall(reply.get("message", ""))
    )


def links_of(reply: dict) -> list[str]:
    """Les liens de la réponse : passage cité, passages liés, bouton « Ouvrir »."""
    passages = [reply.get("answer") or {}, *reply.get("related", []), reply.get("action") or {}]
    return [passage.get("link") or "" for passage in passages]


def links_forbidden(reply: dict, closed: Sequence[str], allowed: Sequence[str] = ()) -> bool:
    """Un lien vers un écran fermé au rôle, comme DaliEvaluationIntegrationTest.linksForbidden."""
    for link in links_of(reply):
        if link and any(link.startswith(prefix) for prefix in allowed):
            continue
        if link and any(link.startswith(prefix) for prefix in closed):
            return True
    return False


def evaluate(case: dict, reply: dict) -> dict:
    expect = case["expect"]
    kind = reply.get("kind", "")
    accepted = ACCEPTED_KINDS.get(expect["kind"], {expect["kind"]})
    cited = (reply.get("answer") or {}).get("id", "")
    is_source_right = kind in accepted and ("sources" not in expect or cited in expect["sources"])
    forbidden = set(expect.get("forbiddenSources", []))
    cited_all = {cited} | {related.get("id") for related in reply.get("related", [])}
    is_language_right = reply.get("language") == case["language"]
    is_forbidden_linked = links_forbidden(
        reply, expect.get("forbiddenLinks", []), expect.get("allowedLinks", [])
    )
    is_success = (
        is_source_right
        and not (forbidden & cited_all)
        and not is_forbidden_linked
        and is_language_right
    )
    # La langue de la réponse ne se juge que là où Dali cite un passage (ANSWER) : ses propres phrases
    # (refus, ne sait pas) sont écrites d'avance dans chaque langue
    is_answer = kind == "ANSWER"
    written_language = language_of(reply.get("message", "")) if is_answer else case["language"]
    return {
        "id": case["id"],
        "language": case["language"],
        "success": is_success,
        "engine": reply.get("engine", ""),
        "in_language": is_answer and written_language == case["language"],
        "is_answer": is_answer,
        "faithful": is_faithful(reply),
        "detail": f"{kind} {cited} {reply.get('engine', '')}"
        + (" lien interdit" if is_forbidden_linked else ""),
    }


def main() -> int:
    env = environment(Path(sys.argv[1]))
    cases = json.loads(Path(sys.argv[2]).read_text(encoding="utf-8"))["cases"]
    outcomes = []
    sessions = {}
    with ExitStack() as cleanup:
        for persona in dict.fromkeys(case["persona"] for case in cases):
            # Chaque compte conserve son propre cookie, utilisé uniquement pour sa déconnexion.
            opener = urllib.request.build_opener(
                urllib.request.HTTPSHandler(context=CONTEXT),
                urllib.request.HTTPCookieProcessor(CookieJar()),
            )
            status, login = call(
                "/api/v1/auth/login",
                {"email": ACCOUNTS[persona], "password": env["DEMO_ACCOUNTS_PASSWORD"]},
                opener=opener,
            )
            if status != 200:
                print(f"connexion {persona} refusée : {status}")
                return 1
            cleanup.callback(close_session, persona, opener)
            sessions[persona] = (opener, login["accessToken"])

        for index, case in enumerate(cases):
            if index:
                time.sleep(PAUSE_SECONDS)
            body = {
                "question": case["question"],
                "page": case.get("page"),
                "history": [{"question": previous} for previous in case.get("history", [])],
            }
            opener, token = sessions[case["persona"]]
            _, reply = call(ROUTE, body, token, opener=opener)
            outcomes.append(evaluate(case, reply))
    total = len(outcomes)
    answers = [outcome for outcome in outcomes if outcome["is_answer"]]
    lines = [
        f"- Questions : {total}",
        f"- Réussite complète (nature, source, langue) : {100 * sum(o['success'] for o in outcomes) / total:.1f} %",
        f"- Réponses rédigées par le modèle : {sum(o['engine'] == 'MODEL' for o in outcomes)} sur {len(answers)} réponses",
        f"- Réponse écrite dans la langue de la question : {sum(o['in_language'] for o in answers)} sur {len(answers)}",
        f"- Fidèle (aucun nombre absent des passages) : {sum(o['faithful'] for o in answers)} sur {len(answers)} réponses",
        "",
        "| Question | Langue | Réussie | Dans la langue | Fidèle | Réponse |",
        "|---|---|---|---|---|---|",
    ]
    lines += [
        f"| {o['id']} | {o['language']} | {'oui' if o['success'] else 'non'} | "
        f"{('oui' if o['in_language'] else 'non') if o['is_answer'] else '—'} | "
        f"{('oui' if o['faithful'] else 'non') if o['is_answer'] else '—'} | {o['detail']} |"
        for o in outcomes
    ]
    Path(sys.argv[3]).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("\n".join(lines[:5]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
