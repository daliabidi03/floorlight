import pytest
from fastapi import APIRouter, Depends, FastAPI
from fastapi.testclient import TestClient

from floorlight_auth import (
    AUTHENTICATION_RESPONSES,
    PERMISSION_RESPONSES,
    AccessTokenVerifier,
    CurrentUser,
    get_authenticated_user,
    install_authentication,
    require_any_permission,
    require_permission,
)
from floorlight_auth.testing import TokenFactory

ME_PATH = "/api/v1/test/me"
STRESS_TESTS_PATH = "/api/v1/test/stress-tests"
THRESHOLDS_PATH = "/api/v1/test/stress-thresholds"
THRESHOLD_READERS = ("stress_test:run", "stress_scenario:manage")
REQUIRED_PERMISSION = "stress_test:run"


def build_app(verifier: AccessTokenVerifier) -> FastAPI:
    """Petite application protégée comme le sont les services : un routeur, une dépendance."""
    app = FastAPI()
    install_authentication(app, verifier)
    router = APIRouter(
        prefix="/api/v1/test",
        dependencies=[Depends(get_authenticated_user)],
        responses=AUTHENTICATION_RESPONSES,
    )

    @router.get("/me")
    def read_me(user: CurrentUser) -> dict[str, object]:
        return {
            "userId": str(user.user_id),
            "roles": sorted(user.roles),
            "permissions": sorted(user.permissions),
            "accountType": user.account_type,
        }

    @router.post(
        "/stress-tests",
        dependencies=[Depends(require_permission(REQUIRED_PERMISSION))],
        responses=PERMISSION_RESPONSES,
    )
    def run_stress_test() -> dict[str, str]:
        return {"status": "ACCEPTED"}

    @router.get(
        "/stress-thresholds",
        dependencies=[Depends(require_any_permission(*THRESHOLD_READERS))],
        responses=PERMISSION_RESPONSES,
    )
    def read_thresholds() -> dict[str, str]:
        return {"status": "OK"}

    app.include_router(router)
    return app


@pytest.fixture
def token_factory() -> TokenFactory:
    return TokenFactory()


@pytest.fixture
def client(token_factory: TokenFactory) -> TestClient:
    return TestClient(build_app(token_factory.verifier()))
