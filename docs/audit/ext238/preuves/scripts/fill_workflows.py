"""Remplace les marqueurs ⟨fichier.spec.ts:ligne⟩ de 04-workflow-audit.md par le résultat du jour.

Usage : python3 fill_workflows.py <series.log> <04-workflow-audit.md>
Résultat d'un test = dernier état vu dans le journal (une nouvelle tentative réussie compte « ✓ après
nouvelle tentative »). Un marqueur sans ligne résume tout le fichier : « ✓ 10/10 ».
"""

import re
import sys
from collections import defaultdict
from pathlib import Path

log = Path(sys.argv[1]).read_text(errors="replace").splitlines()
doc_path = Path(sys.argv[2])
pattern = re.compile(r"^\s+([✓✘-])\s+\d+ \[[^\]]+\] › e2e/([\w.-]+\.spec\.ts):(\d+):\d+ › (.*?)(?: \((?:retry #\d+|[\d.]+m?s)\))*\s*$")
state = {}
attempts = defaultdict(list)
for line in log:
    match = pattern.match(line)
    if not match:
        continue
    symbol, file, number, title = match.groups()
    key = (file, int(number), title.split(" (retry")[0])
    attempts[key].append(symbol)
by_line = defaultdict(list)
by_file = defaultdict(list)
for (file, number, title), symbols in attempts.items():
    final = symbols[-1]
    retried = len(symbols) > 1
    label = {"✓": "✓", "✘": "✘", "-": "↷"}[final] + (" après nouvelle tentative" if final == "✓" and retried else "")
    by_line[(file, number)].append(label)
    by_file[file].append(final)


def render(marker):
    file, _, number = marker.partition(":")
    if number:
        labels = by_line.get((file, int(number)))
        if not labels:
            return f"`{marker}` (non exécuté)"
        uniq = sorted(set(labels))
        return f"`{marker}` " + (uniq[0] if len(uniq) == 1 else " / ".join(f"{labels.count(u)}×{u}" for u in uniq))
    finals = by_file.get(file)
    if not finals:
        return f"`{file}` (non exécuté)"
    passed, failed, skipped = finals.count("✓"), finals.count("✘"), finals.count("-")
    text = f"`{file}` ✓ {passed}/{len(finals) - skipped}"
    if failed:
        text += f", ✘ {failed}"
    if skipped:
        text += f", ↷ {skipped}"
    return text


doc = doc_path.read_text()
doc = re.sub(r"⟨([\w.-]+\.spec\.ts(?::\d+)?)⟩", lambda m: render(m.group(1)), doc)
doc_path.write_text(doc)
total = sum(len(v) for v in by_file.values())
print("tests lus :", total, "; échecs finaux :", sum(v.count("✘") for v in by_file.values()),
      "; sautés :", sum(v.count("-") for v in by_file.values()))
print("marqueurs restants :", len(re.findall("⟨", doc)))
