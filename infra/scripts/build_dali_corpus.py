"""Le corpus de Dali, l'assistant du site (EXT-84, ADR-062), construit à partir du dépôt.

Dali répond avec nos propres contenus, et cite toujours d'où vient la réponse. Ce script réunit
ce qui vit dans les fichiers : les pages (leur objectif, leur titre, la permission qui les ouvre),
le guide de l'utilisateur et ses questions fréquentes, les méthodes de la page Sources, les fiches
des formules, les décisions (ADR) et les fiches des jeux de données. Le glossaire et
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
GUIDE = ROOT / "docs/guide-utilisateur.md"
COMPREHENSION = ROOT / "docs/rapport/guide-comprehension.md"
METHODS = ROOT / "apps/web/src/features/sources/utils/methods.ts"
DISCOVER = ROOT / "apps/web/src/features/discover/utils/discover-content.ts"
ABOUT = ROOT / "apps/web/src/features/about/components/AboutPage.tsx"
PUBLIC_LAYOUT = ROOT / "apps/web/src/app/layout/PublicLayout.tsx"
CORPUS = ROOT / "services/core-api/src/main/resources/dali/corpus.json"
ROUTES = ROOT / "apps/web/src/app/routes.tsx"
WEB_SOURCE = ROOT / "apps/web/src"

# Un passage cité reste court : Dali en montre l'essentiel et renvoie au document
MAX_TEXT = 600
MAX_SITE_TEXT = 1_200
EVERYONE = "ALL"

# Les métadonnées d'un ADR, pas son propos : « - **Statut :** … », « - **Liens :** … »
METADATA = re.compile(r"\s*- \*\*(Statut|Date|Exigences|Exigences concernées|Liens|Auteur)")
STRING = re.compile(r'"((?:[^"\\]|\\.)*)"')


def _strings(text: str) -> str:
    """Les chaînes d'un fragment TypeScript, mises bout à bout (« a » + « b »)."""
    return "".join(match.group(1).replace('\\"', '"') for match in STRING.finditer(text))


def _short(text: str, limit: int = MAX_TEXT) -> str:
    text = re.sub(r"\s+", " ", text).strip()
    if len(text) <= limit:
        return text
    cut = text[:limit]
    return cut[: cut.rfind(" ")] + " …"


# Les commandes LaTeX des fiches (docs/formules.md), écrites comme on les lit (ADR-076) : sans
# elles, « score $= R - \\tfrac{1}{2}\\,DD_{\\max}$ » devenait « score . »
LATEX_SYMBOLS = {
    "times": "×",
    "cdot": "·",
    "le": "≤",
    "leq": "≤",
    "ge": "≥",
    "geq": "≥",
    "neq": "≠",
    "approx": "≈",
    "pm": "±",
    "to": "→",
    "leftarrow": "←",
    "rightarrow": "→",
    "sim": "~",
    "dots": "…",
    "ldots": "…",
    "cdots": "…",
    "infty": "∞",
    "top": "ᵀ",
    "in": "∈",
    "sum": "Σ",
    "prod": "Π",
    "partial": "∂",
    "lfloor": "⌊",
    "rfloor": "⌋",
    "lceil": "⌈",
    "rceil": "⌉",
    "alpha": "α",
    "beta": "β",
    "gamma": "γ",
    "delta": "δ",
    "Delta": "Δ",
    "epsilon": "ε",
    "varepsilon": "ε",
    "theta": "θ",
    "kappa": "κ",
    "lambda": "λ",
    "mu": "μ",
    "pi": "π",
    "rho": "ρ",
    "sigma": "σ",
    "Sigma": "Σ",
    "tau": "τ",
    "phi": "φ",
    "varphi": "φ",
    "omega": "ω",
    "Omega": "Ω",
    "chi": "χ",
    "nu": "ν",
    "xi": "ξ",
    "eta": "η",
    "zeta": "ζ",
    "max": "max",
    "min": "min",
    "ln": "ln",
    "log": "log",
    "exp": "exp",
    "arg": "arg",
}
LATEX_SPACES = re.compile(r"\\(qquad|quad|,|;|:|!|\s)")
LATEX_GROUP = r"\{([^{}]*)\}"


# Les fonctions et les grands opérateurs : un espace les sépare de leur indice (« max t », « Σ i=1 »)
LATEX_FUNCTIONS = {"max", "min", "ln", "log", "exp", "arg", "sum", "prod"}


