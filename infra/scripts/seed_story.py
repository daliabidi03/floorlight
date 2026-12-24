"""L'histoire de démonstration de `task seed` (NFR-07) : cinq situations à montrer.

Un débutant qui progresse, un concours en cours, une banque fragile face à une hausse des taux, un
produit d'assurance déficitaire, et un portefeuille d'exemple vivant pour chaque compte qui peut
trader (EXT-28, ADR-045). Tout passe par l'API publique, comme un utilisateur : chaque
règle métier s'applique, aucune ligne n'est écrite directement en base. Seule exception : le
portefeuille d'exemple est ouvert par une route interne de développement, pour porter son
étiquette « Exemple » ; ses ordres passent ensuite par l'API publique. Relancer le script ne
recrée rien : chaque histoire vérifie d'abord si elle existe déjà.

Exécuté dans le conteneur market-engine, comme `wait_for_price_feed.py`, par `task seed`.
"""

import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import ROUND_HALF_EVEN, Decimal
from typing import Any

GATEWAY_URL = os.environ.get("STORY_GATEWAY_URL", "http://gateway:8080")
# Route interne de développement, jamais routée par le gateway (ADR-045)
CORE_API_INTERNAL_URL = os.environ.get("STORY_CORE_API_URL", "http://core-api:8081")
REQUEST_TIMEOUT_SECONDS = 60
JOB_POLL_SECONDS = 2
JOB_TIMEOUT_SECONDS = 600
# Juste après le démarrage, le moteur de marché n'a pas encore de prix pour tous les titres
PRICE_WAIT_SECONDS = 180
PRICE_POLL_SECONDS = 3
HTTP_OK_LIMIT = 300

BEGINNER_EMAIL = "debutant@floorlight.test"
COMPETITOR_EMAILS = (
    "trader@floorlight.test",
    "concurrent1@floorlight.test",
    "concurrent2@floorlight.test",
    "concurrent3@floorlight.test",
)
INSTRUCTOR_EMAIL = "instructeur@floorlight.test"
ANALYST_EMAIL = "analyste@floorlight.test"

BEGINNER_PORTFOLIO = "Mes premiers pas"
BEGINNER_CAPITAL = "100000"
BEGINNER_ORDERS = (("KO", "20"), ("EURUSD", "5000"), ("GC", "1"))
BEGINNER_COURSE = "BEGINNER"
LESSONS_TO_FINISH = 4

COMPETITION_TITLE = "Concours de la promotion"
# Un concours de démonstration ouvert court 31 jours (EXT-242 : la date de la soutenance n'est écrite
# nulle part), sur des heures rondes ; un concours en cours est gardé tant qu'il lui reste une semaine,
# sinon un nouveau est ouvert (jamais un par passage de `task seed`)
COMPETITION_DAYS_LEFT = 31
COMPETITION_MIN_DAYS_LEFT = 7
COMPETITION_END_HOUR_UTC = 18
COMPETITION_CAPITAL = "100000"
FRENCH_MONTHS = (
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
)
# Quatre paris différents, sous la limite d'exposition : le classement se départage vraiment
COMPETITOR_ORDERS = (
    ("KO", "150", "BUY"),
    ("EURUSD", "15000", "BUY"),
    ("GC", "2", "BUY"),
    ("UST-2031", "100", "BUY"),
)
BEGINNER_COMPETITION_ORDER = ("KO", "50", "BUY")

RATE_SCENARIO = "RATE_SHOCK"
# La banque fictive C, seule banque de l'histoire (ADR-095 D4) : les autres profils fictifs ne se
# lancent plus (EXT-181, ADR-097 D1), et aucune vraie banque n'y est montrée fragile
FRAGILE_BANKS = ("CONVENTIONAL-C",)

PUBLISHED_STRESS_TEST = {
    "title": "Exemple — Banque fictive C face à une hausse des taux",
    "note": "Banque fictive aux données synthétiques : un exemple de lecture, pas une vraie banque.",
}

PRICING_MODEL_NAME = "Tarif par arbres de décision"
PRICING_ALGORITHM = "GRADIENT_BOOSTING"
DEFICIT_PRODUCT = {
    "name": "Auto sans chargement",
    "branch": "MOTOR",
    "coverages": ["Responsabilité civile"],
    "deductible": "0.00",
    "coverageLimit": None,
    # Aucun chargement : les primes égalent les sinistres que le tarif prévoit, et rien de plus
    "expenseLoading": "0.0000",
    "profitLoading": "0.0000",
    "currency": "EUR",
}


