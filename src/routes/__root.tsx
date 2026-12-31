import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  ScriptOnce,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { AppShell } from "@/components/app/AppShell";
import { Toaster } from "@/components/ui/sonner";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { backend } from "@/lib/data/backend";
import { startSync, stopSync } from "@/lib/data/cloud-sync";
import { accountName } from "@/lib/greeting";
import { ThemeProvider, useTheme } from "@/components/app/ThemeProvider";
import { THEME_BOOTSTRAP } from "@/lib/theme";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    // Each content route, / included, sets its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "cognexa-release", content: import.meta.env["VITE_COGNEXA_RELEASE"] },
      { name: "viewport", content: "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" },
      { title: "Cognexa — AI learning companion for students" },
      {
        name: "description",
        content:
          "Cognexa helps students aged 13–18 plan revision, practise with quizzes and track progress.",
      },
      { name: "theme-color", content: "#f7f3eb", media: "(prefers-color-scheme: light)" },
      { name: "theme-color", content: "oklch(0.19 0.012 270)", media: "(prefers-color-scheme: dark)" },
      { property: "og:title", content: "Cognexa — AI learning companion for students" },
      {
        property: "og:description",
        content: "Plan revision, practise with quizzes and track your learning progress.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: "/cognexa-192.png" },
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&family=Sora:wght@500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{THEME_BOOTSTRAP}</ScriptOnce>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  // Save study data to the signed-in student's account; guests keep it in this browser.
  useEffect(() => {
    const supabase = backend();
    if (!supabase) return; // No connection settings: stay in guest mode.
    let authRevision = 0;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      authRevision += 1;
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && session?.user) {
        void startSync(
          session.user.id,
          session.user.email ?? null,
          accountName(session.user.user_metadata),
        );
      } else if (event === "SIGNED_OUT") {
        stopSync({ clearLocal: true });
      }
    });
    const initialRevision = authRevision;
    void supabase.auth.getSession().then(({ data: sessionData }) => {
      // Never let an older lookup switch back to a stale account after an auth event.
      if (authRevision !== initialRevision) return;
      const user = sessionData.session?.user;
      if (user) void startSync(user.id, user.email ?? null, accountName(user.user_metadata));
    }).catch(() => { /* The auth listener can still restore a subsequent session. */ });
    return () => {
      authRevision += 1;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (import.meta.env.PROD && "serviceWorker" in navigator) {
      void navigator.serviceWorker.register("/study-sw.js").catch(()=>console.warn("Offline fallback unavailable"));
    }
  }, []);
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <AppShell>
          <Outlet />
        </AppShell>
        <ThemedToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" />;
}
