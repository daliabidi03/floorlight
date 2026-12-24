import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ANONYMOUS_HANDLERS, fakeAccount, sessionHandlers, stubPlatform } from "@/test/fake-api";
import { marketHandlers, quoteHandlers } from "@/test/fake-market";
import { renderAppAt } from "@/test/render";

import { ALL_SCREENS, AUTHENTICATION_SCREENS, NAVIGATION } from "./navigation";
import { BUILT_SCREEN_PATHS } from "./routes";

describe("navigation de l'application", () => {
  beforeEach(() => {
    // Session d'un administrateur, qui a toutes les permissions ; tout autre appel réseau échoue.
    stubPlatform(sessionHandlers(fakeAccount()));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("présente Floorlight sur la page d'accueil, l'avertissement NFR-10 dans le pied de page", async () => {
    await renderAppAt("/");

    expect(
      screen.getByRole("heading", { level: 1, name: "Voyez le risque avant d'acheter." }),
    ).toBeInTheDocument();
    // Décision du 05/11/2026 (ADR-033 D8) : plus de bandeau au-dessus de l'accueil
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent("aucun conseil en investissement");
  });

  it("garde le bandeau d'avertissement sur les autres pages publiques", async () => {
    await renderAppAt("/about");

    expect(await screen.findByRole("note")).toHaveTextContent(
      "Prix réels de sources publiques ou simulés, toujours signalés · argent virtuel · aucun conseil en investissement",
    );
  });

  it("dit dans le bandeau que les prix sont simulés en mode Simulé", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount()), ...marketHandlers(), ...quoteHandlers() });
    await renderAppAt("/dashboard");

    await waitFor(() => {
      expect(screen.getByRole("note")).toHaveTextContent(/^Prix simulés par le moteur de marché/);
    });
  });

  it.each(
    ALL_SCREENS.filter((screen) => !screen.path.includes(":")).map((screen) => [
      screen.path,
      screen,
    ]),
  )("ouvre l'écran %s dans le cadre de l'application", async (path, expected) => {
    await renderAppAt(path);

    // Certains écrans sont chargés à la demande : on attend leur titre. Ce compte supervise la
    // plateforme : son tableau de bord le salue par son prénom (EXT-125)
    const title = path === "/dashboard" ? "Bonjour, Admin" : expected.title;
    expect(await screen.findByRole("heading", { level: 1, name: title })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Navigation principale" })).toBeInTheDocument();
    expect(screen.getByRole("note")).toHaveTextContent(
      "argent virtuel · aucun conseil en investissement",
    );
  });

  it("ouvre la fiche d'un actif depuis son symbole", async () => {
    stubPlatform({ ...sessionHandlers(fakeAccount()), ...marketHandlers() });
    await renderAppAt("/markets/EURUSD");

    expect(
      await screen.findByRole("heading", { level: 1, name: /Euro \/ Dollar américain/ }),
    ).toBeInTheDocument();
  });

  it.each(AUTHENTICATION_SCREENS.map((screen) => [screen.path, screen]))(
    "annonce l'écran public %s à un visiteur sans session",
    async (path, expected) => {
      stubPlatform(ANONYMOUS_HANDLERS);
      await renderAppAt(path);

      expect(
        await screen.findByRole("heading", { level: 1, name: expected.title }),
      ).toBeInTheDocument();
    },
  );

  it("regroupe la barre latérale comme docs/02 §5", async () => {
    await renderAppAt("/dashboard");
    // La barre latérale attend le profil (permissions) pour proposer les écrans réservés
    const sidebar = await screen.findByRole("navigation", { name: "Navigation principale" });
    // Le tableau de bord d'un administrateur mène aussi à « Utilisateurs et rôles » : la barre
    // latérale seule (même nom que le titre depuis EXT-242)
    await within(sidebar).findByRole("link", { name: "Utilisateurs et rôles" });

    // Chaque groupe a son titre (EXT-89 : un titre de niveau 2 dans la barre latérale)
    for (const group of NAVIGATION) {
      expect(within(sidebar).getByRole("heading", { level: 2, name: group.label })).toBeVisible();
    }
    expect(screen.getByRole("link", { name: "Tableau de bord" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("répond par une page claire à une adresse inconnue", async () => {
    await renderAppAt("/adresse-inconnue");

    expect(screen.getByText("Cette adresse n'existe pas")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Revenir à l'accueil" })).toHaveAttribute("href", "/");
    // Elle aussi dit à quoi elle sert (EXT-62)
    expect(screen.getByText("À quoi sert cette page :")).toBeInTheDocument();
  });

  it("affiche un message d'erreur humain si la plateforme ne répond pas (page À propos)", async () => {
    await renderAppAt("/about");

    // La version vient de core-api ; la liste des sources, de market-engine : deux erreurs expliquées.
    // L'une peut arriver avant l'autre : on attend celle de core-api, quel que soit l'ordre
    await waitFor(() => {
      expect(
        screen.getAllByRole("alert").some((alert) => alert.textContent.includes("core-api")),
      ).toBe(true);
    });
    expect(screen.getAllByRole("button", { name: "Réessayer" }).length).toBeGreaterThan(0);
  });

  it("envoie un utilisateur déjà connecté de la page de connexion vers son tableau de bord", async () => {
    await renderAppAt("/login");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Bonjour, Admin" }),
    ).toBeInTheDocument();
  });

  it("déclare dans la navigation chaque écran construit, sinon son adresse mène à « Page introuvable »", () => {
    // 19/11/2026 : /stress-testing/results/:runId était construit mais absent de navigation.ts ;
    // ouvrir un stress test depuis Mes analyses menait à « Page introuvable » (parcours réel)
    const declared = new Set(ALL_SCREENS.map((screen) => screen.path));

    expect(BUILT_SCREEN_PATHS.filter((path) => !declared.has(path))).toEqual([]);
  });
});
