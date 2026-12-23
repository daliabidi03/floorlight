import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { CompetitionRequest, CompetitionResponse } from "@/shared/lib/api/generated/core-api";
import { getGetArenaGuideQueryKey } from "@/shared/lib/api/generated/core-api";
import {
  fakeAccount,
  type FakeHandler,
  INSTRUCTOR_PERMISSIONS,
  sentJson,
  sessionHandlers,
  stubPlatform,
  TRADER_PERMISSIONS,
} from "@/test/fake-api";
import {
  arenaHandlers,
  FAKE_ALREADY_JOINED,
  FAKE_ARENA_GUIDE,
  FAKE_INSTRUCTOR_COMPETITIONS,
  FAKE_INVALID_COMPETITION,
  FAKE_RUNNING_BOARD,
  FAKE_TRADER_COMPETITIONS,
} from "@/test/fake-arena";
import { createTestQueryClient, jsonResponse, renderAppAt } from "@/test/render";

const TRADER = fakeAccount({ roles: ["TRADER"], permissions: TRADER_PERMISSIONS });
const INSTRUCTOR = fakeAccount({ roles: ["INSTRUCTOR"], permissions: INSTRUCTOR_PERMISSIONS });
const RUNNING_ID = FAKE_RUNNING_BOARD.competition.id;

/** Espaces insécables de fr-FR remplacées, pour chercher un texte écrit. */
function plain(text: string | null): string {
  return (text ?? "").replace(/\u202f|\u00a0/g, " ");
}

function open(account = TRADER, handlers: Record<string, FakeHandler> = {}) {
  stubPlatform({ ...sessionHandlers(account), ...arenaHandlers(), ...handlers });
  return renderAppAt("/arena");
}

