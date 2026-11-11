"""Contrat du guide de la page « Modèles d'IA » (EXT-80)."""

from pydantic import Field

from app.schemas.ai_guide import GuideQuestionResponse
from app.schemas.trend import CamelModel
from app.services.models_guide import FAMILIES, QUESTIONS


class ModelFamilyGuideResponse(CamelModel):
    code: str = Field(examples=["TREND"])
    title: str
    candidates: str = Field(description="Les modèles mis en concurrence")
    validation: str = Field(description="Sur quelles séances ils sont jugés")
    criterion: str = Field(description="Ce qui désigne le retenu")
    reference: str = Field(description="La référence simple à battre")
    activation: str = Field(description="Qui active une version, et quand")


class ModelsGuideResponse(CamelModel):
    questions: list[GuideQuestionResponse]
    families: list[ModelFamilyGuideResponse]


def to_models_guide() -> ModelsGuideResponse:
    return ModelsGuideResponse(
        questions=[
            GuideQuestionResponse(question=item.question, answer=item.answer) for item in QUESTIONS
        ],
        families=[
            ModelFamilyGuideResponse(
                code=family.code,
                title=family.title,
                candidates=family.candidates,
                validation=family.validation,
                criterion=family.criterion,
                reference=family.reference,
                activation=family.activation,
            )
            for family in FAMILIES
        ],
    )
