import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { FAKE_COURSES } from "@/test/fake-academy";
import {
  FAKE_GAME_ROOM_FIGURES,
  FAKE_OFFICIAL_SOURCES,
  FAKE_SHOWCASE,
  homeHandlers,
  overviewHandlers,
} from "@/test/fake-home";
import { jsonResponse, renderAppAt } from "@/test/render";

/** La suite de la page arrive dans un script à part (ADR-063 D10) : on l'attend. */
async function belowFold() {
  await screen.findByRole("region", { name: "Questions fréquentes" });
}

const LESSONS = FAKE_COURSES.courses.reduce((total, course) => total + course.lessons.length, 0);

function homePlatform(overrides = {}) {
  return {
    ...homeHandlers(),
    ...overviewHandlers(),
    "GET /api/v1/public/academy": () => jsonResponse(200, FAKE_COURSES),
    ...overrides,
  };
}

function visitorPlatform(overrides = {}) {
  return stubPlatform({ ...ANONYMOUS_HANDLERS, ...homePlatform(overrides) });
}

function normalized(text: string | null): string {
  return (text ?? "").replace(/[\u00a0\u202f]/g, " ");
}

/** Le texte d'une ligne du tableau « Ce que vous trouvez ici », par son module. */
function tableRow(name: string): HTMLElement {
  const table = screen.getByRole("table");
  const header = within(table).getByRole("rowheader", { name });
  const row = header.closest("tr");
  if (row === null) {
    throw new Error(`Ligne introuvable : ${name}`);
  }
  return row;
}

