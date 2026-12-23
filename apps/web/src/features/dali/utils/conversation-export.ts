import { formatDateTime } from "@/shared/i18n/format";
import type { DaliConversationResponse } from "@/shared/lib/api/generated/core-api";

import { passageTitle, sourceLabel } from "./source-label";

/** Le nom du fichier d'une conversation exportée : son titre, sans signes qui gênent un fichier. */
export function conversationFileName(title: string): string {
  const slug = title
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return `dali-${slug === "" ? "conversation" : slug}.md`;
}

/**
 * Une conversation avec Dali, en texte (EXT-116) : son titre, puis chaque question et sa réponse,
 * avec la source citée. Du Markdown, lisible tel quel dans n'importe quel éditeur.
 */
export function conversationText(conversation: DaliConversationResponse, timezone: string): string {
  const lines = [`# ${conversation.conversation.title}`, ""];
  for (const exchange of conversation.exchanges) {
    lines.push(
      `**Vous**, le ${formatDateTime(exchange.askedAt, timezone)} :`,
      "",
      exchange.question,
      "",
    );
    lines.push("**Dali** :", "", exchange.answer.message);
    const source = exchange.answer.answer;
    if (source !== null) {
      lines.push("", `Source : ${passageTitle(source.title)} (${sourceLabel(source.source)})`);
    }
    lines.push("");
  }
  lines.push(`_${conversation.exchanges[0]?.answer.disclaimer ?? ""}_`, "");
  return lines.join("\n");
}
