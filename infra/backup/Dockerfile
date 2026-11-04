# Sauvegardes de la plateforme (ADR-031) : les outils de la version exacte du serveur PostgreSQL,
# et sqlite3 pour copier proprement la base de MLflow pendant qu'elle tourne.
FROM postgres:18.6-alpine
RUN apk add --no-cache sqlite
COPY *.sh /backup/
RUN chmod 755 /backup/*.sh
WORKDIR /backup
