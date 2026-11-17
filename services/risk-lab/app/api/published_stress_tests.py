"""Les stress tests publiés, le guide et les résultats officiels, en lecture seule (EXT-136 à 138).

Lus avec `stress_results:read` (tous les rôles, V91) ou `stress_test:run` (l'analyste) : ni
réglages, ni lancement. Publier et retirer sont dans `stress_tests.py`, réservés à l'auteur.
"""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Response

from app.api.dependencies import ClockDependency, Publications, Scenarios
from app.api.problems import NOT_FOUND_RESPONSES, VALIDATION_RESPONSES
from app.core.config import API_PREFIX
from app.ml.reference_satellite import reference_sensitivity
from app.schemas.stress_guide import StressGuideResponse, to_stress_guide
from app.schemas.stress_tests import (
    PublicationSummaryResponse,
    PublishedStressTestResponse,
    SupervisoryResultResponse,
    SupervisoryResultsResponse,
    SupervisorySourceResponse,
    to_publication_summary,
    to_published,
)
from app.services.bank_catalogue import load_catalogue, starting_values
from app.services.scenario_service import bank_of
from app.services.stress_report import PDF_MEDIA_TYPE, render_stress_report
from app.services.supervisory_catalogue import SUPERVISORY_SOURCES, supervisory_results
from floorlight_auth import PERMISSION_RESPONSES, require_any_permission

READERS = Depends(require_any_permission("stress_results:read", "stress_test:run"))

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Stress tests publiés"],
    dependencies=[READERS],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/published-stress-tests",
    operation_id="listPublishedStressTests",
    summary="Les stress tests publiés par les analystes, du plus récent au plus ancien",
    response_model=list[PublicationSummaryResponse],
)
def list_published_stress_tests(publications: Publications) -> list[PublicationSummaryResponse]:
    return [to_publication_summary(item) for item in publications.published()]


@router.get(
    "/published-stress-tests/{runId}",
    operation_id="getPublishedStressTest",
    summary="Un stress test publié, tel qu'il a été calculé",
    response_model=PublishedStressTestResponse,
    responses={**VALIDATION_RESPONSES, **NOT_FOUND_RESPONSES},
)
def get_published_stress_test(
    run_id: Annotated[UUID, Path(alias="runId")], publications: Publications
) -> PublishedStressTestResponse:
    return to_published(publications.published_one(run_id))


@router.get(
    "/published-stress-tests/{runId}/report.pdf",
    operation_id="getPublishedStressTestReport",
    summary="Le rapport PDF d'un stress test publié",
    response_class=Response,
    responses={
        200: {
            "content": {PDF_MEDIA_TYPE: {"schema": {"type": "string", "format": "binary"}}},
            "description": "Le rapport, à télécharger",
        },
        **NOT_FOUND_RESPONSES,
    },
)
def get_published_stress_test_report(
    run_id: Annotated[UUID, Path(alias="runId")],
    publications: Publications,
    scenarios: Scenarios,
    clock: ClockDependency,
) -> Response:
    content = publications.published_one(run_id).content
    pdf = render_stress_report(content, clock(), scenarios.thresholds.current())
    return Response(
        content=pdf,
        media_type=PDF_MEDIA_TYPE,
        headers={
            "Content-Disposition": f'attachment; filename="stress-test-publie-{run_id}.pdf"',
            "Cache-Control": "private, no-store",
        },
    )


@router.get(
    "/stress-guide",
    operation_id="getStressGuide",
    summary="Comprendre le stress testing : chaque question, sa réponse et ses sources",
    response_model=StressGuideResponse,
)
def get_stress_guide(scenarios: Scenarios) -> StressGuideResponse:
    """Le guide de l'écran « Comprendre » (EXT-69), avec les seuils en vigueur."""
    catalogue = load_catalogue()
    return to_stress_guide(
        thresholds=scenarios.thresholds.current(),
        scenarios=scenarios.built_ins(),
        banks=catalogue.banks,
        starting_values=starting_values(),
        sensitivity=reference_sensitivity(),
        example_bank=bank_of("CONVENTIONAL-SECTOR"),
    )


@router.get(
    "/supervisory-results",
    operation_id="getSupervisoryResults",
    summary="Les résultats officiels publiés, banque par banque, par l'EBA et la Réserve fédérale",
    response_model=SupervisoryResultsResponse,
)
def get_supervisory_results() -> SupervisoryResultsResponse:
    return SupervisoryResultsResponse(
        sources=[
            SupervisorySourceResponse(
                authority=source.authority.value,
                name=source.name,
                url=source.url,
                data_url=source.data_url,
                licence=source.licence,
                retrieved_on=source.retrieved_on,
                selection=source.selection,
                measure=source.measure,
            )
            for source in SUPERVISORY_SOURCES.values()
        ],
        results=[
            SupervisoryResultResponse(
                authority=result.authority.value,
                exercise=result.exercise,
                published_on=result.published_on,
                scenario=result.scenario,
                bank_name=result.bank_name,
                country=result.country,
                identifier=result.identifier,
                cet1_start=result.cet1_start,
                cet1_end=result.cet1_end,
                cet1_min=result.cet1_min,
                minimum_origin=result.minimum_origin.value,
                depletion=result.depletion,
            )
            for result in supervisory_results()
        ],
    )
