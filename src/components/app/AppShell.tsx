import { useStorageWarning } from "@/lib/store";
import { accountLoadBlocked, signOutStudent, accountGeneration, useSyncStatus } from "@/lib/data/cloud-sync";
import { FocusClock } from "./FocusClock";
import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Logo } from "./Logo";
import { WelcomeGate } from "./WelcomeGate";
import { ThemeToggle } from "./ThemeToggle";

export function AppShell({ children }: { children: ReactNode }) {
  const sync = useSyncStatus();
  const storageWarning = useStorageWarning();
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <SidebarInset className="min-w-0 bg-transparent">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-1 sm:gap-3 border-b bg-background/65 px-2 sm:px-4 backdrop-blur-xl">
            <SidebarTrigger
              aria-label="Toggle navigation"
              className="text-muted-foreground hover:text-foreground"
            />
            <Logo className="hidden sm:flex md:hidden" />
            <FocusClock key={accountGeneration()} />
            <ThemeToggle />
          </header>
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <WelcomeGate>
              {storageWarning && <p role="alert" className="mb-4 rounded-xl border border-warning p-3 text-sm">
                Browser storage is full or blocked. Recent changes may disappear when you reload. Download your progress from Settings.
              </p>}
              {sync.state === "loading" ? <p role="status">Loading your study records…</p> :
                accountLoadBlocked() ? <section role="alert" className="surface-card space-y-3 p-5">
                  <h2 className="font-medium">We couldn’t load your study records</h2>
                  <p>Reconnect and try again. Editing is paused to protect saved progress.</p>
                  <button className="rounded-lg border p-2" onClick={() => window.location.reload()}>Retry</button>
                  <button className="ml-2 p-2" onClick={() => void signOutStudent().catch(() => window.alert("Sign-out failed."))}>Sign out</button>
                </section> : <div key={accountGeneration()}>{children}</div>}
            </WelcomeGate>
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