def _symbol(command: str) -> str:
    symbol = LATEX_SYMBOLS.get(command, command)
    return f" {symbol} " if command in LATEX_FUNCTIONS else symbol


def _latex(expression: str) -> str:
    """Une formule LaTeX en texte lisible : « \\tfrac{1}{2}\\,DD_{\\max} » → « 1/2 DD max »."""
    text = expression.replace("{,}", ",").replace("\\%", "%")
    text = LATEX_SPACES.sub(" ", text)
    text = re.sub(r"\\(left|right|big|Big|bigg|Bigg)(?![a-zA-Z])", "", text)
    for _ in range(4):  # les accolades imbriquées se défont de l'intérieur
        text = re.sub(r"_" + LATEX_GROUP, r" \1", text)
        text = re.sub(r"\^" + LATEX_GROUP, r"^(\1)", text)
        text = re.sub(
            r"\\(text|mathrm|operatorname|mathcal|mathbf|mathit|boldsymbol)" + LATEX_GROUP,
            r"\2",
            text,
        )
        text = re.sub(r"\\[dt]?frac" + LATEX_GROUP + LATEX_GROUP, r"(\1)/(\2)", text)
        text = re.sub(r"\\sqrt" + LATEX_GROUP, r"√(\1)", text)
        text = re.sub(r"\\bar" + LATEX_GROUP, lambda match: match.group(1) + "\u0304", text)
        text = re.sub(r"\\hat" + LATEX_GROUP, lambda match: match.group(1) + "\u0302", text)
        text = re.sub(
            r"\\(bar|hat)\s*([A-Za-z])",
            lambda m: m.group(2) + ("\u0304" if m.group(1) == "bar" else "\u0302"),
            text,
        )
    text = re.sub(r"\\([A-Za-z]+)", lambda match: _symbol(match.group(1)), text)
    # Indices et exposants : « P_t » → « Pt », « DD_{max} » → « DD max », « x^{2} » → « x^2 »
    text = re.sub(r"_(\S)", r"\1", text)
    text = re.sub(r"\^\(([A-Za-z0-9])\)", r"^\1", text)
    text = re.sub(r"\(([A-Za-z0-9.,]+)\)/\(([A-Za-z0-9.,]+)\)", r"\1/\2", text)
    text = text.replace("{", "").replace("}", "").replace("-", "−")
    return re.sub(r"\s+", " ", text).strip()


def _plain(markdown: str) -> str:
    """Du Markdown en texte : formules LaTeX écrites en clair, liens réduits à leur texte, sans gras."""
    # Ni tableaux ni métadonnées d'en-tête (« - **Statut :** … »)
    kept = [
        line
        for line in markdown.splitlines()
        if not line.lstrip().startswith("|") and not METADATA.match(line) and line.strip() != "---"
    ]
    text = re.sub(r"\$\$?([^$]*)\$\$?", lambda match: _latex(match.group(1)), "\n".join(kept))
    text = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", text)
    text = re.sub(r"[*`_]{1,2}", "", text)
    return re.sub(r"^[-|#>].*?(?=\w)", "", text, flags=re.MULTILINE)


# Un accès partagé par plusieurs écrans : « const ARENA_ACCESS: Access = ["a", "b"]; » (EXT-121)
ACCESS_CONSTANT = re.compile(r"^const (\w+_ACCESS): Access = (\[[^\]]*\]);", re.MULTILINE)
# Plusieurs permissions dans une audience : l'une suffit (« a|b », lu par Passage.isReadableWith)
AUDIENCE_SEPARATOR = "|"


def _access(value: str, constants: dict[str, str]) -> str:
    """L'audience d'un écran : sa permission, ou ses permissions séparées par « | »."""
    name = value.strip().rstrip(",")
    if name in constants:
        return constants[name]
    return AUDIENCE_SEPARATOR.join(match.group(1) for match in STRING.finditer(value))


def navigation_entries() -> dict[str, dict[str, str]]:
    """Chaque écran déclaré : son titre, sa description et la ou les permissions qui l'ouvrent."""
    screens: dict[str, dict[str, str]] = {}
    current: dict[str, str] | None = None
    source = NAVIGATION.read_text(encoding="utf-8")
    constants = {
        match.group(1): _access(match.group(2), {})
        for match in ACCESS_CONSTANT.finditer(source)
    }
    lines = source.splitlines()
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
                is_access = field == "permission"
                current[field] = _access(value, constants) if is_access else _strings(value)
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