# Portefeuille d'exemple (EXT-28) : les comptes qui ont Trader et Portefeuilles, administrateur compris
EXAMPLE_OWNER_EMAILS = (
    "admin@floorlight.test",
    "trader@floorlight.test",
    BEGINNER_EMAIL,
    *COMPETITOR_EMAILS[1:],
)
# Positions ouvertes : une action américaine, une action européenne, une devise, l'or, une obligation
EXAMPLE_OPEN_ORDERS = (
    ("AAPL", "15"),
    ("MC", "4"),
    ("EURUSD", "10000"),
    ("GC", "1"),
    ("UST-2031", "50"),
)
# Une position fermée par un aller-retour, et une position vendue de moitié
EXAMPLE_ROUND_TRIP = ("KO", "40")
EXAMPLE_PARTIAL_SALE = ("XOM", "30", "15")
# Ordres en attente, assez loin du cours pour rester dans le carnet : un achat limite sous le cours,
# une vente stop qui protège la position en actions américaines
EXAMPLE_LIMIT_BUY = ("JPM", "10", "0.90")
EXAMPLE_STOP_SELL = ("AAPL", "15", "0.85")
PRICE_STEP = Decimal("0.01")
# La raison de chaque ordre d'exemple (EXT-76) : la même phrase que la migration V78 de core-api
EXAMPLE_REASONS = {
    ("AAPL", "BUY", "MARKET"): (
        "Ouvrir une position en actions américaines : Apple, très échangée, à la fourchette étroite."
    ),
    ("MC", "BUY", "MARKET"): (
        "Diversifier en Europe : LVMH, cotée à Paris en euros, une autre devise que le portefeuille."
    ),
    ("EURUSD", "BUY", "MARKET"): (
        "S'exposer à l'euro face au dollar : une position de change, sans frais de courtage."
    ),
    ("GC", "BUY", "MARKET"): "Un peu d'or : il réagit souvent autrement que les actions.",
    ("UST-2031", "BUY", "MARKET"): (
        "Une obligation du Trésor américain : un revenu fixe et un risque plus faible."
    ),
    ("KO", "BUY", "MARKET"): (
        "Aller-retour sur Coca-Cola : acheter puis revendre aussitôt, pour voir ce que coûtent "
        "la fourchette et les frais."
    ),
    ("KO", "SELL", "MARKET"): (
        "Fermer l'aller-retour : le résultat montre le coût de la fourchette, du glissement et "
        "des frais."
    ),
    ("XOM", "BUY", "MARKET"): "Acheter ExxonMobil, pour en revendre la moitié ensuite.",
    ("XOM", "SELL", "MARKET"): (
        "Vendre la moitié : le résultat réalisé porte sur ces titres, le reste de la position "
        "reste ouvert."
    ),
    ("JPM", "BUY", "LIMIT"): (
        "Acheter JPMorgan seulement si le cours baisse de 10 % : un ordre à cours limité qui attend."
    ),
    ("AAPL", "SELL", "STOP"): "Protéger la position Apple : vendre si le cours perd 15 %.",
}

# Pages vivantes (EXT-29) : chaque page vide d'un compte de task seed reçoit un exemple réaliste,
# calculé par la plateforme ; ce qui porte un nom porte « Exemple »
EXAMPLE_PREFIX = "Exemple — "
ADMIN_EMAIL = "admin@floorlight.test"
TRADER_EMAIL = "trader@floorlight.test"
EXAMPLE_BACKTEST_OWNERS = (ADMIN_EMAIL, ANALYST_EMAIL, TRADER_EMAIL, BEGINNER_EMAIL)
EXAMPLE_BACKTEST = {
    "name": f"{EXAMPLE_PREFIX}quatre stratégies sur KO",
    "symbol": "KO",
    "initialCapital": "10000",
    "strategies": [
        {"templateId": "buy-and-hold"},
        {"templateId": "moving-average-crossover", "parameters": {"fast": 20, "slow": 50}},
        {"templateId": "rsi-reversal", "parameters": {"period": 14}},
        {"templateId": "momentum", "parameters": {"period": 20}},
    ],
}
EXAMPLE_BACKTEST_DAYS = 730
# La stratégie branchée en direct sur le portefeuille d'exemple : le croisement de moyennes
EXAMPLE_LIVE_TEMPLATE_INDEX = 1
EXAMPLE_LIVE_CAPITAL = "10000"
EXAMPLE_LIVE_OWNERS = (ADMIN_EMAIL, TRADER_EMAIL, BEGINNER_EMAIL)
EXAMPLE_SCENARIO_PLAYERS = (
    ADMIN_EMAIL,
    ANALYST_EMAIL,
    INSTRUCTOR_EMAIL,
    TRADER_EMAIL,
    BEGINNER_EMAIL,
)
EXAMPLE_SCENARIO_SESSIONS = 5
EXAMPLE_SCENARIO_QUANTITY = 10
# Le débutant a déjà son histoire ; les autres comptes valident deux leçons du premier parcours
EXAMPLE_LEARNERS = (ADMIN_EMAIL, ANALYST_EMAIL, INSTRUCTOR_EMAIL, TRADER_EMAIL)
EXAMPLE_LESSONS = 2
EXAMPLE_AGENT_OWNERS = (ADMIN_EMAIL, ANALYST_EMAIL, TRADER_EMAIL, BEGINNER_EMAIL)
# Apple et DQN : une année de test où l'agent entre et sort souvent, donc des décisions à lire et à
# expliquer (mesuré le 23/12/2026 : 58 mouvements ; il reste un peu sous l'achat conservé, et l'écran
# le dit). KO et PPO pouvait finir sans aucun achat, selon l'historique (EXT-244)
EXAMPLE_AGENT = {"symbol": "AAPL", "algorithm": "DQN"}
EXAMPLE_ADMIN_PRODUCT = {
    **DEFICIT_PRODUCT,
    "name": f"{EXAMPLE_PREFIX}Auto avec chargements",
    "expenseLoading": "0.2500",
    "profitLoading": "0.0500",
}


