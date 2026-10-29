"""Route du calendrier économique officiel (UI-06, étape 3d) : publications et décisions à venir."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.dependencies import EconomicCalendar
from app.core.config import API_PREFIX
from app.schemas.economic_calendar import EconomicCalendarResponse, to_economic_calendar_response
from floorlight_auth import PERMISSION_RESPONSES, require_permission

# Au plus un an et deux mois : l'horizon des calendriers relevés
MAX_DAYS = 425
DEFAULT_DAYS = 60

router = APIRouter(
    prefix=API_PREFIX,
    tags=["Calendrier économique"],
    dependencies=[Depends(require_permission("market:read"))],
    responses=PERMISSION_RESPONSES,
)


@router.get(
    "/economic-calendar",
    operation_id="getEconomicCalendar",
    summary="Publications officielles et décisions des banques centrales à venir, et leurs sources",
    response_model=EconomicCalendarResponse,
)
def get_economic_calendar(
    calendar: EconomicCalendar,
    days: Annotated[int, Query(ge=1, le=MAX_DAYS, description="Jours à venir")] = DEFAULT_DAYS,
) -> EconomicCalendarResponse:
    return to_economic_calendar_response(calendar.upcoming(days))
