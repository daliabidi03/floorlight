"""Le corpus de Dali, l'assistant du site (EXT-84, ADR-062), construit à partir du dépôt.

Dali répond avec nos propres contenus, et cite toujours d'où vient la réponse. Ce script réunit
ce qui vit dans les fichiers : les pages (leur objectif, leur titre, la permission qui les ouvre),
les fiches des formules, les décisions (ADR) et les fiches des jeux de données. Le glossaire et
les leçons, eux, sont lus en base par core-api. Bibliothèque standard seulement.

    python infra/scripts/build_dali_corpus.py          # écrit le corpus
    python infra/scripts/build_dali_corpus.py --check  # échoue s'il n'est plus à jour
"""

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAVIGATION = ROOT / "apps/web/src/app/navigation.ts"
PURPOSES = ROOT / "apps/web/src/shared/lib/page-purposes.ts"
FORMULAS = ROOT / "docs/formules.md"
DECISIONS = ROOT / "docs/decisions"
DATA = ROOT / "data"
CORPUS = ROOT / "services/core-api/src/main/resources/dali/corpus.json"

# Un passage cité reste court : Dali en montre l'essentiel et renvoie au document
MAX_TEXT = 600
EVERYONE = "ALL"

# Les métadonnées d'un ADR, pas son propos : « - **Statut :** … », « - **Liens :** … »
METADATA = re.compile(r"\s*- \*\*(Statut|Date|Exigences|Exigences concernées|Liens|Auteur)")
STRING = re.compile(r'"((?:[^"\\]|\\.)*)"')


def _strings(text: str) -> str:
    """Les chaînes d'un fragment TypeScript, mises bout à bout (« a » + « b »)."""
    return "".join(match.group(1).replace('\\"', '"') for match in STRING.finditer(text))


def _short(text: str) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= MAX_TEXT:
        return text
    cut = text[:MAX_TEXT]
    return cut[: cut.rfind(" ")] + " …"


