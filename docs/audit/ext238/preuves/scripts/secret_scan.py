"""Cherche les valeurs secrètes de .env dans un dossier (bundle web), sans jamais les afficher."""
import sys
from pathlib import Path
env = Path("/Users/medaliabidi/Documents/faculte projet/simulateur-salle-marche/.env").read_text().splitlines()
secrets = {}
for line in env:
    if "=" in line and not line.startswith("#"):
        name, value = line.split("=", 1)
        if any(k in name for k in ("PASSWORD", "SECRET", "TOKEN", "PRIVATE", "API_KEY", "ENCRYPTION", "SIGNING")) and len(value.strip()) >= 8:
            secrets[name] = value.strip()
hits = {}
for f in Path(sys.argv[1]).rglob("*"):
    if f.is_file():
        data = f.read_bytes()
        for name, value in secrets.items():
            if value.encode() in data:
                hits.setdefault(name, []).append(f.name)
print("variables vérifiées :", len(secrets), "->", ", ".join(sorted(secrets)))
print("trouvées dans le bundle :", hits or "aucune")
