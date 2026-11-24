import { Link } from "react-router";

import type { DaliWriterResponse } from "@/shared/lib/api/generated/core-api";

/** La méthode de Dali sur la page Sources : ce qui est envoyé, à qui, et pourquoi. */
const DALI_METHOD_PATH = "/sources#methode-dali";

/**
 * Chez qui part une question, dit avant la première (AUD-25, ADR-107 D11) : le fournisseur du
 * modèle de rédaction est nommé par core-api, jamais écrit ici. Tant qu'on ne le sait pas, la
 * phrase prudente vaut pour tous les cas.
 *
 * @param writer le fournisseur ; `null` si le moteur du site répond seul ; `undefined` s'il n'est
 *     pas encore connu (chargement, erreur)
 */
export function DaliWriterNotice({ writer }: { writer: DaliWriterResponse | null | undefined }) {
  return (
    <p className="text-xs text-text-muted">
      {sentenceFor(writer)}{" "}
      <Link
        to={DALI_METHOD_PATH}
        className="text-accent-text underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Ce qui est envoyé
      </Link>
    </p>
  );
}

function sentenceFor(writer: DaliWriterResponse | null | undefined): string {
  if (writer === null) {
    return "Dali répond avec le moteur du site, sans modèle de langue : votre question ne quitte pas la plateforme.";
  }
  if (writer === undefined) {
    return "Pour rédiger la réponse, votre question peut être envoyée à un fournisseur de modèle de langue externe. N'y écrivez pas de données personnelles.";
  }
  if (!writer.isExternal) {
    return `La réponse est rédigée par un modèle de langue installé sur ce poste (${writer.provider}) : votre question ne quitte pas la machine.`;
  }
  return `Pour rédiger la réponse, votre question est envoyée à ${writer.provider}, fournisseur de modèle de langue externe. N'y écrivez pas de données personnelles.`;
}
