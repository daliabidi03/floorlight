import { afterEach, describe, expect, it, vi } from "vitest";

import { whenPageIsIdle } from "./when-page-is-idle";

describe("whenPageIsIdle", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("attend le chargement de la page, puis le repos du navigateur", () => {
    const readyState = vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const idle = vi.fn<(callback: () => void) => number>().mockReturnValue(7);
    vi.stubGlobal("requestIdleCallback", idle);
    const task = vi.fn<() => void>();

    whenPageIsIdle(task);
    expect(idle).not.toHaveBeenCalled();

    readyState.mockReturnValue("complete");
    window.dispatchEvent(new Event("load"));
    expect(idle).toHaveBeenCalledTimes(1);
    expect(task).not.toHaveBeenCalled();

    const [scheduled] = idle.mock.calls[0] ?? [];
    scheduled?.();
    expect(task).toHaveBeenCalledTimes(1);
  });

  it("n'exécute rien si l'écran est quitté avant", () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("loading");
    const idle = vi.fn<() => number>().mockReturnValue(7);
    vi.stubGlobal("requestIdleCallback", idle);

    const cancel = whenPageIsIdle(vi.fn<() => void>());
    cancel();
    window.dispatchEvent(new Event("load"));

    expect(idle).not.toHaveBeenCalled();
  });
});
