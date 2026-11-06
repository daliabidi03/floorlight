import type { OfficialLinkResponse } from "@/shared/lib/api/generated/market-engine";
import { formatDate } from "@/shared/i18n/format";

/** Ce que dit la dernière vérification automatique d'un lien (hebdomadaire). */
export function linkCheckSentence(link: OfficialLinkResponse): string {
  if (link.checkedAt === null || link.outcome === null) {
    return "pas encore vérifié";
  }
  const day = formatDate(link.checkedAt);
  switch (link.outcome) {
    case "REACHABLE":
      return `vérifié le ${day}`;
    case "BOT_PROTECTED":
      return `le site refuse les robots : non vérifié automatiquement (essai du ${day})`;
    case "DEAD":
      return `page introuvable le ${day} : signalée`;
    case "UNREACHABLE":
      return `injoignable le ${day}`;
  }
}
