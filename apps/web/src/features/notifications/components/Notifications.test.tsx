import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useToastStore } from "@/shared/ui/toast-store";
import { emitRealtime } from "@/test/fake-realtime";
import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { fakeCommandCenter } from "@/test/fake-command-center";
import { jsonResponse, renderAppAt, renderWithQueryClient } from "@/test/render";

import { PriceAlertCard } from "./PriceAlertCard";

function notification(overrides: Record<string, unknown> = {}) {
  return {
    id: "n-1",
    type: "ORDER_EXECUTED",
    typeLabel: "Ordre exécuté",
    title: "Ordre exécuté : achat de 5 AAPL",
    body: "5 AAPL achetés au prix moyen de 187,25 USD.",
    link: "/portfolios/p-1",
    summary: "Achat de 5 AAPL exécuté à 187,25 USD",
    groupKey: "ORDER_EXECUTED:AAPL",
    subjectName: null,
    createdAt: "2026-11-09T10:00:00Z",
    readAt: null,
    ...overrides,
  };
}

function page(items: unknown[], unreadCount: number) {
  return { items, total: items.length, unreadCount, page: 0, pageSize: 20 };
}

describe("cloche et notifications (EXT-53)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("dit le nombre de non lues, ouvre le panneau et marque comme lu", async () => {
    const markRead = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    const markAll = vi.fn<FakeHandler>(() => jsonResponse(200, { marked: 2 }));
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 2 }),
      "GET /api/v1/me/notifications": () =>
        jsonResponse(
          200,
          page(
            [
              notification(),
              notification({
                id: "n-2",
                type: "ANNOUNCEMENT",
                title: "Annonce : maintenance",
                summary: "Maintenance ce soir",
                groupKey: "ANNOUNCEMENT:maintenance",
                subjectName: "Administration",
              }),
            ],
            2,
          ),
        ),
      "POST /api/v1/me/notifications/n-1/read": markRead,
      "POST /api/v1/me/notifications/read-all": markAll,
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Notifications : 2 non lues" }));
    const panel = await screen.findByRole("dialog", { name: "Notifications" });
    expect(
      await within(panel).findByText("Achat de 5 AAPL exécuté à 187,25 USD"),
    ).toBeInTheDocument();

    await user.click(
      within(panel).getByRole("button", {
        name: "Marquer comme lue : Achat de 5 AAPL exécuté à 187,25 USD",
      }),
    );
    await waitFor(() => {
      expect(markRead).toHaveBeenCalledTimes(1);
    });
    await user.click(within(panel).getByRole("button", { name: "Marquer tout lu" }));
    await waitFor(() => {
      expect(markAll).toHaveBeenCalledTimes(1);
    });
  });

  it("au-delà de 9 non lues, la pastille dit « 9+ » et le nom donne le nombre exact", async () => {
    // Défaut du 10/11/2026 (axe, label-content-name-mismatch) : un aria-label « 13 non lues »
    // contredisait la pastille visible « 9+ » ; le nom vient désormais d'un texte masqué
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 13 }),
    });
    await renderAppAt("/profile");

    const bell = await screen.findByRole("button", { name: "Notifications : 13 non lues" });

    expect(bell).not.toHaveAttribute("aria-label");
    expect(bell).toHaveTextContent("9+");
  });

  it("filtre le panneau par type", async () => {
    const list = vi.fn<FakeHandler>(() => jsonResponse(200, page([], 0)));
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/me/notifications": list,
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Notifications : aucune non lue" }));
    const panel = await screen.findByRole("dialog", { name: "Notifications" });
    expect(
      await within(panel).findByText("Aucune notification pour le moment."),
    ).toBeInTheDocument();
    await user.selectOptions(within(panel).getByLabelText("Type"), "PRICE_ALERT");

    await waitFor(() => {
      expect(
        list.mock.calls.some(([, url]) => url.searchParams.get("type") === "PRICE_ALERT"),
      ).toBe(true);
    });
    expect(await within(panel).findByText("Aucune notification de ce type.")).toBeInTheDocument();
  });

  it("une notification poussée en temps réel met la cloche à jour et l'annonce", async () => {
    let unread = 0;
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: unread }),
    });
    await renderAppAt("/profile");
    expect(
      await screen.findByRole("button", { name: "Notifications : aucune non lue" }),
    ).toBeInTheDocument();

    unread = 1;
    emitRealtime("/user/queue/notifications", {
      id: "n-3",
      type: "PRICE_ALERT",
      title: "Alerte de prix : AAPL au-dessus de 205,00 USD",
      body: "Le cours de AAPL est à 206,10 USD.",
      link: "/markets/AAPL",
      unreadCount: 1,
    });

    expect(
      await screen.findByRole("button", { name: "Notifications : 1 non lue" }),
    ).toBeInTheDocument();
    // Le message discret (toast) est affiché par <Toaster />, monté par Providers dans l'application
    expect(useToastStore.getState().toasts.map((toast) => toast.title)).toContain(
      "Alerte de prix : AAPL au-dessus de 205,00 USD",
    );
  });

  it("n'annonce pas deux fois un ordre que le ticket vient d'annoncer", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 1 }),
    });
    await renderAppAt("/profile");
    await screen.findByRole("button", { name: "Notifications : 1 non lue" });
    useToastStore.setState({ toasts: [{ id: 1, tone: "success", title: "Ordre exécuté" }] });

    emitRealtime("/user/queue/notifications", {
      id: "n-4",
      type: "ORDER_EXECUTED",
      title: "Ordre exécuté : achat de 5 KO",
      body: "5 KO achetés.",
      link: "/portfolios/p-1",
      unreadCount: 2,
    });

    await waitFor(() => {
      expect(useToastStore.getState().toasts).toHaveLength(1);
    });
    useToastStore.setState({ toasts: [] });
  });

  it("la page « Toutes les notifications » filtre les non lues et dit quand il n'y a rien", async () => {
    const list = vi.fn<FakeHandler>((_init, url) =>
      jsonResponse(
        200,
        url.searchParams.get("unreadOnly") === "true"
          ? page([], 0)
          : page([notification({ readAt: "2026-11-09T11:00:00Z" })], 0),
      ),
    );
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/me/notifications": list,
    });
    await renderAppAt("/notifications");
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", { level: 1, name: "Toutes les notifications" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Achat de 5 AAPL exécuté à 187,25 USD")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Non lues seulement/ }));

    expect(await screen.findByText("Rien avec ces filtres")).toBeInTheDocument();
  });
});