describe("page d'accueil scroll-chorégraphiée (ADR-063)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ouvre sur le mot-logo, sa phrase, l'inscription gratuite et à quoi sert la page", async () => {
    visitorPlatform();
    await renderAppAt("/");
    await belowFold();

    expect(screen.getByRole("heading", { level: 1, name: "Floorlight" })).toBeInTheDocument();
    const hero = screen.getByRole("region", { name: "Floorlight" });
    expect(within(hero).getByText("la lumière du trading floor")).toBeInTheDocument();
    expect(normalized(hero.textContent)).toContain(
      "Un simulateur de salle de marché qui montre le risque avant l'achat",
    );
    expect(within(hero).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
    expect(within(hero).getByRole("link", { name: "Voir les marchés" })).toHaveAttribute(
      "href",
      "/markets",
    );
    expect(
      within(hero).getByText(
        "À quoi sert cette page : Découvrir Floorlight et entrer dans la salle de marché.",
      ),
    ).toBeInTheDocument();
    expect(
      within(hero).getByText("Argent virtuel, aucun conseil en investissement"),
    ).toBeInTheDocument();
    // L'avertissement reste discret, dans le pied de page (NFR-10, ADR-033 D8)
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(
      within(screen.getByRole("contentinfo")).getByText(/aucun conseil en investissement/),
    ).toBeInTheDocument();
  });

  it("deux étages épinglés, entre des bandes ; la police script trois fois, pas une de plus", async () => {
    visitorPlatform();
    const { container } = await renderAppAt("/");
    await belowFold();

    const stages = [...container.querySelectorAll("[data-stage]")].map(
      (stage) => (stage as HTMLElement).dataset.stage,
    );
    expect(stages).toEqual(["hero", "markets"]);
    expect(
      screen.getByRole("heading", { level: 2, name: "Voyez le risque avant d'acheter." }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: "Comprendre les marchés en y passant des ordres, avec de l'argent virtuel.",
      }),
    ).toBeInTheDocument();
    for (const column of ["Apprendre", "Trader", "Analyser"]) {
      expect(screen.getByRole("heading", { level: 3, name: column })).toBeInTheDocument();
    }
    expect(container.querySelectorAll(".d-script")).toHaveLength(3);
  });

  it("le risque passe avant tout : le feu et la perte possible viennent de core-api (EXT-244)", async () => {
    visitorPlatform();
    await renderAppAt("/");
    await belowFold();

    const risk = screen.getByRole("region", { name: "Voyez le risque avant d'acheter." });
    await waitFor(() => {
      expect(normalized(risk.textContent)).toContain("Feu vert");
    });
    expect(normalized(risk.textContent)).toContain("la perte reste sous 196,87");
    expect(risk).toHaveTextContent("19 banques tunisiennes");
    const choice = within(risk).getByRole("button", { name: "900" });
    await userEvent.setup().click(choice);
    expect(choice).toHaveAttribute("aria-pressed", "true");
  });

  it("les quatre marchés : leur vrai nombre d'instruments, dans l'ordre, et « ? » au clic seulement (EXT-20)", async () => {
    visitorPlatform();
    await renderAppAt("/");
    await belowFold();

    const markets = screen.getByRole("region", { name: "Quatre marchés, une seule salle." });
    const rows = within(markets).getAllByRole("listitem");
    expect(rows.map((row) => within(row).getByRole("link").textContent)).toEqual([
      "Actions",
      "Obligations",
      "Matières premières",
      "Devises",
    ]);
    await waitFor(() => {
      expect(normalized(rows[0]?.textContent ?? "")).toContain("956 instruments");
    });
    expect(normalized(rows[1]?.textContent ?? "")).toContain("31 instruments");
    // Une classe absente de la réponse n'invente rien
    expect(normalized(rows[2]?.textContent ?? "")).toContain("— instruments");
    expect(normalized(markets.textContent)).toContain(
      "Avec 26 indices suivis, qui ne se négocient pas : 1 082 instruments en tout.",
    );

    const question = within(markets).getByRole("button", {
      name: "956 Actions : d'où vient ce chiffre ?",
    });
    await userEvent.hover(question);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(question);
    const card = await screen.findByRole("dialog");
    expect(
      within(card).getByRole("link", { name: "Source : New York Stock Exchange (nouvel onglet)" }),
    ).toHaveAttribute("href", "https://www.nyse.com/");
    // Une photo d'archive, dite comme telle, chargée seulement à l'approche (EXT-90)
    const photo = screen.getByRole("img", { name: /parquet du New York Stock Exchange en 1963/ });
    expect(photo).toHaveAttribute("loading", "lazy");
    expect(screen.getByText("New York, 1963 · T. J. O'Halloran")).toBeInTheDocument();
  });

  it("« Ce que vous trouvez ici » : un vrai chiffre par module, lu dans l'API", async () => {
    visitorPlatform();
    await renderAppAt("/");
    await belowFold();

    await waitFor(() => {
      expect(normalized(tableRow("Marchés").textContent)).toContain("1 082 instruments");
    });
    expect(normalized(tableRow("Places boursières").textContent)).toContain("30 places");
    await waitFor(() => {
      expect(normalized(tableRow("Académie").textContent)).toContain(`${String(LESSONS)} leçons`);
    });
    await waitFor(() => {
      expect(normalized(tableRow("Stratégies").textContent)).toContain(
        `${String(FAKE_SHOWCASE.strategies.length)} stratégies`,
      );
    });
    await waitFor(() => {
      expect(normalized(tableRow("Sources officielles").textContent)).toContain(
        `${String(FAKE_OFFICIAL_SOURCES.length)} institutions`,
      );
    });
    await waitFor(() => {
      expect(normalized(tableRow("Salle des jeux").textContent)).toContain(
        `${String(FAKE_GAME_ROOM_FIGURES.levels)} niveaux`,
      );
    });
    // Chaque chiffre s'explique quand on le clique, sans bouton « ? » à côté (EXT-92)
    const table = screen.getByRole("table");
    expect(
      within(table).getAllByRole("button", { name: /: d'où vient ce chiffre \?$/ }),
    ).toHaveLength(6);
    expect(within(table).queryByText("?")).not.toBeInTheDocument();
  });

  it("une source muette laisse un tiret, jamais un chiffre inventé", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/figures": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
    });
    await renderAppAt("/");
    await belowFold();

    await waitFor(() => {
      expect(normalized(tableRow("Académie").textContent)).toContain(`${String(LESSONS)} leçons`);
    });
    expect(normalized(tableRow("Marchés").textContent)).toContain("— instruments");
    expect(within(tableRow("Marchés")).queryByRole("button")).not.toBeInTheDocument();
    // L'erreur est dite, avec de quoi réessayer
    const status = await screen.findByRole("status", { name: "" });
    expect(status).toHaveTextContent("Un chiffre n'a pas pu être lu, il reste un tiret.");
    expect(within(status).getByRole("button", { name: "Réessayer" })).toBeInTheDocument();
  });

  it("les questions s'ouvrent comme des `details` natifs", async () => {
    visitorPlatform();
    const { container } = await renderAppAt("/");
    await belowFold();

    const faq = screen.getByRole("region", { name: "Questions fréquentes" });
    const items = faq.querySelectorAll("details");
    expect(items).toHaveLength(5);
    expect([...items].every((item) => !item.open)).toBe(true);
    await userEvent.click(within(faq).getByText(/Est-ce vraiment gratuit/));
    expect(items[0]?.open).toBe(true);
    expect(within(faq).getByRole("link", { name: "Sources et méthodologie" })).toHaveAttribute(
      "href",
      "/sources",
    );
    expect(container.querySelectorAll("summary")).toHaveLength(5);
  });

  it("« Qui a construit Floorlight ? » nomme l'auteur et ses encadrants, puis « À propos » (EXT-92)", async () => {
    visitorPlatform();
    await renderAppAt("/");
    await belowFold();

    const faq = screen.getByRole("region", { name: "Questions fréquentes" });
    await userEvent.click(within(faq).getByText(/Qui a construit Floorlight/));
    const answer = within(faq).getByText(/Floorlight est construit par/);
    expect(normalized(answer.textContent)).toBe(
      "Floorlight est construit par Mouhamed Ali ABIDI, avec l'accompagnement de ses deux encadrants, Mme Shema Essaddi et M. Mustapha Trabelsi. C'est le projet intégré d'ESPRIT, option Fintech, 2026-2027. À propos",
    );
    expect(within(answer).getByRole("link", { name: "À propos" })).toHaveAttribute(
      "href",
      "/about",
    );
  });

  it("chaque titre est découpé en mots, chaque ligne a son délai ; le document est marqué", async () => {
    visitorPlatform();
    const { container } = await renderAppAt("/");
    await belowFold();

    const title = screen.getByRole("heading", {
      level: 2,
      name: "Quatre marchés, une seule salle.",
    });
    expect(title).toHaveAttribute("data-words");
    // Le mot-logo et sa phrase s'affichent tout de suite : le plus grand texte du premier écran
    // n'attend pas le script (Lighthouse, LCP, ADR-063 D10)
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveAttribute("data-words");
    expect(document.querySelector(".d-lede")).not.toHaveAttribute("data-words");
    expect([...title.querySelectorAll(".d-word")].map((word) => word.textContent)).toEqual([
      "Quatre",
      "marchés,",
      "une",
      "seule",
      "salle.",
    ]);
    expect(title.querySelector("em")?.textContent).toBe("une seule salle.");
    const rows = container.querySelectorAll<HTMLElement>(".d-table__row[data-rev]");
    expect([...rows].map((row) => row.style.getPropertyValue("--d"))).toEqual([
      "0ms",
      "70ms",
      "140ms",
      "210ms",
      "280ms",
      "350ms",
    ]);
    // Barre et pied de page apparaissent aussi à leur tour
    const navigation = screen.getByRole("navigation", { name: "Navigation du site" });
    expect(within(navigation).getByRole("link", { name: "Marchés" })).toHaveAttribute("data-rev");
    expect(document.documentElement).toHaveAttribute("data-home");
    expect(document.documentElement).toHaveAttribute("data-choreography");
    // jsdom voit tout à l'écran : l'IntersectionObserver révèle chaque élément
    await waitFor(() => {
      expect(title).toHaveAttribute("data-in");
    });
  });

  it("un seul gestionnaire de défilement écrit la progression de chaque étage", async () => {
    visitorPlatform();
    const { container } = await renderAppAt("/");
    await belowFold();
    const markets = container.querySelector<HTMLElement>("[data-stage='markets']");
    if (markets === null) {
      throw new Error("Étage introuvable");
    }
    // Étage de 3 000 px, écran de 768 px : 2 232 px de course, haut à −1 000 px → p = 0,448
    vi.spyOn(markets, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: -1000, width: 1024, height: 3000 }),
    );
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });

    expect(markets.style.getPropertyValue("--p")).toBe("0.4480");
    expect(markets).toHaveAttribute("data-lit", "2");
  });

  it("le même gestionnaire fait glisser le ruban du résumé et la photo du pied de page (EXT-93)", async () => {
    visitorPlatform();
    const { container, router } = await renderAppAt("/");
    await belowFold();
    const tape = await waitFor(() => {
      const element = container.querySelector<HTMLElement>(".d-tape");
      if (element === null) {
        throw new Error("Ruban introuvable");
      }
      return element;
    });
    const footerBand = container.querySelector<HTMLElement>(".footer-closing");
    if (footerBand === null) {
      throw new Error("Bandeau du pied de page introuvable");
    }
    // Écran de 768 px, ruban de 60 px dont le haut est à 354 px : passage (768 − 354) / 828 = 0,5
    vi.spyOn(tape, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 354, width: 1024, height: 60 }),
    );
    vi.spyOn(footerBand, "getBoundingClientRect").mockReturnValue(
      DOMRect.fromRect({ x: 0, y: 768, width: 1024, height: 300 }),
    );
    await act(async () => {
      window.dispatchEvent(new Event("scroll"));
      await new Promise((resolve) => window.requestAnimationFrame(resolve));
    });

    expect(tape.style.getPropertyValue("--v")).toBe("0.5000");
    expect(footerBand.style.getPropertyValue("--v")).toBe("0.0000");
    // Ailleurs, le pied de page reste immobile
    await act(() => router.navigate("/about"));
    expect(footerBand.style.getPropertyValue("--v")).toBe("");
  });

  it("le ruban du résumé dit la nature de chaque chiffre, sans rien de focalisable (EXT-93)", async () => {
    visitorPlatform();
    const { container } = await renderAppAt("/");
    await belowFold();
    const tape = await waitFor(() => {
      const element = container.querySelector<HTMLElement>(".d-tape__track");
      if (element === null) {
        throw new Error("Ruban vide");
      }
      return element;
    });

    expect(tape.closest("[aria-hidden='true']")).not.toBeNull();
    expect(tape.querySelectorAll("a, button, [tabindex]")).toHaveLength(0);
    const items = [...tape.querySelectorAll(".d-tape__item")];
    expect(items.length).toBeGreaterThan(0);
    for (const item of items) {
      expect(item.querySelector(".d-tape__nature")?.textContent).not.toBe("");
    }
    // Un cours réservé aux inscrits n'y est jamais
    expect(tape.textContent).not.toContain("S&P 500");
  });

  it("en quittant l'accueil, le reste du site reprend ses couleurs", async () => {
    visitorPlatform({
      "GET /api/v1/market/public/instruments/page": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Moteur indisponible" }),
    });
    const { router } = await renderAppAt("/");
    await belowFold();
    expect(document.documentElement).toHaveAttribute("data-home");

    await act(() => router.navigate("/about"));
    expect(document.documentElement).not.toHaveAttribute("data-home");
    expect(document.documentElement).not.toHaveAttribute("data-choreography");
  });

  it("une session qui arrive après l'accueil : place réservée, puis « Ouvrir le simulateur » visible (EXT-92, EXT-98)", async () => {
    // La session se résout après le premier affichage : le bouton naît après l'observateur
    let resolveSession: () => void = () => undefined;
    const sessionReady = new Promise<void>((resolve) => {
      resolveSession = resolve;
    });
    const session = sessionHandlers(fakeAccount());
    stubPlatform({
      ...homePlatform(),
      ...session,
      "POST /api/v1/auth/refresh": async (init, url) => {
        await sessionReady;
        return session["POST /api/v1/auth/refresh"](init, url);
      },
    });
    await renderAppAt("/");
    await belowFold();
    // Pendant la vérification : la place est réservée, vide ; aucun bouton qui disparaîtrait (EXT-98)
    const header = screen.getByRole("banner");
    expect(header.querySelector("[data-session-state='checking']")).not.toBeNull();
    expect(within(header).queryByRole("link", { name: "Commencer gratuitement" })).toBeNull();
    expect(within(header).queryByRole("link", { name: "Ouvrir le simulateur" })).toBeNull();
    resolveSession();

    const open = await within(header).findByRole("link", { name: "Ouvrir le simulateur" });
    // Jamais en attente d'une apparition qui ne viendrait pas : visible tel quel
    const reveal = open.closest("[data-rev]");
    expect(reveal === null || reveal.hasAttribute("data-in")).toBe(true);
  });

  it("un visiteur voit « Commencer gratuitement », jamais « Ouvrir le simulateur » (EXT-98)", async () => {
    visitorPlatform();
    await renderAppAt("/");

    const header = screen.getByRole("banner");
    expect(
      await within(header).findByRole("link", { name: "Commencer gratuitement" }),
    ).toHaveAttribute("href", "/register");
    expect(within(header).queryByRole("link", { name: "Ouvrir le simulateur" })).toBeNull();
  });

  it("une personne connectée ouvre le simulateur ; ni Dali ni la cloche hors de l'application (EXT-88)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ displayName: "Inès" })),
      ...homePlatform(),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
    });
    await renderAppAt("/");
    await belowFold();

    const hero = screen.getByRole("region", { name: "Floorlight" });
    expect(await within(hero).findByRole("link", { name: "Ouvrir le simulateur" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(screen.queryByRole("button", { name: "Demander à Dali" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Notifications/ })).not.toBeInTheDocument();
    expect(document.documentElement.dataset).toMatchObject({ space: "public", theme: "light" });
  });
});
