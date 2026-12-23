import { afterEach, expect, it, vi } from "vitest";

import { startRealtime, stopRealtime, subscribeRealtime } from "./realtime-client";

vi.unmock("@/shared/lib/realtime/realtime-client");

const broker = vi.hoisted(() => ({
  state: 1,
  activate: vi.fn(),
  unsubscribe: vi.fn(),
  subscribe: vi.fn(),
}));

vi.mock("@stomp/stompjs", () => ({
  Client: class {
    connected = true;
    activate = broker.activate;
    subscribe = broker.subscribe;
    deactivate = vi.fn();

    get webSocket() {
      return { readyState: broker.state };
    }
  },
}));

afterEach(() => {
  stopRealtime();
});

it("évite les envois quand le WebSocket se ferme avant le signal de déconnexion STOMP", async () => {
  broker.subscribe.mockReturnValue({ unsubscribe: broker.unsubscribe });
  startRealtime();
  await vi.waitFor(() => {
    expect(broker.activate).toHaveBeenCalledOnce();
  });

  const leave = subscribeRealtime("/topic/quotes/KO", vi.fn());
  expect(broker.subscribe).toHaveBeenCalledOnce();

  broker.state = WebSocket.CLOSING;
  leave();
  const leaveNew = subscribeRealtime("/topic/quotes/AAPL", vi.fn());
  leaveNew();

  expect(broker.unsubscribe).not.toHaveBeenCalled();
  expect(broker.subscribe).toHaveBeenCalledOnce();

  broker.state = WebSocket.OPEN;
  const leaveAfterReconnect = subscribeRealtime("/topic/quotes/AAPL", vi.fn());
  leaveAfterReconnect();
  expect(broker.subscribe).toHaveBeenCalledTimes(2);
  expect(broker.unsubscribe).toHaveBeenCalledOnce();
});
