#!/bin/sh
# Crée un schéma et un rôle de connexion par service (ADR-002 D9).
# Chaque rôle n'a de droits que sur son propre schéma : une jointure entre schémas
# est donc impossible, la base le garantit.
# Exécuté une seule fois par l'image officielle PostgreSQL, au premier démarrage (volume vide).
set -eu

psql --set ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set db_name="$POSTGRES_DB" \
  --set core_password="$CORE_DB_PASSWORD" \
  --set market_password="$MARKET_DB_PASSWORD" \
  --set ai_password="$AI_DB_PASSWORD" \
  --set risklab_password="$RISKLAB_DB_PASSWORD" <<'SQL'
-- Personne ne travaille dans le schéma public ni ne se connecte sans droit explicite
REVOKE ALL ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON DATABASE :"db_name" FROM PUBLIC;

CREATE ROLE core_app LOGIN PASSWORD :'core_password';
CREATE ROLE market_app LOGIN PASSWORD :'market_password';
CREATE ROLE ai_app LOGIN PASSWORD :'ai_password';
CREATE ROLE risklab_app LOGIN PASSWORD :'risklab_password';

GRANT CONNECT ON DATABASE :"db_name" TO core_app, market_app, ai_app, risklab_app;

-- Chaque service est propriétaire de son schéma, et de rien d'autre
CREATE SCHEMA core AUTHORIZATION core_app;
CREATE SCHEMA market AUTHORIZATION market_app;
CREATE SCHEMA ai AUTHORIZATION ai_app;
CREATE SCHEMA risklab AUTHORIZATION risklab_app;

ALTER ROLE core_app SET search_path = core;
ALTER ROLE market_app SET search_path = market;
ALTER ROLE ai_app SET search_path = ai;
ALTER ROLE risklab_app SET search_path = risklab;
SQL
