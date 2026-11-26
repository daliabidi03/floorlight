import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fakeAccount,
  type FakeHandler,
  sentJson,
  sessionHandlers,
  stubPlatform,
} from "@/test/fake-api";
import { jsonResponse, renderAppAt } from "@/test/render";

const SENT = {
  id: "an-1",
  audience: "TRADER",
  title: "Maintenance samedi",
  body: "La plateforme s'arrête 10 minutes.",
  recipients: 42,
  sentAt: "2026-11-09T10:00:00Z",
};

describe("annonces de l'administration (EXT-55)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("envoie une annonce à un rôle, dit combien la reçoivent et l'ajoute à l'historique", async () => {
    let history: unknown[] = [];
    const send = vi.fn<FakeHandler>(() => {
      history = [SENT];
      return jsonResponse(201, SENT);
    });
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/admin/announcements": () => jsonResponse(200, history),
      "POST /api/v1/admin/announcements": send,
    });
    await renderAppAt("/admin/announcements");
    const user = userEvent.setup();

    expect(await screen.findByText("Aucune annonce")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Destinataires"), "TRADER");
    await user.type(screen.getByLabelText("Titre"), "Maintenance samedi");
    await user.type(screen.getByLabelText(/^Texte/), "La plateforme s'arrête 10 minutes.");
    await user.click(screen.getByRole("button", { name: "Envoyer l'annonce" }));

    expect(await screen.findByText("Elle arrive chez 42 comptes.")).toBeInTheDocument();
    expect(sentJson(send.mock.calls[0]?.[0])).toEqual({
      audience: "TRADER",
      title: "Maintenance samedi",
      body: "La plateforme s'arrête 10 minutes.",
    });
    const sent = await screen.findByRole("list", { name: "Annonces envoyées" });
    expect(sent).toHaveTextContent("Les apprenants · 42 destinataires");
  });

  it("refuse un envoi sans titre, sans appeler le serveur", async () => {
    const send = vi.fn<FakeHandler>(() => jsonResponse(201, SENT));
    stubPlatform({
      ...sessionHandlers(fakeAccount()),
      "GET /api/v1/me/notifications/unread-count": () => jsonResponse(200, { unreadCount: 0 }),
      "GET /api/v1/admin/announcements": () => jsonResponse(200, []),
      "POST /api/v1/admin/announcements": send,
    });
    await renderAppAt("/admin/announcements");
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Envoyer l'annonce" }));

    expect(await screen.findByText("Le titre est obligatoire.")).toBeInTheDocument();
    await waitFor(() => {
      expect(send).not.toHaveBeenCalled();
    });
  });
});
