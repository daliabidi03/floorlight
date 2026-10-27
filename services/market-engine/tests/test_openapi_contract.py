"""Le contrat OpenAPI annonce les vraies erreurs : 400 VALIDATION_FAILED, jamais 422."""

from fastapi import FastAPI


def test_no_route_announces_the_default_422_response(app: FastAPI) -> None:
    contract = app.openapi()

    for path, operations in contract["paths"].items():
        for method, operation in operations.items():
            assert "422" not in operation["responses"], f"{method.upper()} {path}"
    assert "HTTPValidationError" not in contract["components"]["schemas"]


def test_routes_with_parameters_announce_the_400_validation_problem(app: FastAPI) -> None:
    operation = app.openapi()["paths"]["/api/v1/market/instruments"]["get"]

    content = operation["responses"]["400"]["content"]
    assert content == {
        "application/problem+json": {"schema": {"$ref": "#/components/schemas/ValidationProblem"}}
    }


def test_every_error_response_is_documented_as_problem_json(app: FastAPI) -> None:
    for path, operations in app.openapi()["paths"].items():
        for method, operation in operations.items():
            for status_code, response in operation["responses"].items():
                if int(status_code) >= 400:
                    assert list(response["content"]) == ["application/problem+json"], (
                        f"{method.upper()} {path} {status_code}"
                    )
