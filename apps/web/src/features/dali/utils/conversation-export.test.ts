import { describe, expect, it } from "vitest";

import type { DaliConversationResponse } from "@/shared/lib/api/generated/core-api";

import { conversationFileName, conversationText } from "./conversation-export";

const CONVERSATION: DaliConversationResponse = {
  conversation: {
    id: "c1",
    title: "C'est quoi un stop-loss ?",
    createdAt: "2026-11-14T20:00:00Z",
    updatedAt: "2026-11-14T20:01:00Z",
    exchangeCount: 1,
  },
  exchanges: [
    {
      position: 1,
      question: "C'est quoi un stop-loss ?",
      askedAt: "2026-11-14T20:00:00Z",
      answer: {
        kind: "ANSWER",
        language: "fr",
        message: "Un ordre qui vend si le prix tombe.",
        answer: {
          id: "glossary:stop-loss",
          kind: "GLOSSARY",
          title: "Stop-loss",
          text: "…",
          link: "/glossary",
          source: "Glossaire",
        },
        related: [],
        options: [],
        action: null,
        engine: "SEARCH",
        disclaimer: "Dali explique le site ; il ne donne jamais de conseil en investissement.",
        conversationId: null,
      },
    },
  ],
};

describe("l'export d'une conversation avec Dali (EXT-116)", () => {
  it("écrit le titre, la question, la réponse et sa source, dans l'ordre", () => {
    const text = conversationText(CONVERSATION, "Africa/Tunis");

    // 20:00 UTC, c'est 21:00 à Tunis (UTC+1)
    expect(text).toBe(
      [
        "# C'est quoi un stop-loss ?",
        "",
        "**Vous**, le 14/11/2026 21:00 :",
        "",
        "C'est quoi un stop-loss ?",
        "",
        "**Dali** :",
        "",
        "Un ordre qui vend si le prix tombe.",
        "",
        "Source : Stop-loss (Glossaire)",
        "",
        "_Dali explique le site ; il ne donne jamais de conseil en investissement._",
        "",
      ].join("\n"),
    );
  });

  it("nomme le fichier d'après le titre, sans accents ni signes", () => {
    expect(conversationFileName("C'est quoi la VaR à 95 % ?")).toBe(
      "dali-c-est-quoi-la-var-a-95.md",
    );
    expect(conversationFileName("???")).toBe("dali-conversation.md");
  });
});
