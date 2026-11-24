"""Planches d'audit : pour chaque page et rôle, les quatre largeurs côte à côte (EXT-238).

Usage (dans un environnement uv qui a Pillow) : python sheets.py <dossier captures> <dossier sortie> <hauteur max px>
Chaque colonne montre le haut de la page (jusqu'à `hauteur max` px de capture), réduit de moitié ;
le titre indique la largeur, la hauteur totale de la page et le débordement mesuré.
"""

import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

Image.MAX_IMAGE_PIXELS = 400_000_000
source, target, max_height = Path(sys.argv[1]), Path(sys.argv[2]), int(sys.argv[3])
target.mkdir(parents=True, exist_ok=True)
results = json.loads((source / "results.json").read_text())
by_key = {}
for row in results:
    by_key.setdefault((row["name"], row["role"]), {})[row["width"]] = row
font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 20)
SCALE = 0.5
GAP = 16
for (name, role), widths in sorted(by_key.items()):
    columns = []
    for width in sorted(widths, reverse=True):
        path = source / f"{name}-{role}-{width}.png"
        if not path.exists():
            continue
        image = Image.open(path).convert("RGB")
        full_height = image.height
        image = image.crop((0, 0, image.width, min(image.height, max_height)))
        image = image.resize((round(image.width * SCALE), round(image.height * SCALE)))
        row = widths[width]
        label = f"{width} px · page {full_height} px · débord. {row.get('overflow', '?')} px"
        band = Image.new("RGB", (image.width, 34), (236, 239, 244))
        ImageDraw.Draw(band).text((8, 6), label, fill=(20, 24, 33), font=font)
        column = Image.new("RGB", (image.width, band.height + image.height), (255, 255, 255))
        column.paste(band, (0, 0))
        column.paste(image, (0, band.height))
        columns.append(column)
    if not columns:
        continue
    total_width = sum(c.width for c in columns) + GAP * (len(columns) - 1)
    height = max(c.height for c in columns)
    title = Image.new("RGB", (total_width, 40), (20, 24, 33))
    ImageDraw.Draw(title).text((10, 8), f"{name} — {role} — {widths[max(widths)]['path']}", fill=(245, 247, 250), font=font)
    sheet = Image.new("RGB", (total_width, title.height + height), (255, 255, 255))
    sheet.paste(title, (0, 0))
    x = 0
    for column in columns:
        sheet.paste(column, (x, title.height))
        x += column.width + GAP
    sheet.save(target / f"{name}-{role}.webp", "WEBP", quality=58, method=6)
print("planches :", len(list(target.glob("*.webp"))))
