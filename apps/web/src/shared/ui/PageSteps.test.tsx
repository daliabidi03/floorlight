import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { PageSteps } from "./PageSteps";

const STEPS = ["Choisissez un actif", "Lancez le test"];

describe("PageSteps", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("reste replié à la première visite, puis montre les gestes numérotés", async () => {
    const user = userEvent.setup();
    render(<PageSteps pathname="/strategies" steps={STEPS} />);
    expect(screen.queryByRole("list", { name: "Comment faire" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Comment faire" }));
    expect(screen.getByRole("list", { name: "Comment faire" })).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });

  it("reste ouvert pour cette page seulement une fois ouvert", async () => {
    const user = userEvent.setup();
    const first = render(<PageSteps pathname="/strategies" steps={STEPS} />);
    await user.click(screen.getByRole("button", { name: "Comment faire" }));
    first.unmount();

    const again = render(<PageSteps pathname="/strategies" steps={STEPS} />);
    expect(screen.getByRole("button", { name: "Comment faire" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    again.unmount();

    render(<PageSteps pathname="/academy" steps={STEPS} />);
    expect(screen.getByRole("button", { name: "Comment faire" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
