import { render, screen, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AmbassadorJoinBanner } from "./AmbassadorJoinBanner";

const state = vi.hoisted(() => ({ data: undefined as undefined | { enrolled: boolean }, isLoading: false }));
vi.mock("@/hooks/useAmbassador", () => ({
  useAmbassadorSummary: () => state,
  useJoinAmbassador: () => ({ mutate: vi.fn(), isPending: false }),
}));
afterEach(cleanup);
const show = () => render(<MemoryRouter><AmbassadorJoinBanner /></MemoryRouter>);

describe("patient Ambassador invitation", () => {
  it("offers enrollment before acceptance", () => {
    state.data = { enrolled: false };
    show();
    expect(screen.getByRole("button", { name: "See how it works" })).toBeVisible();
  });
  it("removes the dashboard invitation after enrollment", () => {
    state.data = { enrolled: false };
    const view = show();
    expect(screen.getByRole("button", { name: "See how it works" })).toBeVisible();
    state.data = { enrolled: true };
    view.rerender(<MemoryRouter><AmbassadorJoinBanner /></MemoryRouter>);
    expect(view.container).toBeEmptyDOMElement();
  });
  it("does not offer enrollment when the summary is unavailable", () => {
    state.data = undefined;
    const view = show();
    expect(view.container).toBeEmptyDOMElement();
  });
});