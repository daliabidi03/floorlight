"""Les comptes publics de la Salle des jeux (ADR-063 D4), montrés à un visiteur sur l'accueil."""

from pydantic import Field

from app.domain.game_room import NATURE_LABELS, Nature, PublicLevelCounts
from app.schemas.catalogue import CamelModel


class NatureCountResponse(CamelModel):
    nature: Nature
    label: str = Field(description="« Fictif », « Simulé » ou « Réel », tel qu'affiché")
    levels: int


class PublicGameRoomFiguresResponse(CamelModel):
    levels: int = Field(description="Niveaux ouverts aux joueurs : activés, au scénario jouable")
    chapters: int = Field(description="Chapitres qui contiennent au moins un de ces niveaux")
    by_nature: list[NatureCountResponse]


def to_public_game_room_figures(counts: PublicLevelCounts) -> PublicGameRoomFiguresResponse:
    return PublicGameRoomFiguresResponse(
        levels=counts.levels,
        chapters=counts.chapters,
        by_nature=[
            NatureCountResponse(nature=nature, label=NATURE_LABELS[nature], levels=levels)
            for nature, levels in counts.by_nature.items()
        ],
    )