describe("L'Arène : concours (FOR-06)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit ce qu'est l'Arène, pourquoi chaque choix, et où l'on est dans chaque onglet (EXT-83)", async () => {
    const user = userEvent.setup();
    await open();

    // Fermé à l'ouverture : la page commence par les concours (EXT-113)
    expect(await screen.findByText("Qu'est-ce que l'Arène ?")).not.toBeVisible();
    await user.click(screen.getByText("Comprendre l'Arène"));
    expect(screen.getByText("Qu'est-ce que l'Arène ?")).toBeVisible();
    await user.click(screen.getByText("Pourquoi chaque choix"));
    expect(screen.getByText("Une grosse chute coûte des places.")).toBeVisible();
    const here = screen.getByRole("region", { name: "Où vous êtes : Concours" });
    expect(here).toHaveTextContent("Vous êtes dans les concours");
    // Les cinq étapes, chacune avec sa phrase ; sur la liste, aucune n'est marquée « vous êtes
    // ici » : l'étape dépend de chaque concours, sa page la marque (EXT-239 § 6.3)
    const steps = within(here).getAllByRole("listitem");
    expect(steps.map((step) => step.textContent)).toEqual(
      FAKE_ARENA_GUIDE.tabs[0]?.steps.map(
        (step, index) => `${String(index + 1)}. ${step.title}${step.text}`,
      ),
    );
    expect(within(here).queryAllByRole("listitem", { current: "step" })).toHaveLength(0);

    await user.click(screen.getByRole("tab", { name: "Défis et badges" }));
    expect(
      await screen.findByRole("region", { name: "Où vous êtes : Défis et badges" }),
    ).toBeVisible();
  });

  it("attend le guide avant les onglets : rien de déjà affiché ne descend à son arrivée", async () => {
    let answerGuide: (response: Response) => void = () => undefined;
    await open(TRADER, {
      "GET /api/v1/arena/guide": () =>
        new Promise<Response>((resolve) => {
          answerGuide = resolve;
        }),
    });

    expect(
      await screen.findByRole("heading", { level: 1, name: "Arène des traders" }),
    ).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Concours" })).toBeNull();

    answerGuide(jsonResponse(200, FAKE_ARENA_GUIDE));
    expect(await screen.findByRole("tab", { name: "Concours" })).toBeVisible();
    expect(screen.getByText("Comprendre l'Arène")).toBeVisible();
    expect(screen.getByRole("region", { name: "Où vous êtes : Concours" })).toBeVisible();
  });

  it("attend le bandeau du concours avant d'afficher les onglets (EXT-243)", async () => {
    let answerCompetitions: (response: Response) => void = () => undefined;
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(getGetArenaGuideQueryKey(), {
      status: 200,
      data: FAKE_ARENA_GUIDE,
      headers: new Headers(),
    });
    stubPlatform({
      ...sessionHandlers(TRADER),
      ...arenaHandlers(),
      "GET /api/v1/competitions": () =>
        new Promise<Response>((resolve) => {
          answerCompetitions = resolve;
        }),
    });
    await renderAppAt("/arena", queryClient);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Arène des traders" }),
    ).toBeVisible();
    expect(screen.queryByRole("tab", { name: "Concours" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Mon concours en cours" })).toBeNull();
    expect(screen.queryByRole("region", { name: "Ma participation" })).toBeNull();

    answerCompetitions(jsonResponse(200, FAKE_TRADER_COMPETITIONS));
    const band = await screen.findByRole("region", { name: "Mon concours en cours" });
    const tab = screen.getByRole("tab", { name: "Concours" });
    expect(tab).toBeVisible();
    expect(band.compareDocumentPosition(tab) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(await screen.findByRole("region", { name: "Ma participation" })).toBeVisible();
    expect(document.querySelector("[data-participation-placeholder]")).toBeNull();
  });

  it("ouvre les onglets même si le guide ne répond pas", async () => {
    await open(TRADER, {
      "GET /api/v1/arena/guide": () =>
        jsonResponse(503, { title: "Indisponible", status: 503, detail: "Service arrêté." }),
    });

    // Une panne est réessayée une fois, après une seconde (retry-policy.ts)
    expect(
      await screen.findByText("Guide indisponible", undefined, { timeout: 5_000 }),
    ).toBeVisible();
    expect(screen.getByRole("tab", { name: "Concours" })).toBeVisible();
  });

  it("montre les concours en cours, puis à venir, puis terminés, avec ma participation", async () => {
    await open();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Arène des traders" }),
    ).toBeVisible();
    const list = await screen.findByRole("region", { name: "Concours" });
    const titles = (await within(list).findAllByRole("heading", { level: 3 })).map(
      (heading) => heading.textContent,
    );
    expect(titles).toEqual(["Concours de novembre", "Semaine des taux", "Sprint d'une heure"]);
    // Le calendrier par mois, puis l'historique des concours passés (EXT-155, EXT-156)
    expect(
      within(list)
        .getAllByRole("heading", { level: 2 })
        .map((heading) => heading.textContent),
    ).toEqual(["novembre 2026", "Concours passés"]);
    expect(screen.getByText("Classé 2e sur 2")).toBeVisible();
    // Le calcul du score, en volet replié (règle n° 1, EXT-241)
    expect(screen.getByText("Calcul du score")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Nouveau concours" })).toBeNull();
    // Inscrit partout : aucun bouton d'inscription
    expect(screen.queryByRole("button", { name: /^S'inscrire/ })).toBeNull();
  });

  it("dit ma participation, l'état des inscriptions et la durée de chaque concours (EXT-239 § 6)", async () => {
    await open();

    // Statut de participation, lu sur la liste des concours
    const mine = await screen.findByRole("region", { name: "Ma participation" });
    expect(mine).toHaveTextContent(/Inscrit à «\sSemaine des taux\s»/);
    // Inscrit à un concours en cours : le seul bouton plein de la page, dans le bandeau
    expect(
      within(mine).getByRole("link", { name: /^Trader dans «\sConcours de novembre\s»$/ }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/trade\?portfolioId=/) as string);
    expect(
      within(mine).getByRole("link", { name: "Mon classement : Concours de novembre" }),
    ).toHaveAttribute("href", `/arena/competitions/${RUNNING_ID}`);
    expect(mine).toHaveTextContent("Aucun autre concours n'accepte d'inscription pour l'instant.");
    // La carte : inscriptions, durée lue sur les dates, capital virtuel, ma participation
    const card = screen.getByRole("region", { name: "Concours de novembre" });
    expect(card).toHaveTextContent(/Inscriptions ouvertes jusqu'au \d{2}\/\d{2}\/\d{4}/);
    expect(card).toHaveTextContent("Durée7 jours");
    expect(card).toHaveTextContent("virtuels, pour chacun");
    expect(screen.getByText(/^Capital virtuel\. Cours réels différés/)).toBeVisible();
    expect(within(card).getByText("Inscrit")).toBeVisible();
    // Inscrit, pendant le concours : trader son portefeuille dédié (étape « Trader »)
    expect(
      within(card).getByRole("link", { name: "Trader dans ce concours : Concours de novembre" }),
    ).toHaveAttribute("href", expect.stringMatching(/^\/trade\?portfolioId=/) as string);
    // Le calcul du score, à part : la formule, un exemple présenté comme tel, les égalités
    const score = screen.getByText("Calcul du score").closest("details");
    if (score === null) throw new Error("volet « Calcul du score » absent");
    expect(score).toHaveTextContent("Exemple inventé pour l'explication");
    expect(score).toHaveTextContent("À score égal, le meilleur rendement passe devant");
  });

  it("le formateur voit ses brouillons et les publie (EXT-156)", async () => {
    const user = userEvent.setup();
    const [first, ...rest] = FAKE_INSTRUCTOR_COMPETITIONS;
    const draft = { ...first, isPublished: false };
    const published = vi.fn<FakeHandler>(() => jsonResponse(200, { ...draft, isPublished: true }));
    await open(INSTRUCTOR, {
      "GET /api/v1/competitions": () => jsonResponse(200, [draft, ...rest]),
      [`POST /api/v1/competitions/${draft.id}/publication`]: published,
    });

    const card = await screen.findByRole("region", { name: draft.title });
    expect(within(card).getByText("Brouillon")).toBeVisible();
    await user.click(within(card).getByRole("button", { name: `Publier ${draft.title}` }));

    await waitFor(() => {
      expect(published).toHaveBeenCalledOnce();
    });
  });

  it("s'inscrire à un concours ouvre le portefeuille dédié ; la carte le dit ensuite", async () => {
    const user = userEvent.setup();
    let list: CompetitionResponse[] = FAKE_TRADER_COMPETITIONS.map((competition) =>
      competition.id === RUNNING_ID
        ? { ...competition, myEntry: null, participantCount: 1 }
        : competition,
    );
    const joined = FAKE_TRADER_COMPETITIONS.find((competition) => competition.id === RUNNING_ID);
    await open(TRADER, {
      "GET /api/v1/competitions": () => jsonResponse(200, list),
      [`POST /api/v1/competitions/${RUNNING_ID}/entries`]: () => {
        list = FAKE_TRADER_COMPETITIONS;
        return jsonResponse(201, joined);
      },
    });

    await user.click(
      await screen.findByRole("button", { name: "S'inscrire à Concours de novembre" }),
    );

    const card = screen.getByRole("region", { name: "Concours de novembre" });
    expect(await within(card).findByText("2 inscrits")).toBeVisible();
    expect(within(card).getByText(/^Inscrit le /)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^S'inscrire/ })).toBeNull();
  });

  it("une inscription refusée est expliquée par le serveur", async () => {
    const user = userEvent.setup();
    const list = FAKE_TRADER_COMPETITIONS.map((competition) =>
      competition.id === RUNNING_ID ? { ...competition, myEntry: null } : competition,
    );
    await open(TRADER, {
      "GET /api/v1/competitions": () => jsonResponse(200, list),
      [`POST /api/v1/competitions/${RUNNING_ID}/entries`]: () =>
        jsonResponse(409, FAKE_ALREADY_JOINED),
    });

    await user.click(
      await screen.findByRole("button", { name: "S'inscrire à Concours de novembre" }),
    );

    expect(await screen.findByText(FAKE_ALREADY_JOINED.detail)).toBeVisible();
  });

  it("sans concours, l'écran le dit ; en panne, il propose de réessayer", async () => {
    await open(TRADER, { "GET /api/v1/competitions": () => jsonResponse(200, []) });
    expect(await screen.findByText("Aucun concours pour l'instant")).toBeVisible();
    vi.unstubAllGlobals();

    await open(TRADER, {
      "GET /api/v1/competitions": () =>
        jsonResponse(503, { status: 503, code: "UNAVAILABLE", detail: "Service indisponible." }),
    });
    expect(await screen.findByRole("button", { name: "Réessayer" })).toBeVisible();
  });

  it("le formateur écrit un concours ; il suit sans concourir, faute de passer des ordres", async () => {
    const user = userEvent.setup();
    const created: CompetitionRequest[] = [];
    await open(INSTRUCTOR, {
      "GET /api/v1/competitions": () => jsonResponse(200, FAKE_INSTRUCTOR_COMPETITIONS),
      "POST /api/v1/competitions": (init) => {
        created.push(sentJson(init) as CompetitionRequest);
        return jsonResponse(201, FAKE_INSTRUCTOR_COMPETITIONS[0]);
      },
    });

    expect(await screen.findByText("Vous suivez les concours sans y concourir")).toBeVisible();
    expect(screen.queryByRole("button", { name: /^S'inscrire/ })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Nouveau concours" }));
    const dialog = await screen.findByRole("dialog", { name: "Nouveau concours" });
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le concours" }));
    expect(await within(dialog).findByText("Titre : à remplir.")).toBeVisible();
    expect(created).toHaveLength(0);

    await user.type(within(dialog).getByRole("textbox", { name: "Titre" }), "Concours d'hiver");
    await user.type(
      within(dialog).getByRole("textbox", { name: /Description/ }),
      "Deux semaines sur les matières premières.",
    );
    await user.type(within(dialog).getByRole("textbox", { name: /Règles/ }), "Tout est permis.");
    const capital = within(dialog).getByRole("textbox", { name: "Capital de chaque portefeuille" });
    await user.clear(capital);
    await user.type(capital, "50 000,5");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le concours" }));

    await waitFor(() => {
      expect(created).toHaveLength(1);
    });
    const [request] = created;
    expect(request?.title).toBe("Concours d'hiver");
    expect(request?.initialCapital).toBe("50000.5");
    expect(request?.referenceCurrency).toBe("USD");
    // Demain 9 h dans le fuseau du navigateur, pour une semaine, en instants UTC
    const startsAt = new Date(request?.startsAt ?? "");
    const endsAt = new Date(request?.endsAt ?? "");
    expect(startsAt.getHours()).toBe(9);
    expect(endsAt.getTime() - startsAt.getTime()).toBe(7 * 24 * 3_600_000);
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  it("un concours refusé par le serveur garde le formulaire ouvert, avec l'explication", async () => {
    const user = userEvent.setup();
    await open(INSTRUCTOR, {
      "GET /api/v1/competitions": () => jsonResponse(200, FAKE_INSTRUCTOR_COMPETITIONS),
      "POST /api/v1/competitions": () => jsonResponse(400, FAKE_INVALID_COMPETITION),
    });

    await user.click(await screen.findByRole("button", { name: "Nouveau concours" }));
    const dialog = await screen.findByRole("dialog", { name: "Nouveau concours" });
    await user.type(within(dialog).getByRole("textbox", { name: "Titre" }), "Trop court");
    await user.type(within(dialog).getByRole("textbox", { name: /Description/ }), "x");
    await user.type(within(dialog).getByRole("textbox", { name: /Règles/ }), "x");
    await user.click(within(dialog).getByRole("button", { name: "Enregistrer le concours" }));

    expect(
      await within(dialog).findByText(plain(FAKE_INVALID_COMPETITION.detail), {
        normalizer: (text) => plain(text),
      }),
    ).toBeVisible();
  });
});

describe("L'Arène, onglet par onglet selon le rôle (EXT-121)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("l'apprenant a les trois onglets", async () => {
    await open();

    const tabs = await screen.findByRole("tablist", { name: "Arène" });
    expect(
      within(tabs)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Concours", "Défis et badges", "Salle des jeux"]);
  });

  it("le formateur suit les concours et la Salle des jeux, sans défi personnel", async () => {
    await open(INSTRUCTOR);

    const tabs = await screen.findByRole("tablist", { name: "Arène" });
    expect(
      within(tabs)
        .getAllByRole("tab")
        .map((tab) => tab.textContent),
    ).toEqual(["Concours", "Salle des jeux"]);
  });

  it("un lien vers l'onglet des défis ouvre les concours pour le formateur", async () => {
    stubPlatform({ ...sessionHandlers(INSTRUCTOR), ...arenaHandlers() });
    await renderAppAt("/arena?onglet=defis");

    const tabs = await screen.findByRole("tablist", { name: "Arène" });
    expect(within(tabs).getByRole("tab", { name: "Concours" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