def public_labels() -> dict[str, str]:
    """Le nom court de chaque page publique, tel que la barre publique l'affiche (« Apprendre »)."""
    content = PUBLIC_LAYOUT.read_text(encoding="utf-8")
    return dict(re.findall(r'to: "(/[^"]*)",\s*label: "([^"]+)"', content))


def discover_activities() -> str:
    """Ce qu'on fait dans Floorlight, tel que le dit la page Découvrir : ses activités, une ligne."""
    content = DISCOVER.read_text(encoding="utf-8")
    start = content.index("export const ACTIVITIES")
    block = content[start : content.index("\n];", start)]
    names = re.findall(r'name: "([^"]+)"', block)
    descriptions = re.findall(r'description:\s*"([^"]+)"', block)
    pairs = "; ".join(
        f"{name} : {description.rstrip('.')}"
        for name, description in zip(names, descriptions, strict=False)
    )
    return f"Ce qu'on fait dans Floorlight : {pairs}."


def about_project() -> str:
    """Le projet, tel que le dit la page À propos : sa description, puis « Le projet »."""
    content = ABOUT.read_text(encoding="utf-8")
    description = re.search(r'title="À propos de Floorlight"\s*description="([^"]+)"', content)
    section = content[content.index('id="le-projet"') : content.index("</AboutSection>")]
    paragraphs = [
        re.sub(r"<[^>]+>", "", paragraph)
        for paragraph in re.findall(r"<p[^>]*>(.*?)</p>", section, re.S)
    ]
    parts = [description.group(1) if description else "", *paragraphs]
    return " ".join(re.sub(r"\s+", " ", part).strip() for part in parts if part.strip())


# Le contenu réel de deux pages qui présentent le site entier : « c'est quoi ce site ? » y trouve sa
# réponse (demande du 14/11/2026, après-midi), au lieu de la seule ligne d'objectif
PAGE_CONTENTS = {"/discover": discover_activities, "/about": about_project}


def page_entries() -> list[dict[str, str]]:
    screens = navigation_entries()
    purposes = purpose_entries()
    labels = public_labels()
    entries = []
    for path in sorted(set(screens) | set(purposes)):
        screen = screens.get(path, {})
        # Une page sans écran déclaré (publique) prend le nom de la barre publique, sinon son
        # objectif : une phrase entière en titre l'emportait sur l'Académie pour « les leçons » (AUD-08)
        title = (
            screen.get("title") or screen.get("label") or labels.get(path) or purposes.get(path, path)
        )
        content = PAGE_CONTENTS[path]() if path in PAGE_CONTENTS else ""
        text = " ".join(
            part
            for part in (purposes.get(path, ""), screen.get("description", ""), content)
            if part
        )
        if not text:
            continue
        # Les deux pages qui présentent le site entier gardent toutes leurs activités
        limit = MAX_SITE_TEXT if path in PAGE_CONTENTS else MAX_TEXT
        entries.append(
            {
                "id": f"page:{path}",
                "kind": "PAGE",
                "title": title,
                "text": _short(text, limit),
                # Une adresse à paramètre (fiche d'un instrument) n'a pas de lien direct
                "link": "" if ":" in path else path,
                "source": f"La page {title}",
                "audience": VISITOR_ONLY
                if path in VISITOR_PAGES
                else screen.get("permission", EVERYONE),
            }
        )
    return entries


# Les pages d'un visiteur non connecté (se connecter, mot de passe oublié…) : Dali ne répond qu'à un
# compte connecté, qui change son mot de passe dans son profil, pas ici (ADR-076)
VISITOR_ONLY = "VISITOR"
VISITOR_PAGES = {
    "/login",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/accept-invitation",
    "/link-account",
    "/confirm-email-change",
    "/auth/social",
    # L'aperçu de l'Académie « sans compte » : un compte connecté lit ses leçons dans l'Académie,
    # où « where are the lessons » doit le mener (AUD-08)
    "/learn",
    "/learn/lecon-exemple",
}

