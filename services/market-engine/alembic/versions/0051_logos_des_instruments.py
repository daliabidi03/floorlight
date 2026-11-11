"""Logos des instruments (EXT-65, ADR-055).

Révision : 0051
Précédente : 0050
Créée le : 2026-11-10

`instrument_logos` : la petite image de chaque instrument, téléchargée une fois par
`python -m app.commands.download_logos` et gardée ici (quelques Ko chacune, sauvegardées avec la
base) : logo de la société (Wikidata, fichier sur Wikimedia Commons), drapeau du pays (devise,
indice, obligation) ou image de la matière première. Sa licence, son auteur et sa page d'origine
l'accompagnent. Un instrument sans ligne a un monogramme à l'écran.
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0051"
down_revision: str | None = "0050"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "instrument_logos",
        sa.Column(
            "symbol",
            sa.Text(),
            sa.ForeignKey("instruments.symbol", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("kind", sa.Text(), nullable=False),
        sa.Column("media_type", sa.Text(), nullable=False),
        sa.Column("image", sa.LargeBinary(), nullable=False),
        sa.Column("source_page", sa.Text(), nullable=False),
        sa.Column("licence", sa.Text(), nullable=False),
        sa.Column("author", sa.Text(), nullable=True),
        sa.Column("fetched_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "kind IN ('COMPANY_LOGO', 'FLAG', 'COMMODITY')", name="instrument_logos_kind_check"
        ),
        sa.CheckConstraint(
            "media_type IN ('image/png', 'image/webp', 'image/jpeg')",
            name="instrument_logos_media_type_check",
        ),
        # Une petite image : 64 Ko au plus
        sa.CheckConstraint("octet_length(image) <= 65536", name="instrument_logos_size_check"),
    )


def downgrade() -> None:
    op.drop_table("instrument_logos")
