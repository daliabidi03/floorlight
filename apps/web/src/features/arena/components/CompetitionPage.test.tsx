import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  arenaHandlers,
  FAKE_FINISHED_BOARD,
  FAKE_RUNNING_BOARD,
  FAKE_UPCOMING_BOARD,
} from "@/test/fake-arena";
import { readHint } from "@/test/hints";
import { jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const INSTRUCTOR = fakeAccount({
  roles: ["INSTRUCTOR"],
  permissions: ["market:read", "academy:learn", "arena:compete", "competition:manage"],
});

/** Espaces insécables de fr-FR remplacées, pour chercher un texte écrit. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\u202f|\u00a0/g, " ");
}

function open(competitionId: string, account = TRADER, handlers: Record<string, FakeHandler> = {}) {
  stubPlatform({ ...sessionHandlers(account), ...arenaHandlers(), ...handlers });
  return renderAppAt(`/arena/competitions/${competitionId}`);
}

describe("Un concours et son classement (FOR-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("en cours : classement en direct ajusté au risque, et mon portefeuille à trader", async () => {
    const running = FAKE_RUNNING_BOARD.competition;
    await open(running.id);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Concours de novembre" }),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Classement en direct" })).toBeVisible();
    const table = screen.getByRole("table", { name: "Classement" });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(FAKE_RUNNING_BOARD.standings.length + 1);
    expect(within(table).getByText("Trader (démo) (vous)")).toBeVisible();
    const summary = screen.getByText(/^Vous êtes 2e sur 2/);
    expect(plain(summary.textContent)).toMatch(
      /^À retenir : Vous êtes 2e sur 2, score [-+]?0,00 pts\.$/,
    );
    expect(
      await readHint(userEvent.setup(), summary.closest("p") as HTMLElement, "À retenir"),
    ).toMatch(/En tête : Admin \(démo\), score [-+]?0,00 pts\.$/);
    // Le lien de la page, pas la pilule de la barre du haut (qui mène à l'écran Trader sans
    // portefeuille choisi)
    const order = within(screen.getByRole("main")).getByRole("link", { name: "Passer un ordre" });
    expect(order).toHaveAttribute(
      "href",
      `/trade?portfolioId=${running.myEntry?.portfolioId ?? ""}`,
    );
    expect(screen.getByRole("link", { name: "Mon portefeuille de concours" })).toBeVisible();
    // Inscrit à un concours en cours : il en est à trader (EXT-83)
    const here = await screen.findByRole("region", { name: "Où vous êtes : Concours" });
    for (const current of within(here).getAllByRole("listitem", { current: "step" })) {
      expect(current).toHaveTextContent("Trader");
    }
  });

  it("par participant, le Sharpe et les ordres ; les garde-fous écrits avec les règles (EXT-155, EXT-156)", async () => {
    const running = FAKE_RUNNING_BOARD.competition;
    await open(running.id);

    const table = await screen.findByRole("table", { name: "Classement" });
    expect(within(table).getByRole("columnheader", { name: /Sharpe/ })).toBeVisible();
    expect(within(table).getByRole("columnheader", { name: /Ordres/ })).toBeVisible();
    expect(within(table).getAllByText("—").length).toBeGreaterThan(0);
    expect(
      screen.getByText("Au plus 50 ordres par jour sur le portefeuille du concours."),
    ).toBeVisible();
    // Sans annonce, l'élève ne voit pas de bloc vide
    expect(screen.queryByRole("region", { name: "Annonces" })).not.toBeInTheDocument();
  });

  it("le formateur écrit une annonce, que la page affiche (EXT-156)", async () => {
    const user = userEvent.setup();
    const running = FAKE_RUNNING_BOARD.competition;
    const announced = vi.fn<FakeHandler>(() =>
      jsonResponse(200, {
        ...running,
        announcements: [{ message: "Relisez les règles.", createdAt: "2026-11-17T09:00:00Z" }],
      }),
    );
    await open(running.id, INSTRUCTOR, {
      [`POST /api/v1/competitions/${running.id}/announcements`]: announced,
    });

    const card = await screen.findByRole("region", { name: "Annonces" });
    await user.type(within(card).getByLabelText("Nouvelle annonce"), "Relisez les règles.");
    await user.click(within(card).getByRole("button", { name: "Publier l'annonce" }));

    await waitFor(() => {
      expect(announced).toHaveBeenCalledOnce();
    });
    expect(sentJson(announced.mock.calls[0]?.[0])).toEqual({ message: "Relisez les règles." });
  });

  it("terminé : le classement final est figé, avec mon rang", async () => {
    await open(FAKE_FINISHED_BOARD.competition.id);

    expect(await screen.findByRole("heading", { name: "Classement final" })).toBeVisible();
    const summary = screen.getByText(/^Vous êtes 2e sur 2/);
    expect(
      await readHint(userEvent.setup(), summary.closest("p") as HTMLElement, "À retenir"),
    ).toMatch(/Vainqueur : Admin \(démo\)/);
    expect(screen.getByText(/^Classé 2e sur 2/)).toBeVisible();
    expect(
      within(screen.getByRole("main")).queryByRole("link", { name: "Passer un ordre" }),
    ).toBeNull();
  });

  it("un concours archivé ou inconnu est introuvable", async () => {
    await open("00000000-0000-0000-0000-000000000000", TRADER, {
      "GET /api/v1/competitions/00000000-0000-0000-0000-000000000000/leaderboard": () =>
        jsonResponse(404, {
          status: 404,
          code: "COMPETITION_NOT_FOUND",
          detail: "Aucun concours ne porte cet identifiant.",
        }),
    });

    expect(await screen.findByText("Concours introuvable")).toBeVisible();
  });

  it("le formateur modifie un concours à venir, puis l'archive après confirmation", async () => {
    const user = userEvent.setup();
    const upcoming = FAKE_UPCOMING_BOARD.competition;
    const archived: string[] = [];
    await open(upcoming.id, INSTRUCTOR, {
      [`POST /api/v1/competitions/${upcoming.id}/archive`]: () => {
        archived.push(upcoming.id);
        return jsonResponse(200, { ...upcoming, isArchived: true });
      },
    });

    await user.click(await screen.findByRole("button", { name: "Modifier" }));
    const editor = await screen.findByRole("dialog", { name: "Modifier « Semaine des taux »" });
    expect(within(editor).getByRole("textbox", { name: "Titre" })).toHaveValue(upcoming.title);
    expect(
      within(editor).getByRole("textbox", { name: "Capital de chaque portefeuille" }),
    ).toHaveValue(upcoming.initialCapital);
    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    await user.click(screen.getByRole("button", { name: "Archiver" }));
    const confirm = await screen.findByRole("dialog", { name: "Archiver « Semaine des taux » ?" });
    await user.click(within(confirm).getByRole("button", { name: "Oui, archiver" }));

    await waitFor(() => {
      expect(archived).toEqual([upcoming.id]);
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});
