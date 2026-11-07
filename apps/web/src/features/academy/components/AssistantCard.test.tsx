import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";

import { stubPlatform } from "@/test/fake-api";
import { jsonResponse, renderWithQueryClient } from "@/test/render";

import { AssistantCard } from "./AssistantCard";

const STATUS = "GET /api/v1/academy/assistant";
const QUESTIONS = "POST /api/v1/academy/assistant/questions";

async function ask(text: string) {
  const user = userEvent.setup();
  renderWithQueryClient(
    <MemoryRouter>
      <AssistantCard />
    </MemoryRouter>,
  );
  await user.type(await screen.findByLabelText("Votre question"), text);
  await user.click(screen.getByRole("button", { name: "Demander" }));
}

describe("assistant pédagogique (EXT-09)", () => {
  it("répond avec le glossaire, un exemple et la leçon", async () => {
    stubPlatform({
      [STATUS]: () => jsonResponse(200, { isEnabled: true }),
      [QUESTIONS]: () =>
        jsonResponse(200, {
          answer: {
            code: "stop-loss",
            term: "Stop-loss",
            definition: "Un ordre qui vend seul si le cours baisse.",
            example: "Acheté à 100, stop à 95.",
            lessonSlug: "proteger-une-position",
            lessonTitle: "Protéger une position",
          },
          related: [
            {
              code: "take-profit",
              term: "Take-profit",
              definition: "…",
              example: "…",
              lessonSlug: null,
              lessonTitle: null,
            },
          ],
        }),
    });

    await ask("C'est quoi un stop-loss ?");

    expect(await screen.findByText("Un ordre qui vend seul si le cours baisse.")).toBeVisible();
    expect(screen.getByRole("link", { name: "La leçon : Protéger une position" })).toBeVisible();
    expect(screen.getByText(/Voir aussi : Take-profit/)).toBeVisible();
  });

  it("dit quand le mot n'est pas dans le glossaire, sans rien inventer", async () => {
    stubPlatform({
      [STATUS]: () => jsonResponse(200, { isEnabled: true }),
      [QUESTIONS]: () => jsonResponse(200, { answer: null, related: [] }),
    });

    await ask("La capitale de la France ?");

    expect(await screen.findByText("Ce mot n'est pas dans le glossaire")).toBeVisible();
  });

  it("n'apparaît pas quand il est désactivé", async () => {
    stubPlatform({ [STATUS]: () => jsonResponse(200, { isEnabled: false }) });

    const { container } = renderWithQueryClient(<AssistantCard />);

    await new Promise((resolve) => {
      setTimeout(resolve, 20);
    });
    expect(container).toBeEmptyDOMElement();
  });
});