# Le modèle de démonstration de la Structuration (EXT-242, R-24) : six lignes réelles du catalogue,
# dans des secteurs dits défensifs, pour que la diversification se voie. Le premier modèle, créé à
# la main le 24/11/2026 avec deux lignes, perd sa publication ; rien n'est supprimé.
DEFENSIVE_MODEL = {
    "name": "Démonstration — Valeurs défensives",
    "description": (
        "Consommation courante, santé, services aux collectivités et télécoms : "
        "des secteurs dits défensifs, moins sensibles à la conjoncture."
    ),
    "referenceCurrency": "USD",
    "lines": [
        {"symbol": "KO", "weight": "0.2000"},
        {"symbol": "PG", "weight": "0.2000"},
        {"symbol": "JNJ", "weight": "0.1500"},
        {"symbol": "WMT", "weight": "0.1500"},
        {"symbol": "DUK", "weight": "0.1500"},
        {"symbol": "VZ", "weight": "0.1500"},
    ],
}
DEFENSIVE_MIN_LINES = 5
MODEL_PORTFOLIOS = "/api/v1/structuring/model-portfolios"


class StoryError(Exception):
    """Une étape de l'histoire a échoué : `task seed` doit le dire, pas continuer en silence."""


@dataclass(frozen=True)
class Session:
    """Un utilisateur connecté, qui appelle l'API comme le ferait l'interface."""

    email: str
    access_token: str

    def call(self, method: str, path: str, body: object = None, key: str | None = None) -> Any:
        return request(method, path, body, self.access_token, key)

    def get(self, path: str) -> Any:
        return self.call("GET", path)

    def post(self, path: str, body: object = None, key: str | None = None) -> Any:
        return self.call("POST", path, {} if body is None else body, key)

    def put(self, path: str, body: object = None) -> Any:
        return self.call("PUT", path, {} if body is None else body)

    def delete(self, path: str) -> Any:
        return self.call("DELETE", path)


