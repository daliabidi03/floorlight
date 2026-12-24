import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { marketHandlers } from "@/test/fake-market";
import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { homeHandlers } from "@/test/fake-home";
import { publicReadHandlers } from "@/test/fake-public";
import { renderAppAt } from "@/test/render";

const MENU = [
  { label: "Marchés", href: "/markets", description: /instruments en direct/ },
  { label: "Découvrir", href: "/discover", description: /Ce qu'est Floorlight, pour qui/ },
  { label: "Apprendre", href: "/learn", description: /parcours de l'Académie/ },
  { label: "Sources", href: "/sources", description: /D'où vient chaque donnée/ },
];

describe("navigation d'un visiteur (ADR-029 D1)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("quatre liens, chacun décrit au survol ; à droite, se connecter et un seul bouton coloré", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/sources");

    const nav = screen.getByRole("navigation", { name: "Navigation du site" });
    const links = within(nav).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(MENU.map((item) => item.label));
    for (const item of MENU) {
      expect(within(nav).getByRole("link", { name: item.label })).toHaveAttribute(
        "href",
        item.href,
      );
    }
    // La page ouverte est marquée
    expect(within(nav).getByRole("link", { name: "Sources" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await userEvent.hover(within(nav).getByRole("link", { name: "Apprendre" }));
    expect(await screen.findByRole("tooltip")).toHaveTextContent(MENU[2]?.description ?? "");

    const header = nav.closest("header");
    if (header === null) {
      throw new Error("en-tête introuvable");
    }
    expect(within(header).getByRole("link", { name: "Se connecter" })).toHaveAttribute(
      "href",
      "/login",
    );
    expect(within(header).getByRole("link", { name: "Commencer gratuitement" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("le pied de page de l'accueil finit sur « En pleine lumière », devant une photo décorative chargée à l'approche (EXT-92)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    const { router } = await renderAppAt("/");

    const footer = screen.getByRole("contentinfo");
    const phrase = within(footer).getByText("En pleine lumière");
    const band = phrase.closest(".footer-closing");
    const photo = band?.querySelector("img");
    expect(photo).toHaveAttribute("alt", "");
    expect(photo).toHaveAttribute("loading", "lazy");
    expect(photo?.getAttribute("srcset")).toContain(
      "/media/pied-de-page/fronton-nyse-nuit-2400.webp 2400w",
    );
    expect(band?.querySelector("source")).toHaveAttribute("type", "image/avif");
    // Une fois suffit : les autres pages finissent sur leurs liens
    await act(() => router.navigate("/sources"));
    expect(within(screen.getByRole("contentinfo")).queryByText("En pleine lumière")).toBeNull();
  });

  it("la description s'ouvre aussi au clavier", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/sources");

    const nav = screen.getByRole("navigation", { name: "Navigation du site" });
    within(nav).getByRole("link", { name: "Marchés" }).focus();
    expect(await screen.findByRole("tooltip")).toHaveTextContent(MENU[0]?.description ?? "");
  });

  it("une même adresse, deux vues : un visiteur lit les marchés publics…", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/markets");

    expect(await screen.findByRole("link", { name: "Pourquoi ?" })).toHaveAttribute(
      "href",
      "/sources#cours-reserves",
    );
    expect(screen.getByRole("navigation", { name: "Navigation du site" })).toBeInTheDocument();
  });

  it("… et une personne connectée, l'écran Marchés du simulateur", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount()), ...marketHandlers() });
    await renderAppAt("/markets");

    expect(
      await screen.findByRole("navigation", { name: "Navigation principale" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Navigation du site" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Pourquoi ?" })).not.toBeInTheDocument();
  });

  it("connecté : « Ouvrir le simulateur » et l'avatar (Profil, Se déconnecter), sans boutons de visiteur (EXT-98)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount({ displayName: "Inès Ben Salem" })),
      ...homeHandlers(),
      ...publicReadHandlers(),
    });
    await renderAppAt("/about");

    const header = document.querySelector<HTMLElement>("header.site-header");
    if (header === null) {
      throw new Error("Barre du site introuvable");
    }
    expect(
      await within(header).findByRole("link", { name: "Ouvrir le simulateur" }),
    ).toHaveAttribute("href", "/dashboard");
    expect(within(header).queryByRole("link", { name: "Se connecter" })).toBeNull();
    expect(within(header).queryByRole("link", { name: "Commencer gratuitement" })).toBeNull();
    const account = await within(header).findByRole("button", {
      name: "Mon compte : Inès Ben Salem",
    });
    // Les initiales sont dessinées par CSS : le nom du bouton reste son seul texte (axe)
    expect(account.querySelector("[data-initials]")).toHaveAttribute("data-initials", "IB");
    await userEvent.click(account);
    const menu = await screen.findByRole("dialog");
    expect(within(menu).getByRole("link", { name: "Profil" })).toHaveAttribute("href", "/profile");
    expect(within(menu).getByRole("button", { name: "Se déconnecter" })).toBeInTheDocument();
  });

  it("visiteur : les liens « Simulateur » du pied de page passent par la connexion (EXT-98)", async () => {
    stubPlatform({ ...ANONYMOUS_HANDLERS, ...homeHandlers(), ...publicReadHandlers() });
    await renderAppAt("/sources");

    const simulator = await screen.findByRole("navigation", { name: "Simulateur" });
    await waitFor(() => {
      expect(within(simulator).getByRole("link", { name: "Trader" })).toHaveAttribute(
        "href",
        "/login?redirection=%2Ftrade",
      );
    });
    expect(within(simulator).getByText("Après connexion")).toBeInTheDocument();
  });
});
