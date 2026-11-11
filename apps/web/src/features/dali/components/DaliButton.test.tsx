import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const DISCLAIMER = "Dali explique le site ; il ne donne jamais de conseil en investissement.";

function reply(question: string) {
  if (question.includes("acheter")) {
    return {
      kind: "NO_ADVICE",
      message: "Je ne donne pas de conseil d'achat, de vente ou de placement.",
      answer: null,
      related: [],
      disclaimer: DISCLAIMER,
    };
  }
  if (question.includes("VaR")) {
    return {
      kind: "ANSWER",
      message: "",
      answer: {
        kind: "GLOSSARY",
        title: "Value at Risk (VaR)",
        text: "La perte qu'on ne dépasse qu'une fois sur vingt.",
        link: "/academy/lessons/la-var",
        source: "Le glossaire",
      },
      related: [
        {
          kind: "FORMULA",
          title: "F-RSK-02 — VaR historique",
          text: "…",
          link: "",
          source: "docs/formules.md, fiche F-RSK-02",
        },
      ],
      disclaimer: DISCLAIMER,
    };
  }
  return {
    kind: "UNKNOWN",
    message: "Je ne sais pas répondre à cette question avec les contenus du site.",
    answer: null,
    related: [],
    disclaimer: DISCLAIMER,
  };
}

describe("Dali, l'assistant du site (EXT-84)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("répond avec la source, dit quand il ne sait pas, et ne conseille jamais", async () => {
    stubPlatform({
      ...sessionHandlers(TRADER),
      "POST /api/v1/dali/questions": (init) => {
        const { question } = sentJson(init) as { question: string };
        return jsonResponse(200, reply(question));
      },
    });
    await renderAppAt("/dashboard");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Demander à Dali" }));
    const panel = await screen.findByRole("dialog", { name: "Dali, l'assistant du site" });
    const input = within(panel).getByLabelText("Votre question à Dali");

    await user.type(input, "C'est quoi la VaR ?");
    await user.click(within(panel).getByRole("button", { name: "Demander" }));
    expect(await within(panel).findByText("Value at Risk (VaR)")).toBeVisible();
    expect(within(panel).getByRole("link", { name: "Source : Le glossaire" })).toHaveAttribute(
      "href",
      "/academy/lessons/la-var",
    );
    expect(within(panel).getByText(/docs\/formules\.md, fiche F-RSK-02/)).toBeVisible();

    await user.type(input, "Dois-je acheter Coca-Cola ?");
    await user.click(within(panel).getByRole("button", { name: "Demander" }));
    expect(await within(panel).findByText(/Je ne donne pas de conseil/)).toBeVisible();

    await user.type(input, "La capitale du Pérou ?");
    await user.click(within(panel).getByRole("button", { name: "Demander" }));
    expect(await within(panel).findByText(/^Je ne sais pas/)).toBeVisible();
  });
});
