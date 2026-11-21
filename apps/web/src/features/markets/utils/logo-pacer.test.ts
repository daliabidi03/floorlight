import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createLogoPacer, LOGO_BURST } from "./logo-pacer";

describe("createLogoPacer (EXT-226)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("laisse partir 10 logos, puis 8 par seconde", () => {
    const pacer = createLogoPacer(() => Date.now());
    const granted: string[] = [];
    for (let index = 0; index < 30; index += 1) {
      pacer.request(`/logo/${String(index)}`, () => granted.push(String(index)));
    }
    expect(granted).toHaveLength(LOGO_BURST);
    vi.advanceTimersByTime(1000);
    // 10 tout de suite, 8 de plus après une seconde : jamais plus que le quota de l'adresse IP
    expect(granted).toHaveLength(18);
    vi.advanceTimersByTime(1000);
    expect(granted).toHaveLength(26);
  });

  it("rend sa place à une ligne qui quitte l'écran, et sert sans attendre un logo déjà chargé", () => {
    const pacer = createLogoPacer(() => Date.now());
    for (let index = 0; index < LOGO_BURST; index += 1) {
      pacer.request(`/logo/${String(index)}`, () => undefined);
    }
    const grantLeaving = vi.fn();
    const cancel = pacer.request("/logo/quitte", grantLeaving);
    const grantStaying = vi.fn();
    pacer.request("/logo/reste", grantStaying);
    cancel();
    vi.advanceTimersByTime(125);
    expect(grantLeaving).not.toHaveBeenCalled();
    expect(grantStaying).toHaveBeenCalledOnce();
    const grantAgain = vi.fn();
    pacer.request("/logo/0", grantAgain);
    expect(grantAgain).toHaveBeenCalledOnce();
  });
});
