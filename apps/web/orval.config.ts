import { defineConfig } from "orval";

/**
 * Génération du client TypeScript depuis les contrats OpenAPI des services (CLAUDE.md §5) :
 * le client n'est jamais écrit à la main. Les contrats sont exportés par `task api:export`
 * dans ./openapi ; le code généré (non versionné) va dans src/shared/lib/api/generated.
 */
const SERVICES = ["core-api", "market-engine", "ai-service", "risk-lab"] as const;

export default defineConfig(
  Object.fromEntries(
    SERVICES.map((service) => [
      service,
      {
        input: { target: `./openapi/${service}.json` },
        output: {
          target: `./src/shared/lib/api/generated/${service}.ts`,
          mode: "single",
          client: "react-query",
          httpClient: "fetch",
          // Paramètres d'en-tête déclarés par le contrat (ex. Idempotency-Key d'un ordre) : obligatoires
          headers: true,
          override: {
            mutator: { path: "./src/shared/lib/api/http-client.ts", name: "httpClient" },
          },
        },
      },
    ]),
  ),
);
