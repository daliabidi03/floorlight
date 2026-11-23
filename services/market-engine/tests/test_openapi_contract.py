"""Le contrat OpenAPI annonce les vraies erreurs : 400 VALIDATION_FAILED, jamais 422."""

from fastapi import FastAPI


def test_no_route_announces_the_default_422_response(app: FastAPI) -> None:
    contract = app.openapi()

    for path, operations in contract["paths"].items():
        for method, operation in operations.items():
            declared = operation["responses"].get("422")
            if declared is not None:
                # Seule une règle métier non respectée répond 422, en Problem Details
                schema = declared["content"]["application/problem+json"]["schema"]
                assert schema == {"$ref": "#/components/schemas/ProblemDetail"}, f"{method} {path}"
    assert "HTTPValidationError" not in contract["components"]["schemas"]


def test_a_business_rule_violation_is_documented_as_422(app: FastAPI) -> None:
    responses = app.openapi()["paths"]["/api/v1/market/engine-settings"]["put"]["responses"]

    assert set(responses) >= {"200", "400", "403", "409", "422"}
    assert "/ValidationProblem" in str(responses["400"])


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


def test_every_schema_has_a_short_name_for_the_generated_client(app: FastAPI) -> None:
    """Deux classes de même nom dans deux modules donneraient « app__domain__…__AssetClass » :
    le client TypeScript généré perdrait son type (constaté avec le modèle d'exécution)."""
    names = list(app.openapi()["components"]["schemas"])

    assert [name for name in names if "__" in name] == []


def test_backtest_strategies_announce_their_performance_or_null_for_older_ones(
    app: FastAPI,
) -> None:
    """EXT-237 : un ajout seulement ; null pour un backtest calculé avant (« non calculé »)."""
    schemas = app.openapi()["components"]["schemas"]

    strategy = schemas["StrategyResultResponse"]
    assert "performance" in strategy["required"]
    assert strategy["properties"]["performance"]["anyOf"] == [
        {"$ref": "#/components/schemas/BacktestPerformanceResponse"},
        {"type": "null"},
    ]
    assert set(schemas["BacktestPerformanceResponse"]["properties"]) == {
        "positions",
        "monthlyReturns",
        "drawdown",
    }
    assert set(schemas["PositionStatisticsResponse"]["properties"]) == {
        "closedPositions",
        "winningPositions",
        "losingPositions",
        "winRate",
        "averageGain",
        "averageLoss",
        "bestPosition",
        "worstPosition",
        "profitFactor",
        "hasOpenPosition",
    }
    # Les mesures d'avant restent telles quelles
    assert set(schemas["BacktestMetricsResponse"]["properties"]) == {
        "finalValue",
        "totalReturn",
        "annualizedReturn",
        "annualizedVolatility",
        "sharpeRatio",
        "maxDrawdown",
        "tradeCount",
        "feesPaid",
        "executionCosts",
        "tradingDays",
    }
