"""Le modèle joué de la mesure de Dali (EXT-120) : il rend les réponses enregistrées."""

import http.client
import json
import sys
import tempfile
import threading
import unittest
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from dali_played_model import (
    ROUTE,
    PlayedModel,
    fingerprint,
    fingerprint_of_request,
    handler_for,
    load,
)

# Même valeur dans OpenAiCompatibleDaliWriterTest (DaliModelRecording.fingerprintOf)
JAVA_FINGERPRINT = "edba15e8745c1b11b566b1aa7e09819e4e6cd882ac1cb886f95414742ee71553"


class PlayedModelTest(unittest.TestCase):
    def test_the_fingerprint_is_the_one_core_api_records(self) -> None:
        self.assertEqual(fingerprint("Règles", "Question", True, 900), JAVA_FINGERPRINT)
        body = {
            "messages": [
                {"role": "system", "content": "Règles"},
                {"role": "user", "content": "Question"},
            ],
            "max_tokens": 900,
            "response_format": {"type": "json_object"},
        }
        self.assertEqual(fingerprint_of_request(body), JAVA_FINGERPRINT)

    def test_a_recorded_answer_comes_back_after_its_duration_an_unknown_one_is_counted(
        self,
    ) -> None:
        with tempfile.TemporaryDirectory() as folder:
            recording = Path(folder) / "reponses.jsonl"
            entry = {"promptSha256": JAVA_FINGERPRINT, "answer": "{}", "durationMs": 1250}
            recording.write_text(json.dumps(entry) + "\n", encoding="utf-8")
            model = PlayedModel(load(recording))

        known = {
            "messages": [
                {"role": "system", "content": "Règles"},
                {"role": "user", "content": "Question"},
            ],
            "max_tokens": 900,
            "response_format": {"type": "json_object"},
        }
        status, body, wait = model.reply(known)
        self.assertEqual((status, wait), (200, 1.25))
        self.assertEqual(body["choices"][0]["message"]["content"], "{}")
        status, _, _ = model.reply({"messages": [], "max_tokens": 600})
        self.assertEqual(status, 404)
        self.assertEqual(model.missing, 1)

    def test_a_chunked_request_from_core_api_is_read_whole(self) -> None:
        # Le client HTTP de core-api envoie son corps par morceaux, sans Content-Length : lu vide,
        # chaque demande échouait (mesure du 17/11/2026)
        with tempfile.TemporaryDirectory() as folder:
            recording = Path(folder) / "reponses.jsonl"
            entry = {"promptSha256": JAVA_FINGERPRINT, "answer": "{}", "durationMs": 0}
            recording.write_text(json.dumps(entry) + "\n", encoding="utf-8")
            model = PlayedModel(load(recording))
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler_for(model))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        body = {
            "messages": [
                {"role": "system", "content": "Règles"},
                {"role": "user", "content": "Question"},
            ],
            "max_tokens": 900,
            "response_format": {"type": "json_object"},
        }
        try:
            connection = http.client.HTTPConnection("127.0.0.1", server.server_address[1])
            encoded = json.dumps(body).encode("utf-8")
            pieces = iter([encoded[:10], encoded[10:]])
            connection.request("POST", ROUTE, body=pieces, encode_chunked=True)
            response = connection.getresponse()
            self.assertEqual(response.status, 200)
            self.assertEqual(json.loads(response.read())["choices"][0]["message"]["content"], "{}")
        finally:
            server.shutdown()
            server.server_close()


if __name__ == "__main__":
    unittest.main()
