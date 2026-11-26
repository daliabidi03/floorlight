# syntax=docker/dockerfile:1.7
# Image commune des services Python (market-engine, ai-service, risk-lab).
# Contexte de build : la racine du dépôt (pour inclure libs/). Argument : SERVICE=<nom du dossier>.

FROM ghcr.io/astral-sh/uv:0.13.5 AS uv

# --- Étape 1 : installer les dépendances dans un environnement virtuel --------
FROM python:3.14.9-slim-trixie AS build
ARG SERVICE
COPY --from=uv /uv /usr/local/bin/uv
# UV_LOCK_TIMEOUT : les images se construisent en parallèle et partagent le cache de uv ; quand l'une
# télécharge une grosse dépendance, les autres l'attendent, parfois plus que les 300 s par défaut.
ENV UV_COMPILE_BYTECODE=1 \
    UV_LINK_MODE=copy \
    UV_PYTHON_DOWNLOADS=never \
    UV_PROJECT_ENVIRONMENT=/opt/venv \
    UV_LOCK_TIMEOUT=1800
WORKDIR /src/services/${SERVICE}

# Les dépendances d'abord : cette couche reste en cache tant que uv.lock ne change pas.
COPY libs/ /src/libs/
COPY services/${SERVICE}/pyproject.toml services/${SERVICE}/uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-editable --no-install-project

COPY services/${SERVICE}/ ./
RUN --mount=type=cache,target=/root/.cache/uv \
    uv sync --frozen --no-dev --no-editable

# --- Étape 2 : image d'exécution, sans outil de build, utilisateur non root ---
FROM python:3.14.9-slim-trixie AS runtime
ARG SERVICE
RUN groupadd --system --gid 10001 floorlight \
    && useradd --system --uid 10001 --gid floorlight --no-create-home floorlight \
    && install -d -o floorlight -g floorlight /models
COPY --from=build /opt/venv /opt/venv
WORKDIR /app
COPY --from=build /src/services/${SERVICE}/app ./app
COPY --from=build /src/services/${SERVICE}/alembic ./alembic
COPY --from=build /src/services/${SERVICE}/alembic.ini ./alembic.ini
ENV PATH="/opt/venv/bin:${PATH}" \
    PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1
# La version construite, lue par la supervision : celle du projet et le commit (EXT-242). En
# dernier, pour que le cache des couches précédentes serve d'un commit à l'autre.
ARG APP_VERSION=0.1.0
ENV APP_VERSION=${APP_VERSION}
USER floorlight
EXPOSE 8000
# Migrations du schéma du service, puis démarrage du serveur (logs JSON)
CMD ["sh", "-c", "alembic upgrade head && exec python -m app"]
