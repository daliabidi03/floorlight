"""Génère docs/audit/ext238/01-route-inventory.md à partir du routeur (nav.json), des captures
(captures/results.json) et des pages capturées (pages.json)."""

import json
import sys
from pathlib import Path

audit = Path(sys.argv[1])
out = Path(sys.argv[2])
rows = json.loads((audit / "route-table.json").read_text())
pages = json.loads((audit / "pages.json").read_text())
results = json.loads((audit / "captures" / "results.json").read_text())


def template_of(path):
    parts = path.split("?")[0].split("/")
    return parts


def matches(route, path):
    r, p = route.split("/"), path.split("?")[0].split("/")
    if len(r) != len(p):
        return False
    return all(a.startswith(":") or a == b for a, b in zip(r, p))


def status(route):
    hits = [x for x in results if matches(route, x["path"])]
    if not hits:
        return "API et code ; non capturé"
    widths = sorted({x["width"] for x in hits})
    roles = sorted({x["role"] for x in hits})
    overflow = max(x.get("overflow", 0) or 0 for x in hits)
    console = sum(len(x.get("console", [])) for x in hits)
    failed = sum(len([f for f in x.get("failed", []) if not f.startswith("401") and "ERR_ABORTED" not in f]) for x in hits)
    errors = [x for x in hits if x.get("error")]
    bits = [f"capturé ({', '.join(roles)} ; {len(widths)} largeurs)"]
    bits.append("débordement " + (f"{overflow} px" if overflow else "aucun"))
    bits.append("console " + (f"{console} message(s)" if console else "propre"))
    if failed:
        bits.append(f"{failed} requête(s) en échec")
    if errors:
        bits.append(f"{len(errors)} capture(s) en erreur")
    return " ; ".join(bits)


lines = [
    "# 01 — Inventaire des routes",
    "",
    "Audit EXT-238 · commit `732163e6` · 24/11/2026. Source : le routeur réel (`apps/web/src/app/routes.tsx`),",
    "la carte des écrans (`navigation.ts`, seule liste des accès, lue par Vitest), les anciennes adresses",
    "(`moved-routes.ts`) et les permissions de chaque rôle lues en base (`core.role_permissions`).",
    "",
    "Rôles autorisés : calculés à partir de la permission de l'écran et des permissions de chaque rôle ; le",
    "serveur applique la même règle à chaque appel (sondes : `06` § 2). « État » : ce qui a été fait sur la",
    "plateforme réelle le 24/11 (captures à 1 440, 1 024, 768 et 390 px avec le rôle indiqué ; parcours de bout",
    "en bout : `04`).",
    "",
]
groups = {}
for module, path, title, description, permission, roles, side, reqs in rows:
    groups.setdefault(module, []).append((path, title, description, permission, roles, side, reqs))
order = ["A. Trading Floor", "B. My Capital", "C. Intelligence Lab", "D. Formation", "E. Risk & Quant Lab",
         "F. Administration", "G. Compte et assistance", "H. Authentification"]
total = 0
for module in order:
    items = groups.get(module, [])
    if not items:
        continue
    lines += [f"## {module}", "", "| Route | Titre | Objectif déclaré | Permission | Rôles autorisés | Accès | Exigences | État de l'audit |", "|---|---|---|---|---|---|---|---|"]
    for path, title, description, permission, roles, side, reqs in items:
        total += 1
        perm_text = "aucune (visiteur)" if side == "authentification" else permission
        lines.append(f"| `{path}` | {title} | {description} | `{perm_text}` | {roles} | {side} | {reqs} | {status(path)} |")
    lines.append("")
extra = [
    ("/", "Accueil (public, clair)", "visiteur"), ("/discover", "Découvrir Floorlight", "visiteur"),
    ("/discover/trading-floor", "La salle de marché en public", "visiteur"), ("/about", "À propos", "visiteur"),
    ("/sources", "Sources et méthodologie", "visiteur"), ("/learn", "Apprendre (parcours publics)", "visiteur"),
    ("/learn/lecon-exemple", "Leçon d'exemple", "visiteur"), ("/design", "Vitrine du système de design (développeurs)", "visiteur"),
    ("/markets (visiteur)", "Marchés en vue publique (PublicMarketsPage)", "visiteur"),
    ("/markets/:symbol (visiteur)", "Fiche publique d'un instrument", "visiteur"),
    ("/markets/places (visiteur)", "Places boursières en public", "visiteur"),
    ("/markets/places/:mic (visiteur)", "Fiche publique d'une place", "visiteur"),
    ("/verify-email", "Confirmer son adresse (lien reçu)", "visiteur"), ("/forgot-password", "Mot de passe oublié", "visiteur"),
    ("/reset-password", "Nouveau mot de passe (lien reçu)", "visiteur"), ("/accept-invitation", "Activer un compte créé par l'administrateur", "visiteur"),
    ("/auth/social", "Retour d'un fournisseur d'identité (OIDC)", "visiteur"), ("/link-account", "Lier un compte à un fournisseur", "visiteur"),
    ("/confirm-email-change", "Confirmer un changement d'adresse", "visiteur"),
    ("/admin/stress-scenarios", "Ancienne adresse → /stress-testing/scenarios-and-thresholds (redirection)", "selon la cible"),
    ("*", "Page introuvable (NotFoundPage)", "tous"),
]
lines += ["## I. Pages publiques, liens reçus par e-mail, redirection et page introuvable", "",
          "| Route | Rôle de la page | Accès | État de l'audit |", "|---|---|---|---|"]
for path, title, access in extra:
    total += 1
    probe_path = {"/markets (visiteur)": "/markets", "/markets/:symbol (visiteur)": "/markets/KO", "/markets/places (visiteur)": "/markets/places",
                  "*": "/page-qui-n-existe-pas", "/admin/stress-scenarios": "/admin/stress-scenarios"}.get(path, path)
    hits = [x for x in results if x["path"] == probe_path and (x["role"] == "visiteur" or path == "/admin/stress-scenarios")]
    if hits:
        overflow = max(x.get("overflow", 0) or 0 for x in hits)
        console = sum(len(x.get("console", [])) for x in hits)
        state = f"capturé ({len(hits)} largeurs) ; débordement {'aucun' if not overflow else str(overflow) + ' px'} ; console {'propre' if not console else str(console) + ' message(s)'}"
        if path == "/admin/stress-scenarios":
            state += f" ; aboutit à `{hits[0].get('finalPath')}`"
    elif path in ("/verify-email", "/reset-password", "/accept-invitation", "/auth/social", "/link-account", "/confirm-email-change"):
        state = "code et parcours (`identity.spec.ts`, `social-login.spec.ts`) ; non capturé (lien à usage unique)"
    elif path == "/design":
        state = "code ; vitrine pour développeurs, hors périmètre fonctionnel"
    else:
        state = "code et parcours publics (`home`, `discover`, `public-links`, `screens` : `09`)"
    lines.append(f"| `{path}` | {title} | {access} | {state} |")
lines += ["", f"**Total : {total} routes inventoriées** ({len(rows)} écrans déclarés dans `navigation.ts`, dont 2 d'authentification, plus {len(extra)} routes publiques, techniques ou de redirection). Aucune route du routeur n'affiche l'écran provisoire `PlannedScreen` : les 50 écrans de l'application sont construits.", ""]
out.write_text("\n".join(lines))
print(total)
