# syntax=docker/dockerfile:1.7
# Faux fournisseur OpenID Connect (tests et développement uniquement, ADR-051).
FROM ghcr.io/astral-sh/uv:0.13.5 AS uv

FROM python:3.14.9-slim-trixie AS build
COPY --from=uv /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never UV_PROJECT_ENVIRONMENT=/opt/venv
WORKDIR /src
COPY pyproject.toml uv.lock README.md ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --no-install-project
COPY src/ ./src/
RUN --mount=type=cache,target=/root/.cache/uv uv sync --frozen --no-dev --no-editable

FROM python:3.14.9-slim-trixie AS runtime
RUN groupadd --system --gid 10001 floorlight \
    && useradd --system --uid 10001 --gid floorlight --no-create-home floorlight
COPY --from=build /opt/venv /opt/venv
ENV PATH="/opt/venv/bin:${PATH}" PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
USER floorlight
EXPOSE 9400
HEALTHCHECK --interval=10s --timeout=3s --retries=5 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://localhost:9400/health')"]
CMD ["python", "-m", "oidc_fake"]
