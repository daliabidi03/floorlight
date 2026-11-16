"""Le modèle joué de la mesure de Dali (EXT-120) : il rend les réponses enregistrées."""

import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

from dali_played_model import PlayedModel, fingerprint, fingerprint_of_request, load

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


if __name__ == "__main__":
    unittest.main()
