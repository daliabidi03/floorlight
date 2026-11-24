"""Rend docs/audit/ext238/02-page-by-page-audit.md : fiches (fiches.py) + mesures des captures."""

import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from fiches import F  # noqa: E402

audit, out = Path(sys.argv[1]), Path(sys.argv[2])
results = json.loads((audit / "captures" / "results.json").read_text())
notes = json.loads((audit / "ux-notes.json").read_text()) if (audit / "ux-notes.json").exists() else {}
index = {}
for r in results:
    index.setdefault((r["name"], r["role"]), []).append(r)


def measures(name, role):
    rows = sorted(index.get((name, role), []), key=lambda r: -r["width"])
    if not rows:
        return None
    cells = []
    for r in rows:
        failed = [f for f in r.get("failed", []) if not f.startswith("401") and "ERR_ABORTED" not in f]
        problems = []
        if r.get("error"):
            problems.append("erreur de capture")
        if r.get("overflow"):
            problems.append(f"débordement {r['overflow']} px")
        if r.get("smallCount"):
            problems.append(f"{r['smallCount']} texte(s) < 12 px")
        if r.get("console"):
            problems.append(f"console {len(r['console'])}")
        if failed:
            problems.append(f"{len(failed)} requête(s) en échec")
        if r.get("status429"):
            problems.append(f"{r['status429']} × 429")
        cells.append(f"{r['width']} px : " + (", ".join(problems) if problems else "rien à signaler"))
    first = rows[0]
    h1 = (first.get("h1") or ["(aucun h1)"])[0]
    idle = f"{(first.get('msToIdle') or 0) / 1000:.1f}".replace(".", ",")
    extra = f"h1 « {h1} » ; réseau calme en {idle} s à 1 440 px"
    if first.get("finalPath") and first["finalPath"].split("#")[0] != first["path"]:
        extra += f" ; aboutit à `{first['finalPath']}`"
    if first.get("emptyHints"):
        extra += f" ; {first['emptyHints']} phrase(s) d'état vide ou « sans donnée »"
    if first.get("errorHints"):
        extra += " ; textes d'erreur ou de refus : « " + " », « ".join(sorted(set(first["errorHints"])))[:200] + " »"
    return "; ".join(cells), extra


lines = [
    "# 02 — Audit page par page",
    "",
    "Audit EXT-238 · commit `732163e6` · plateforme réelle, 24/11/2026. Une fiche par écran du périmètre (et ses",
    "pages de détail). Chaque fiche dit : l'objectif métier, qui l'utilise, ce qu'on peut y faire, ce qui est",
    "réellement opérationnel et la preuve, les mesures des captures aux quatre largeurs (avec le compte de",
    "démonstration du rôle), les problèmes, leur gravité et la recommandation.",
    "",
    "**Gravité** : celle de l'anomalie la plus haute qui touche la page (registre `07`). **Conforme** : aucune",
    "anomalie P0 à P2 propre à la page, mesures propres aux quatre largeurs, parcours de bout en bout vert.",
    "",
    "**États** vérifiés pour toutes les pages par des tests du dépôt, sur la plateforme réelle : avec données,",
    "nouveau client sans données, données indisponibles, visiteur et rôle non autorisé (`screen-states.spec.ts`,",
    "`roles.spec.ts`, `screens.spec.ts` : résultats dans `09`) ; chargement et erreur, par les tests de composants",
    "(Vitest, 1 866 verts). Les captures ci-dessous ajoutent l'état réel des comptes de démonstration. Les requêtes",
    "au premier écran sont mesurées à part, selon la méthode du budget (`09` § 8.1).",
    "",
]
current = None
summary = {"Conforme": 0}
for f in F:
    module = None
    lines += [f"## `{f['route']}`", ""]
    lines.append(f"- **Objectif** : {f['objectif']}")
    lines.append(f"- **Utilisateurs et rôles** : {f['utilisateurs']}")
    lines.append(f"- **Actions principales** : {f['actions']}")
    lines.append(f"- **Opérationnel (preuves)** : {f['operationnel']}")
    for name, role in f["capture"]:
        m = measures(name, role)
        if m is None:
            lines.append(f"- **Captures ({role})** : non disponibles")
        else:
            lines.append(f"- **Captures ({role})** : {m[0]}. {m[1]}.")
    note = notes.get(f["route"])
    if note:
        lines.append(f"- **Lecture des captures** : {note}")
    lines.append(f"- **Problèmes** : {f['problemes'] or 'aucun propre à la page'}")
    lines.append(f"- **Gravité** : {f['gravite']}")
    lines.append(f"- **Recommandation** : {f['reco']}")
    lines.append("")
    key = "Non vérifiable" if f["gravite"].startswith("Non") else f["gravite"].split(" ")[0]
    summary[key] = summary.get(key, 0) + 1
lines.insert(10, "**Bilan des " + str(len(F)) + " fiches** : " + " · ".join(f"{k} {v}" for k, v in sorted(summary.items())) + ".")
lines.insert(11, "")
out.write_text("\n".join(lines))
print(len(F), summary)
