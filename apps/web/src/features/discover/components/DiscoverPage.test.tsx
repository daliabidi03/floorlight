import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, stubPlatform } from "@/test/fake-api";
import { homeHandlers, overviewHandlers } from "@/test/fake-home";
import { renderAppAt } from "@/test/render";

import { FAQ } from "@/features/home/utils/home-content";

import { ACTIVITIES, AUDIENCES, QUESTIONS, STEPS } from "../utils/discover-content";

const REQUIRED_SECTIONS = [
  "Découvrir Floorlight",
  "Ce que l'on fait dans la salle",
  "Quatre façons d'entrer en salle",
  "Trois étapes pour commencer",
  "Des chiffres sourcés",
  "Un compte protégé",
  "Questions fréquentes",
  "Votre premier ordre vous attend",
];
/** Ce que la page ne doit jamais dire : aucun partenaire ni témoignage n'existe (EXT-21). */
const FORBIDDEN_WORDS = /partenaire|témoignage|nos clients|ils nous font confiance/i;

function renderDiscover() {
  stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...overviewHandlers() });
  return renderAppAt("/discover");
}

describe("page Découvrir, pour tout le monde (EXT-21)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente Floorlight, pour qui, comment, d'où viennent les données, la sécurité, la FAQ", async () => {
    await renderDiscover();

    for (const name of REQUIRED_SECTIONS) {
      expect(await screen.findByRole("heading", { name })).toBeInTheDocument();
    }
    for (const audience of AUDIENCES) {
      expect(screen.getByRole("heading", { level: 3, name: audience.name })).toBeInTheDocument();
    }
    expect(STEPS).toHaveLength(3);
    const steps = screen.getByRole("region", { name: "Trois étapes pour commencer" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(STEPS.length);
    // L'origine des données en badges et un lien : le détail est sur Sources (EXT-97)
    const trust = screen.getByRole("region", { name: "Des chiffres sourcés" });
    expect(within(trust).getByRole("link", { name: /Voir les sources/ })).toHaveAttribute(
      "href",
      "/sources",
    );
  });

  it("ne répète aucune question de la FAQ de l'accueil (EXT-97)", async () => {
    await renderDiscover();

    const faq = await screen.findByRole("region", { name: "Questions fréquentes" });
    const asked = within(faq)
      .getAllByRole("button")
      .map((button) => button.textContent.trim());
    for (const entry of FAQ) {
      expect(asked).not.toContain(entry.question);
    }
    expect(asked).toEqual(QUESTIONS.map((question) => question.question));
  });

  it("range les activités en cartes, filtrées par thème en pilules, chacune vers son écran (EXT-68)", async () => {
    const user = userEvent.setup();
    await renderDiscover();

    const section = await screen.findByRole("region", { name: "Ce que l'on fait dans la salle" });
    expect(within(section).getAllByRole("listitem")).toHaveLength(ACTIVITIES.length);

    await user.click(within(section).getByRole("radio", { name: /Risque/ }));

    const shown = within(section).getAllByRole("link", {
      name: /Éprouver une banque|Tarifer|Mesurer/,
    });
    expect(shown).toHaveLength(3);
    expect(within(section).getAllByRole("listitem")).toHaveLength(3);
    expect(within(section).getByRole("link", { name: /Éprouver une banque/ })).toHaveAttribute(
      "href",
      "/stress-testing",
    );
  });

  it("n'invente ni partenaire ni témoignage", async () => {
    await renderDiscover();
    await screen.findByRole("heading", { name: "Questions fréquentes" });

    expect(document.body.textContent).not.toMatch(FORBIDDEN_WORDS);
  });

  it("lit ses chiffres dans l'API, chacun avec sa source au clic", async () => {
    const user = userEvent.setup();
    await renderDiscover();

    const question = await screen.findByRole("button", {
      name: /^.* instruments suivis : d'où vient ce chiffre \?$/,
    });
    await user.click(question);

    expect(within(await screen.findByRole("dialog")).getByText("Calculé")).toBeVisible();
  });

  it("déplie une question au clavier", async () => {
    const user = userEvent.setup();
    await renderDiscover();
    const [first] = QUESTIONS;
    if (first === undefined) throw new Error("FAQ vide");

    const trigger = await screen.findByRole("button", { name: first.question });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    trigger.focus();
    await user.keyboard("{Enter}");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(first.answer)).toBeVisible();
  });

  it("garde la planète des marchés (EXT-11) et mène au récit de la salle", async () => {
    await renderDiscover();

    expect(
      await screen.findByRole("region", { name: "La planète des marchés" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Voir comment fonctionne une salle de marché" }),
    ).toHaveAttribute("href", "/discover/trading-floor");
  });

  it("appelle à s'inscrire, à la fin", async () => {
    await renderDiscover();

    const closing = await screen.findByRole("region", { name: "Votre premier ordre vous attend" });
    expect(within(closing).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
  });
});
