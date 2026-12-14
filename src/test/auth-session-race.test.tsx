import { act, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WelcomeGate } from "@/components/app/WelcomeGate";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
}));

vi.mock("@/lib/data/backend", () => ({
  backend: () => ({
    auth: {
      getSession: mocks.getSession,
      onAuthStateChange: mocks.onAuthStateChange,
    },
  }),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useRouterState: () => "/",
}));

vi.mock("@/components/app/IntroGuide", () => ({ IntroGuide: () => null }));
vi.mock("@/components/app/ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/components/app/Logo", () => ({ Logo: () => null }));

type AuthCallback = (event: string, session: { user: { id: string } } | null) => void;

beforeEach(() => {
  window.localStorage.clear();
  mocks.getSession.mockReset();
  mocks.onAuthStateChange.mockReset();
});

describe("Authentication session ordering", () => {
  it("does not let a stale initial session read override a newer sign-in", async () => {
    let authCallback: AuthCallback | undefined;
    let resolveInitialSession: ((value: { data: { session: null } }) => void) | undefined;
    mocks.getSession.mockReturnValue(
      new Promise((resolve) => {
        resolveInitialSession = resolve;
      }),
    );
    mocks.onAuthStateChange.mockImplementation((callback: AuthCallback) => {
      authCallback = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });

    render(<WelcomeGate><div>Dashboard content</div></WelcomeGate>);

    act(() => authCallback?.("SIGNED_IN", { user: { id: "new-user" } }));
    expect(screen.getByText("Dashboard content")).toBeInTheDocument();

    await act(async () => {
      resolveInitialSession?.({ data: { session: null } });
      await Promise.resolve();
    });

    expect(screen.getByText("Dashboard content")).toBeInTheDocument();
    expect(screen.queryByText("Welcome to Cognexa")).not.toBeInTheDocument();
  });

  it("still returns to the welcome screen after a real sign-out", async () => {
    let authCallback: AuthCallback | undefined;
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "existing-user" } } } });
    mocks.onAuthStateChange.mockImplementation((callback: AuthCallback) => {
      authCallback = callback;
      return { data: { subscription: { unsubscribe: vi.fn() } } };
    });

    render(<WelcomeGate><div>Dashboard content</div></WelcomeGate>);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByText("Dashboard content")).toBeInTheDocument();

    act(() => authCallback?.("SIGNED_OUT", null));
    expect(screen.getByText("Welcome to Cognexa")).toBeInTheDocument();
    expect(screen.queryByText("Dashboard content")).not.toBeInTheDocument();
  });
});