def _plain(markdown: str) -> str:
    """Du Markdown en texte : sans formules LaTeX, liens réduits à leur texte, sans gras."""
    # Ni tableaux ni métadonnées d'en-tête (« - **Statut :** … »)
    kept = [
        line
        for line in markdown.splitlines()
        if not line.lstrip().startswith("|")
        and not METADATA.match(line)
        and line.strip() != "---"
    ]
    text = re.sub(r"\$\$?[^$]*\$\$?", "", "\n".join(kept))
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*`_]{1,2}", "", text)
    return re.sub(r"^[-|#>].*?(?=\w)", "", text, flags=re.MULTILINE)


def navigation_entries() -> dict[str, dict[str, str]]:
    """Chaque écran déclaré : son titre, sa description et la permission qui l'ouvre."""
    screens: dict[str, dict[str, str]] = {}
    current: dict[str, str] | None = None
    lines = NAVIGATION.read_text(encoding="utf-8").splitlines()
    for index, line in enumerate(lines):
        stripped = line.strip()
        path = re.match(r'path: "([^"]+)",', stripped)
        if path:
            current = {"path": path.group(1)}
            screens[path.group(1)] = current
            continue
        if current is None:
            continue
        for field in ("label", "title", "description", "permission"):
            if stripped.startswith(f"{field}:"):
                value = stripped[len(field) + 1 :]
                # Une valeur longue continue à la ligne suivante
                if value.strip() == "":
                    value = lines[index + 1]
                current[field] = _strings(value)
    return screens


def purpose_entries() -> dict[str, str]:
    """« À quoi sert cette page » de chaque route."""
    purposes: dict[str, str] = {}
    lines = PURPOSES.read_text(encoding="utf-8").splitlines()
    for index, line in enumerate(lines):
        match = re.match(r'\s*"(/[^"]*)":\s*(.*)$', line)
        if not match:
            continue
        rest = match.group(2) or lines[index + 1]
        purposes[match.group(1)] = _strings(rest if rest.strip() else lines[index + 1])
    return purposes


def page_entries() -> list[dict[str, str]]:
    screens = navigation_entries()
    purposes = purpose_entries()
    entries = []
    for path in sorted(set(screens) | set(purposes)):
        screen = screens.get(path, {})
        # Une page sans écran déclaré (publique) prend pour titre son objectif
        title = screen.get("title") or screen.get("label") or purposes.get(path, path)
        text = " ".join(
            part for part in (purposes.get(path, ""), screen.get("description", "")) if part
        )
        if not text:
            continue
        entries.append(
            {
                "id": f"page:{path}",
                "kind": "PAGE",
                "title": title,
                "text": _short(text),
                # Une adresse à paramètre (fiche d'un instrument) n'a pas de lien direct
                "link": "" if ":" in path else path,
                "source": f"La page {title}",
                "audience": screen.get("permission", EVERYONE),
            }
        )
    return entries


def formula_entries() -> list[dict[str, str]]:
    """Chaque fiche de docs/formules.md : sa définition, en clair."""
    entries = []
    blocks = re.split(r"^### ", FORMULAS.read_text(encoding="utf-8"), flags=re.MULTILINE)
    for block in blocks[1:]:
        heading, _, body = block.partition("\n")
        match = re.match(r"(F-[A-Z]+-\d+)\s*[—-]\s*(.+)", heading.strip())
        # La fiche modèle (F-XXX-00) n'est pas une formule
        if not match or match.group(1).startswith("F-XXX"):
            continue
        body = body.split("\n## ")[0]
        entries.append(
            {
                "id": f"formula:{match.group(1)}",
                "kind": "FORMULA",
                "title": f"{match.group(1)} — {match.group(2).strip()}",
                "text": _short(_plain(body)),
                "link": "",
                "source": f"docs/formules.md, fiche {match.group(1)}",
                "audience": EVERYONE,
            }
        )
    return entries


def decision_entries() -> list[dict[str, str]]:
    """Chaque ADR : son titre et son contexte."""
    entries = []
    for path in sorted(DECISIONS.glob("ADR-*.md")):
        content = path.read_text(encoding="utf-8")
        title = content.splitlines()[0].lstrip("# ").strip()
        context = re.search(r"^## Contexte\s*\n(.*?)(?=^## |\Z)", content, re.S | re.M)
        text = context.group(1) if context else content.split("\n", 1)[-1]
        entries.append(
            {
                "id": f"decision:{path.stem[:7]}",
                "kind": "DECISION",
                "title": title,
                "text": _short(_plain(text)),
                "link": "",
                "source": f"docs/decisions/{path.name}",
                "audience": EVERYONE,
            }
        )
    return entries


def dataset_entries() -> list[dict[str, str]]:
    """La fiche de chaque jeu de données : source, licence, transformations."""
    entries = []
    for path in sorted(DATA.rglob("README.md")):
        content = path.read_text(encoding="utf-8")
        title = content.splitlines()[0].lstrip("# ").strip()
        relative = path.relative_to(ROOT).as_posix()
        entries.append(
            {
                "id": f"dataset:{path.parent.relative_to(DATA).as_posix()}",
                "kind": "DATASET",
                "title": title,
                "text": _short(_plain(content.split("\n", 1)[-1])),
                "link": "",
                "source": relative,
                "audience": EVERYONE,
            }
        )
    return entries


def build() -> str:
    entries = page_entries() + formula_entries() + decision_entries() + dataset_entries()
    return json.dumps({"entries": entries}, ensure_ascii=False, indent=1) + "\n"


def main() -> int:
    corpus = build()
    if "--check" in sys.argv:
        current = CORPUS.read_text(encoding="utf-8") if CORPUS.exists() else ""
        if current != corpus:
            print("Le corpus de Dali n'est plus à jour : python infra/scripts/build_dali_corpus.py")
            return 1
        return 0
    CORPUS.parent.mkdir(parents=True, exist_ok=True)
    CORPUS.write_text(corpus, encoding="utf-8")
    print(f"{len(json.loads(corpus)['entries'])} passages")
    return 0


if __name__ == "__main__":
    sys.exit(main())