def request(
    method: str,
    path: str,
    body: object = None,
    access_token: str | None = None,
    idempotency_key: str | None = None,
) -> Any:
    headers = {"Content-Type": "application/json"}
    if access_token is not None:
        headers["Authorization"] = f"Bearer {access_token}"
    if idempotency_key is not None:
        headers["Idempotency-Key"] = idempotency_key
    data = None if body is None else json.dumps(body).encode()
    prepared = urllib.request.Request(
        f"{GATEWAY_URL}{path}", data=data, headers=headers, method=method
    )
    try:
        with urllib.request.urlopen(prepared, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            content = response.read()
    except urllib.error.HTTPError as error:
        raise StoryError(f"{method} {path} : {error.code} {error.read()[:300]!r}") from error
    return json.loads(content) if content else None


# Une session par compte, gardée moins longtemps que son jeton d'accès (15 min) : chaque histoire
# se connectait de nouveau, et la limite de connexions du gateway (429) arrêtait la dernière
# (EXT-242, après l'ajout du portefeuille modèle)
SESSION_REUSE_SECONDS = 600
_sessions: dict[str, tuple[Session, float]] = {}


def sign_in(email: str, password: str) -> Session:
    known = _sessions.get(email)
    if known is not None and time.monotonic() - known[1] < SESSION_REUSE_SECONDS:
        return known[0]
    answer = request("POST", "/api/v1/auth/login", {"email": email, "password": password})
    session = Session(email, answer["accessToken"])
    _sessions[email] = (session, time.monotonic())
    return session


def wait_for_job(session: Session, job: dict[str, Any], service: str = "risk-lab") -> str:
    """Attend la fin d'un calcul long et rend l'identifiant de son résultat."""
    limit = time.monotonic() + JOB_TIMEOUT_SECONDS
    current = job
    while time.monotonic() < limit:
        current = session.get(f"/api/v1/{service}/jobs/{job['jobId']}")
        if current["status"] == "SUCCEEDED":
            return str(current["resultId"])
        if current["status"] in ("FAILED", "CANCELLED"):
            raise StoryError(f"calcul {current['kind']} : {current['message']}")
        time.sleep(JOB_POLL_SECONDS)
    raise StoryError(f"calcul {job['kind']} : pas de résultat en {JOB_TIMEOUT_SECONDS} s")


def first_guess(question_count: int) -> list[int]:
    """La première tentative d'un débutant : il coche le premier choix à chaque question."""
    return [0] * question_count


def corrected_answers(graded: list[dict[str, Any]]) -> list[int]:
    """Ce qu'il a retenu : les bonnes réponses données par la correction de sa tentative."""
    return [int(answer["answerIndex"]) for answer in graded]


def post_order(session: Session, body: dict[str, Any]) -> None:
    """Passe un ordre, en attendant le premier prix du titre s'il n'est pas encore arrivé."""
    limit = time.monotonic() + PRICE_WAIT_SECONDS
    while True:
        try:
            session.post("/api/v1/orders", body, key=str(uuid.uuid4()))
            return
        except StoryError as error:
            if "PRICE_UNAVAILABLE" not in str(error) or time.monotonic() >= limit:
                raise
        time.sleep(PRICE_POLL_SECONDS)


def first_price(session: Session, symbol: str) -> str:
    """Le cours du titre, en attendant le premier : sur une plateforme neuve, le fil n'est pas encore
    passé par tous les titres (constaté en CI le 24/12/2026, JPM)."""
    limit = time.monotonic() + PRICE_WAIT_SECONDS
    while True:
        try:
            return str(session.get(f"/api/v1/quotes/{symbol}")["price"])
        except StoryError as error:
            if "QUOTE_NOT_FOUND" not in str(error) or time.monotonic() >= limit:
                raise
        time.sleep(PRICE_POLL_SECONDS)


def place_market_order(session: Session, portfolio_id: str, line: tuple[str, str, str]) -> None:
    symbol, quantity, side = line
    post_order(
        session,
        {
            "portfolioId": portfolio_id,
            "symbol": symbol,
            "side": side,
            "orderType": "MARKET",
            "quantity": quantity,
            "timeInForce": "DAY",
        },
    )


def price_away(price: str, ratio: str) -> str:
    """Un prix à une fraction du cours, au centime : 0,90 × 300,00 = 270,00."""
    return str((Decimal(price) * Decimal(ratio)).quantize(PRICE_STEP, rounding=ROUND_HALF_EVEN))


def example_order_lines(prices: dict[str, str]) -> list[dict[str, str]]:
    """Les ordres du portefeuille d'exemple, dans l'ordre où ils sont passés."""
    lines = [
        {"symbol": symbol, "side": "BUY", "orderType": "MARKET", "quantity": quantity}
        for symbol, quantity in EXAMPLE_OPEN_ORDERS
    ]
    round_trip_symbol, round_trip_quantity = EXAMPLE_ROUND_TRIP
    partial_symbol, bought, sold = EXAMPLE_PARTIAL_SALE
    lines += [
        {
            "symbol": round_trip_symbol,
            "side": side,
            "orderType": "MARKET",
            "quantity": round_trip_quantity,
        }
        for side in ("BUY", "SELL")
    ]
    lines += [
        {
            "symbol": partial_symbol,
            "side": "BUY",
            "orderType": "MARKET",
            "quantity": bought,
        },
        {
            "symbol": partial_symbol,
            "side": "SELL",
            "orderType": "MARKET",
            "quantity": sold,
        },
    ]
    limit_symbol, limit_quantity, limit_ratio = EXAMPLE_LIMIT_BUY
    stop_symbol, stop_quantity, stop_ratio = EXAMPLE_STOP_SELL
    lines += [
        {
            "symbol": limit_symbol,
            "side": "BUY",
            "orderType": "LIMIT",
            "quantity": limit_quantity,
            "limitPrice": price_away(prices[limit_symbol], limit_ratio),
            "timeInForce": "GTC",
        },
        {
            "symbol": stop_symbol,
            "side": "SELL",
            "orderType": "STOP",
            "quantity": stop_quantity,
            "stopPrice": price_away(prices[stop_symbol], stop_ratio),
            "timeInForce": "GTC",
        },
    ]
    return [
        {
            "timeInForce": "DAY",
            **line,
            "note": EXAMPLE_REASONS[(line["symbol"], line["side"], line["orderType"])],
        }
        for line in lines
    ]


def open_example_portfolio(owner_id: str) -> dict[str, Any]:
    """Route interne de développement : rend le portefeuille d'exemple du compte, ouvert une fois."""
    prepared = urllib.request.Request(
        f"{CORE_API_INTERNAL_URL}/internal/v1/example-portfolios",
        data=json.dumps({"ownerId": owner_id}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(prepared, timeout=REQUEST_TIMEOUT_SECONDS) as response:
            return dict(json.loads(response.read()))
    except urllib.error.HTTPError as error:
        raise StoryError(f"portefeuille d'exemple : {error.code} {error.read()[:300]!r}") from error


def fill_example_portfolio(email: str, password: str) -> str:
    """Positions ouvertes et fermées, ordres en attente et historique, en argent virtuel."""
    session = sign_in(email, password)
    owner_id = session.get("/api/v1/me")["id"]
    portfolio_id = open_example_portfolio(owner_id)["portfolioId"]
    if session.get(f"/api/v1/portfolios/{portfolio_id}/positions"):
        return "déjà en place"
    symbols = {EXAMPLE_LIMIT_BUY[0], EXAMPLE_STOP_SELL[0]}
    prices = {symbol: first_price(session, symbol) for symbol in symbols}
    lines = example_order_lines(prices)
    for line in lines:
        post_order(session, {"portfolioId": portfolio_id, **line})
    return f"{len(lines)} ordres"


# Remplacement des exemples exécutés hors du mode réel (EXT-240, ADR-107 D4, AUD-01) :
# `task demo:examples:replace` lit les portefeuilles à retirer en SQL et les passe ici
REPLACE_EXAMPLES_COMMAND = "replace-examples"
RETIRED_EXAMPLES_VARIABLE = "RETIRED_EXAMPLES"
EXAMPLE_RETIREMENT_REASON = (
    "Exécutions faites aux prix d'un rejeu ou d'une simulation pendant un changement de mode du "
    "moteur (audit EXT-238, AUD-01) : remplacé par un nouvel exemple exécuté en Réel différé."
)
REAL_DELAYED_MODE = "REAL_DELAYED"


def retire_example_portfolio(portfolio_id: str) -> None:
    """Route interne de développement : l'exemple reste en base, invisible, avec sa raison."""
    prepared = urllib.request.Request(
        f"{CORE_API_INTERNAL_URL}/internal/v1/example-portfolios/{portfolio_id}/retirement",
        data=json.dumps({"reason": EXAMPLE_RETIREMENT_REASON}).encode(),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(prepared, timeout=REQUEST_TIMEOUT_SECONDS):
            return
    except urllib.error.HTTPError as error:
        raise StoryError(f"retrait de l'exemple : {error.code} {error.read()[:300]!r}") from error


def retired_examples(listing: str) -> list[tuple[str, str]]:
    """« portefeuille:titulaire », un par ligne, comme les rend la requête SQL du remplacement."""
    pairs = []
    for line in listing.split():
        portfolio_id, separator, owner_id = line.partition(":")
        if separator != ":" or not portfolio_id or not owner_id:
            raise StoryError(f"ligne illisible : {line!r}")
        pairs.append((portfolio_id, owner_id))
    return pairs


def replace_examples(password: str, retired: list[tuple[str, str]]) -> str:
    """Chaque exemple exécuté hors du mode réel est retiré, puis rouvert et rempli au prix réel."""
    if not retired:
        return "aucun portefeuille d'exemple à remplacer"
    mode = sign_in(ADMIN_EMAIL, password).get("/api/v1/market/engine-settings")["mode"]
    if mode != REAL_DELAYED_MODE:
        raise StoryError(f"le moteur est en {mode} : le nouvel exemple doit naître en Réel différé")
    owners = {
        sign_in(email, password).get("/api/v1/me")["id"]: email for email in EXAMPLE_OWNER_EMAILS
    }
    replaced = []
    for portfolio_id, owner_id in retired:
        email = owners.get(owner_id)
        if email is None:
            raise StoryError(f"le titulaire de {portfolio_id} n'est pas un compte de task seed")
        retire_example_portfolio(portfolio_id)
        filled = fill_example_portfolio(email, password)
        if email in EXAMPLE_LIVE_OWNERS:
            session = sign_in(email, password)
            example_live_strategy(session, example_backtest(session))
        replaced.append(f"{email.split('@')[0]} {filled}")
    return ", ".join(replaced)


def tell_example_story(password: str) -> str:
    filled = [
        f"{email.split('@')[0]} {fill_example_portfolio(email, password)}"
        for email in EXAMPLE_OWNER_EMAILS
    ]
    return ", ".join(filled)


def example_backtest_body(first_day: str, last_day: str) -> dict[str, Any]:
    """Deux ans de KO, ou ce que l'historique permet : quatre stratégies face à l'achat conservé."""
    start = max(
        datetime.fromisoformat(first_day).date(),
        datetime.fromisoformat(last_day).date() - timedelta(days=EXAMPLE_BACKTEST_DAYS),
    )
    return {**EXAMPLE_BACKTEST, "firstDay": start.isoformat(), "lastDay": last_day}


def example_backtest(session: Session) -> str:
    """Le backtest d'exemple du compte : lancé une fois, attendu, puis rendu par son identifiant."""
    known = next(
        (
            item
            for item in session.get("/api/v1/market/backtests")
            if item["name"] == EXAMPLE_BACKTEST["name"]
        ),
        None,
    )
    if known is not None:
        return str(known["id"])
    bounds = session.get(f"/api/v1/market/instruments/{EXAMPLE_BACKTEST['symbol']}/history-range")
    job = session.post(
        "/api/v1/market/backtests", example_backtest_body(bounds["firstDay"], bounds["lastDay"])
    )
    return wait_for_job(session, job, "market")


def example_live_strategy(session: Session, backtest_id: str) -> None:
    """Le croisement de moyennes du backtest d'exemple, branché sur le portefeuille d'exemple.

    Une fois par exemple : une stratégie arrêtée avec un exemple retiré (ADR-107 D4) n'empêche pas
    d'en brancher une sur le nouvel exemple.
    """
    owner_id = session.get("/api/v1/me")["id"]
    portfolio_id = open_example_portfolio(owner_id)["portfolioId"]
    if any(
        strategy["portfolioId"] == portfolio_id
        for strategy in session.get("/api/v1/live-strategies")
    ):
        return
    backtest = session.get(f"/api/v1/market/backtests/{backtest_id}")
    strategy_key = backtest["strategies"][EXAMPLE_LIVE_TEMPLATE_INDEX]["key"]
    session.post(
        "/api/v1/live-strategies",
        {
            "backtestId": backtest_id,
            "strategyKey": strategy_key,
            "portfolioId": portfolio_id,
            "allocatedCapital": EXAMPLE_LIVE_CAPITAL,
        },
    )


def example_scenario_run(session: Session) -> None:
    """Une partie de scénario : un achat sur le premier actif, puis cinq séances jouées."""
    if session.get("/api/v1/market/scenario-runs"):
        return
    # Une crise réelle demande l'historique importé, absent d'une plateforme neuve
    scenarios = session.get("/api/v1/market/scenarios")
    scenario = next(item for item in scenarios if item.get("history") is None)
    run = session.post("/api/v1/market/scenario-runs", {"scenarioCode": scenario["code"]})
    session.post(
        f"/api/v1/market/scenario-runs/{run['id']}/orders",
        {
            "asset": scenario["assets"][0]["code"],
            "side": "BUY",
            "quantity": EXAMPLE_SCENARIO_QUANTITY,
        },
    )
    session.post(
        f"/api/v1/market/scenario-runs/{run['id']}/advance", {"sessions": EXAMPLE_SCENARIO_SESSIONS}
    )


def example_agent_run(session: Session) -> None:
    """L'entraînement d'exemple de l'agent, face à l'achat conservé, une seule fois."""
    if any(
        all(run[key] == value for key, value in EXAMPLE_AGENT.items())
        for run in session.get("/api/v1/ai/agent-runs")
    ):
        return
    job = session.post("/api/v1/ai/agent-runs", EXAMPLE_AGENT)
    wait_for_job(session, job, "ai")


def tell_lively_pages_story(password: str) -> str:
    """Aucune page vide pour les comptes de task seed (EXT-29), chaque étape une seule fois."""
    for email in EXAMPLE_BACKTEST_OWNERS:
        session = sign_in(email, password)
        backtest_id = example_backtest(session)
        if email in EXAMPLE_LIVE_OWNERS:
            example_live_strategy(session, backtest_id)
    for email in EXAMPLE_SCENARIO_PLAYERS:
        example_scenario_run(sign_in(email, password))
    for email in EXAMPLE_LEARNERS:
        session = sign_in(email, password)
        courses = session.get("/api/v1/courses")["courses"]
        beginner = next(course for course in courses if course["level"] == BEGINNER_COURSE)
        progress = session.get("/api/v1/me/learning-progress")
        if not any(course["passedCount"] > 0 for course in progress["courses"]):
            for lesson in beginner["lessons"][:EXAMPLE_LESSONS]:
                finish_lesson(session, lesson["slug"])
    for email in EXAMPLE_AGENT_OWNERS:
        example_agent_run(sign_in(email, password))
    admin = sign_in(ADMIN_EMAIL, password)
    if not any(
        product["name"] == EXAMPLE_ADMIN_PRODUCT["name"]
        for product in admin.get("/api/v1/risk-lab/actuarial/products")
    ):
        admin.post("/api/v1/risk-lab/actuarial/products", EXAMPLE_ADMIN_PRODUCT)
    return (
        f"{len(EXAMPLE_BACKTEST_OWNERS)} backtests, {len(EXAMPLE_LIVE_OWNERS)} stratégies en direct, "
        f"{len(EXAMPLE_SCENARIO_PLAYERS)} parties, {len(EXAMPLE_AGENT_OWNERS)} entraînements"
    )


def finish_lesson(session: Session, slug: str) -> None:
    """Il lit la leçon, se trompe au quiz, puis le réussit avec la correction."""
    session.post(f"/api/v1/lessons/{slug}/read")
    quiz = session.get(f"/api/v1/lessons/{slug}/quiz")
    attempt = {"answers": first_guess(len(quiz["questions"]))}
    result = session.post(f"/api/v1/lessons/{slug}/quiz/attempts", attempt)
    session.post(
        f"/api/v1/lessons/{slug}/quiz/attempts",
        {"answers": corrected_answers(result["answers"])},
    )


def tell_beginner_story(password: str) -> str:
    session = sign_in(BEGINNER_EMAIL, password)
    portfolios = session.get("/api/v1/portfolios")
    portfolio = next((item for item in portfolios if item["name"] == BEGINNER_PORTFOLIO), None)
    if portfolio is None:
        portfolio = session.post(
            "/api/v1/portfolios",
            {
                "name": BEGINNER_PORTFOLIO,
                "referenceCurrency": "USD",
                "initialCapital": BEGINNER_CAPITAL,
            },
        )

    portfolio_id = portfolio["id"]
    placed_symbols = {
        order["symbol"]
        for order in session.get(f"/api/v1/orders?portfolioId={portfolio_id}")
        if order["side"] == "BUY"
        and order["orderType"] == "MARKET"
        and order["status"] in {"PENDING", "PARTIALLY_FILLED", "FILLED"}
    }
    orders_added = 0
    for symbol, quantity in BEGINNER_ORDERS:
        if symbol not in placed_symbols:
            place_market_order(session, portfolio_id, (symbol, quantity, "BUY"))
            orders_added += 1

    courses = session.get("/api/v1/me/learning-progress")["courses"]
    beginner = next(course for course in courses if course["level"] == BEGINNER_COURSE)
    lessons = beginner["lessons"][:LESSONS_TO_FINISH]
    lessons_finished = 0
    for lesson in lessons:
        if not lesson["isPassed"]:
            finish_lesson(session, lesson["lesson"]["slug"])
            lessons_finished += 1
    if orders_added == 0 and lessons_finished == 0:
        return "déjà en place"
    return f"leçons terminées : {lessons_finished}, ordres ajoutés : {orders_added}"


def competition_period(now: datetime) -> tuple[datetime, datetime]:
    """Début à l'heure ronde qui précède, fin 31 jours plus tard à 18:00 UTC (EXT-242 : plus de
    « 06:27 → 06:32 »)."""
    starts = now.replace(minute=0, second=0, microsecond=0)
    ends = (starts + timedelta(days=COMPETITION_DAYS_LEFT)).replace(hour=COMPETITION_END_HOUR_UTC)
    return starts, ends


def competition_title(starts: datetime) -> str:
    """Le mois du début : un concours ouvert le 15 décembre ne s'appelle pas « janvier » (EXT-244)."""
    return f"{COMPETITION_TITLE} — {FRENCH_MONTHS[starts.month - 1]} {starts.year}"


def lasts_for_the_demonstration(competition: dict[str, Any], now: datetime) -> bool:
    """Un concours en cours à qui il reste au moins une semaine."""
    ends = datetime.fromisoformat(str(competition["endsAt"]).replace("Z", "+00:00"))
    return competition["status"] == "RUNNING" and ends - now >= timedelta(
        days=COMPETITION_MIN_DAYS_LEFT
    )


def running_competition(session: Session) -> dict[str, Any] | None:
    listed = session.get("/api/v1/competitions")
    now = datetime.now(UTC)
    return next(
        (
            item
            for item in listed
            if item["title"].startswith(COMPETITION_TITLE)
            and lasts_for_the_demonstration(item, now)
        ),
        None,
    )


def open_competition(session: Session) -> dict[str, Any]:
    starts, ends = competition_period(datetime.now(UTC))
    competition: dict[str, Any] = session.post(
        "/api/v1/competitions",
        {
            "title": competition_title(starts),
            "description": "Un mois pour faire le meilleur score ajusté du risque.",
            "rules": "Toutes les classes d'actifs. Le classement tient compte du risque pris.",
            "startsAt": starts.isoformat(),
            "endsAt": ends.isoformat(),
            "initialCapital": COMPETITION_CAPITAL,
            "referenceCurrency": "USD",
        },
    )
    # Un concours naît brouillon (EXT-156) : publié, les élèves de démonstration s'y inscrivent
    published: dict[str, Any] = session.post(
        f"/api/v1/competitions/{competition['id']}/publication"
    )
    return published


def join_and_trade(
    email: str, password: str, competition_id: str, line: tuple[str, str, str]
) -> None:
    session = sign_in(email, password)
    competition = session.get(f"/api/v1/competitions/{competition_id}")
    if competition["myEntry"] is None:
        competition = session.post(f"/api/v1/competitions/{competition_id}/entries")
    portfolio_id = competition["myEntry"]["portfolioId"]
    if not session.get(f"/api/v1/portfolios/{portfolio_id}/positions"):
        place_market_order(session, portfolio_id, line)


def tell_competition_story(password: str) -> str:
    instructor = sign_in(INSTRUCTOR_EMAIL, password)
    competition = running_competition(instructor) or open_competition(instructor)
    for email, line in zip(COMPETITOR_EMAILS, COMPETITOR_ORDERS, strict=True):
        join_and_trade(email, password, competition["id"], line)
    join_and_trade(BEGINNER_EMAIL, password, competition["id"], BEGINNER_COMPETITION_ORDER)
    return f"{len(COMPETITOR_EMAILS) + 1} participants, jusqu'au {competition['endsAt'][:10]}"


def tell_bank_story(password: str) -> str:
    analyst = sign_in(ANALYST_EMAIL, password)
    runs = analyst.get("/api/v1/risk-lab/stress-tests")
    known = next((run for run in runs if run["scenarioCode"] == RATE_SCENARIO), None)
    if known is None:
        job = analyst.post(
            "/api/v1/risk-lab/stress-tests",
            {"bankCodes": list(FRAGILE_BANKS), "scenarioCodes": [RATE_SCENARIO]},
        )
        wait_for_job(analyst, job)
        runs = analyst.get("/api/v1/risk-lab/stress-tests")
        known = next(run for run in runs if run["scenarioCode"] == RATE_SCENARIO)
    # « Stress tests publiés » n'est jamais vide : la banque fictive, dite fictive (EXT-244)
    if not known["isPublished"]:
        analyst.put(
            f"/api/v1/risk-lab/stress-tests/{known['id']}/publication", PUBLISHED_STRESS_TEST
        )
    return f"{len(FRAGILE_BANKS)} banque face à {RATE_SCENARIO}, résultat publié"


def pricing_variables(session: Session) -> list[str]:
    variables = session.get("/api/v1/risk-lab/actuarial/pricing-variables")
    return [item["code"] for item in variables]


def pricing_model_id(analyst: Session) -> str:
    """Le tarif de l'histoire : celui qui existe déjà, ou un nouvel entraînement."""
    models = analyst.get("/api/v1/risk-lab/actuarial/pricing-models")
    known = next((item for item in models if item["name"] == PRICING_MODEL_NAME), None)
    if known is not None:
        return str(known["id"])
    job = analyst.post(
        "/api/v1/risk-lab/actuarial/pricing-models",
        {
            "name": PRICING_MODEL_NAME,
            "algorithm": PRICING_ALGORITHM,
            "variables": pricing_variables(analyst),
        },
    )
    return wait_for_job(analyst, job)


def deficit_product_id(analyst: Session) -> str:
    products = analyst.get("/api/v1/risk-lab/actuarial/products")
    known = next((item for item in products if item["name"] == DEFICIT_PRODUCT["name"]), None)
    if known is not None:
        return str(known["id"])
    return str(analyst.post("/api/v1/risk-lab/actuarial/products", DEFICIT_PRODUCT)["id"])


def tell_insurance_story(password: str) -> str:
    """Lit la marge une fois : le tarif est refait à la première lecture, l'écran n'attendra pas."""
    analyst = sign_in(ANALYST_EMAIL, password)
    model_id = pricing_model_id(analyst)
    product_id = deficit_product_id(analyst)
    margins = analyst.get(
        f"/api/v1/risk-lab/actuarial/margins?modelId={model_id}&productId={product_id}"
    )
    observed_ratio = margins["current"]["observedRatio"]
    if observed_ratio <= 1:
        raise StoryError(f"le produit n'est plus déficitaire : {observed_ratio:.3f}")
    shown = f"{observed_ratio * 100:.1f}".replace(".", ",")
    return f"{DEFICIT_PRODUCT['name']} : {shown} % de sinistres observés sur primes"


@dataclass(frozen=True)
class ModelSteps:
    """Ce qu'il reste à faire pour le modèle défensif : publications à retirer, à poser, création."""

    to_unpublish: list[str]
    to_publish: list[str]
    needs_creation: bool


def defensive_model_steps(models: list[dict[str, Any]]) -> ModelSteps:
    """Rejouable : un modèle de ce nom trop court perd sa publication, un modèle complet la garde."""
    name = DEFENSIVE_MODEL["name"]
    mine = [model for model in models if model["isMine"] and model["name"] == name]
    short = [model for model in mine if len(model["lines"]) < DEFENSIVE_MIN_LINES]
    complete = [model for model in mine if len(model["lines"]) >= DEFENSIVE_MIN_LINES]
    return ModelSteps(
        to_unpublish=[str(model["id"]) for model in short if model["isPublished"]],
        to_publish=[str(model["id"]) for model in complete if not model["isPublished"]],
        needs_creation=not complete,
    )


def tell_structuring_story(password: str) -> str:
    analyst = sign_in(ANALYST_EMAIL, password)
    steps = defensive_model_steps(analyst.get(MODEL_PORTFOLIOS))
    for model_id in steps.to_unpublish:
        analyst.delete(f"{MODEL_PORTFOLIOS}/{model_id}/publication")
    to_publish = list(steps.to_publish)
    if steps.needs_creation:
        to_publish.append(str(analyst.post(MODEL_PORTFOLIOS, DEFENSIVE_MODEL)["id"]))
    for model_id in to_publish:
        analyst.put(f"{MODEL_PORTFOLIOS}/{model_id}/publication")
    return f"{DEFENSIVE_MODEL['name']} : {len(DEFENSIVE_MODEL['lines'])} lignes publiées"


def main() -> int:
    password = os.environ.get("DEMO_ACCOUNTS_PASSWORD")
    if not password:
        print("DEMO_ACCOUNTS_PASSWORD manquant : voir .env.example")
        return 1
    if sys.argv[1:] == [REPLACE_EXAMPLES_COMMAND]:
        try:
            retired = retired_examples(os.environ.get(RETIRED_EXAMPLES_VARIABLE, ""))
            print(f"Portefeuilles d'exemple remplacés : {replace_examples(password, retired)}")
        except StoryError as error:
            print(f"Remplacement incomplet : {error}")
            return 1
        return 0
    stories = (
        ("Un débutant qui progresse", tell_beginner_story),
        ("Un concours en cours", tell_competition_story),
        ("Une banque fragile, hausse des taux", tell_bank_story),
        ("Un produit d'assurance déficitaire", tell_insurance_story),
        ("Un portefeuille modèle diversifié", tell_structuring_story),
        ("Des portefeuilles d'exemple vivants", tell_example_story),
        ("Des pages vivantes pour chaque compte", tell_lively_pages_story),
    )
    try:
        for title, tell in stories:
            print(f"{title} : {tell(password)}", flush=True)
    except StoryError as error:
        print(f"Histoire de démonstration incomplète : {error}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
