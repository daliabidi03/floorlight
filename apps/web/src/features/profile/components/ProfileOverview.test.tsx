import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { FAKE_TRADER_CHALLENGES } from "@/test/fake-arena";
import { fakeProgress } from "@/test/fake-academy";
import {
  ANALYST_PERMISSIONS,
  type FakeHandler,
  fakeAccount,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import { FAKE_ROOM } from "@/test/fake-game-room";
import { fakePortfolio } from "@/test/fake-portfolios";
import { jsonResponse, renderAppAt } from "@/test/render";

// jsdom ne dessine pas dans un canvas : le QR code de la 2FA est remplacé, le reste est réel.
vi.mock("qrcode", () => ({ default: { toCanvas: vi.fn(() => Promise.resolve()) } }));

/** La section qui porte ce titre ; échoue si le titre n'est dans aucune section. */
function sectionOf(heading: HTMLElement): HTMLElement {
  const section = heading.closest("section");
  if (section === null) {
    throw new Error(`Titre hors section : ${heading.textContent}`);
  }
  return section;
}

const NO_CONTENT = () => new Response(null, { status: 204 });

const GALLERY = { keys: ["fox", "owl", "lion"] };

const SESSIONS = [
  {
    id: "aaaaaaaa-1111-1111-1111-000000000001",
    deviceLabel: "Chrome sur macOS",
    startedAt: "2026-11-13T08:00:00Z",
    lastActiveAt: "2026-11-13T09:00:00Z",
    isCurrent: true,
  },
  {
    id: "aaaaaaaa-1111-1111-1111-000000000002",
    deviceLabel: "Safari sur iOS",
    startedAt: "2026-11-10T08:00:00Z",
    lastActiveAt: "2026-11-11T09:00:00Z",
    isCurrent: false,
  },
];

const trader = fakeAccount({
  displayName: "Trader (démo)",
  roles: ["TRADER"],
  accountType: "CLIENT",
  permissions: TRADER_PERMISSIONS,
});

/** Un trader dont chaque module répond : portefeuille en gain, leçons lues, partie, badges. */
function traderHandlers(overrides: Record<string, FakeHandler> = {}): Record<string, FakeHandler> {
  const progress = fakeProgress();
  const firstCourse = progress.courses[0];
  if (firstCourse !== undefined) {
    firstCourse.readCount = 3;
  }
  return {
    ...sessionHandlers(trader),
    "GET /api/v1/me/avatar": NO_CONTENT,
    "GET /api/v1/me/avatar/gallery": () => jsonResponse(200, GALLERY),
    "GET /api/v1/portfolios": () =>
      jsonResponse(200, [
        fakePortfolio({ kind: "EXAMPLE", name: "Exemple", profitSinceStart: "9000.00" }),
        fakePortfolio({ profitSinceStart: "2500.00", totalValue: "102500.00" }),
      ]),
    "GET /api/v1/me/learning-progress": () => jsonResponse(200, progress),
    "GET /api/v1/market/game-room": () => jsonResponse(200, FAKE_ROOM),
    "GET /api/v1/me/challenges": () => jsonResponse(200, FAKE_TRADER_CHALLENGES),
    "GET /api/v1/me/sessions": () => jsonResponse(200, SESSIONS),
    ...overrides,
  };
}

describe("Mon profil, une page professionnelle (EXT-102)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre l'identité, puis les résultats de chaque module, chacun lié à son écran", async () => {
    stubPlatform(traderHandlers());
    await renderAppAt("/profile");

    expect(await screen.findByText(/Apprenant · client · inscrit le/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Changer la photo" })).toBeInTheDocument();

    const glance = screen.getByRole("region", { name: "En un coup d'œil" });
    // Le portefeuille personnel, pas celui d'exemple : 2 500 / 100 000 = +2,50 %
    const portfolio = await within(glance).findByRole("link", { name: /Portefeuille/ });
    await waitFor(() => {
      expect(portfolio).toHaveTextContent("+2,50 %");
    });
    expect(portfolio).toHaveTextContent("« Croissance », depuis le début");
    expect(portfolio).toHaveAttribute("href", "/portfolios/aaaaaaaa-0000-0000-0000-000000000001");
    const academy = within(glance).getByRole("link", { name: /Académie/ });
    await waitFor(() => {
      expect(academy).toHaveTextContent(/3 \/ \d+leçons lues/);
    });
    expect(academy).toHaveAttribute("href", "/academy/progress");
    // « Salle des jeux », le nom de l'écran partout (EXT-241, V-41)
    const room = within(glance).getByRole("link", { name: /Salle des jeux/ });
    await waitFor(() => {
      expect(room).toHaveTextContent(`${FAKE_ROOM.passedLevels}`);
    });
    expect(room).toHaveAttribute("href", "/game-room");
    const badges = within(glance).getByRole("link", { name: /Badges/ });
    await waitFor(() => {
      expect(badges).toHaveTextContent(`${FAKE_TRADER_CHALLENGES.badgeCount}`);
    });
    expect(badges).toHaveTextContent(`sur ${FAKE_TRADER_CHALLENGES.challenges.length} défis`);
  });

  it("sans portefeuille personnel, le dit : l'exemple et les concours ne comptent pas ici", async () => {
    stubPlatform(
      traderHandlers({
        "GET /api/v1/portfolios": () =>
          jsonResponse(200, [
            fakePortfolio({ kind: "EXAMPLE", name: "Exemple" }),
            fakePortfolio({ kind: "COMPETITION", name: "Concours" }),
          ]),
      }),
    );
    await renderAppAt("/profile");

    const glance = await screen.findByRole("region", { name: "En un coup d'œil" });
    const portfolio = await within(glance).findByRole("link", { name: /Portefeuille/ });
    await waitFor(() => {
      expect(portfolio).toHaveTextContent("Aucun portefeuille personnel");
    });
    expect(portfolio).toHaveAttribute("href", "/portfolios");
  });

  it("lit la photo téléversée avec le jeton, puis la montre dans la barre et sur le profil", async () => {
    const image = vi.fn<FakeHandler>(
      () =>
        new Response(new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: "image/png" }), {
          status: 200,
          headers: { "Content-Type": "image/png" },
        }),
    );
    stubPlatform(
      traderHandlers({
        "GET /api/v1/me/avatar": () =>
          jsonResponse(200, {
            kind: "UPLOAD",
            galleryKey: null,
            updatedAt: "2026-11-13T10:00:00Z",
          }),
        "GET /api/v1/me/avatar/image": image,
      }),
    );
    const { container } = await renderAppAt("/profile");

    await waitFor(() => {
      expect(
        container.querySelectorAll('img[src^="data:image/png"]').length,
      ).toBeGreaterThanOrEqual(2);
    });
    const headers = new Headers(image.mock.calls[0]?.[0]?.headers);
    expect(headers.get("Authorization")).toMatch(/^Bearer /);
  });

  it("montre l'avatar choisi dans la galerie", async () => {
    stubPlatform(
      traderHandlers({
        "GET /api/v1/me/avatar": () =>
          jsonResponse(200, {
            kind: "GALLERY",
            galleryKey: "fox",
            updatedAt: "2026-11-13T10:00:00Z",
          }),
      }),
    );
    const { container } = await renderAppAt("/profile");

    await waitFor(() => {
      expect(container.querySelector('img[src="/media/avatars/fox.webp"]')).not.toBeNull();
    });
  });

  it("range la page en quatre sections, la sécurité à l'ancre #securite", async () => {
    stubPlatform(traderHandlers());
    await renderAppAt("/profile");

    for (const name of ["Identité", "Sécurité", "Préférences", "Données"]) {
      expect(await screen.findByRole("heading", { level: 2, name })).toBeInTheDocument();
    }
    const security = sectionOf(screen.getByRole("heading", { level: 2, name: "Sécurité" }));
    expect(security).toHaveAttribute("id", "securite");
    expect(
      within(security).getByRole("heading", { level: 3, name: "Sessions actives" }),
    ).toBeInTheDocument();
    const nav = screen.getByRole("navigation", { name: "Sections du profil" });
    expect(within(nav).getByRole("link", { name: "Sécurité" })).toHaveAttribute(
      "href",
      "#securite",
    );
  });

  it("ne montre que les modules auxquels le rôle a accès, et dit quand un module ne répond pas", async () => {
    // Un compte qui apprend et joue, sans portefeuille ni Arène
    const learner = fakeAccount({
      roles: ["TRADER"],
      permissions: ["academy:learn", "game_room:play"],
    });
    const portfolios = vi.fn<FakeHandler>(() => jsonResponse(200, []));
    stubPlatform({
      ...traderHandlers({ "GET /api/v1/portfolios": portfolios }),
      ...sessionHandlers(learner),
      "GET /api/v1/market/game-room": () => jsonResponse(503, { title: "Indisponible" }),
    });
    await renderAppAt("/profile");

    const glance = await screen.findByRole("region", { name: "En un coup d'œil" });
    expect(within(glance).getByRole("link", { name: /Académie/ })).toBeInTheDocument();
    expect(within(glance).queryByRole("link", { name: /Portefeuille/ })).not.toBeInTheDocument();
    expect(within(glance).queryByRole("link", { name: /Badges/ })).not.toBeInTheDocument();
    const room = within(glance).getByRole("link", { name: /Salle des jeux/ });
    await waitFor(() => {
      expect(room).toHaveTextContent("Indisponible pour le moment");
    });
    expect(portfolios).not.toHaveBeenCalled();
  });

  it("ne montre pas la Salle des jeux à l'analyste, qui apprend sans jouer (EXT-123)", async () => {
    const analyst = fakeAccount({ roles: ["ANALYST"], permissions: ANALYST_PERMISSIONS });
    const gameRoom = vi.fn<FakeHandler>(() => jsonResponse(200, {}));
    stubPlatform({
      ...traderHandlers({ "GET /api/v1/market/game-room": gameRoom }),
      ...sessionHandlers(analyst),
    });
    await renderAppAt("/profile");

    const glance = await screen.findByRole("region", { name: "En un coup d'œil" });
    expect(within(glance).getByRole("link", { name: /Académie/ })).toBeInTheDocument();
    expect(within(glance).queryByRole("link", { name: /Salle des jeux/ })).not.toBeInTheDocument();
    expect(gameRoom).not.toHaveBeenCalled();
  });

  it("liste les sessions, marque celle de ce navigateur et ferme celle d'un autre appareil", async () => {
    const close = vi.fn<FakeHandler>(NO_CONTENT);
    stubPlatform(
      traderHandlers({ [`DELETE /api/v1/me/sessions/${SESSIONS[1]?.id ?? ""}`]: close }),
    );
    await renderAppAt("/profile");
    const user = userEvent.setup();

    const card = sectionOf(
      await screen.findByRole("heading", { level: 3, name: "Sessions actives" }),
    );
    expect(await within(card).findByText("Chrome sur macOS")).toBeInTheDocument();
    expect(within(card).getByText("Cet appareil")).toBeInTheDocument();
    expect(
      within(card).queryByRole("button", { name: "Fermer la session Chrome sur macOS" }),
    ).not.toBeInTheDocument();

    await user.click(
      within(card).getByRole("button", { name: "Fermer la session Safari sur iOS" }),
    );

    await waitFor(() => {
      expect(close).toHaveBeenCalledTimes(1);
    });
  });

  it("montre cet appareil et les quatre autres sessions récentes, puis ferme toutes les autres", async () => {
    const many = Array.from({ length: 8 }, (_, index) => ({
      id: `bbbbbbbb-1111-1111-1111-00000000000${String(index)}`,
      deviceLabel: index === 0 ? "Chrome sur macOS" : `Firefox sur Linux ${String(index)}`,
      startedAt: "2026-11-13T08:00:00Z",
      lastActiveAt: "2026-11-13T09:00:00Z",
      isCurrent: index === 0,
    }));
    const closeOthers = vi.fn<FakeHandler>(() => jsonResponse(200, { closed: 7 }));
    stubPlatform(
      traderHandlers({
        "GET /api/v1/me/sessions": () => jsonResponse(200, many),
        "DELETE /api/v1/me/sessions": closeOthers,
      }),
    );
    await renderAppAt("/profile");
    const user = userEvent.setup();

    const card = sectionOf(
      await screen.findByRole("heading", { level: 3, name: "Sessions actives" }),
    );
    expect(await within(card).findByText("Chrome sur macOS")).toBeInTheDocument();
    expect(within(card).getAllByRole("listitem")).toHaveLength(5);
    expect(within(card).getByText("et 3 autres sessions")).toBeInTheDocument();

    await user.click(within(card).getByRole("button", { name: "Fermer les autres sessions" }));

    await waitFor(() => {
      expect(closeOthers).toHaveBeenCalledTimes(1);
    });
    expect(await within(card).findByText("7 sessions fermées.")).toBeInTheDocument();
  });

  it("enregistre un avatar de la galerie au clic", async () => {
    const choose = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { kind: "GALLERY", galleryKey: "owl", updatedAt: "2026-11-13T10:00:00Z" }),
    );
    stubPlatform(traderHandlers({ "PUT /api/v1/me/avatar/gallery": choose }));
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Changer la photo" }));
    const dialog = await screen.findByRole("dialog", { name: "Votre photo" });
    await user.click(await within(dialog).findByRole("button", { name: "Hibou" }));

    await waitFor(() => {
      expect(choose).toHaveBeenCalledTimes(1);
    });
    expect(sentJson(choose.mock.calls[0]?.[0])).toEqual({ key: "owl" });
    expect(await within(dialog).findByText("Avatar enregistré.")).toBeInTheDocument();
  });

  it("refuse un fichier qui n'est pas une image JPEG ou PNG, sans rien envoyer", async () => {
    const upload = vi.fn<FakeHandler>(NO_CONTENT);
    stubPlatform(traderHandlers({ "PUT /api/v1/me/avatar": upload }));
    await renderAppAt("/profile");
    const user = userEvent.setup({ applyAccept: false });

    await user.click(await screen.findByRole("button", { name: "Changer la photo" }));
    const dialog = await screen.findByRole("dialog", { name: "Votre photo" });
    await user.upload(
      within(dialog).getByLabelText("Choisir une photo"),
      new File(["GIF89a"], "anime.gif", { type: "image/gif" }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Choisissez une image JPEG ou PNG.",
    );
    expect(
      within(dialog).queryByRole("button", { name: "Enregistrer la photo" }),
    ).not.toBeInTheDocument();
    expect(upload).not.toHaveBeenCalled();
  });

  it("envoie une photo choisie, en multipart, sous le nom « image »", async () => {
    const upload = vi.fn<FakeHandler>(() =>
      jsonResponse(200, { kind: "UPLOAD", galleryKey: null, updatedAt: "2026-11-13T10:00:00Z" }),
    );
    stubPlatform(traderHandlers({ "PUT /api/v1/me/avatar": upload }));
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Changer la photo" }));
    const dialog = await screen.findByRole("dialog", { name: "Votre photo" });
    const photo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], "moi.png", {
      type: "image/png",
    });
    await user.upload(within(dialog).getByLabelText("Choisir une photo"), photo);
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer la photo" }));

    await waitFor(() => {
      expect(upload).toHaveBeenCalledTimes(1);
    });
    const body = upload.mock.calls[0]?.[0]?.body;
    expect(body).toBeInstanceOf(FormData);
    expect((body as FormData).get("image")).toBeInstanceOf(File);
    expect(await within(dialog).findByText("Photo enregistrée.")).toBeInTheDocument();
  });
});