# L'écran que décrit chaque section du guide, et la permission qui l'ouvre (ADR-074)
GUIDE_SCREENS = {
    "2": ("/discover", EVERYONE),
    "3": ("/dashboard", EVERYONE),
    "4": ("/markets", EVERYONE),
    "5": ("/trade", EVERYONE),
    "6": ("/portfolios", EVERYONE),
    "7": ("/strategies", EVERYONE),
    "8": ("/my-analyses", EVERYONE),
    "9": ("/academy", EVERYONE),
    "10": ("/arena", EVERYONE),
    "11": ("/stress-testing", "stress_test:run"),
    "12": ("/actuarial", "actuarial:use"),
    "13": ("/admin/users", "user:read"),
}
GUIDE_SOURCE = "Guide de l'utilisateur"
FAQ_SECTION = "Questions fréquentes"
IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
FAQ_ITEM = re.compile(r"^\*\*(.+?)\*\*\s*(.+)$")
METHOD = re.compile(r'key: "(\w+)",\s*title: "([^"]+)",\s*text:\s*"((?:[^"\\]|\\.)*)"', re.S)


def _faq_link(answer: str) -> str:
    """L'écran dont parle une réponse de la FAQ, s'il est nommé."""
    named = (("profil", "/profile"), ("portefeuille", "/portfolios"), ("ordre", "/trade"))
    for word, path in named:
        if word in answer.lower():
            return path
    return ""


def guide_entries() -> list[dict[str, str]]:
    """Chaque section du guide de l'utilisateur, puis chaque question fréquente."""
    entries = []
    sections = re.split(r"^## ", GUIDE.read_text(encoding="utf-8"), flags=re.MULTILINE)
    for block in sections[1:]:
        heading, _, body = block.partition("\n")
        match = re.match(r"(\d+)\.\s*(.+)", heading.strip())
        if not match:
            continue
        number, title = match.group(1), match.group(2).strip()
        body = IMAGE.sub("", body)
        if title == FAQ_SECTION:
            entries.extend(faq_entries(number, body))
            continue
        link, audience = GUIDE_SCREENS.get(number, ("", EVERYONE))
        entries.append(
            {
                "id": f"guide:{number}",
                "kind": "GUIDE",
                "title": title,
                "text": _short(_plain(body)),
                "link": link,
                "source": f"{GUIDE_SOURCE}, § {number} « {title} »",
                "audience": audience,
            }
        )
    return entries


# Le guide de compréhension (EXT-118) : ses sections, sauf celles déjà dans le corpus (formules,
# glossaire) ou écrites pour la soutenance (sommaire, questions du jury)
COMPREHENSION_SOURCE = "Guide de compréhension"
COMPREHENSION_SKIPPED = {"6", "10", "11"}
# Les écrans de l'administrateur : lus seulement par qui administre les comptes (ADR-074)
COMPREHENSION_AUDIENCES = {"ADMIN (administrateur)": "user:read"}
LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")


HTML = re.compile(r"<[^>]+>")


