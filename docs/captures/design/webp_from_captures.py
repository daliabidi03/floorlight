"""Convertit les captures brutes d'une passe de design en WebP versionnés (passe de design 3).

Les captures brutes (JPEG, page entière, trois largeurs, deux thèmes) restent hors du dépôt ; seules
les images utiles à la relecture y entrent, en WebP : à 1 440 px dans les deux thèmes, et à 390 px
en sombre. Pillow est déjà installée avec market-engine (ADR-001). Usage :

    uv run --project services/market-engine python docs/captures/design/webp_from_captures.py \
        <dossier des captures brutes> <dossier WebP> <écran> [<écran> …]
"""

import sys
from pathlib import Path

from PIL import Image

# Qualité WebP : le texte reste net à la lecture, une page entière pèse quelques centaines de Ko
WEBP_QUALITY = 60
# Nos propres captures : la plus grande (écran connecté d'avant la correction du bandeau, 30 423 sur
# 12 107 px) dépasse la limite de Pillow contre les images piégées ; elle est relevée pour elles
Image.MAX_IMAGE_PIXELS = 400_000_000
# Les variantes gardées : (thème, largeur)
KEPT_VARIANTS = (("sombre", 1440), ("clair", 1440), ("sombre", 390))


def convert(raw_folder: Path, webp_folder: Path, screens: list[str]) -> list[Path]:
    """Écrit un WebP par écran et par variante gardée ; rend les fichiers écrits."""
    webp_folder.mkdir(parents=True, exist_ok=True)
    written = []
    for screen in screens:
        for theme, width in KEPT_VARIANTS:
            source = raw_folder / f"{screen}-{theme}-{width}.jpg"
            if not source.exists():
                raise SystemExit(f"Capture absente : {source}")
            target = webp_folder / f"{screen}-{theme}-{width}.webp"
            image = Image.open(source).convert("RGB")
            # Rognée à la largeur de l'écran : avant la correction du bandeau des cotations, une
            # capture d'écran connecté mesurait 30 591 px de large (passe 3, journal de bord)
            visible = image.crop((0, 0, min(image.width, width), image.height))
            visible.save(target, "WEBP", quality=WEBP_QUALITY, method=6)
            written.append(target)
    return written


if __name__ == "__main__":
    raw, webp, *names = sys.argv[1:]
    files = convert(Path(raw), Path(webp), names)
    total_kb = sum(path.stat().st_size for path in files) / 1024
    sys.stdout.write(f"{len(files)} images WebP, {total_kb:.0f} Ko\n")
