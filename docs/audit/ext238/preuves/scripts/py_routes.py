"""Pour un service FastAPI : chaque route, son verbe et les permissions exigées (None = publique)."""
import json, sys
sys.path.insert(0, ".")
from app.core.config import Settings
from app.main import create_app
from floorlight_auth.role_matrix import effective_routes, required_permissions
fields = Settings.model_fields
kwargs = {"DATABASE_URL": "postgresql+psycopg://test@localhost/unused"}
for flag in ("SNAPSHOT_WARMER_ENABLED",):
    if flag in fields:
        kwargs[flag] = False
app = create_app(Settings(**kwargs))
rows = []
for route in effective_routes(app):
    perms = required_permissions(route.dependant)
    for method in sorted(route.methods - {"HEAD", "OPTIONS"}):
        rows.append({"verb": method, "path": route.path, "perms": None if perms is None else sorted(perms)})
json.dump(rows, open(sys.argv[1], "w"), indent=1)
print(len(rows), "routes ;", sum(1 for r in rows if r["perms"] is None), "publiques")
