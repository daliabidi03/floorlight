"""Le modèle joué de la mesure de Dali (EXT-117, EXT-120, ADR-084 D6), sans fournisseur ni quota.

Un petit serveur à l'API « chat completions » (celle de Groq) qui rend les réponses enregistrées
pendant la mesure finale (DALI_MODEL_RECORD_FILE), chacune après sa durée enregistrée : core-api
pointé sur lui (DALI_MODEL_BASE_URL) répond comme le soir de la mesure, sans appeler Groq. On mesure
ainsi les temps « avant » (route classique) et « après » (flux, cache, parallèle) sur les mêmes
réponses. Une demande se retrouve par l'empreinte de son prompt, calculée comme core-api
(DaliModelRecording.fingerprintOf) ; une demande inconnue répond 404 et est comptée : core-api passe
alors au moteur du site, comme pour un modèle absent.

    python infra/scripts/dali_played_model.py reponses.jsonl 8099
"""

import hashlib
import json
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

SEPARATOR = "\u0000"
DEFAULT_MAX_TOKENS = 600
ROUTE = "/v1/chat/completions"


def fingerprint(system: str, user: str, is_json: bool, max_tokens: int) -> str:
    """L'empreinte de core-api : consigne, message, mode JSON (« true » ou « false ») et place."""
    sent = SEPARATOR.join((system, user, "true" if is_json else "false", str(max_tokens)))
    return hashlib.sha256(sent.encode("utf-8")).hexdigest()


def fingerprint_of_request(body: dict) -> str:
    """L'empreinte d'une demande reçue, telle que core-api l'a envoyée."""
    messages = {message["role"]: message["content"] for message in body.get("messages", [])}
    return fingerprint(
        messages.get("system", ""),
        messages.get("user", ""),
        "response_format" in body,
        int(body.get("max_tokens", DEFAULT_MAX_TOKENS)),
    )


def load(recording: Path) -> dict[str, dict]:
    """Les réponses enregistrées, par empreinte (la dernière l'emporte si un prompt revient)."""
    answers = {}
    for line in recording.read_text(encoding="utf-8").splitlines():
        if line.strip():
            entry = json.loads(line)
            answers[entry["promptSha256"]] = entry
    return answers


class PlayedModel:
    """Les réponses, et ce qui a été demandé sans être enregistré."""

    def __init__(self, answers: dict[str, dict]) -> None:
        self.answers = answers
        self.missing = 0
        self.lock = threading.Lock()

    def reply(self, body: dict) -> tuple[int, dict, float]:
        """Statut, corps et attente (en secondes) pour une demande."""
        entry = self.answers.get(fingerprint_of_request(body))
        if entry is None:
            with self.lock:
                self.missing += 1
            return 404, {"error": {"message": "réponse non enregistrée"}}, 0.0
        content = {"role": "assistant", "content": entry["answer"]}
        return 200, {"choices": [{"message": content}]}, entry.get("durationMs", 0) / 1000


def read_body(handler: BaseHTTPRequestHandler) -> bytes:
    """Le corps de la demande, entier : core-api l'envoie par morceaux, sans Content-Length."""
    if handler.headers.get("Transfer-Encoding", "").lower() != "chunked":
        return handler.rfile.read(int(handler.headers.get("Content-Length", "0")))
    pieces = []
    while True:
        size = int(handler.rfile.readline().split(b";")[0].strip(), 16)
        if size == 0:
            # La ligne vide qui ferme le dernier morceau
            handler.rfile.readline()
            return b"".join(pieces)
        pieces.append(handler.rfile.read(size))
        # La fin de ligne qui suit chaque morceau
        handler.rfile.readline()


def handler_for(model: PlayedModel) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        def do_POST(self) -> None:
            if self.path != ROUTE:
                self.send_error(404)
                return
            status, body, wait = model.reply(json.loads(read_body(self)))
            time.sleep(wait)
            payload = json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

        def log_message(self, format: str, *args: object) -> None:
            return

    return Handler


def main() -> int:
    model = PlayedModel(load(Path(sys.argv[1])))
    # Sur le Mac seulement : les conteneurs l'atteignent par host.docker.internal
    server = ThreadingHTTPServer(("127.0.0.1", int(sys.argv[2])), handler_for(model))
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        sys.stderr.write(f"demandes non enregistrées : {model.missing}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
