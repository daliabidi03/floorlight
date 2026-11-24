"""Tableau des mesures automatiques (05 § 4) à partir de captures/results.json."""

import json
import sys
from collections import defaultdict
from pathlib import Path

results = json.loads(Path(sys.argv[1]).read_text())
by_page = defaultdict(list)
for r in results:
    if r.get("name") == "(connexion)":
        continue
    by_page[(r["name"], r["role"], r["path"])].append(r)
lines = ["| Page (rôle) | Débordement max | Textes < 12 px (max) | Console (erreurs, avert.) | Requêtes API en échec | 429 | Requêtes au 1er écran (1 440) | Réseau calme (1 440) |",
         "|---|---|---|---|---|---|---|---|"]
totals = defaultdict(int)
for (name, role, path), rows in sorted(by_page.items(), key=lambda kv: kv[0][2]):
    overflow = max((r.get("overflow") or 0) for r in rows)
    small = max((r.get("smallCount") or 0) for r in rows)
    console = sum(len(r.get("console", [])) for r in rows)
    failed = sorted({f for r in rows for f in r.get("failed", []) if not f.startswith("401")})
    t429 = sum(r.get("status429", 0) for r in rows)
    wide = next((r for r in rows if r["width"] == 1440), rows[0])
    errors = [r for r in rows if r.get("error")]
    totals["pages"] += 1
    totals["overflow"] += 1 if overflow else 0
    totals["small"] += 1 if small else 0
    totals["console"] += 1 if console else 0
    totals["failed"] += 1 if failed else 0
    totals["429"] += t429
    totals["errors"] += len(errors)
    failed_text = f"{len(failed)} : " + ", ".join(f[:60] for f in failed[:2]) if failed else "0"
    lines.append(f"| `{path}` ({role}) | {str(overflow) + ' px' if overflow else '0'} | {small} | {console} | {failed_text} | {t429} | {wide.get('firstScreenRequests', '—')} | {round((wide.get('msToIdle') or 0) / 1000, 1)} s |")
summary = (f"**{totals['pages']} pages × rôles mesurées à 4 largeurs** ({len(results)} captures) : débordement horizontal sur "
           f"{totals['overflow']} ; textes visibles sous 12 px sur {totals['small']} ; messages de console sur {totals['console']} ; "
           f"requêtes en échec (hors 401 attendus) sur {totals['failed']} ; réponses 429 : {totals['429']} ; captures en erreur : {totals['errors']}.")
Path(sys.argv[2]).write_text(summary + "\n\n" + "\n".join(lines) + "\n")
print(summary)