def _cell(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[*`]", "", HTML.sub(" ", LINK.sub(r"\1", text)))).strip()


def _table_rows(markdown: str) -> list[list[str]]:
    """Les lignes d'un tableau Markdown, en-tête d'abord, cellules nettoyées."""
    rows = []
    for line in markdown.splitlines():
        stripped = line.strip()
        if not stripped.startswith("|") or re.fullmatch(r"\|[\s:|-]+\|?", stripped):
            continue
        rows.append([_cell(cell) for cell in stripped.strip("|").split("|")])
    return rows


def _row_text(header: list[str], row: list[str]) -> str:
    """Une ligne de tableau dite en phrases : « Ce qu'on y voit : … Ce qu'on peut y faire : … »."""
    return " ".join(
        f"{name} : {value.rstrip('.')}."
        for name, value in zip(header[1:], row[1:], strict=False)
        if value
    )


def comprehension_entries() -> list[dict[str, str]]:
    """Le guide de compréhension : chaque section, et chaque ligne de ses tableaux (un écran, un
    modèle, une règle) en un passage. « Ce qu'on peut y faire » dit les boutons de chaque écran."""
    entries = []
    sections = re.split(r"^## ", COMPREHENSION.read_text(encoding="utf-8"), flags=re.MULTILINE)
    for block in sections[1:]:
        heading, _, body = block.partition("\n")
        match = re.match(r"(\d+)\.\s*(.+)", heading.strip())
        if not match or match.group(1) in COMPREHENSION_SKIPPED:
            continue
        number, title = match.group(1), match.group(2).strip()
        source = f"{COMPREHENSION_SOURCE}, § {number} « {title} »"
        parts = re.split(r"^### ", IMAGE.sub("", body), flags=re.MULTILINE)
        subsections = [part.partition("\n") for part in parts[1:]] or [(title, "", parts[0])]
        for index, (subtitle, _, text) in enumerate(subsections, start=1):
            name = _cell(subtitle)
            key = f"comprehension:{number}" + ("" if len(subsections) == 1 else f".{index}")
            audience = COMPREHENSION_AUDIENCES.get(name, EVERYONE)
            plain = _plain(HTML.sub(" ", LINK.sub(r"\1", text))).strip()
            if plain:
                entries.append(
                    {
                        "id": key,
                        "kind": "GUIDE",
                        "title": name,
                        "text": _short(plain),
                        "link": "",
                        "source": source,
                        "audience": audience,
                    }
                )
            rows = _table_rows(text)
            for row_index, row in enumerate(rows[1:], start=1):
                described = _row_text(rows[0], row)
                if not row[0] or not described:
                    continue
                entries.append(
                    {
                        "id": f"{key}:{row_index}",
                        "kind": "GUIDE",
                        "title": f"{row[0]}, {name}" if name != title else row[0],
                        "text": _short(described),
                        "link": "",
                        "source": source,
                        "audience": audience,
                    }
                )
    return entries


def faq_entries(number: str, body: str) -> list[dict[str, str]]:
    entries = []
    questions = [FAQ_ITEM.match(line.strip()) for line in body.splitlines()]
    for index, item in enumerate([found for found in questions if found], start=1):
        question, answer = item.group(1).strip(), item.group(2).strip()
        entries.append(
            {
                "id": f"guide:faq:{index}",
                "kind": "GUIDE",
                "title": question,
                "text": _short(_plain(answer)),
                "link": _faq_link(answer),
                "source": f"{GUIDE_SOURCE}, § {number} « {FAQ_SECTION} »",
                "audience": EVERYONE,
            }
        )
    return entries


def method_entries() -> list[dict[str, str]]:
    """Les méthodes de calcul expliquées sur la page Sources."""
    return [
        {
            "id": f"method:{key}",
            "kind": "METHOD",
            "title": title,
            "text": _short(text.replace('\\"', '"')),
            "link": "/sources",
            "source": f"Sources et méthodologie, « {title} »",
            "audience": EVERYONE,
        }
        for key, title, text in METHOD.findall(METHODS.read_text(encoding="utf-8"))
    ]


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


# Les onglets d'une page (EXT-118) : l'écran de chaque route, puis les onglets de son composant
SCREEN_IMPORT = re.compile(
    r'"(/[^"]*)":\s*async\s*\(\)\s*=>\s*\(await import\("@/([^"]+)"\)\)', re.S
)
TABS = re.compile(r"<Tabs\b")
TAB_ITEMS = re.compile(r"items=\{\s*([A-Za-z_][\w]*)?\s*(\(|\[)?", re.S)
# Un onglet : son libellé écrit (« label: "Graphique" »), ou le plus complet d'un libellé
# conditionnel (« label: canUseAi ? "Actualités et sentiment" : "Actualités" »), ou un onglet
# déclaré à part et inséré par « ...(condition ? [onglet] : []) » ; d'un libellé à compteur
# (« `Quiz (${n})` »), la partie fixe
TAB_ENTRY = re.compile(
    r'value:\s*[^,{}]+,\s*label:\s*(?:(?:[\w.]+\s*\?\s*)?"([^"]+)"|`([^`$(]+))'
    r"|\.\.\.\(\s*[\w.]+\s*\?\s*\[(\w+)\]"
)


def _balanced(text: str, start: int) -> str:
    """Le bloc qui commence à l'ouvrante `start` (« [ » ou « { »), jusqu'à sa fermante."""
    pairs = {"[": "]", "{": "}", "(": ")"}
    opening = text[start]
    depth = 0
    for index in range(start, len(text)):
        if text[index] == opening:
            depth += 1
        elif text[index] == pairs[opening]:
            depth -= 1
            if depth == 0:
                return text[start : index + 1]
    return text[start:]


def _tab_block(component: str, start: int) -> str:
    """Le tableau des onglets : écrit sur place, dans une constante, ou rendu par une fonction."""
    items = TAB_ITEMS.search(component, start)
    if items is None:
        return ""
    name, opening = items.group(1), items.group(2)
    if name is None and opening == "[":
        return _balanced(component, items.end() - 1)
    if name is None:
        return ""
    function = re.search(rf"function\s+{name}\s*\([^)]*\)[^{{]*\{{", component)
    if function is not None:
        # Une fonction : les onglets sont ceux du tableau qu'elle rend, dans cet ordre
        body = _balanced(component, function.end() - 1)
        returned = body.find("return [")
        return body if returned < 0 else _balanced(body, returned + len("return "))
    declaration = re.search(
        rf"(?:const|let)\s+{name}\b[^=]*=\s*\[|function\s+{name}\s*\([^)]*\)[^{{]*\{{",
        component,
    )
    if declaration is None:
        return ""
    return _balanced(component, declaration.end() - 1)


def _tab_labels(component: str, block: str) -> list[str]:
    """Les libellés des onglets du tableau, dans l'ordre, onglets insérés à part compris."""
    labels = []
    for written, template, inserted in TAB_ENTRY.findall(block):
        if written or template:
            labels.append((written or template).strip())
            continue
        declared = re.search(rf"const\s+{inserted}\s*=\s*\{{", component)
        if declared is not None:
            labels += [
                (written or template).strip()
                for written, template, _ in TAB_ENTRY.findall(
                    _balanced(component, declared.end() - 1)
                )
                if written or template
            ]
    return labels


def screen_tabs() -> dict[str, list[str]]:
    """Chaque route dont l'écran a des onglets, et leurs noms dans l'ordre affiché."""
    routes = ROUTES.read_text(encoding="utf-8")
    tabs_of: dict[str, list[str]] = {}
    for path, module in SCREEN_IMPORT.findall(routes):
        source = WEB_SOURCE / f"{module}.tsx"
        # Une adresse à deux écrans (la fiche publique et celle de l'application) : Dali répond à un
        # compte connecté, donc à l'écran de l'application, déclaré le premier
        if path in tabs_of or not source.exists():
            continue
        component = source.read_text(encoding="utf-8")
        labels: list[str] = []
        for tabs in TABS.finditer(component):
            for label in _tab_labels(component, _tab_block(component, tabs.start())):
                if label not in labels:
                    labels.append(label)
        if labels:
            tabs_of[path] = labels
    return tabs_of


def section_entries() -> list[dict[str, str]]:
    """Les onglets de chaque page, en un passage : « où trouver les provisions ? » y répond."""
    screens = navigation_entries()
    purposes = purpose_entries()
    entries = []
    for path, labels in sorted(screen_tabs().items()):
        screen = screens.get(path, {})
        title = screen.get("title") or screen.get("label") or purposes.get(path, path)
        listed = ", ".join(f"« {label} »" for label in labels)
        entries.append(
            {
                "id": f"section:{path}",
                "kind": "PAGE",
                "title": f"Les onglets de la page {title}",
                "text": _short(f"La page {title} se lit en onglets : {listed}."),
                "link": "" if ":" in path else path,
                "source": f"La page {title}",
                "audience": screen.get("permission", EVERYONE),
            }
        )
    return entries


def _screen_pattern(path: str) -> re.Pattern[str]:
    """Une adresse d'écran (« /arena/competitions/:competitionId ») en expression régulière."""
    return re.compile("^" + re.sub(r":\w+", "[^/]+", re.escape(path)) + "$")


def link_audience(link: str, screens: dict[str, dict[str, str]]) -> str:
    """Qui peut ouvrir ce lien : la permission de l'écran qu'il ouvre, ou tout compte connecté."""
    for path, screen in screens.items():
        if _screen_pattern(path).match(link):
            return screen.get("permission", EVERYONE)
    return EVERYONE


def within_link_audience(entries: list[dict[str, str]]) -> list[dict[str, str]]:
    """Un passage ouvert à tous qui renvoie vers un écran réservé prend l'audience de cet écran :
    Dali ne propose jamais un lien qu'un rôle ne peut pas ouvrir (EXT-124)."""
    screens = navigation_entries()
    for entry in entries:
        if entry["link"] and entry["audience"] == EVERYONE:
            entry["audience"] = link_audience(entry["link"], screens)
    return entries


def build() -> str:
    entries = within_link_audience(
        page_entries()
        + section_entries()
        + guide_entries()
        + comprehension_entries()
        + method_entries()
        + formula_entries()
        + decision_entries()
        + dataset_entries()
    )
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
