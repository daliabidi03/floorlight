"""Convertit en WebP, à 1 200 px de large, les captures citées par le guide utilisateur.

Pillow est déjà installée avec market-engine (ADR-001). Usage :

    uv run --project services/market-engine python docs/captures/guide/webp_from_jpeg.py <brutes>
"""

import re
import sys
from pathlib import Path

from PIL import Image

GUIDE_FOLDER = Path(__file__).resolve().parent
GUIDE_PAGE = GUIDE_FOLDER.parents[1] / "guide-utilisateur.md"
GUIDE_WIDTH = 1200
# Qualité WebP : le texte reste net à la lecture, une page entière pèse quelques centaines de Ko
WEBP_QUALITY = 60
# Nos propres captures : une page entière dépasse la limite de Pillow contre les images piégées
Image.MAX_IMAGE_PIXELS = 400_000_000


def convert(raw_folder: Path) -> list[Path]:
    cited = re.findall(r"captures/guide/([\w-]+)\.webp", GUIDE_PAGE.read_text(encoding="utf-8"))
    written = []
    for name in cited:
        with Image.open(raw_folder / f"{name}.jpg") as image:
            height = round(image.height * GUIDE_WIDTH / image.width)
            target = GUIDE_FOLDER / f"{name}.webp"
            image.resize((GUIDE_WIDTH, height)).save(target, "WEBP", quality=WEBP_QUALITY)
        written.append(target)
    return written


if __name__ == "__main__":
    for path in convert(Path(sys.argv[1])):
        print(path.name)
