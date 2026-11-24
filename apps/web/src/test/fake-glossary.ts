import type { GlossaryResponse } from "@/shared/lib/api/generated/core-api";

import glossary from "./fixtures/glossary.json";

/**
 * Le glossaire exporté de l'API, typé par son contrat : une réponse vide reste possible
 * (`string | null`), même quand toutes les fiches de l'export sont complètes (AUD-09).
 */
export const GLOSSARY = glossary as GlossaryResponse;