describe("le Radar dans le centre des notifications (EXT-243, partie C)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("montre les événements du Radar au-dessus des notifications", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/me/notifications": () => jsonResponse(200, page([], 0)),
      "GET /api/v1/dashboard/command-center": () => jsonResponse(200, fakeCommandCenter()),
    });
    await renderAppAt("/notifications");

    const radar = await screen.findByRole("region", { name: "Radar" });
    expect(await within(radar).findByText("HPQ")).toBeVisible();
    expect(screen.getByText("Aucune notification")).toBeInTheDocument();
  });
});

describe("préférences de notification (EXT-54)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("enregistre le choix d'un type, sans « par e-mail » pour la sécurité", async () => {
    const preferences = [
      {
        type: "ORDER_EXECUTED",
        label: "Ordre exécuté",
        channel: "APP",
        allowedChannels: ["APP", "EMAIL", "OFF"],
      },
      {
        type: "SECURITY",
        label: "Sécurité du compte",
        channel: "APP",
        allowedChannels: ["APP", "OFF"],
      },
    ];
    const save = vi.fn<FakeHandler>(() => jsonResponse(200, preferences));
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/me/notification-preferences": () => jsonResponse(200, preferences),
      "PUT /api/v1/me/notification-preferences": save,
    });
    await renderAppAt("/profile");
    const user = userEvent.setup();

    const security = await screen.findByLabelText("Sécurité du compte");
    expect(
      within(security).queryByRole("option", { name: "Application et e-mail" }),
    ).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Ordre exécuté"), "EMAIL");

    await waitFor(() => {
      expect(sentJson(save.mock.calls[0]?.[0])).toEqual({
        preferences: [{ type: "ORDER_EXECUTED", channel: "EMAIL" }],
      });
    });
  });
});

