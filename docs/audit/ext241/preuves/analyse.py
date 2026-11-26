"""Analyse de la visite EXT-241 (partie A.2 et A.3).

Usage : python3 analyse.py <dossier de sortie de visite.mjs>
Écrit <dossier>/analyse.md : par page, rôle et largeur, les constats automatiques (console, requêtes en
échec, 429, débordement, petits textes, axe, titres sans contenu, valeurs techniques, mots anglais),
les chiffres qui changent entre 1 s et 6 s, puis les grandeurs relevées sur plusieurs pages (A.3).
Les constats sont des pistes : chacun est relu à la main avant d'entrer dans le registre visite.md.
"""

import json
import re
import sys
from collections import defaultdict
from pathlib import Path

folder = Path(sys.argv[1])
results = json.loads((folder / "resultats.json").read_text())
texts = folder / "textes"

TECHNICAL = [
    ("valeur technique", re.compile(r"\b(undefined|NaN|Infinity|Invalid Date)\b|\[object Object\]")),
    ("valeur nulle", re.compile(r"(^|\s)null(\s|$)", re.M)),
    ("code d'énumération", re.compile(r"\b[A-Z][A-Z0-9]+(_[A-Z0-9]+)+\b")),
    ("fuseau brut", re.compile(r"\b(America|Asia|Europe|Africa|Australia|Pacific|Atlantic|Indian)/[A-Za-z_]+")),
    ("nom de fichier", re.compile(r"\b[\w-]+\.(tsx?|py|java|jsx?|json|ya?ml|sql|md|csv|parquet|pkl)\b")),
    ("nom de fonction", re.compile(r"\b[a-z]+[A-Z][A-Za-z]+\(\)|\b(use[A-Z]\w+|get[A-Z]\w+|compute_\w+)\b")),
    ("identifiant UUID", re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b")),
    ("date ISO", re.compile(r"\b20\d{2}-\d{2}-\d{2}(T\d{2})?\b")),
]
# Mots anglais courants qui n'existent pas en français, et noms de villes laissés en anglais
ENGLISH_WORDS = re.compile(
    r"\b(the|and|with|from|for|of|this|that|your|you|is|are|was|loading|error|failed|submit|"
    r"save|cancel|delete|edit|search|settings|unknown|open|closed|close|view|more|less|next|"
    r"previous|back|home|stock exchange|exchange|inc|ltd|plc|group|market|markets|price|prices|"
    r"none|true|false|yes|no|not available|pending|filled|rejected|weekly|daily|monthly|"
    r"Lisbon|Moscow|Riyadh|Singapore|Vienna|Warsaw|Mexico City|København|Copenhagen|Nur-Sultan|"
    r"Brussels|Athens|Cairo|Beijing|Geneva|Bucharest|Johannesburg|Cape Town|Tehran|Muscat|"
    r"Algiers|Beirut|Manila|Ho Chi Minh City|Tashkent|Kuwait City|Dubai|Bahrain|Prague Stock)\b"
)
# Termes de métier reconnus, sigles et noms propres admis tels quels
ALLOWED_ENGLISH_CONTEXT = re.compile(
    r"Stop Loss|Take Profit|trading|Trading Floor|Floorlight|Yahoo|Lightweight Charts|Open Data|"
    r"Black-Scholes|New York Stock Exchange|Nasdaq|Exchange Rate|FRED|Federal Reserve|Groq|"
    r"Stable-Baselines|scikit|Hong Kong|Wall Street|World Bank|London Stock Exchange|Stock Exchange of|"
    r"\bS&P\b|Dow Jones|Russell|Nikkei|Hang Seng|Euro Stoxx|MSCI|"
    r"Tadawul|Moscow Exchange|Warsaw Stock Exchange|Wiener Börse|Singapore Exchange|Bolsa|Borsa|Börse|"
    r"Intercontinental Exchange|Japan Exchange|nuam exchange|Cboe|CME|ICE|Deutsche|Euronext|Nasdaq"
)
METRICS = [
    ("places", re.compile(r"(\d[\d  ]*)\s+places?\b", re.I)),
    ("places ouvertes", re.compile(r"(\d[\d  ]*)\s+(?:sur\s+\d+\s+)?(?:places?\s+)?ouvert", re.I)),
    ("ouverts maintenant", re.compile(r"ouverts? maintenant\D{0,10}(\d[\d  ]*)", re.I)),
    ("instruments", re.compile(r"(\d[\d  ]*)\s+instruments?\b", re.I)),
    ("leçons", re.compile(r"(\d[\d  ]*)\s+leçons?\b", re.I)),
    ("niveaux", re.compile(r"(\d[\d  ]*)\s+niveaux?\b", re.I)),
    ("stratégies", re.compile(r"(\d[\d  ]*)\s+stratégies?\b", re.I)),
    ("apprenants", re.compile(r"(\d[\d  ]*)\s+apprenants?\b", re.I)),
    ("classes d'actifs", re.compile(r"(\d[\d  ]*)\s+classes? d.actifs?", re.I)),
    ("concours", re.compile(r"(\d[\d  ]*)\s+concours\b", re.I)),
]
CLOCK = re.compile(r"\b\d{1,2}:\d{2}(:\d{2})?\b|\d{1,2} h \d{2}")
NUMBER = re.compile(r"[+−-]?\d[\d  ]*(?:,\d+)?")


def stem(r: dict) -> str:
    return f"{r['name']}-{r['role']}-{r['width']}"


def numbered_lines(text: str) -> dict[str, list[str]]:
    lines: dict[str, list[str]] = {}
    for line in text.splitlines():
        line = line.strip()
        if not line or not re.search(r"\d", line) or CLOCK.search(line):
            continue
        key = NUMBER.sub("#", line)
        lines.setdefault(key, []).append(line)
    return lines


out = ["# Analyse automatique de la visite EXT-241", ""]
counts = defaultdict(int)
metric_rows = defaultdict(list)
for r in results:
    if "width" not in r:
        out.append(f"- **{r.get('name')} · {r.get('role')}** : {r.get('error')}")
        continue
    label = f"{r['name']} · {r['role']} · {r['width']} px"
    findings = []
    if r.get("error"):
        findings.append(f"erreur de visite : {r['error']}")
    if r.get("finalPath") and r["finalPath"].split("?")[0] != r["path"].split("?")[0]:
        findings.append(f"redirigé vers {r['finalPath']}")
    for c in r.get("console", []):
        findings.append(f"console — {c}")
    for f in r.get("failed", []):
        findings.append(f"requête — {f}")
    if r.get("status429"):
        findings.append(f"429 × {r['status429']}")
    if r.get("overflow"):
        findings.append(f"débordement {r['overflow']} px")
    if r.get("smallCount"):
        findings.append(f"textes < 12 px × {r['smallCount']} : {'; '.join(r['small'][:4])}")
    for a in r.get("axe") or []:
        findings.append(f"axe — {a}")
    for h in r.get("emptyHeadings", []):
        findings.append(f"titre sans contenu — « {h} »")
    if r.get("unnamedButtons"):
        findings.append(f"boutons sans nom × {r['unnamedButtons']}")
    if r.get("networkIdleTimeout"):
        findings.append("réseau jamais calme en 25 s")
    # Le budget de 15 compte les requêtes authentifiées à la navigation (request-budget.spec.ts) ;
    # ici, un chargement complet avec logos et lectures publiques : relevé, pas jugé
    text_file = texts / f"{stem(r)}.txt"
    if text_file.exists():
        text = text_file.read_text()
        if r["name"] != "admin-journal":
            for kind, pattern in TECHNICAL:
                hits = {m.group(0) for m in pattern.finditer(text)}
                if hits:
                    findings.append(f"{kind} : {', '.join(sorted(hits)[:8])}")
        for line in text.splitlines():
            for m in ENGLISH_WORDS.finditer(line):
                if ALLOWED_ENGLISH_CONTEXT.search(line):
                    continue
                findings.append(f"anglais « {m.group(0)} » dans « {line.strip()[:90]} »")
                break
        if r["width"] == 1440:
            for name, pattern in METRICS:
                for m in pattern.finditer(text):
                    value = re.sub(r"\s", "", m.group(1))
                    context = text[max(0, m.start() - 40) : m.end() + 30].replace("\n", " ⏎ ")
                    metric_rows[name].append(f"{label} : **{value}** — « {context.strip()} »")
    t1 = texts / f"{stem(r)}.1s.txt"
    t6 = texts / f"{stem(r)}.6s.txt"
    if t1.exists() and t6.exists():
        before, after = numbered_lines(t1.read_text()), numbered_lines(t6.read_text())
        changed = [
            f"« {before[k][0][:70]} » → « {after[k][0][:70]} »"
            for k in before
            if k in after and sorted(set(before[k])) != sorted(set(after[k]))
        ]
        for c in changed[:6]:
            findings.append(f"chiffre changé entre 1 s et 6 s : {c}")
    if findings:
        out.append(f"## {label}")
        out.append(f"`{r['path']}` · {r.get('firstScreenRequests')} requêtes · thème {r.get('theme')}")
        out.extend(f"- {f}" for f in findings)
        out.append("")
        for f in findings:
            counts[f.split(" ")[0]] += 1

out.append("## Grandeurs relevées sur plusieurs pages (A.3)")
for name, rows in metric_rows.items():
    out.append(f"### {name}")
    seen = set()
    for row in rows:
        if row in seen:
            continue
        seen.add(row)
        out.append(f"- {row}")
out.append("")
out.append("## Totaux par type de constat")
out.extend(f"- {k} : {v}" for k, v in sorted(counts.items(), key=lambda kv: -kv[1]))
(folder / "analyse.md").write_text("\n".join(out))
print(f"visites : {len(results)} ; pages avec constats : {sum(1 for l in out if l.startswith('## ')) - 2}")
