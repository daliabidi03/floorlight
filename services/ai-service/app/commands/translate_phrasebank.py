"""Traduire Financial PhraseBank en français (ADR-020 D7, ADR-028 D10).

Sur le poste, une fois : `uv run python -m app.commands.translate_phrasebank <entrée> <sortie>`.
Le jeu obtenu est une adaptation : traduit de l'anglais vers le français par traduction
automatique, à partir de Financial PhraseBank v1.0 (Malo et al., 2013), sous CC BY-NC-SA 3.0. Il
n'est jamais mélangé au jeu original sans le dire.
"""

import argparse
import gzip
import logging
from pathlib import Path

import pandas as pd
from transformers import AutoModelForSeq2SeqLM, AutoTokenizer

# Révision figée, licence Apache 2.0 vérifiée à la source le 05/11/2026
MODEL = "Helsinki-NLP/opus-mt-en-fr"
REVISION = "dd7f6540a7a48a7f4db59e5c0b9c42c8eea67f18"
BATCH_SIZE = 32
MAX_TOKENS = 256

_logger = logging.getLogger(__name__)


def translate(sentences: list[str]) -> list[str]:
    tokenizer = AutoTokenizer.from_pretrained(MODEL, revision=REVISION)
    model = AutoModelForSeq2SeqLM.from_pretrained(MODEL, revision=REVISION)
    translated: list[str] = []
    for start in range(0, len(sentences), BATCH_SIZE):
        batch = tokenizer(
            sentences[start : start + BATCH_SIZE],
            return_tensors="pt",
            padding=True,
            truncation=True,
            max_length=MAX_TOKENS,
        )
        output = model.generate(**batch, max_new_tokens=MAX_TOKENS)
        translated.extend(tokenizer.batch_decode(output, skip_special_tokens=True))
        _logger.info("%d phrases sur %d", min(start + BATCH_SIZE, len(sentences)), len(sentences))
    return translated


def main() -> None:
    logging.basicConfig(level=logging.INFO)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="CSV de Financial PhraseBank préparé")
    parser.add_argument("target", type=Path, help="CSV compressé du jeu traduit")
    arguments = parser.parse_args()
    table = pd.read_csv(arguments.source)
    table = table.drop_duplicates(subset="sentence").reset_index(drop=True)
    table["sentence_fr"] = translate(table["sentence"].astype(str).tolist())
    arguments.target.parent.mkdir(parents=True, exist_ok=True)
    with gzip.open(arguments.target, "wt", encoding="utf-8") as stream:
        table.to_csv(stream, index=False)


if __name__ == "__main__":
    main()