describe("alerte de prix (EXT-53)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("crée une alerte, dit un refus et retire une alerte qui attend", async () => {
    const waiting = {
      id: "a-1",
      symbol: "AAPL",
      direction: "BELOW",
      threshold: 150,
      createdAt: "2026-11-09T09:00:00Z",
      triggeredAt: null,
      triggerPrice: null,
    };
    let created = 0;
    const create = vi.fn<FakeHandler>(() => {
      created += 1;
      return created === 1
        ? jsonResponse(422, {
            status: 422,
            code: "PRICE_ALERT_ALREADY_REACHED",
            detail: "Le cours est déjà au-dessus de ce seuil : choisissez un seuil plus haut.",
          })
        : jsonResponse(201, { ...waiting, id: "a-2", direction: "ABOVE", threshold: 205 });
    });
    const remove = vi.fn<FakeHandler>(() => new Response(null, { status: 204 }));
    stubPlatform({
      "GET /api/v1/me/price-alerts": () => jsonResponse(200, [waiting]),
      "POST /api/v1/me/price-alerts": create,
      "DELETE /api/v1/me/price-alerts/a-1": remove,
    });
    renderWithQueryClient(<PriceAlertCard symbol="AAPL" currency="USD" />);
    const user = userEvent.setup();

    expect(await screen.findByText(/Au-dessous de/)).toBeInTheDocument();
    await user.type(screen.getByLabelText("Seuil (USD)"), "190");
    await user.click(screen.getByRole("button", { name: "Créer l'alerte" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("déjà au-dessus de ce seuil");

    await user.clear(screen.getByLabelText("Seuil (USD)"));
    await user.type(screen.getByLabelText("Seuil (USD)"), "205,5");
    await user.click(screen.getByRole("button", { name: "Créer l'alerte" }));
    await waitFor(() => {
      expect(sentJson(create.mock.calls[1]?.[0])).toEqual({
        symbol: "AAPL",
        direction: "ABOVE",
        threshold: 205.5,
      });
    });

    await user.click(screen.getByRole("button", { name: "Retirer" }));
    await waitFor(() => {
      expect(remove).toHaveBeenCalledTimes(1);
    });
  });

  it("le minimum utile d'abord : module · qui · quoi · heure, et un lien vers l'écran exact (EXT-101)", async () => {
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 1 }),
      "GET /api/v1/me/notifications": () =>
        jsonResponse(200, page([notification({ createdAt: new Date().toISOString() })], 1)),
    });
    await renderAppAt("/notifications");

    // Le nom lu commence par le texte visible du lien, puis le module, qui et l'heure (WCAG 2.5.3,
    // EXT-241 V-13) : axe signalait « label-content-name-mismatch »
    const link = await screen.findByRole("link", { name: /^Achat de 5 AAPL/ });
    expect(link.getAttribute("aria-label")).toMatch(
      /^Achat de 5 AAPL exécuté à 187,25 USD · Trader · Vous · \d{2}:\d{2}$/,
    );
    expect(link.getAttribute("aria-label")?.startsWith(link.textContent)).toBe(true);
    expect(link).toHaveAttribute("href", "/portfolios/p-1");
  });

  it("une annonce dit son auteur ; trois alertes de suite sur KO n'en font qu'une ligne (EXT-101)", async () => {
    const alert = (id: string, summary: string) =>
      notification({
        id,
        type: "PRICE_ALERT",
        summary,
        groupKey: "PRICE_ALERT:KO",
        link: "/markets/KO",
      });
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 4 }),
      "GET /api/v1/me/notifications": () =>
        jsonResponse(
          200,
          page(
            [
              alert("a-3", "KO au-dessus de 62,00 USD : 62,10 USD"),
              alert("a-2", "KO au-dessus de 61,00 USD : 61,05 USD"),
              alert("a-1", "KO au-dessus de 60,00 USD : 60,20 USD"),
              notification({
                id: "n-9",
                type: "ANNOUNCEMENT",
                summary: "Maintenance ce soir",
                groupKey: "ANNOUNCEMENT:maintenance",
                subjectName: "Administration",
                link: "/notifications",
              }),
            ],
            4,
          ),
        ),
    });
    await renderAppAt("/notifications");
    const user = userEvent.setup();

    expect(await screen.findByText("KO au-dessus de 62,00 USD : 62,10 USD")).toBeInTheDocument();
    expect(screen.getByText("et 2 autres")).toBeInTheDocument();
    expect(screen.queryByText("KO au-dessus de 61,00 USD : 61,05 USD")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Voir les 3" }));
    expect(screen.getByText("KO au-dessus de 61,00 USD : 61,05 USD")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /^Maintenance ce soir · Annonces · Administration/ }),
    ).toBeInTheDocument();
  });
});
