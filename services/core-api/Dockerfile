# syntax=docker/dockerfile:1.7
# Image de core-api : build Maven, puis exécution sur un JRE, utilisateur non root.

# --- Étape 1 : compiler et empaqueter ---------------------------------------
FROM eclipse-temurin:21.0.12.1_1-jdk-noble AS build
WORKDIR /workspace
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
# Les dépendances d'abord : cette couche reste en cache tant que pom.xml ne change pas.
# Cache Maven partagé entre les images, verrouillé : core-api et gateway se construisent en
# parallèle, et le Maven Wrapper ne doit pas être décompressé deux fois en même temps.
RUN --mount=type=cache,target=/root/.m2,sharing=locked ./mvnw -B -q dependency:go-offline
COPY src/ src/
# Les tests tournent dans « task check » et dans la CI, pas pendant la construction de l'image.
RUN --mount=type=cache,target=/root/.m2,sharing=locked ./mvnw -B -q package -DskipTests -Dspotless.check.skip=true

# --- Étape 2 : exécuter ---------------------------------------------------------
FROM eclipse-temurin:21.0.12.1_1-jre-noble
RUN groupadd --system --gid 10001 floorlight \
    && useradd --system --uid 10001 --gid floorlight --no-create-home floorlight
WORKDIR /app
COPY --from=build /workspace/target/core-api.jar app.jar
# La version construite, lue par la supervision : celle du projet et le commit (EXT-242)
ARG APP_VERSION=0.1.0
ENV APP_VERSION=${APP_VERSION}
USER floorlight
EXPOSE 8081
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
