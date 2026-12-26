import { FocusClock } from "./FocusClock";
import type { ReactNode } from "react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { Logo } from "./Logo";
import { WelcomeGate } from "./WelcomeGate";
import { ThemeToggle } from "./ThemeToggle";

export function AppShell({ children }: { children: ReactNode }) {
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
            <FocusClock />
            <ThemeToggle />
          </header>
          <div className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <WelcomeGate>{children}</WelcomeGate>
          </div>
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
