"""Remplace les secrets restés à leur valeur d'exemple publiée (EXT-240, ADR-107 D8, AUD-02).

Lancé par `infra/env/rotate-example-secrets.sh` (`task env:rotate`) depuis la racine du dépôt,
plateforme démarrée. Rien n'est jamais affiché : seuls les noms des variables changées sortent.

1. Les variables de `ROTATED` restées à leur valeur de `.env.example` reçoivent une valeur
   aléatoire forte (secrets.token_urlsafe, 32 octets) ; `.env` est réécrit en place (même ordre).
2. Les rôles PostgreSQL déjà créés dans le volume reçoivent leur nouveau mot de passe (ALTER ROLE),
   dans une session où ni pg_stat_statements ni le journal ne gardent le texte des commandes.

La suite (conteneurs un par un, Grafana, comptes de démonstration) est dans le script shell.
"""

import os
import secrets
import subprocess
import sys
from pathlib import Path

ENV_FILE = Path(".env")
EXAMPLE_FILE = Path(".env.example")
# Les huit secrets que l'audit a trouvés à leur valeur d'exemple (AUD-02)
ROTATED = (
    "POSTGRES_SUPERUSER_PASSWORD",
    "CORE_DB_PASSWORD",
    "MARKET_DB_PASSWORD",
    "AI_DB_PASSWORD",
    "RISKLAB_DB_PASSWORD",
    "REDIS_PASSWORD",
    "GRAFANA_ADMIN_PASSWORD",
    "DEMO_ACCOUNTS_PASSWORD",
)
# Le rôle de chaque mot de passe de base (infra/postgres/init/01-schemas-and-roles.sh)
DATABASE_ROLES = {
    "CORE_DB_PASSWORD": "core_app",
    "MARKET_DB_PASSWORD": "market_app",
    "AI_DB_PASSWORD": "ai_app",
    "RISKLAB_DB_PASSWORD": "risklab_app",
}
SECRET_BYTES = 32


def values_of(path: Path) -> dict[str, str]:
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        name, separator, value = line.partition("=")
        if separator and not name.startswith("#"):
            values[name.strip()] = value
    return values


def rewrite(path: Path, changes: dict[str, str]) -> None:
    lines = []
    for line in path.read_text(encoding="utf-8").splitlines():
        name, separator, _ = line.partition("=")
        lines.append(f"{name}={changes[name]}" if separator and name in changes else line)
    temporary = path.with_suffix(".rotation")
    # Créé en 600 d'emblée : les nouveaux secrets ne sont jamais lisibles par un autre compte
    descriptor = os.open(temporary, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(descriptor, "w", encoding="utf-8") as written:
        written.write("\n".join(lines) + "\n")
    temporary.replace(path)


def alter_roles(changes: dict[str, str], superuser: str) -> None:
    """Le texte passe par l'entrée standard de psql : jamais dans la ligne de commande. Une seule
    transaction (-1) : tous les rôles changent, ou aucun. Ni pg_stat_statements, ni le journal, ni
    la ligne STATEMENT d'une commande en échec ne gardent le texte."""
    statements = [
        "SET pg_stat_statements.track_utility = off;",
        "SET log_statement = 'none';",
        "SET log_min_error_statement = panic;",
    ]
    roles = dict(DATABASE_ROLES)
    roles["POSTGRES_SUPERUSER_PASSWORD"] = superuser
    for name, role in roles.items():
        if name in changes:
            password = changes[name].replace("'", "''")
            statements.append(f"ALTER ROLE \"{role}\" PASSWORD '{password}';")
    subprocess.run(
        [
            "docker",
            "compose",
            "exec",
            "-T",
            "postgres",
            "sh",
            "-c",
            'psql -X -q -1 -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"',
        ],
        input="\n".join(statements) + "\n",
        text=True,
        check=True,
        stdout=subprocess.DEVNULL,
    )


NOTHING_TO_CHANGE = 3
RESTORE_COMMAND = "restore"


def restore(previous_file: Path) -> int:
    """Retour arrière : les rôles reprennent les mots de passe d'un ancien .env déchiffré."""
    current, previous = values_of(ENV_FILE), values_of(previous_file)
    changes = {name: previous[name] for name in ROTATED if previous.get(name) != current.get(name)}
    if not changes:
        print("Ancien et nouveau .env identiques : rien à remettre.")
        return NOTHING_TO_CHANGE
    alter_roles(changes, current["POSTGRES_SUPERUSER"])
    rewrite(ENV_FILE, changes)
    print("Secrets remis à l'ancienne valeur : " + ", ".join(sorted(changes)))
    return 0


def main() -> int:
    if sys.argv[1:2] == [RESTORE_COMMAND] and len(sys.argv) == 3:
        return restore(Path(sys.argv[2]))
    current, example = values_of(ENV_FILE), values_of(EXAMPLE_FILE)
    changes = {
        name: secrets.token_urlsafe(SECRET_BYTES)
        for name in ROTATED
        if name in current and current[name] == example.get(name)
    }
    if not changes:
        print("Aucun secret à sa valeur d'exemple : rien à changer.")
        return NOTHING_TO_CHANGE
    # Les rôles d'abord : si PostgreSQL refuse, .env garde les mots de passe qui marchent encore
    alter_roles(changes, current["POSTGRES_SUPERUSER"])
    rewrite(ENV_FILE, changes)
    print("Secrets remplacés : " + ", ".join(sorted(changes)))
    return 0


if __name__ == "__main__":
    sys.exit(main())
