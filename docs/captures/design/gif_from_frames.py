"""Assemble des captures PNG en GIF animé (captures du design, refonte 2).

Les images sont prises par `apps/web/e2e/design-captures.spec.ts` ; Pillow est déjà installée avec
market-engine (ADR-001). Usage :

    uv run --project services/market-engine python docs/captures/design/gif_from_frames.py \
        <dossier des images> <fichier.gif> <durée d'une image en ms>
"""

import sys
from pathlib import Path

from PIL import Image

# Largeur du GIF : lisible dans un rapport, sans dépasser quelques mégaoctets
GIF_WIDTH = 960
# Palette par image : assez pour les dégradés de l'interface, sans tramage qui grossit le fichier
PALETTE_SIZE = 128


def frame_of(path: Path) -> Image.Image:
    image = Image.open(path).convert("RGB")
    height = round(image.height * GIF_WIDTH / image.width)
    resized = image.resize((GIF_WIDTH, height), Image.Resampling.LANCZOS)
    return resized.quantize(
        colors=PALETTE_SIZE, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
    )


def assemble(frames_folder: Path, output: Path, frame_duration_ms: int) -> int:
    """Écrit le GIF (en boucle) et rend le nombre d'images."""
    paths = sorted(frames_folder.glob("*.png"))
    if not paths:
        raise SystemExit(f"Aucune image PNG dans {frames_folder}")
    frames = [frame_of(path) for path in paths]
    frames[0].save(
        output,
        save_all=True,
        append_images=frames[1:],
        duration=frame_duration_ms,
        loop=0,
        optimize=True,
    )
    return len(frames)


if __name__ == "__main__":
    folder, target, duration = sys.argv[1], sys.argv[2], int(sys.argv[3])
    count = assemble(Path(folder), Path(target), duration)
    sys.stdout.write(f"{target} : {count} images\n")
